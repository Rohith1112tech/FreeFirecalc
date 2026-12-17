/**
 * =========================================================================
 * JACK SPARROW ESPORTS - CLIENT AUTHENTICATION & ACCESS CONTROL CONTROLLER
 * Zero-Secret Public Client: All authentication is strictly verified server-side.
 * Communicates with Netlify Serverless Function or Node.js Backend API.
 * Uses Secure, HttpOnly, SameSite cookies & Server-Validated Sessions.
 * =========================================================================
 */

(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    // Node.js environment: delegate to server_auth module
    module.exports = factory(require("./server_auth"));
  } else {
    // Browser environment: zero secrets, server-driven authentication
    root.JSEAuth = factory(null);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (serverAuth) {
  "use strict";

  // Role Definitions (Consistent with backend RBAC)
  const ROLES = Object.freeze({
    SUPER_ADMIN: "SUPER_ADMIN",
    TOURNAMENT_ADMIN: "TOURNAMENT_ADMIN",
    SCOREKEEPER: "SCOREKEEPER",
    PUBLIC: "PUBLIC"
  });

  // Client UI Permissions Matrix (For UI element visibility only; backend strictly enforces authorization)
  const PERMISSIONS = Object.freeze({
    RESET_TOURNAMENT: [ROLES.SUPER_ADMIN],
    CONFIG_TOURNAMENT: [ROLES.SUPER_ADMIN, ROLES.TOURNAMENT_ADMIN],
    MANAGE_TEAMS: [ROLES.SUPER_ADMIN, ROLES.TOURNAMENT_ADMIN],
    RECORD_SCORES: [ROLES.SUPER_ADMIN, ROLES.TOURNAMENT_ADMIN, ROLES.SCOREKEEPER],
    IMPORT_MATCHES: [ROLES.SUPER_ADMIN, ROLES.TOURNAMENT_ADMIN, ROLES.SCOREKEEPER],
    CLOUD_BACKUP: [ROLES.SUPER_ADMIN, ROLES.TOURNAMENT_ADMIN, ROLES.SCOREKEEPER],
    CLOUD_RESTORE: [ROLES.SUPER_ADMIN, ROLES.TOURNAMENT_ADMIN],
    MANAGE_CREDENTIALS: [ROLES.SUPER_ADMIN],
    VIEW_RESULTS: [ROLES.SUPER_ADMIN, ROLES.TOURNAMENT_ADMIN, ROLES.SCOREKEEPER, ROLES.PUBLIC]
  });

  // If in Node.js server environment, expose serverAuth capabilities directly
  if (serverAuth) {
    let mockActiveSession = null;

    return {
      ROLES,
      PERMISSIONS,
      hashPassword: serverAuth.hashPassword,
      verifyPassword: serverAuth.verifyPassword,
      login: async (username, password) => {
        const res = serverAuth.handleLogin(username, password);
        if (res.success) {
          mockActiveSession = {
            username: res.user.username,
            role: res.user.role,
            displayName: res.user.displayName,
            token: res.token,
            expiresAt: Date.now() + 2 * 60 * 60 * 1000
          };
          return { success: true, session: mockActiveSession, token: res.token };
        }
        return { success: false, error: res.error };
      },
      logout: () => {
        mockActiveSession = null;
        return { success: true };
      },
      getActiveSession: () => mockActiveSession,
      getCurrentRole: () => (mockActiveSession ? mockActiveSession.role : ROLES.PUBLIC),
      hasPermission: (action, role) => {
        const allowed = PERMISSIONS[action];
        return Array.isArray(allowed) && allowed.includes(role || ROLES.PUBLIC);
      },
      enforcePermission: (action, role) => {
        const allowed = PERMISSIONS[action];
        if (!allowed || !allowed.includes(role || ROLES.PUBLIC)) {
          throw new Error(`Access Denied: Action '${action}' requires elevated permissions.`);
        }
        return true;
      },
      resetSuperAdminPasswordWithRecoveryKey: serverAuth.resetSuperAdminPasswordWithRecoveryKey,
      getLockoutState: (username) => ({
        isLockedOut: serverAuth.isLockedOut(username)
      })
    };
  }

  // =========================================================================
  // BROWSER CLIENT-SIDE IMPLEMENTATION (ZERO PASSWORDS, ZERO HASHES)
  // Primary: Supabase Auth (ff-scrims); Fallback: Server / Netlify Function
  // =========================================================================

  const PROD_SUPABASE_URL = "https://ohbuayzqwlgnlwfbyejz.supabase.co";
  const PROD_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_qCIdET7oWLO2n63IzpjYUQ_uMPi89YS";
  const PROD_PROJECT_REF = "ohbuayzqwlgnlwfbyejz";

  function resolveSupabaseConfig() {
    const envCfg = (typeof window !== "undefined" && window.__JSE_ENV__) || {};
    const environment = String(envCfg.environment || "production").toLowerCase();
    if (environment === "staging" || environment === "test") {
      const url = String(envCfg.supabaseUrl || "").trim();
      const key = String(envCfg.supabasePublishableKey || "").trim();
      if (!url || !key || url.includes(PROD_PROJECT_REF)) {
        // Fail closed: staging/test must never silently fall back to production
        return { environment, url: "", key: "", misconfigured: true };
      }
      return { environment, url, key, misconfigured: false };
    }
    return {
      environment,
      url: String(envCfg.supabaseUrl || "").trim() || PROD_SUPABASE_URL,
      key: String(envCfg.supabasePublishableKey || "").trim() || PROD_SUPABASE_PUBLISHABLE_KEY,
      misconfigured: false
    };
  }

  const AUTH_STATES = Object.freeze({
    INITIALIZING: "INITIALIZING",
    AUTHENTICATED: "AUTHENTICATED",
    UNAUTHENTICATED: "UNAUTHENTICATED"
  });

  let supabaseClientInstance = null;
  let inMemoryUser = null;
  let inMemoryToken = null;
  let currentAuthState = AUTH_STATES.INITIALIZING;
  let pendingSessionCheck = null;
  let lastServerUserCheckAt = 0;
  let authListenerBound = false;
  const authStateListeners = new Set();

  let cachedLobbiesConfig = null;
  let cachedLobbiesAt = 0;
  let cachedAssignmentsUserId = null;
  let cachedAssignmentsResult = null;
  let cachedAssignmentsAt = 0;
  const CONFIG_CACHE_TTL_MS = 30000;

  function invalidateLobbyCache() {
    cachedLobbiesConfig = null;
    cachedLobbiesAt = 0;
    cachedAssignmentsUserId = null;
    cachedAssignmentsResult = null;
    cachedAssignmentsAt = 0;
  }

  function setAuthState(nextState) {
    if (!nextState || currentAuthState === nextState) return;
    currentAuthState = nextState;
    authStateListeners.forEach((fn) => {
      try { fn(currentAuthState, inMemoryUser); } catch (_) {}
    });
  }

  function getAuthState() {
    return currentAuthState;
  }

  function onAuthStateChange(listener) {
    if (typeof listener !== "function") return () => {};
    authStateListeners.add(listener);
    return () => authStateListeners.delete(listener);
  }

  function bindSupabaseAuthListener(sb) {
    if (!sb || authListenerBound || !sb.auth || typeof sb.auth.onAuthStateChange !== "function") return;
    authListenerBound = true;
    sb.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED" || event === "USER_UPDATED" || event === "SIGNED_IN") {
        if (session && session.user) {
          inMemoryUser = mapSupabaseUser(session.user);
          inMemoryToken = session.access_token || inMemoryToken;
          setAuthState(AUTH_STATES.AUTHENTICATED);
        }
      } else if (event === "SIGNED_OUT") {
        inMemoryUser = null;
        inMemoryToken = null;
        invalidateLobbyCache();
        setAuthState(AUTH_STATES.UNAUTHENTICATED);
      }
    });
  }

  function getSupabaseClient() {
    if (supabaseClientInstance) return supabaseClientInstance;
    const cfg = resolveSupabaseConfig();
    if (cfg.misconfigured || !cfg.url || !cfg.key) return null;
    if (
      typeof window !== "undefined" &&
      window.supabase &&
      typeof window.supabase.createClient === "function"
    ) {
      supabaseClientInstance = window.supabase.createClient(
        cfg.url,
        cfg.key,
        {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: false
          }
        }
      );
      bindSupabaseAuthListener(supabaseClientInstance);
      return supabaseClientInstance;
    }
    return null;
  }

  function resolveSupabaseLoginEmail(username) {
    const clean = String(username || "").trim().toLowerCase();
    if (!clean) return "";
    if (clean.includes("@")) return clean;
    return `${clean}@ffscrims.app`;
  }

  function mapSupabaseUser(sbUser) {
    if (!sbUser) return null;
    // Security rule: Read role strictly from immutable app_metadata, NEVER user_metadata
    const appMeta = sbUser.app_metadata || {};
    const resolvedRole = ROLES[appMeta.role] || ROLES.PUBLIC;
    const rawEmail = sbUser.email || "";
    const resolvedUsername = appMeta.username || (rawEmail ? rawEmail.split("@")[0] : "Admin");
    return {
      id: sbUser.id,
      email: rawEmail,
      username: resolvedUsername,
      role: resolvedRole,
      displayName: resolvedUsername,
      provider: "supabase"
    };
  }

  function getAuthEndpoint() {
    if (typeof window !== "undefined") {
      const origin = window.location.origin || "";
      const port = window.location.port || "";
      if (origin.includes("localhost") || origin.includes("127.0.0.1")) {
        if (port === "8888") {
          return "/.netlify/functions/auth";
        }
        return "/api/auth";
      }
    }
    return "/.netlify/functions/auth";
  }

  async function fetchAuthEndpoint(options) {
    const primary = getAuthEndpoint();
    let response = await fetch(primary, options);
    if (response.status === 404 && primary === "/api/auth") {
      response = await fetch("/.netlify/functions/auth", options);
    }
    return response;
  }

  async function login(username, password) {
    if (!username || !password) {
      return { success: false, error: "Username and password are required." };
    }

    const sb = getSupabaseClient();
    if (sb) {
      try {
        const email = resolveSupabaseLoginEmail(username);
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) {
          return { success: false, error: error.message || "Invalid username or password." };
        }
        if (data && data.user && data.session) {
          const mappedUser = mapSupabaseUser(data.user);
          inMemoryUser = mappedUser;
          inMemoryToken = data.session.access_token;
          lastServerUserCheckAt = Date.now();
          invalidateLobbyCache();
          setAuthState(AUTH_STATES.AUTHENTICATED);
          return {
            success: true,
            session: mappedUser,
            user: mappedUser,
            token: inMemoryToken
          };
        }
      } catch (sbErr) {
        console.warn("[Supabase Auth Login Fallback]:", sbErr.message);
      }
    }

    try {
      const response = await fetchAuthEndpoint({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin", // Accepts HttpOnly session cookie
        body: JSON.stringify({
          action: "login",
          username: username.trim(),
          password: password
        })
      });

      const data = await response.json();
      if (response.ok && data.success) {
        inMemoryUser = data.user;
        inMemoryToken = data.token;
        return {
          success: true,
          session: data.user,
          user: data.user,
          token: data.token
        };
      }
      return { success: false, error: data.error || "Authentication failed." };
    } catch (err) {
      return { success: false, error: "Network error connecting to authentication service: " + err.message };
    }
  }

  async function logout() {
    const sb = getSupabaseClient();
    if (sb) {
      try {
        await sb.auth.signOut();
      } catch (_) {}
    } else {
      // Legacy Netlify/Node cookie logout only when Supabase Auth is not configured
      try {
        await fetchAuthEndpoint({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ action: "logout" })
        });
      } catch (_) {}
    }
    inMemoryUser = null;
    inMemoryToken = null;
    lastServerUserCheckAt = 0;
    invalidateLobbyCache();
    setAuthState(AUTH_STATES.UNAUTHENTICATED);
    return { success: true };
  }

  function verifySupabaseUserInBackground(sb) {
    const now = Date.now();
    if (!sb || now - lastServerUserCheckAt < 60000) return;
    lastServerUserCheckAt = now;
    sb.auth.getUser().then(({ data: userData, error: userErr }) => {
      if (userErr || !userData || !userData.user) {
        sb.auth.signOut().catch(() => {});
        inMemoryUser = null;
        inMemoryToken = null;
        invalidateLobbyCache();
        setAuthState(AUTH_STATES.UNAUTHENTICATED);
      } else {
        inMemoryUser = mapSupabaseUser(userData.user);
      }
    }).catch(() => {});
  }

  async function checkSession(options = {}) {
    if (pendingSessionCheck && !options.force) {
      return pendingSessionCheck;
    }

    pendingSessionCheck = (async () => {
      const sb = getSupabaseClient();
      if (sb) {
        try {
          const { data: sessionData } = await sb.auth.getSession();
          const session = sessionData && sessionData.session ? sessionData.session : null;
          if (session && session.user) {
            inMemoryUser = mapSupabaseUser(session.user);
            inMemoryToken = session.access_token;
            setAuthState(AUTH_STATES.AUTHENTICATED);
            verifySupabaseUserInBackground(sb);
            return inMemoryUser;
          }
        } catch (_) {}
        inMemoryUser = null;
        inMemoryToken = null;
        setAuthState(AUTH_STATES.UNAUTHENTICATED);
        return null;
      }

      try {
        const response = await fetchAuthEndpoint({
          method: "GET",
          headers: {
            "Accept": "application/json",
            ...(inMemoryToken ? { "Authorization": `Bearer ${inMemoryToken}` } : {})
          },
          credentials: "same-origin"
        });

        if (response.ok) {
          const data = await response.json();
          if (data.success && data.user) {
            inMemoryUser = data.user;
            setAuthState(AUTH_STATES.AUTHENTICATED);
            return inMemoryUser;
          }
        }
      } catch (_) {}
      inMemoryUser = null;
      inMemoryToken = null;
      setAuthState(AUTH_STATES.UNAUTHENTICATED);
      return null;
    })();

    try {
      return await pendingSessionCheck;
    } finally {
      pendingSessionCheck = null;
    }
  }

  function getActiveSession() {
    return inMemoryUser;
  }

  function getCurrentRole() {
    return inMemoryUser ? inMemoryUser.role : ROLES.PUBLIC;
  }

  function getAuthToken() {
    return inMemoryToken;
  }

  /**
   * Invoke Super Admin user management Edge Function with live Supabase JWT.
   */
  async function adminManageUsers(payload) {
    const sb = getSupabaseClient();
    if (!sb) {
      return { success: false, error: "Supabase client is not initialized." };
    }

    let accessToken = inMemoryToken;
    try {
      const { data: sessionData } = await sb.auth.getSession();
      if (sessionData && sessionData.session && sessionData.session.access_token) {
        accessToken = sessionData.session.access_token;
        inMemoryToken = accessToken;
      }
    } catch (_) {}

    if (!accessToken) {
      return { success: false, error: "No active Super Admin session. Please log in again." };
    }

    const cfg = resolveSupabaseConfig();
    if (cfg.misconfigured || !cfg.url || !cfg.key) {
      return { success: false, error: "Supabase environment is not configured." };
    }

    try {
      const res = await fetch(`${cfg.url}/functions/v1/admin-users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": cfg.key,
          "Authorization": `Bearer ${accessToken}`
        },
        body: JSON.stringify(payload || {})
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          success: false,
          status: res.status,
          error: (data && data.error) || `Request failed with HTTP ${res.status}.`
        };
      }
      if (payload && payload.action && payload.action !== "list") {
        invalidateLobbyCache();
      }
      return data;
    } catch (err) {
      return {
        success: false,
        error: err && err.message ? `Network error: ${err.message}` : "Failed to reach admin service."
      };
    }
  }

  /**
   * Fetch dynamic lobbies configuration from Supabase (`public.lobbies`).
   */
  async function fetchLobbiesConfig(options = {}) {
    const now = Date.now();
    if (!options.force && cachedLobbiesConfig && (now - cachedLobbiesAt) < CONFIG_CACHE_TTL_MS) {
      return { success: true, lobbies: cachedLobbiesConfig.slice(), cached: true };
    }
    const sb = getSupabaseClient();
    if (!sb) return { success: false, lobbies: [] };
    try {
      const { data, error } = await sb
        .from("lobbies")
        .select("id, label, default_title, db_tag, sort_order")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });

      if (error || !Array.isArray(data)) {
        return { success: false, lobbies: [], error: error ? error.message : "Failed to fetch lobbies." };
      }

      const lobbies = data.map((row) => ({
        id: String(row.id),
        label: String(row.label || row.id.toUpperCase()),
        defaultTitle: String(row.default_title || `JACK SPARROW PAID SCRIMS - ${String(row.label || row.id).toUpperCase()}`),
        dbTag: String(row.db_tag || row.id.toUpperCase()),
        sortOrder: Number(row.sort_order) || 0
      }));
      cachedLobbiesConfig = lobbies;
      cachedLobbiesAt = Date.now();
      return { success: true, lobbies };
    } catch (err) {
      return { success: false, lobbies: [], error: err && err.message };
    }
  }

  /**
   * Fetch editable lobby IDs for the currently signed-in user from `public.lobby_assignments`.
   * Super Admin receives ["*"] (full access to every lobby, present and future).
   */
  async function fetchMyLobbyAssignments(options = {}) {
    const activeUser = inMemoryUser;
    if (!activeUser) return { success: false, lobbies: [] };
    if (activeUser.role === ROLES.SUPER_ADMIN) {
      return { success: true, isAll: true, lobbies: ["*"] };
    }

    const now = Date.now();
    if (
      !options.force &&
      cachedAssignmentsResult &&
      cachedAssignmentsUserId === activeUser.id &&
      (now - cachedAssignmentsAt) < CONFIG_CACHE_TTL_MS
    ) {
      return cachedAssignmentsResult;
    }

    const sb = getSupabaseClient();
    if (!sb || !activeUser.id) {
      return { success: false, isAll: false, lobbies: [] };
    }

    try {
      const { data, error } = await sb
        .from("lobby_assignments")
        .select("lobby_id")
        .eq("user_id", activeUser.id);

      if (error || !Array.isArray(data)) {
        return { success: false, isAll: false, lobbies: [], error: error ? error.message : "Failed to fetch assignments." };
      }

      const ids = data.map((r) => String(r.lobby_id || "").trim()).filter(Boolean);
      const result = { success: true, isAll: false, lobbies: ids };
      cachedAssignmentsUserId = activeUser.id;
      cachedAssignmentsResult = result;
      cachedAssignmentsAt = Date.now();
      return result;
    } catch (err) {
      return { success: false, isAll: false, lobbies: [], error: err && err.message };
    }
  }

  /**
   * Reset a password input + eye toggle back to hidden/masked state.
   */
  function resetPasswordToggle(inputEl, toggleBtnEl) {
    if (!inputEl) return;
    inputEl.type = "password";
    if (!toggleBtnEl) return;
    toggleBtnEl.setAttribute("aria-pressed", "false");
    toggleBtnEl.setAttribute("aria-label", "Show password");
    const openIcon = toggleBtnEl.querySelector(".jse-eye-open");
    const closedIcon = toggleBtnEl.querySelector(".jse-eye-closed");
    if (openIcon) openIcon.style.display = "block";
    if (closedIcon) closedIcon.style.display = "none";
  }

  /**
   * Bind an accessible show/hide password eye button to a password input.
   */
  function bindPasswordToggle(inputEl, toggleBtnEl) {
    if (!inputEl || !toggleBtnEl || toggleBtnEl.dataset.eyeBound === "1") return;
    toggleBtnEl.dataset.eyeBound = "1";
    toggleBtnEl.addEventListener("click", (e) => {
      if (e && typeof e.preventDefault === "function") e.preventDefault();
      const reveal = inputEl.type === "password";
      inputEl.type = reveal ? "text" : "password";
      toggleBtnEl.setAttribute("aria-pressed", reveal ? "true" : "false");
      toggleBtnEl.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
      const openIcon = toggleBtnEl.querySelector(".jse-eye-open");
      const closedIcon = toggleBtnEl.querySelector(".jse-eye-closed");
      if (openIcon) openIcon.style.display = reveal ? "none" : "block";
      if (closedIcon) closedIcon.style.display = reveal ? "block" : "none";
      if (e && e.detail > 0 && typeof inputEl.focus === "function") {
        inputEl.focus();
      }
    });
  }

  /**
   * Move keyboard focus to the next (Enter) or previous (Shift+Enter) enabled field inside rootEl.
   */
  function bindEnterNavigation(rootEl, options = {}) {
    if (!rootEl || rootEl.dataset.enterNavBound === "1") return;
    rootEl.dataset.enterNavBound = "1";

    const fieldSelector =
      options.fieldSelector ||
      'input:not([type="hidden"]):not([disabled]):not([readonly]), select:not([disabled])';

    const isVisible = (el) => {
      if (!el || el.disabled || el.readOnly) return false;
      if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
        const cs = window.getComputedStyle(el);
        if (cs && (cs.display === "none" || cs.visibility === "hidden")) return false;
      }
      return el.offsetParent !== null || (typeof el.getClientRects === "function" && el.getClientRects().length > 0);
    };

    rootEl.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.isComposing) return;
      const target = e.target;
      if (!target || !target.tagName) return;

      if (target.tagName === "TEXTAREA") {
        if ((e.ctrlKey || e.metaKey) && options.finishSelector) {
          const ctrlBtn = rootEl.querySelector(options.finishSelector) || document.querySelector(options.finishSelector);
          if (ctrlBtn && isVisible(ctrlBtn)) {
            e.preventDefault();
            ctrlBtn.click();
          }
        }
        return;
      }

      if (target.tagName === "BUTTON" || target.tagName === "A") return;
      if (!target.matches || !target.matches(fieldSelector)) return;

      const fields = Array.from(rootEl.querySelectorAll(fieldSelector)).filter(isVisible);
      const idx = fields.indexOf(target);
      if (idx === -1) return;

      e.preventDefault();
      const nextIdx = e.shiftKey ? idx - 1 : idx + 1;

      if (nextIdx >= 0 && nextIdx < fields.length) {
        const nextEl = fields[nextIdx];
        nextEl.focus();
        if (nextEl.tagName === "INPUT" && typeof nextEl.select === "function") {
          try { nextEl.select(); } catch (_) {}
        }
        if (typeof nextEl.scrollIntoView === "function") {
          nextEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
        return;
      }

      if (!e.shiftKey) {
        const endTarget =
          typeof options.getFinishElement === "function"
            ? options.getFinishElement(target, rootEl)
            : (options.finishSelector ? rootEl.querySelector(options.finishSelector) || document.querySelector(options.finishSelector) : null);

        if (endTarget && isVisible(endTarget)) {
          if (options.submitOnLastEnter) {
            endTarget.click();
          } else if (typeof endTarget.focus === "function") {
            endTarget.focus();
            if (typeof endTarget.scrollIntoView === "function") {
              endTarget.scrollIntoView({ block: "nearest", behavior: "smooth" });
            }
          }
        } else if (typeof options.onReachEnd === "function") {
          options.onReachEnd(target, e);
        }
      }
    });
  }

  function hasPermission(action, role) {
    const checkRole = role || getCurrentRole();
    const allowed = PERMISSIONS[action];
    return Array.isArray(allowed) && allowed.includes(checkRole);
  }

  function enforcePermission(action, role) {
    const checkRole = role || getCurrentRole();
    if (!hasPermission(action, checkRole)) {
      throw new Error(`Unauthorized: Action '${action}' requires elevated permissions.`);
    }
    return true;
  }

  return {
    ROLES,
    PERMISSIONS,
    AUTH_STATES,
    getAuthState,
    onAuthStateChange,
    invalidateLobbyCache,
    login,
    logout,
    checkSession,
    getActiveSession,
    getCurrentRole,
    getAuthToken,
    getSupabaseClient,
    adminManageUsers,
    fetchLobbiesConfig,
    fetchMyLobbyAssignments,
    bindPasswordToggle,
    resetPasswordToggle,
    bindEnterNavigation,
    hasPermission,
    enforcePermission
  };
});
