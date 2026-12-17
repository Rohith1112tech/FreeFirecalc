import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ALLOWED_ROLES = new Set(["SUPER_ADMIN", "TOURNAMENT_ADMIN", "SCOREKEEPER"]);
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,32}$/;
const LOBBY_ID_REGEX = /^[a-z0-9][a-z0-9_-]{1,31}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function jsonResponse(payload: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function getServiceKey(): string {
  const legacyServiceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (legacyServiceRole) return legacyServiceRole;
  const secretKeysJson = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (secretKeysJson) {
    try {
      const parsed = JSON.parse(secretKeysJson);
      if (parsed && typeof parsed.default === "string" && parsed.default) {
        return parsed.default;
      }
    } catch (_) {
      // Fallback exhausted
    }
  }
  return "";
}

function toInternalEmail(username: string): string {
  return `${username.trim().toLowerCase()}@ffscrims.app`;
}

function generateLobbySlug(label: string, existingIds: Set<string>): string {
  const lobbyNumMatch = label.trim().match(/^lobby\s*(\d+)$/i);
  let base = lobbyNumMatch
    ? `lobby${lobbyNumMatch[1]}`
    : label
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

  if (base.length < 2 || !/^[a-z0-9]/.test(base)) {
    base = `lobby-${existingIds.size + 1}`;
  }
  base = base.slice(0, 26);

  let candidate = base;
  let counter = 2;
  while (existingIds.has(candidate)) {
    candidate = `${base.slice(0, 24)}-${counter}`;
    counter += 1;
  }
  return candidate;
}

function formatUserRow(
  u: Record<string, any>,
  callerId: string,
  assignedByUser: Record<string, string[]> = {}
) {
  const appMeta = (u.app_metadata || {}) as Record<string, any>;
  const rawEmail = String(u.email || "");
  const fallbackName = rawEmail ? rawEmail.split("@")[0] : "User";
  const username = String(appMeta.username || fallbackName);
  const role = ALLOWED_ROLES.has(appMeta.role) ? String(appMeta.role) : "TOURNAMENT_ADMIN";
  return {
    id: String(u.id),
    email: rawEmail,
    username,
    role,
    assigned_lobbies: role === "SUPER_ADMIN" ? ["*"] : (assignedByUser[String(u.id)] || []),
    created_at: u.created_at || null,
    last_sign_in_at: u.last_sign_in_at || null,
    is_self: u.id === callerId,
  };
}

async function fetchAssignmentMaps(supabaseAdmin: any) {
  const { data, error } = await supabaseAdmin
    .from("lobby_assignments")
    .select("lobby_id, user_id");

  if (error) {
    throw new Error(error.message || "Failed to load lobby assignments.");
  }

  const byUser: Record<string, string[]> = {};
  const byLobby: Record<string, string[]> = {};

  for (const row of data || []) {
    const lId = String(row.lobby_id || "");
    const uId = String(row.user_id || "");
    if (!lId || !uId) continue;
    if (!byUser[uId]) byUser[uId] = [];
    if (!byUser[uId].includes(lId)) byUser[uId].push(lId);

    if (!byLobby[lId]) byLobby[lId] = [];
    if (!byLobby[lId].includes(uId)) byLobby[lId].push(uId);
  }

  return { byUser, byLobby };
}

async function countSuperAdmins(supabaseAdmin: any): Promise<number> {
  let page = 1;
  let total = 0;
  while (true) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      throw new Error(error.message || "Failed to verify Super Admin count.");
    }
    const batch = data?.users || [];
    for (const u of batch) {
      if (u?.app_metadata?.role === "SUPER_ADMIN") total += 1;
    }
    if (batch.length < 200) break;
    page += 1;
  }
  return total;
}

async function revalidateSuperAdminCaller(supabaseAdmin: any, callerId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(callerId);
  if (error || !data?.user) return false;
  return data.user.app_metadata?.role === "SUPER_ADMIN";
}

const LOCK_TTL_SECONDS = 30;
const LOCK_RENEW_INTERVAL_MS = 10_000;
const EXTERNAL_MUTATION_TIMEOUT_MS = 12_000;

interface GuardLeaseContext {
  verifyLease: () => Promise<boolean>;
  signal: AbortSignal;
  holderToken: string;
}

function createLeaseScopedAdminClient(
  supabaseUrl: string,
  serviceKey: string,
  leaseSignal: AbortSignal,
  timeoutMs = EXTERNAL_MUTATION_TIMEOUT_MS
) {
  return createClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) => {
        const reqController = new AbortController();
        const onLeaseAbort = () => reqController.abort(leaseSignal.reason || new Error("LOCK_LEASE_LOST"));
        const onInitAbort = () => reqController.abort(init?.signal?.reason || new Error("REQUEST_ABORTED"));

        if (leaseSignal.aborted) {
          onLeaseAbort();
        } else {
          leaseSignal.addEventListener("abort", onLeaseAbort, { once: true });
        }
        if (init?.signal) {
          if (init.signal.aborted) {
            onInitAbort();
          } else {
            init.signal.addEventListener("abort", onInitAbort, { once: true });
          }
        }

        const timer = setTimeout(() => {
          reqController.abort(new Error("EXTERNAL_MUTATION_TIMEOUT"));
        }, timeoutMs);

        return fetch(input, { ...init, signal: reqController.signal }).finally(() => {
          clearTimeout(timer);
          leaseSignal.removeEventListener("abort", onLeaseAbort);
          if (init?.signal) init.signal.removeEventListener("abort", onInitAbort);
        });
      },
    },
  });
}

