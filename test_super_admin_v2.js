/**
 * Phase 7 — Super Admin Control Center & Phase 6 Isolated Verification Suite
 * Zero production network requests; 100% mocked auth & Edge Function fixtures.
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = __dirname;
const adminHtml = fs.readFileSync(path.join(root, "admin.html"), "utf8");
const adminJs = fs.readFileSync(path.join(root, "admin.js"), "utf8");
const adminCss = fs.readFileSync(path.join(root, "styles", "admin.css"), "utf8");
const edgeFn = fs.readFileSync(path.join(root, "supabase", "functions", "admin-users", "index.ts"), "utf8");
const appJs = fs.readFileSync(path.join(root, "app.js"), "utf8");

console.log("Running Phase 7 Super Admin Control Center & Phase 6 Isolated Tests...");

// 1. Syntax & Static Design Contract
execSync("node --check admin.js", { stdio: "pipe" });
assert(!adminHtml.includes("ambient-glow") && !adminHtml.includes("cyber-grid-overlay"), "Legacy glows/grid must be removed from admin.html");
assert(!/[\u{1F300}-\u{1FAFF}]/u.test(adminHtml), "admin.html must not contain emoji controls");
assert(!/[\u{1F300}-\u{1FAFF}]/u.test(adminJs), "admin.js must not contain emoji controls");
assert(!/@keyframes/i.test(adminCss), "styles/admin.css must not contain @keyframes");
assert(!/backdrop-filter/i.test(adminCss), "styles/admin.css must not contain backdrop-filter");
assert(!/linear-gradient/i.test(adminCss), "styles/admin.css must not contain gradients");

[
  "admin-loading-state",
  "admin-denied-state",
  "admin-workspace",
  "admin-sidebar",
  "nav-admin-users",
  "nav-admin-lobbies",
  "nav-admin-roles",
  "admin-overview-grid",
  "stat-total-users",
  "stat-super-admins",
  "stat-tournament-admins",
  "stat-scorekeepers",
  "stat-total-lobbies",
  "tab-admin-users",
  "tab-admin-lobbies",
  "tab-admin-roles",
  "admin-role-filter",
  "admin-panel-roles",
  "admin-create-form",
  "admin-users-tbody",
  "admin-lobby-create-form",
  "admin-lobbies-tbody",
  "admin-edit-modal-backdrop",
  "admin-delete-modal-backdrop",
  "admin-lobby-edit-modal-backdrop",
  "admin-lobby-delete-modal-backdrop"
].forEach((id) => {
  assert(adminHtml.includes(`id="${id}"`), `admin.html missing required id="${id}"`);
});
console.log("✓ Static Luxury Minimal SaaS design & DOM contract verified.");

// 2. Privilege Protection Audit (Edge Function)
assert(edgeFn.includes('callerRole !== "SUPER_ADMIN"'), "Edge Function must enforce immutable SUPER_ADMIN role");
assert(edgeFn.includes("You cannot downgrade your own active Super Admin role"), "Edge Function must block self-demotion");
assert(edgeFn.includes("You cannot delete your own active Super Admin account"), "Edge Function must block self-deletion");
assert(edgeFn.includes("Cannot delete the last remaining lobby"), "Edge Function must protect last remaining lobby");
console.log("✓ Privilege protection guards verified in admin-users Edge Function.");

// 3. Isolated Mocked Runtime Verification of admin.js
function createMockAdminDom() {
  const byId = {};
  const docListeners = {};

  function makeNode(tag, id = "") {
    const listeners = {};
    const attrs = {};
    const node = {
      id,
      tagName: tag.toUpperCase(),
      value: "",
      textContent: "",
      disabled: false,
      checked: false,
      style: {},
      children: [],
      className: "",
      classList: {
        _set: new Set(),
        add(...c) { c.forEach((x) => this._set.add(x)); },
        remove(...c) { c.forEach((x) => this._set.delete(x)); },
        toggle(c, f) { if (f === undefined) { this._set.has(c) ? this._set.delete(c) : this._set.add(c); } else if (f) this._set.add(c); else this._set.delete(c); },
        contains(c) { return this._set.has(c); }
      },
      set innerHTML(val) {
        this._innerHTML = val;
        if (val === "") this.children = [];
      },
      get innerHTML() { return this._innerHTML || ""; },
      appendChild(child) {
        this.children.push(child);
        return child;
      },
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
      addEventListener(ev, fn) {
        listeners[ev] = listeners[ev] || [];
        listeners[ev].push(fn);
      },
      dispatch(ev, arg = {}) {
        (listeners[ev] || []).forEach((fn) => fn({ preventDefault() {}, target: node, ...arg }));
      },
      focus() {},
      select() {},
      closest() { return null; },
      querySelector(sel) {
        if (sel === "span") return this.children.find((c) => c.tagName === "SPAN") || makeNode("span");
        return null;
      },
      querySelectorAll(sel) {
        if (sel === "[data-icon]") return [];
        if (sel.includes('type="checkbox"')) {
          const boxes = [];
          const walk = (n) => {
            if (n.type === "checkbox" && n.checked && !n.disabled) boxes.push(n);
            (n.children || []).forEach(walk);
          };
          walk(this);
          return boxes;
        }
        return [];
      }
    };
    if (id) byId[id] = node;
    return node;
  }

  const allIds = adminHtml.match(/id="([^"]+)"/g).map((m) => m.slice(4, -1));
  allIds.forEach((id) => makeNode("div", id));
  byId["admin-new-role"].value = "TOURNAMENT_ADMIN";
  byId["admin-role-filter"].value = "ALL";
  byId["admin-loading-state"].style.display = "flex";
  byId["admin-denied-state"].style.display = "none";
  byId["admin-workspace"].style.display = "none";

  const doc = {
    documentElement: { removeAttribute() {}, setAttribute() {} },
    activeElement: null,
    getElementById: (id) => byId[id] || makeNode("div", id),
    createElement: (tag) => makeNode(tag),
    querySelectorAll: () => [],
    addEventListener: (ev, fn) => {
      docListeners[ev] = docListeners[ev] || [];
      docListeners[ev].push(fn);
    },
    triggerDomReady: async () => {
      for (const fn of (docListeners.DOMContentLoaded || [])) {
        await fn();
      }
    }
  };

  return { byId, doc };
}

async function runMockedAdminFlows() {
  const apiCalls = [];
  const mockUsers = [
    { id: "u1", username: "MockSuper", role: "SUPER_ADMIN", is_self: true, assigned_lobbies: ["*"] },
    { id: "u2", username: "MockAdmin1", role: "TOURNAMENT_ADMIN", is_self: false, assigned_lobbies: ["lobby1"] },
    { id: "u3", username: "MockScore1", role: "SCOREKEEPER", is_self: false, assigned_lobbies: ["lobby2"] }
  ];
  const mockLobbies = [
    { id: "lobby1", label: "LOBBY 1", db_tag: "DB-01", sort_order: 1, default_title: "SCRIMS 1", assigned_user_ids: ["u2"], assigned_usernames: ["MockAdmin1"] },
    { id: "lobby2", label: "LOBBY 2", db_tag: "DB-02", sort_order: 2, default_title: "SCRIMS 2", assigned_user_ids: ["u3"], assigned_usernames: ["MockScore1"] }
  ];

  // Case A: Non-Super-Admin denied (fail-closed)
  const deniedEnv = createMockAdminDom();
  vm.runInNewContext(adminJs, {
    document: deniedEnv.doc,
    window: { location: { href: "admin.html" } },
    localStorage: { getItem: () => null },
    setTimeout,
    clearTimeout,
    JSEIcons: { createSvg: () => deniedEnv.doc.createElement("svg") },
    JSEAuth: {
      checkSession: async () => ({ username: "MockAdmin1", role: "TOURNAMENT_ADMIN" }),
      hasPermission: () => false,
      bindPasswordToggle() {},
      resetPasswordToggle() {},
      bindEnterNavigation() {},
      logout: async () => {}
    }
  });
  await deniedEnv.doc.triggerDomReady();
  assert.strictEqual(deniedEnv.byId["admin-denied-state"].style.display, "block");
  assert.strictEqual(deniedEnv.byId["admin-workspace"].style.display, "none");

  // Case B: Super Admin authorized flow
  const okEnv = createMockAdminDom();
  vm.runInNewContext(adminJs, {
    document: okEnv.doc,
    window: { location: { href: "admin.html" } },
    localStorage: { getItem: () => null },
    setTimeout,
    clearTimeout,
    JSEIcons: { createSvg: () => okEnv.doc.createElement("svg") },
    JSEAuth: {
      checkSession: async () => ({ username: "MockSuper", role: "SUPER_ADMIN" }),
      hasPermission: (p) => p === "MANAGE_CREDENTIALS",
      bindPasswordToggle() {},
      resetPasswordToggle() {},
      bindEnterNavigation() {},
      logout: async () => {},
      adminManageUsers: async (payload) => {
        apiCalls.push(payload);
        if (payload.action === "list") return { success: true, users: mockUsers, lobbies: mockLobbies };
        if (payload.action === "create") {
          const created = { id: "u4", username: payload.username, role: payload.role, is_self: false, assigned_lobbies: payload.assigned_lobbies || [] };
          mockUsers.push(created);
          return { success: true, user: created };
        }
        return { success: true };
      }
    }
  });
  await okEnv.doc.triggerDomReady();
  assert.strictEqual(okEnv.byId["admin-workspace"].style.display, "flex");
  assert.strictEqual(okEnv.byId["stat-total-users"].textContent, "3");
  assert.strictEqual(okEnv.byId["stat-super-admins"].textContent, "1");
  assert.strictEqual(okEnv.byId["stat-tournament-admins"].textContent, "1");
  assert.strictEqual(okEnv.byId["stat-scorekeepers"].textContent, "1");
  assert.strictEqual(okEnv.byId["stat-total-lobbies"].textContent, "2");

  // Role filter test
  okEnv.byId["admin-role-filter"].value = "SCOREKEEPER";
  okEnv.byId["admin-role-filter"].dispatch("change");
  assert.strictEqual(okEnv.byId["admin-users-count"].textContent, "1");

  // Tab switching test (Lobbies & Roles)
  okEnv.byId["tab-admin-lobbies"].dispatch("click");
  assert.strictEqual(okEnv.byId["admin-panel-lobbies"].style.display, "grid");
  assert.strictEqual(okEnv.byId["admin-section-title"].textContent, "Lobbies & Access");
  okEnv.byId["nav-admin-roles"].dispatch("click");
  assert.strictEqual(okEnv.byId["admin-panel-roles"].style.display, "block");
  assert.strictEqual(okEnv.byId["admin-section-title"].textContent, "Roles & Permissions");

  // Create user clears password input after submission
  okEnv.byId["admin-new-username"].value = "MockCreated";
  okEnv.byId["admin-new-password"].value = "TempFixturePass99";
  okEnv.byId["admin-new-role"].value = "TOURNAMENT_ADMIN";
  await okEnv.byId["admin-create-form"].dispatch("submit");
  await new Promise((r) => setTimeout(r, 20));
  assert.strictEqual(okEnv.byId["admin-new-password"].value, "", "Plaintext password must be cleared after submission");
  assert(apiCalls.some((c) => c.action === "create" && c.username === "MockCreated"));
  console.log("✓ Mocked Super Admin fail-closed, KPI overview, role filter, tabs, and password-clear verified.");
}

// 4. Phase 6 Outstanding Verification (Isolated Fixtures)
function runPhase6IsolatedVerification() {
  assert(appJs.includes("nexis_819") && appJs.includes("nexisSlotCenters"), "Legacy Nexis poster layout must remain intact");
  assert(appJs.includes("navigator.clipboard.write") && appJs.includes("ClipboardItem"), "Clipboard image copy implementation must exist");
  assert(appJs.includes("toDataURL(\"image/png\")") || appJs.includes("image/jpeg") || appJs.includes("download-results"), "PNG/JPG export paths must exist");
  assert(appJs.includes("PROVISIONAL") || appJs.includes("completedMatches"), "Incomplete vs finalized status distinction must exist");
  console.log("✓ Phase 6 isolated checks (Nexis preservation, clipboard API, export formats, provisional state) verified.");
}

runMockedAdminFlows()
  .then(() => {
    runPhase6IsolatedVerification();
    console.log("\nALL PHASE 7 SUPER ADMIN CONTROL CENTER TESTS PASSED!");
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