async function isGuardLockStillOwned(
  supabaseAdmin: any,
  lockName: string,
  holderToken: string
): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("admin_operation_locks")
    .select("lock_name")
    .eq("lock_name", lockName)
    .eq("holder_token", holderToken)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return !error && Boolean(data);
}

async function markUncertainHold(
  supabaseAdmin: any,
  lockName: string,
  action: string,
  targetUserId: string | null,
  reason: string,
  cooldownSeconds = 45,
  holdToken = ""
): Promise<boolean> {
  try {
    const { error } = await supabaseAdmin.rpc("mark_admin_reconciliation_hold", {
      p_lock_name: lockName,
      p_action: action,
      p_target_user_id: targetUserId && UUID_REGEX.test(targetUserId) ? targetUserId : null,
      p_reason: String(reason || "In-flight or uncertain external mutation").slice(0, 240),
      p_cooldown_seconds: cooldownSeconds,
      p_hold_token: holdToken,
    });
    return !error;
  } catch (_) {
    return false;
  }
}

async function clearHoldCleanFinish(supabaseAdmin: any, lockName: string, holdToken: string): Promise<void> {
  try {
    await supabaseAdmin.rpc("clear_admin_reconciliation_hold", {
      p_lock_name: lockName,
      p_clean_finish: true,
      p_hold_token: holdToken,
    });
  } catch (_) {}
}

async function getActiveHoldStatus(supabaseAdmin: any, lockName: string) {
  const { data } = await supabaseAdmin
    .from("admin_reconciliation_holds")
    .select("lock_name, action, target_user_id, reason, min_reconcile_after, created_at")
    .eq("lock_name", lockName)
    .maybeSingle();
  return data || null;
}

async function reconcileGuardHoldIfPresent(
  supabaseAdmin: any,
  lockName: string,
  callerId: string,
  confirmReconciled: boolean
): Promise<{
  reconciled: boolean;
  activeHold: boolean;
  reason?: string;
  min_reconcile_after?: string;
  audit?: Record<string, unknown>;
}> {
  const hold = await getActiveHoldStatus(supabaseAdmin, lockName);
  if (!hold) {
    return { reconciled: false, activeHold: false };
  }

  if (!confirmReconciled) {
    return {
      reconciled: false,
      activeHold: true,
      min_reconcile_after: hold.min_reconcile_after ? String(hold.min_reconcile_after) : undefined,
      reason: "Explicit confirm_reconciled=true is required after verifying live Auth user state.",
    };
  }

  if (hold.min_reconcile_after && Date.parse(hold.min_reconcile_after) > Date.now()) {
    return {
      reconciled: false,
      activeHold: true,
      min_reconcile_after: String(hold.min_reconcile_after),
      reason: "Remote external Auth mutation cooldown has not elapsed yet; wait before reconciling.",
    };
  }

  try {
    const superCount = await countSuperAdmins(supabaseAdmin);
    if (superCount < 1) {
      return { reconciled: false, activeHold: true, reason: "Zero Super Admins detected during reconciliation." };
    }
    let targetState = "not_applicable";
    let terminalVerified = false;
    if (hold.target_user_id) {
      const { data: uData } = await supabaseAdmin.auth.admin.getUserById(String(hold.target_user_id));
      if (!uData?.user) {
        targetState = "deleted";
        await supabaseAdmin.from("lobby_assignments").delete().eq("user_id", String(hold.target_user_id));
        terminalVerified = hold.action === "delete";
      } else if (uData.user.app_metadata?.role === "SUPER_ADMIN") {
        targetState = "still_super_admin";
        await supabaseAdmin.from("lobby_assignments").delete().eq("user_id", String(hold.target_user_id));
      } else {
        targetState = `role:${String(uData.user.app_metadata?.role || "unknown")}`;
        terminalVerified = hold.action === "update";
      }
    }
    if (!terminalVerified) {
      return {
        reconciled: false,
        activeHold: true,
        min_reconcile_after: hold.min_reconcile_after ? String(hold.min_reconcile_after) : undefined,
        reason: `Remote Auth mutation outcome (${targetState}) does not prove terminal completion for ${hold.action}; keeping Super Admin hold active.`,
      };
    }
    const { data: cleared, error: clrErr } = await supabaseAdmin.rpc("clear_admin_reconciliation_hold", {
      p_lock_name: lockName,
      p_clean_finish: false,
      p_hold_token: null,
    });
    if (clrErr || cleared !== true) {
      return {
        reconciled: false,
        activeHold: true,
        min_reconcile_after: hold.min_reconcile_after ? String(hold.min_reconcile_after) : undefined,
        reason: "Remote external Auth mutation cooldown has not elapsed yet.",
      };
    }
    const audit = {
      reconciled_by: callerId,
      reconciled_at: new Date().toISOString(),
      hold_action: hold.action,
      target_user_id: hold.target_user_id || null,
      target_state: targetState,
      verified_super_admins: superCount,
    };
    console.log("[ADMIN_RECONCILE_AUDIT]", JSON.stringify(audit));
    return { reconciled: true, activeHold: false, audit };
  } catch (err: any) {
    return {
      reconciled: false,
      activeHold: true,
      reason: err?.message ? String(err.message) : "Reconciliation against Auth failed.",
    };
  }
}

async function withDistributedGuardLock(
  supabaseAdmin: any,
  lockName: string,
  callerId: string,
  fn: (lease: GuardLeaseContext) => Promise<Response>
): Promise<Response> {
  const holderToken = `${callerId}:${crypto.randomUUID()}`;
  let acquired = false;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await supabaseAdmin.rpc("acquire_admin_guard_lock", {
      p_lock_name: lockName,
      p_holder_token: holderToken,
      p_ttl_seconds: LOCK_TTL_SECONDS,
    });
    if (error) {
      return jsonResponse({ success: false, error: "Concurrency guard lock unavailable." }, 503);
    }
    if (data === true) {
      acquired = true;
      break;
    }
    await new Promise((r) => setTimeout(r, 80 * (attempt + 1)));
  }

  if (!acquired) {
    const { data: hold } = await supabaseAdmin
      .from("admin_reconciliation_holds")
      .select("reason")
      .eq("lock_name", lockName)
      .maybeSingle();
    if (hold) {
      return jsonResponse({
        success: false,
        error: "A previous Super Admin mutation had an uncertain outcome and is awaiting reconciliation. Conflicting destructive operations are blocked until reconciled.",
      }, 423);
    }
    return jsonResponse({
      success: false,
      error: "Another administrative privilege or lobby mutation is currently in progress. Please retry.",
    }, 409);
  }

  const leaseController = new AbortController();
  const verifyLease = () => isGuardLockStillOwned(supabaseAdmin, lockName, holderToken);
  const heartbeatTimer = setInterval(async () => {
    try {
      const { data: renewed, error: renewErr } = await supabaseAdmin.rpc("renew_admin_guard_lock", {
        p_lock_name: lockName,
        p_holder_token: holderToken,
        p_ttl_seconds: LOCK_TTL_SECONDS,
      });
      if (renewErr || renewed !== true) {
        leaseController.abort(new Error("LOCK_LEASE_LOST"));
      }
    } catch (_) {
      leaseController.abort(new Error("LOCK_LEASE_LOST"));
    }
  }, LOCK_RENEW_INTERVAL_MS);

  try {
    const stillSuper = await revalidateSuperAdminCaller(supabaseAdmin, callerId);
    if (!stillSuper) {
      return jsonResponse({
        success: false,
        error: "Caller Super Admin privileges are no longer active.",
      }, 403);
    }
    return await fn({ verifyLease, signal: leaseController.signal, holderToken });
  } finally {
    clearInterval(heartbeatTimer);
    try {
      await supabaseAdmin.rpc("release_admin_guard_lock", {
        p_lock_name: lockName,
        p_holder_token: holderToken,
      });
    } catch (_) {}
  }
}

async function fetchLobbiesList(
  supabaseAdmin: any,
  byLobby: Record<string, string[]>,
  usernameById: Record<string, string> = {}
) {
  const { data, error } = await supabaseAdmin
    .from("lobbies")
    .select("id, label, default_title, db_tag, sort_order, created_at, updated_at")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message || "Failed to load lobbies.");
  }

  return (data || []).map((row: any) => {
    const userIds = byLobby[row.id] || [];
    return {
      id: String(row.id),
      label: String(row.label),
      default_title: String(row.default_title || ""),
      db_tag: String(row.db_tag || ""),
      sort_order: Number(row.sort_order) || 0,
      created_at: row.created_at || null,
      updated_at: row.updated_at || null,
      assigned_user_ids: userIds,
      assigned_usernames: userIds.map((uid) => usernameById[uid] || uid),
    };
  });
}

async function buildUsernameMap(supabaseAdmin: any): Promise<Record<string, string>> {
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (error) return {};
  const map: Record<string, string> = {};
  for (const u of data?.users || []) {
    const appMeta = (u.app_metadata || {}) as Record<string, any>;
    const rawEmail = String(u.email || "");
    map[String(u.id)] = String(appMeta.username || (rawEmail ? rawEmail.split("@")[0] : "User"));
  }
  return map;
}

async function replaceUserAssignments(
  supabaseAdmin: any,
  userId: string,
  lobbyIds: string[],
  callerId: string
): Promise<string[]> {
  const cleanIds = Array.from(
    new Set(lobbyIds.map((id) => String(id || "").trim().toLowerCase()).filter((id) => LOBBY_ID_REGEX.test(id)))
  );

  // Verify requested lobby IDs actually exist
  let validIds: string[] = [];
  if (cleanIds.length > 0) {
    const { data: existingLobbies, error: lobbyCheckErr } = await supabaseAdmin
      .from("lobbies")
      .select("id")
      .in("id", cleanIds);
    if (lobbyCheckErr) {
      throw new Error(lobbyCheckErr.message || "Failed to validate lobbies.");
    }
    const existingSet = new Set((existingLobbies || []).map((l: any) => String(l.id)));
    validIds = cleanIds.filter((id) => existingSet.has(id));
  }

  const { error: delErr } = await supabaseAdmin
    .from("lobby_assignments")
    .delete()
    .eq("user_id", userId);
  if (delErr) {
    throw new Error(delErr.message || "Failed to update user lobby assignments.");
  }

  if (validIds.length > 0) {
    const rows = validIds.map((lobbyId) => ({
      lobby_id: lobbyId,
      user_id: userId,
      assigned_by: callerId,
    }));
    const { error: insErr } = await supabaseAdmin.from("lobby_assignments").insert(rows);
    if (insErr) {
      throw new Error(insErr.message || "Failed to assign lobbies to user.");
    }
  }

  return validIds;
}

async function replaceLobbyUsers(
  supabaseAdmin: any,
  lobbyId: string,
  userIds: string[],
  callerId: string
): Promise<string[]> {
  const cleanUserIds = Array.from(
    new Set(userIds.map((id) => String(id || "").trim()).filter((id) => UUID_REGEX.test(id)))
  );

  const { error: delErr } = await supabaseAdmin
    .from("lobby_assignments")
    .delete()
    .eq("lobby_id", lobbyId);
  if (delErr) {
    throw new Error(delErr.message || "Failed to update lobby user assignments.");
  }

  if (cleanUserIds.length > 0) {
    const rows = cleanUserIds.map((uid) => ({
      lobby_id: lobbyId,
      user_id: uid,
      assigned_by: callerId,
    }));
    const { error: insErr } = await supabaseAdmin.from("lobby_assignments").insert(rows);
    if (insErr) {
      throw new Error(insErr.message || "Failed to assign admins to lobby.");
    }
  }

  return cleanUserIds;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ success: false, error: "Method not allowed." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = getServiceKey();
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ success: false, error: "Server configuration incomplete." }, 500);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return jsonResponse({ success: false, error: "Missing Authorization Bearer token." }, 401);
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return jsonResponse({ success: false, error: "Empty access token." }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // Verify live user session with Supabase Auth and enforce immutable app_metadata.role
  const { data: callerData, error: callerErr } = await supabaseAdmin.auth.getUser(token);
  const caller = callerData?.user;
  if (callerErr || !caller) {
    return jsonResponse({ success: false, error: "Invalid or expired session." }, 401);
  }

  const callerRole = String(caller.app_metadata?.role || "");
  if (callerRole !== "SUPER_ADMIN") {
    return jsonResponse({ success: false, error: "Forbidden: Super Admin privileges required." }, 403);
  }

  let body: Record<string, any> = {};
  try {
    body = await req.json();
  } catch (_) {
    return jsonResponse({ success: false, error: "Malformed JSON request body." }, 400);
  }

  const action = String(body.action || "list").toLowerCase();

  try {
    if (action === "reconcile") {
      const rec = await reconcileGuardHoldIfPresent(
        supabaseAdmin,
        "super_admin_mutation",
        caller.id,
        body.confirm_reconciled === true
      );
      if (rec.activeHold) {
        return jsonResponse({ success: false, reconciled: false, error: rec.reason || "Reconciliation pending." }, 423);
      }
      return jsonResponse({ success: true, reconciled: rec.reconciled, audit: rec.audit || null });
    }

    // =========================================================================
    // USER + LOBBY COMBINED LIST
    // =========================================================================
    if (action === "list") {
      const activeHold = await getActiveHoldStatus(supabaseAdmin, "super_admin_mutation");
      const [{ data: listData, error: listErr }, assignMaps] = await Promise.all([
        supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 }),
        fetchAssignmentMaps(supabaseAdmin),
      ]);
      if (listErr) {
        return jsonResponse({ success: false, error: listErr.message }, 400);
      }

      const roleWeight: Record<string, number> = {
        SUPER_ADMIN: 0,
        TOURNAMENT_ADMIN: 1,
        SCOREKEEPER: 2,
      };
      const rawUsers = listData?.users || [];
      const usernameById: Record<string, string> = {};
      rawUsers.forEach((u) => {
        const appMeta = (u.app_metadata || {}) as Record<string, any>;
        const rawEmail = String(u.email || "");
        usernameById[String(u.id)] = String(appMeta.username || (rawEmail ? rawEmail.split("@")[0] : "User"));
      });

      const users = rawUsers
        .map((u) => formatUserRow(u as Record<string, any>, caller.id, assignMaps.byUser))
        .sort((a, b) => {
          const rwA = roleWeight[a.role] ?? 9;
          const rwB = roleWeight[b.role] ?? 9;
          if (rwA !== rwB) return rwA - rwB;
          return a.username.localeCompare(b.username);
        });

      const lobbies = await fetchLobbiesList(supabaseAdmin, assignMaps.byLobby, usernameById);

      return jsonResponse({ success: true, users, lobbies, reconciliation_hold: activeHold });
    }

    // =========================================================================
    // USER CREATE
    // =========================================================================
    if (action === "create") {
      const username = String(body.username || "").trim();
      const password = String(body.password || "");
      const requestedRole = String(body.role || "TOURNAMENT_ADMIN").trim();

      if (!USERNAME_REGEX.test(username)) {
        return jsonResponse({
          success: false,
          error: "Username must be 3-32 characters using only letters, numbers, dots (.), underscores (_), or hyphens (-).",
        }, 400);
      }
      if (password.length < 6 || password.length > 128) {
        return jsonResponse({
          success: false,
          error: "Password must be between 6 and 128 characters.",
        }, 400);
      }
      if (!ALLOWED_ROLES.has(requestedRole)) {
        return jsonResponse({ success: false, error: "Invalid role specified." }, 400);
      }

      const email = toInternalEmail(username);
      const { data: createdData, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        app_metadata: {
          username,
          role: requestedRole,
        },
        user_metadata: {
          display_name: username,
        },
      });

      if (createErr || !createdData?.user) {
        const msg = createErr?.message || "Failed to create user.";
        const status = /already registered|already exists/i.test(msg) ? 409 : 400;
        return jsonResponse({
          success: false,
          error: status === 409 ? `Username "${username}" already exists.` : msg,
        }, status);
      }

      let assignedLobbies: string[] = [];
      if (requestedRole !== "SUPER_ADMIN" && Array.isArray(body.assigned_lobbies)) {
        assignedLobbies = await replaceUserAssignments(
          supabaseAdmin,
          createdData.user.id,
          body.assigned_lobbies,
          caller.id
        );
      }

      return jsonResponse({
        success: true,
        user: formatUserRow(createdData.user as Record<string, any>, caller.id, {
          [createdData.user.id]: assignedLobbies,
        }),
      }, 201);
    }

    // =========================================================================
    // USER UPDATE (USERNAME, PASSWORD, ROLE & ASSIGNED LOBBIES)
    // =========================================================================
    if (action === "update") {
      const userId = String(body.userId || "").trim();
      if (!userId) {
        return jsonResponse({ success: false, error: "Target userId is required." }, 400);
      }

      const { data: existingData, error: fetchErr } = await supabaseAdmin.auth.admin.getUserById(userId);
      const targetUser = existingData?.user;
      if (fetchErr || !targetUser) {
        return jsonResponse({ success: false, error: "Target user not found." }, 404);
      }

      const currentAppMeta = (targetUser.app_metadata || {}) as Record<string, any>;
      const currentUserMeta = (targetUser.user_metadata || {}) as Record<string, any>;
      const existingUsername = String(currentAppMeta.username || targetUser.email?.split("@")[0] || "User");
      const existingRole = ALLOWED_ROLES.has(currentAppMeta.role) ? String(currentAppMeta.role) : "TOURNAMENT_ADMIN";

      const nextUsername = body.username !== undefined ? String(body.username).trim() : existingUsername;
      const nextRole = body.role !== undefined ? String(body.role).trim() : existingRole;
      const nextPassword = body.password !== undefined ? String(body.password) : "";

      if (!USERNAME_REGEX.test(nextUsername)) {
        return jsonResponse({
          success: false,
          error: "Username must be 3-32 characters using only letters, numbers, dots (.), underscores (_), or hyphens (-).",
        }, 400);
      }
      if (!ALLOWED_ROLES.has(nextRole)) {
        return jsonResponse({ success: false, error: "Invalid role specified." }, 400);
      }
      if (userId === caller.id && nextRole !== "SUPER_ADMIN") {
        return jsonResponse({
          success: false,
          error: "You cannot downgrade your own active Super Admin role.",
        }, 400);
      }
      if (nextPassword && (nextPassword.length < 6 || nextPassword.length > 128)) {
        return jsonResponse({
          success: false,
          error: "New password must be between 6 and 128 characters.",
        }, 400);
      }

      const updateAttrs: Record<string, any> = {
        app_metadata: {
          ...currentAppMeta,
          username: nextUsername,
          role: nextRole,
        },
        user_metadata: {
          ...currentUserMeta,
          display_name: nextUsername,
        },
      };

      const nextEmail = toInternalEmail(nextUsername);
      if (nextEmail !== String(targetUser.email || "").toLowerCase()) {
        updateAttrs.email = nextEmail;
        updateAttrs.email_confirm = true;
      }

      if (nextPassword) {
        updateAttrs.password = nextPassword;
      }

      const performUpdate = async (lease?: GuardLeaseContext) => {
        if (existingRole === "SUPER_ADMIN" && nextRole !== "SUPER_ADMIN") {
          const superCount = await countSuperAdmins(supabaseAdmin);
          if (superCount <= 1) {
            return jsonResponse({
              success: false,
              error: "Cannot demote the last remaining Super Admin account.",
            }, 400);
          }
          if (lease && !(await lease.verifyLease())) {
            return jsonResponse({
              success: false,
              error: "Administrative lock lease expired before mutation; please retry.",
            }, 409);
          }
        }

        const isGuardedDemotion = existingRole === "SUPER_ADMIN" && nextRole !== "SUPER_ADMIN";
        const holdToken = lease?.holderToken || "";
        if (isGuardedDemotion) {
          const held = await markUncertainHold(
            supabaseAdmin,
            "super_admin_mutation",
            "update",
            userId,
            "In-flight Super Admin demotion",
            45,
            holdToken
          );
          if (!held) {
            return jsonResponse({
              success: false,
              error: "Unable to record durable write-ahead guard hold; aborting mutation safely.",
            }, 503);
          }
        }

        const adminClient = lease
          ? createLeaseScopedAdminClient(supabaseUrl, serviceKey, lease.signal)
          : supabaseAdmin;

        let updatedData: any = null;
        let updateErr: any = null;
        try {
          const res = await adminClient.auth.admin.updateUserById(userId, updateAttrs);
          updatedData = res.data;
          updateErr = res.error;
        } catch (err: any) {
          if (isGuardedDemotion) {
            await markUncertainHold(supabaseAdmin, "super_admin_mutation", "update", userId, String(err?.message || "External update aborted or failed"), 45, holdToken);
          }
          if (lease?.signal.aborted) {
            return jsonResponse({
              success: false,
              error: "Administrative lock lease was lost during mutation; operation aborted and blocked until reconciled.",
            }, 409);
          }
          if (err?.name === "AbortError" || /EXTERNAL_MUTATION_TIMEOUT/i.test(String(err?.message || err))) {
            return jsonResponse({
              success: false,
              error: "External authentication update timed out before lock expiry; conflicting mutations are blocked until reconciled.",
            }, 504);
          }
          return jsonResponse({ success: false, error: "External authentication service failed; conflicting mutations are blocked until reconciled." }, 502);
        }

        if (updateErr || !updatedData?.user) {
          if (lease?.signal.aborted) {
            if (existingRole === "SUPER_ADMIN" && nextRole !== "SUPER_ADMIN") {
              await markUncertainHold(supabaseAdmin, "super_admin_mutation", "update", userId, "Lease lost during update", 45, holdToken);
            }
            return jsonResponse({
              success: false,
              error: "Administrative lock lease was lost during mutation; operation aborted and blocked until reconciled.",
            }, 409);
          }
          const msg = updateErr?.message || "Failed to update user.";
          if (/AbortError|EXTERNAL_MUTATION_TIMEOUT/i.test(msg)) {
            if (existingRole === "SUPER_ADMIN" && nextRole !== "SUPER_ADMIN") {
              await markUncertainHold(supabaseAdmin, "super_admin_mutation", "update", userId, msg, 45, holdToken);
            }
            return jsonResponse({
              success: false,
              error: "External authentication update timed out before lock expiry; conflicting mutations are blocked until reconciled.",
            }, 504);
          }
          const status = /already registered|already exists|duplicate/i.test(msg) ? 409 : 400;
          if (isGuardedDemotion) {
            await clearHoldCleanFinish(supabaseAdmin, "super_admin_mutation", holdToken);
          }
          return jsonResponse({
            success: false,
            error: status === 409 ? `Username "${nextUsername}" is already in use.` : msg,
          }, status);
        }

        if (isGuardedDemotion) {
          await clearHoldCleanFinish(supabaseAdmin, "super_admin_mutation", holdToken);
        }

        if (nextRole === "SUPER_ADMIN") {
          await replaceUserAssignments(supabaseAdmin, userId, [], caller.id);
        } else if (Array.isArray(body.assigned_lobbies)) {
          await replaceUserAssignments(supabaseAdmin, userId, body.assigned_lobbies, caller.id);
        }

        const assignMaps = await fetchAssignmentMaps(supabaseAdmin);

        return jsonResponse({
          success: true,
          user: formatUserRow(updatedData.user as Record<string, any>, caller.id, assignMaps.byUser),
        });
      };

      if (existingRole === "SUPER_ADMIN" && nextRole !== "SUPER_ADMIN") {
        return await withDistributedGuardLock(supabaseAdmin, "super_admin_mutation", caller.id, (lease) => performUpdate(lease));
      }
      return await performUpdate();
    }

    // =========================================================================
    // USER DELETE
    // =========================================================================
    if (action === "delete") {
      const userId = String(body.userId || "").trim();
      if (!userId) {
        return jsonResponse({ success: false, error: "Target userId is required." }, 400);
      }
      if (userId === caller.id) {
        return jsonResponse({
          success: false,
          error: "You cannot delete your own active Super Admin account.",
        }, 400);
      }

      const { data: targetData, error: targetErr } = await supabaseAdmin.auth.admin.getUserById(userId);
      if (targetErr || !targetData?.user) {
        return jsonResponse({ success: false, error: "Target user not found." }, 404);
      }
      const targetIsSuper = targetData.user.app_metadata?.role === "SUPER_ADMIN";

      const performDelete = async (lease?: GuardLeaseContext) => {
        if (targetIsSuper) {
          const superCount = await countSuperAdmins(supabaseAdmin);
          if (superCount <= 1) {
            return jsonResponse({
              success: false,
              error: "Cannot delete the last remaining Super Admin account.",
            }, 400);
          }
          if (lease && !(await lease.verifyLease())) {
            return jsonResponse({
              success: false,
              error: "Administrative lock lease expired before deletion; please retry.",
            }, 409);
          }
        }
        const holdToken = lease?.holderToken || "";
        if (targetIsSuper) {
          const held = await markUncertainHold(
            supabaseAdmin,
            "super_admin_mutation",
            "delete",
            userId,
            "In-flight Super Admin deletion",
            45,
            holdToken
          );
          if (!held) {
            return jsonResponse({
              success: false,
              error: "Unable to record durable write-ahead guard hold; aborting deletion safely.",
            }, 503);
          }
        }
        const adminClient = lease
          ? createLeaseScopedAdminClient(supabaseUrl, serviceKey, lease.signal)
          : supabaseAdmin;
        let deleteErr: any = null;
        try {
          const res = await adminClient.auth.admin.deleteUser(userId);
          deleteErr = res.error;
        } catch (err: any) {
          if (targetIsSuper) {
            await markUncertainHold(supabaseAdmin, "super_admin_mutation", "delete", userId, String(err?.message || "External delete aborted or failed"), 45, holdToken);
          }
          if (lease?.signal.aborted) {
            return jsonResponse({
              success: false,
              error: "Administrative lock lease was lost during deletion; operation aborted and blocked until reconciled.",
            }, 409);
          }
          if (err?.name === "AbortError" || /EXTERNAL_MUTATION_TIMEOUT/i.test(String(err?.message || err))) {
            return jsonResponse({
              success: false,
              error: "External authentication deletion timed out before lock expiry; conflicting mutations are blocked until reconciled.",
            }, 504);
          }
          return jsonResponse({ success: false, error: "External authentication service failed; conflicting mutations are blocked until reconciled." }, 502);
        }
        if (deleteErr) {
          if (lease?.signal.aborted) {
            if (targetIsSuper) {
              await markUncertainHold(supabaseAdmin, "super_admin_mutation", "delete", userId, "Lease lost during delete", 45, holdToken);
            }
            return jsonResponse({
              success: false,
              error: "Administrative lock lease was lost during deletion; operation aborted and blocked until reconciled.",
            }, 409);
          }
          const msg = deleteErr.message || "Failed to delete user.";
          if (/AbortError|EXTERNAL_MUTATION_TIMEOUT/i.test(msg)) {
            if (targetIsSuper) {
              await markUncertainHold(supabaseAdmin, "super_admin_mutation", "delete", userId, msg, 45, holdToken);
            }
            return jsonResponse({
              success: false,
              error: "External authentication deletion timed out before lock expiry; conflicting mutations are blocked until reconciled.",
            }, 504);
          }
          if (targetIsSuper) {
            await clearHoldCleanFinish(supabaseAdmin, "super_admin_mutation", holdToken);
          }
          return jsonResponse({ success: false, error: msg }, 400);
        }
        if (targetIsSuper) {
          await clearHoldCleanFinish(supabaseAdmin, "super_admin_mutation", holdToken);
        }
        return jsonResponse({ success: true, deletedId: userId });
      };

      if (targetIsSuper) {
        return await withDistributedGuardLock(supabaseAdmin, "super_admin_mutation", caller.id, (lease) => performDelete(lease));
      }
      return await performDelete();
    }

    // =========================================================================
    // LOBBY LIST
    // =========================================================================
    if (action === "lobby_list") {
      const [assignMaps, usernameById] = await Promise.all([
        fetchAssignmentMaps(supabaseAdmin),
        buildUsernameMap(supabaseAdmin),
      ]);
      const lobbies = await fetchLobbiesList(supabaseAdmin, assignMaps.byLobby, usernameById);
      return jsonResponse({ success: true, lobbies });
    }

    // =========================================================================
    // LOBBY CREATE
    // =========================================================================
    if (action === "lobby_create") {
      const label = String(body.label || "").trim().toUpperCase();
      if (label.length < 1 || label.length > 32) {
        return jsonResponse({
          success: false,
          error: "Lobby name must be between 1 and 32 characters.",
        }, 400);
      }

      const { data: existingRows, error: fetchErr } = await supabaseAdmin
        .from("lobbies")
        .select("id, sort_order");
      if (fetchErr) {
        return jsonResponse({ success: false, error: fetchErr.message || "Failed to check lobbies." }, 400);
      }

      const existingIds = new Set((existingRows || []).map((r: any) => String(r.id)));
      const maxSort = (existingRows || []).reduce(
        (acc: number, r: any) => Math.max(acc, Number(r.sort_order) || 0),
        0
      );

      let lobbyId = body.id ? String(body.id).trim().toLowerCase() : "";
      if (lobbyId) {
        if (!LOBBY_ID_REGEX.test(lobbyId)) {
          return jsonResponse({
            success: false,
            error: "Lobby ID must be 2–32 lowercase characters (a-z, 0-9, -, _).",
          }, 400);
        }
        if (existingIds.has(lobbyId)) {
          return jsonResponse({
            success: false,
            error: `Lobby ID "${lobbyId}" already exists.`,
          }, 409);
        }
      } else {
        lobbyId = generateLobbySlug(label, existingIds);
      }

      const nextIndex = existingIds.size + 1;
      const dbTag = String(body.db_tag || `DB-${String(nextIndex).padStart(2, "0")}`)
        .trim()
        .toUpperCase()
        .slice(0, 12);
      const defaultTitle = String(body.default_title || `JACK SPARROW PAID SCRIMS - ${label}`)
        .trim()
        .slice(0, 120);
      const sortOrder = body.sort_order !== undefined && Number.isFinite(Number(body.sort_order))
        ? Math.trunc(Number(body.sort_order))
        : maxSort + 1;

      const { data: insertedRow, error: insErr } = await supabaseAdmin
        .from("lobbies")
        .insert({
          id: lobbyId,
          label,
          default_title: defaultTitle,
          db_tag: dbTag,
          sort_order: sortOrder,
        })
        .select()
        .single();

      if (insErr || !insertedRow) {
        return jsonResponse({ success: false, error: insErr?.message || "Failed to create lobby." }, 400);
      }

      let assignedUserIds: string[] = [];
      if (Array.isArray(body.assigned_user_ids) && body.assigned_user_ids.length > 0) {
        assignedUserIds = await replaceLobbyUsers(
          supabaseAdmin,
          lobbyId,
          body.assigned_user_ids,
          caller.id
        );
      }

      const usernameById = assignedUserIds.length > 0 ? await buildUsernameMap(supabaseAdmin) : {};

      return jsonResponse({
        success: true,
        lobby: {
          ...insertedRow,
          assigned_user_ids: assignedUserIds,
          assigned_usernames: assignedUserIds.map((uid) => usernameById[uid] || uid),
        },
      }, 201);
    }

    // =========================================================================
    // LOBBY UPDATE (RENAME, TAG, TITLE, SORT ORDER, ASSIGNED ADMINS)
    // =========================================================================
    if (action === "lobby_update") {
      const lobbyId = String(body.lobby_id || "").trim().toLowerCase();
      if (!LOBBY_ID_REGEX.test(lobbyId)) {
        return jsonResponse({ success: false, error: "Valid lobby_id is required." }, 400);
      }

      const { data: existingLobby, error: fetchErr } = await supabaseAdmin
        .from("lobbies")
        .select("*")
        .eq("id", lobbyId)
        .maybeSingle();

      if (fetchErr || !existingLobby) {
        return jsonResponse({ success: false, error: "Lobby not found." }, 404);
      }

      const nextLabel = body.label !== undefined
        ? String(body.label).trim().toUpperCase()
        : String(existingLobby.label);
      if (nextLabel.length < 1 || nextLabel.length > 32) {
        return jsonResponse({
          success: false,
          error: "Lobby name must be between 1 and 32 characters.",
        }, 400);
      }

      const nextDbTag = body.db_tag !== undefined
        ? String(body.db_tag).trim().toUpperCase().slice(0, 12)
        : String(existingLobby.db_tag || "");
      const nextDefaultTitle = body.default_title !== undefined
        ? String(body.default_title).trim().slice(0, 120)
        : String(existingLobby.default_title || "");
      const nextSortOrder = body.sort_order !== undefined && Number.isFinite(Number(body.sort_order))
        ? Math.trunc(Number(body.sort_order))
        : Number(existingLobby.sort_order) || 0;

      const { data: updatedRow, error: updErr } = await supabaseAdmin
        .from("lobbies")
        .update({
          label: nextLabel,
          db_tag: nextDbTag,
          default_title: nextDefaultTitle,
          sort_order: nextSortOrder,
          updated_at: new Date().toISOString(),
        })
        .eq("id", lobbyId)
        .select()
        .single();

      if (updErr || !updatedRow) {
        return jsonResponse({ success: false, error: updErr?.message || "Failed to update lobby." }, 400);
      }

      if (Array.isArray(body.assigned_user_ids)) {
        await replaceLobbyUsers(supabaseAdmin, lobbyId, body.assigned_user_ids, caller.id);
      }

      const [assignMaps, usernameById] = await Promise.all([
        fetchAssignmentMaps(supabaseAdmin),
        buildUsernameMap(supabaseAdmin),
      ]);
      const userIds = assignMaps.byLobby[lobbyId] || [];

      return jsonResponse({
        success: true,
        lobby: {
          ...updatedRow,
          assigned_user_ids: userIds,
          assigned_usernames: userIds.map((uid) => usernameById[uid] || uid),
        },
      });
    }

    // =========================================================================
    // LOBBY DELETE
    // =========================================================================
    if (action === "lobby_delete") {
      const lobbyId = String(body.lobby_id || "").trim().toLowerCase();
      if (!LOBBY_ID_REGEX.test(lobbyId)) {
        return jsonResponse({ success: false, error: "Valid lobby_id is required." }, 400);
      }

      return await withDistributedGuardLock(supabaseAdmin, "lobby_delete_mutation", caller.id, async (lease) => {
        const { count, error: countErr } = await supabaseAdmin
          .from("lobbies")
          .select("id", { count: "exact", head: true });

        if (countErr) {
          return jsonResponse({ success: false, error: countErr.message || "Failed to count lobbies." }, 400);
        }
        if ((count ?? 0) <= 1) {
          return jsonResponse({
            success: false,
            error: "Cannot delete the last remaining lobby. At least 1 lobby is required.",
          }, 400);
        }
        if (!(await lease.verifyLease())) {
          return jsonResponse({
            success: false,
            error: "Lobby lock lease expired before deletion; please retry.",
          }, 409);
        }

        const scopedAdmin = createLeaseScopedAdminClient(supabaseUrl, serviceKey, lease.signal);
        const { error: delErr } = await scopedAdmin
          .from("lobbies")
          .delete()
          .eq("id", lobbyId);

        if (delErr) {
          if (lease.signal.aborted) {
            return jsonResponse({
              success: false,
              error: "Lobby lock lease was lost during deletion; please retry.",
            }, 409);
          }
          return jsonResponse({ success: false, error: delErr.message || "Failed to delete lobby." }, 400);
        }

        return jsonResponse({ success: true, deletedLobbyId: lobbyId });
      });
    }

    return jsonResponse({ success: false, error: `Unsupported action: ${action}` }, 400);
  } catch (err: any) {
    return jsonResponse({
      success: false,
      error: err?.message ? String(err.message) : "Unexpected server error.",
    }, 500);
  }
});
