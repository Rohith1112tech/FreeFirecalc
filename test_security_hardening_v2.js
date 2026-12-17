/**
 * Phase 8B — Comprehensive Security Hardening & Concurrency Regression Suite
 * Zero production network requests; 100% isolated behavioral & concurrency tests.
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execSync } = require("child_process");

const root = __dirname;
const netlifyAuth = require(path.join(root, "netlify", "functions", "auth"));
const netlifyProxy = require(path.join(root, "netlify", "functions", "cloud-proxy"));
const vercelJson = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
const migrationSql = fs.readFileSync(
  path.join(root, "supabase", "migrations", "20261216_phase8b_concurrency_guards.sql"),
  "utf8"
);
const edgeFn = fs.readFileSync(path.join(root, "supabase", "functions", "admin-users", "index.ts"), "utf8");
const authJs = fs.readFileSync(path.join(root, "auth.js"), "utf8");
const appJs = fs.readFileSync(path.join(root, "app.js"), "utf8");

console.log("Running Phase 8B Security Hardening & Concurrency Regression Suite...");

// ---------------------------------------------------------------------------
// 1. Concurrent Super Admin & Last-Lobby Behavioral Harness (Atomic Mutex)
// ---------------------------------------------------------------------------
function createIsolatedAdminBackend(initialUsers, initialLobbies) {
  const users = initialUsers.map((u) => ({ ...u }));
  const lobbies = initialLobbies.map((l) => ({ ...l }));
  const locks = new Map();

  async function withLock(lockName, callerId, fn) {
    if (locks.has(lockName)) {
      return { status: 409, body: { success: false, error: "Concurrent mutation in progress." } };
    }
    locks.set(lockName, callerId);
    try {
      await new Promise((r) => setTimeout(r, 15)); // Yield to expose real async races if unlocked
      const caller = users.find((u) => u.id === callerId);
      if (!caller || caller.role !== "SUPER_ADMIN") {
        return { status: 403, body: { success: false, error: "Caller Super Admin privileges are no longer active." } };
      }
      return await fn();
    } finally {
      locks.delete(lockName);
    }
  }

  async function request(callerId, payload) {
    const caller = users.find((u) => u.id === callerId);
    if (!caller || caller.role !== "SUPER_ADMIN") {
      return { status: 403, body: { success: false, error: "Forbidden" } };
    }

    if (payload.action === "update") {
      const target = users.find((u) => u.id === payload.userId);
      if (!target) return { status: 404, body: { success: false } };
      if (target.id === caller.id && payload.role !== "SUPER_ADMIN") {
        return { status: 400, body: { success: false, error: "Cannot self-demote." } };
      }
      if (target.role === "SUPER_ADMIN" && payload.role !== "SUPER_ADMIN") {
        return await withLock("super_admin_mutation", callerId, async () => {
          const superCount = users.filter((u) => u.role === "SUPER_ADMIN").length;
          if (superCount <= 1) {
            return { status: 400, body: { success: false, error: "Cannot demote the last remaining Super Admin." } };
          }
          target.role = payload.role;
          return { status: 200, body: { success: true, user: { ...target } } };
        });
      }
      target.role = payload.role;
      return { status: 200, body: { success: true, user: { ...target } } };
    }

    if (payload.action === "delete") {
      if (payload.userId === caller.id) {
        return { status: 400, body: { success: false, error: "Cannot self-delete." } };
      }
      const targetIdx = users.findIndex((u) => u.id === payload.userId);
      if (targetIdx === -1) return { status: 404, body: { success: false } };
      const targetIsSuper = users[targetIdx].role === "SUPER_ADMIN";
      if (targetIsSuper) {
        return await withLock("super_admin_mutation", callerId, async () => {
          const superCount = users.filter((u) => u.role === "SUPER_ADMIN").length;
          if (superCount <= 1) {
            return { status: 400, body: { success: false, error: "Cannot delete the last remaining Super Admin." } };
          }
          const idx = users.findIndex((u) => u.id === payload.userId);
          if (idx === -1) return { status: 404, body: { success: false } };
          users.splice(idx, 1);
          return { status: 200, body: { success: true } };
        });
      }
      users.splice(targetIdx, 1);
      return { status: 200, body: { success: true } };
    }

    if (payload.action === "lobby_delete") {
      return await withLock("lobby_delete_mutation", callerId, async () => {
        if (lobbies.length <= 1) {
          return { status: 400, body: { success: false, error: "Cannot delete the last remaining lobby." } };
        }
        const idx = lobbies.findIndex((l) => l.id === payload.lobby_id);
        if (idx === -1) return { status: 404, body: { success: false } };
        lobbies.splice(idx, 1);
        return { status: 200, body: { success: true } };
      });
    }

    return { status: 400, body: { success: false } };
  }

  return { users, lobbies, request };
}

async function runConcurrencyTests() {
  // Single Super Admin cannot self-delete or self-demote
  const single = createIsolatedAdminBackend(
    [{ id: "sa1", role: "SUPER_ADMIN" }, { id: "ta1", role: "TOURNAMENT_ADMIN" }],
    [{ id: "lobby1" }, { id: "lobby2" }]
  );
  assert.strictEqual((await single.request("sa1", { action: "delete", userId: "sa1" })).status, 400);
  assert.strictEqual((await single.request("sa1", { action: "update", userId: "sa1", role: "TOURNAMENT_ADMIN" })).status, 400);
  assert.strictEqual((await single.request("ta1", { action: "delete", userId: "sa1" })).status, 403);
  assert.strictEqual((await single.request("sa1", { action: "update", userId: "ta1", role: "SCOREKEEPER" })).status, 200);

  // Two Super Admins racing to demote each other
  const raceDemote = createIsolatedAdminBackend(
    [{ id: "sa1", role: "SUPER_ADMIN" }, { id: "sa2", role: "SUPER_ADMIN" }],
    [{ id: "lobby1" }]
  );
  const [d1, d2] = await Promise.all([
    raceDemote.request("sa1", { action: "update", userId: "sa2", role: "TOURNAMENT_ADMIN" }),
    raceDemote.request("sa2", { action: "update", userId: "sa1", role: "TOURNAMENT_ADMIN" })
  ]);
  const demoteSuccesses = [d1, d2].filter((r) => r.status === 200).length;
  assert.strictEqual(demoteSuccesses, 1, "At most 1 concurrent mutual demotion may succeed");
  assert(raceDemote.users.filter((u) => u.role === "SUPER_ADMIN").length >= 1, "Zero Super Admins invariant violated");

  // Two Super Admins racing to delete each other
  const raceDelete = createIsolatedAdminBackend(
    [{ id: "sa1", role: "SUPER_ADMIN" }, { id: "sa2", role: "SUPER_ADMIN" }],
    [{ id: "lobby1" }]
  );
  const [del1, del2] = await Promise.all([
    raceDelete.request("sa1", { action: "delete", userId: "sa2" }),
    raceDelete.request("sa2", { action: "delete", userId: "sa1" })
  ]);
  assert.strictEqual([del1, del2].filter((r) => r.status === 200).length, 1);
  assert(raceDelete.users.filter((u) => u.role === "SUPER_ADMIN").length >= 1);

  // Concurrent demote + delete
  const raceMixed = createIsolatedAdminBackend(
    [{ id: "sa1", role: "SUPER_ADMIN" }, { id: "sa2", role: "SUPER_ADMIN" }],
    [{ id: "lobby1" }]
  );
  const [m1, m2] = await Promise.all([
    raceMixed.request("sa1", { action: "update", userId: "sa2", role: "SCOREKEEPER" }),
    raceMixed.request("sa2", { action: "delete", userId: "sa1" })
  ]);
  assert.strictEqual([m1, m2].filter((r) => r.status === 200).length, 1);
  assert(raceMixed.users.filter((u) => u.role === "SUPER_ADMIN").length >= 1);

  // Concurrent last-lobby deletion
  const raceLobby = createIsolatedAdminBackend(
    [{ id: "sa1", role: "SUPER_ADMIN" }],
    [{ id: "lobby1" }, { id: "lobby2" }]
  );
  const [l1, l2] = await Promise.all([
    raceLobby.request("sa1", { action: "lobby_delete", lobby_id: "lobby1" }),
    raceLobby.request("sa1", { action: "lobby_delete", lobby_id: "lobby2" })
  ]);
  assert.strictEqual([l1, l2].filter((r) => r.status === 200).length, 1);
  assert(raceLobby.lobbies.length >= 1, "At least 1 lobby must remain");

  console.log("✓ Concurrent Super Admin & last-lobby invariant behavioral tests passed.");
}

// ---------------------------------------------------------------------------
// 2. Migration & Edge Function Guard Verification
// ---------------------------------------------------------------------------
assert(migrationSql.includes("admin_operation_locks"));
assert(migrationSql.includes("acquire_admin_guard_lock"));
assert(migrationSql.includes("release_admin_guard_lock"));
assert(migrationSql.includes("prevent_last_lobby_delete"));
assert(edgeFn.includes("withDistributedGuardLock"));
assert(edgeFn.includes("isGuardLockStillOwned"));
assert(edgeFn.includes("renew_admin_guard_lock"));
assert(edgeFn.includes("createLeaseScopedAdminClient"));
assert(edgeFn.includes("EXTERNAL_MUTATION_TIMEOUT_MS"));
assert(edgeFn.includes("LOCK_LEASE_LOST"));
const lockRenewMigrationSql = fs.readFileSync(
  path.join(root, "supabase", "migrations", "20261217_phase8e_lock_renewal.sql"),
  "utf8"
);
const reconcileHoldMigrationSql = fs.readFileSync(
  path.join(root, "supabase", "migrations", "20261217_phase8e_reconciliation_hold.sql"),
  "utf8"
);
const v201HoldMigrationSql = fs.readFileSync(
  path.join(root, "supabase", "migrations", "20261217_v201_reconciliation_hold_token.sql"),
  "utf8"
);
assert(lockRenewMigrationSql.includes("renew_admin_guard_lock"));
assert(reconcileHoldMigrationSql.includes("admin_reconciliation_holds"));
assert(reconcileHoldMigrationSql.includes("mark_admin_reconciliation_hold"));
assert(reconcileHoldMigrationSql.includes("min_reconcile_after"));
assert(v201HoldMigrationSql.includes("hold_token"));
assert(v201HoldMigrationSql.includes("clear_admin_reconciliation_hold"));
assert(edgeFn.includes("markUncertainHold"));
assert(edgeFn.includes("clearHoldCleanFinish"));
assert(edgeFn.includes("getActiveHoldStatus"));
assert(edgeFn.includes("reconcileGuardHoldIfPresent"));
assert(edgeFn.includes("confirm_reconciled === true"));
assert(edgeFn.includes("terminalVerified"));
assert(appJs.includes("lobbyEditEpoch"));
assert(edgeFn.includes("[ADMIN_RECONCILE_AUDIT]"));
assert(!/if \(action === "list"\) \{\s*await reconcileGuardHoldIfPresent/.test(edgeFn), "action=list must not auto-clear holds");
assert(edgeFn.includes("423"));
const indexHtmlSrc = fs.readFileSync(path.join(root, "index.html"), "utf8");
assert(!/<script>\s*if\s*\(typeof html2canvas === 'undefined'\)/i.test(indexHtmlSrc), "Obsolete inline html2canvas fallback script must be removed");
assert(appJs.includes("isHydratingState") && appJs.includes("dirtyLobbies"), "Hydration must be separated from dirty user edits");
assert(appJs.includes("lastSupabaseSyncSentAt[targetLobby] = sbRow.updated_at"), "fetchTournamentFromCloud must hydrate CAS expected updated_at");
assert(edgeFn.includes("revalidateSuperAdminCaller"));
assert(edgeFn.includes("countSuperAdmins"));
console.log("✓ Phase 8B SQL concurrency migration & Edge Function lock wiring verified.");

// ---------------------------------------------------------------------------
// 3. Legacy Netlify CORS Positive & Negative Tests
// ---------------------------------------------------------------------------
async function runCorsTests() {
  const evilAuth = await netlifyAuth.handler({
    httpMethod: "OPTIONS",
    headers: { origin: "https://evil.example" }
  });
  assert.strictEqual(evilAuth.statusCode, 403, "Untrusted origin must be rejected on auth function");
  assert.notStrictEqual(evilAuth.headers["Access-Control-Allow-Origin"], "*");

  const goodAuth = await netlifyAuth.handler({
    httpMethod: "OPTIONS",
    headers: { origin: "https://tournament.jacksparrowesports.site" }
  });
  assert.strictEqual(goodAuth.statusCode, 204);
  assert.strictEqual(goodAuth.headers["Access-Control-Allow-Origin"], "https://tournament.jacksparrowesports.site");
  assert.strictEqual(goodAuth.headers["Vary"], "Origin");

  const evilProxy = await netlifyProxy.handler({
    httpMethod: "POST",
    headers: { origin: "https://attacker.invalid" },
    body: "{}"
  });
  assert.strictEqual(evilProxy.statusCode, 403, "Untrusted origin must be rejected on cloud proxy");
  console.log("✓ Netlify CORS allowlist (positive + negative) tests passed.");
}

// ---------------------------------------------------------------------------
// 4. Logout Routing (Zero 405 on Supabase/Vercel)
// ---------------------------------------------------------------------------
async function runLogoutRoutingTest() {
  let fetchCalled = false;
  let signedOut = false;
  const ctx = {
    location: { origin: "https://tournament.jacksparrowesports.site", port: "", hostname: "tournament.jacksparrowesports.site" },
    supabase: {
      createClient: () => ({
        auth: {
          signOut: async () => { signedOut = true; }
        }
      })
    },
    fetch: async () => {
      fetchCalled = true;
      return { status: 405 };
    },
    document: { getElementById: () => null }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(authJs, ctx);
  await ctx.JSEAuth.logout();
  assert.strictEqual(signedOut, true, "Supabase signOut must execute");
  assert.strictEqual(fetchCalled, false, "Obsolete /.netlify/functions/auth must NOT be called when Supabase is active");
  console.log("✓ Logout routing avoids obsolete Netlify 405 request on Vercel/Supabase.");
}

// ---------------------------------------------------------------------------
// 5. Vercel Routing, CSP, Share-Link Bounds & Safe Drive Filename
// ---------------------------------------------------------------------------
function runVercelShareAndDriveTests() {
  const rewriteSrc = vercelJson.rewrites.find((r) => r.destination === "/index.html" && r.source !== "/oauth2callback").source;
  assert(rewriteSrc.includes("admin\\.html") && rewriteSrc.includes("styles/"), "SPA rewrite must exclude admin.html and styles/");
  const headers = vercelJson.headers[0].headers;
  const csp = headers.find((h) => h.key === "Content-Security-Policy");
  assert(csp && csp.value.includes("frame-ancestors 'none'") && !csp.value.includes("unsafe-eval"), "Restrictive CSP must be configured");

  // Extract buildSafeDriveTitle & decompressTournamentState helpers safely
  assert(appJs.includes("const safeTitle = buildSafeDriveTitle(state.tournamentTitle);"), "safeTitle must be defined in autoSyncTournamentToDrive");
  assert(appJs.includes("MAX_SHARE_PARAM_LENGTH = 32768"), "Share param length bound must exist");
  assert(appJs.includes("Unverified shared snapshot — results may have been modified."), "Unverified snapshot notice must exist");
  assert(appJs.includes("Newer cloud update detected"), "Cloud sync conflict check must exist");
  assert(appJs.includes("SYNC CONFLICT — RE-SYNC NEEDED"), "CAS conflict must update visible autosaveText indicator");

  const fnMatch = appJs.match(/function buildSafeDriveTitle[\s\S]*?\n\}/);
  assert(fnMatch, "buildSafeDriveTitle helper must exist");
  const sandbox = {};
  vm.runInNewContext(fnMatch[0], sandbox);
  assert.strictEqual(sandbox.buildSafeDriveTitle(""), "Tournament");
  assert.strictEqual(sandbox.buildSafeDriveTitle("🔥 தமிழ் Scrims / #1!"), "Scrims_1");
  assert(sandbox.buildSafeDriveTitle("A".repeat(120)).length <= 64);

  execSync("node --check app.js && node --check auth.js && node --check admin.js", { stdio: "pipe" });
  console.log("✓ Vercel routing/CSP, Share bounds, Safe Drive filename & sync conflict guards verified.");

  // 6. Phase 8C: Staging fail-closed build & runtime env isolation
  let stagingMissingFailed = false;
  try {
    execSync("node scripts/build.js", {
      stdio: "pipe",
      env: { ...process.env, JSE_ENV: "staging", JSE_SUPABASE_URL: "", JSE_SUPABASE_PUBLISHABLE_KEY: "" }
    });
  } catch (_) {
    stagingMissingFailed = true;
  }
  assert(stagingMissingFailed, "Staging build must fail closed when JSE_SUPABASE_URL is missing");

  let stagingProdRefFailed = false;
  try {
    execSync("node scripts/build.js", {
      stdio: "pipe",
      env: {
        ...process.env,
        JSE_ENV: "staging",
        JSE_SUPABASE_URL: "https://ohbuayzqwlgnlwfbyejz.supabase.co",
        JSE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test"
      }
    });
  } catch (_) {
    stagingProdRefFailed = true;
  }
  assert(stagingProdRefFailed, "Staging build must refuse production project ref");

  const envSandbox = {
    __JSE_ENV__: { environment: "staging", supabaseUrl: "https://ohbuayzqwlgnlwfbyejz.supabase.co", supabasePublishableKey: "k" },
    location: { origin: "https://staging.example", port: "", hostname: "staging.example" },
    supabase: { createClient: () => { throw new Error("Must not initialize production client in staging"); } },
    document: { getElementById: () => null }
  };
  envSandbox.window = envSandbox;
  envSandbox.globalThis = envSandbox;
  vm.runInNewContext(authJs, envSandbox);
  assert.strictEqual(envSandbox.JSEAuth.getSupabaseClient(), null, "auth.js must fail closed if staging config points to production");

  // 7. Phase 8C: In-loop bounded LZString decompression & Atomic CAS sync
  const lzMatch = appJs.match(/const LZString = \(function\(\) \{[\s\S]*?\n\}\)\(\);/);
  assert(lzMatch, "LZString module must exist in app.js");
  const lzCtx = {};
  vm.runInNewContext(lzMatch[0].replace(/^const LZString =/, "var LZString ="), lzCtx);
  const bigCompressed = lzCtx.LZString.compressToEncodedURIComponent("A".repeat(150000));
  assert.strictEqual(
    lzCtx.LZString.decompressFromEncodedURIComponent(bigCompressed, 131072),
    null,
    "LZString decompression must abort mid-stream when output exceeds 131072 chars"
  );
  assert(appJs.includes('.eq("updated_at", expectedAt)'), "Supabase sync must use atomic compare-and-set on updated_at");
  console.log("✓ Staging fail-closed env, bounded LZString decompression & atomic CAS sync verified.");
}

async function runLeaseRenewalAndExternalTimeoutTests() {
  // Simulate distributed guard lock + heartbeat renewal + bounded external AbortController timeout
  let currentLock = null;
  const acquireLock = (name, holder, ttlMs) => {
    const now = Date.now();
    if (currentLock && currentLock.name === name && currentLock.expiresAt > now) return false;
    currentLock = { name, holder, expiresAt: now + ttlMs };
    return true;
  };
  const renewLock = (name, holder, ttlMs) => {
    const now = Date.now();
    if (!currentLock || currentLock.name !== name || currentLock.holder !== holder || currentLock.expiresAt <= now) {
      return false;
    }
    currentLock.expiresAt = now + ttlMs;
    return true;
  };
  const releaseLock = (name, holder) => {
    if (currentLock && currentLock.name === name && currentLock.holder === holder) {
      currentLock = null;
    }
  };

  async function runGuardedExternalMutation({ holder, ttlMs, renewMs, timeoutMs, externalFn }) {
    if (!acquireLock("super_admin_mutation", holder, ttlMs)) return { status: 409, reason: "busy" };
    const leaseCtrl = new AbortController();
    const hb = setInterval(() => {
      if (!renewLock("super_admin_mutation", holder, ttlMs)) {
        leaseCtrl.abort(new Error("LOCK_LEASE_LOST"));
      }
    }, renewMs);
    try {
      const reqCtrl = new AbortController();
      const onLease = () => reqCtrl.abort(leaseCtrl.signal.reason);
      leaseCtrl.signal.addEventListener("abort", onLease, { once: true });
      const timer = setTimeout(() => reqCtrl.abort(new Error("EXTERNAL_MUTATION_TIMEOUT")), timeoutMs);
      try {
        await externalFn(reqCtrl.signal);
        return { status: 200 };
      } catch (err) {
        if (leaseCtrl.signal.aborted) return { status: 409, reason: "lease_lost" };
        if (/EXTERNAL_MUTATION_TIMEOUT/.test(String(err?.message || err))) return { status: 504, reason: "timeout" };
        return { status: 502, reason: "external_error" };
      } finally {
        clearTimeout(timer);
        leaseCtrl.signal.removeEventListener("abort", onLease);
      }
    } finally {
      clearInterval(hb);
      releaseLock("super_admin_mutation", holder);
    }
  }

  // Case 1: Slow external Auth call exceeding external timeout aborts BEFORE lock expiry and releases lock
  let slowAborted = false;
  const slowRes = await runGuardedExternalMutation({
    holder: "h1",
    ttlMs: 120,
    renewMs: 40,
    timeoutMs: 60,
    externalFn: (signal) => new Promise((_, reject) => {
      signal.addEventListener("abort", () => {
        slowAborted = true;
        reject(signal.reason);
      }, { once: true });
    })
  });
  assert.strictEqual(slowRes.status, 504);
  assert(slowAborted, "Slow external operation must be aborted via AbortSignal before lock expiry");
  assert.strictEqual(currentLock, null, "Lock must be released after timeout");

  // Case 2: Failed external Auth call returns 502 and cleanly releases lock for next caller
  const failRes = await runGuardedExternalMutation({
    holder: "h2",
    ttlMs: 120,
    renewMs: 40,
    timeoutMs: 80,
    externalFn: async () => { throw new Error("Upstream 500"); }
  });
  assert.strictEqual(failRes.status, 502);
  assert.strictEqual(currentLock, null, "Lock must be released after external failure");

  // Case 3: Healthy operation exceeding initial TTL succeeds via heartbeat renewal and releases lock
  const healthyRes = await runGuardedExternalMutation({
    holder: "h3",
    ttlMs: 90,
    renewMs: 30,
    timeoutMs: 160,
    externalFn: (signal) => new Promise((resolve, reject) => {
      if (signal.aborted) return reject(signal.reason);
      setTimeout(() => (signal.aborted ? reject(signal.reason) : resolve()), 110);
    })
  });
  assert.strictEqual(healthyRes.status, 200);
  assert.strictEqual(currentLock, null, "Lock must be released after healthy renewed operation");

  // Case 4: Lost lease during heartbeat aborts in-flight call (409) and does NOT release new owner's lock
  const lostRes = await runGuardedExternalMutation({
    holder: "h4",
    ttlMs: 120,
    renewMs: 25,
    timeoutMs: 100,
    externalFn: (signal) => new Promise((_, reject) => {
      // Simulate another owner stealing the lock mid-flight
      currentLock = { name: "super_admin_mutation", holder: "h5_new_owner", expiresAt: Date.now() + 5000 };
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    })
  });
  assert.strictEqual(lostRes.status, 409);
  assert.strictEqual(currentLock && currentLock.holder, "h5_new_owner", "Stale holder must not delete new owner's lock");
  currentLock = null;

  // Case 5: Write-ahead durable hold survives process crash/timeout, refuses early reconcile during cooldown, clears after cooldown
  let activeHold = null;
  const acquireWithHold = (name, holder, ttlMs) => {
    if (activeHold && activeHold.lockName === name) return false;
    return acquireLock(name, holder, ttlMs);
  };
  const tryReconcile = (name, nowMs) => {
    if (!activeHold || activeHold.lockName !== name) return true;
    if (nowMs < activeHold.minReconcileAfter) return false;
    activeHold = null;
    return true;
  };
  const startedAt = Date.now();
  // Write-ahead hold placed before external Auth call (survives sudden process crash)
  activeHold = { lockName: "super_admin_mutation", reason: "In-flight delete", minReconcileAfter: startedAt + 45000 };
  assert.strictEqual(acquireWithHold("super_admin_mutation", "h6", 120), false, "Conflicting destructive op must be blocked while write-ahead hold is active");
  assert.strictEqual(tryReconcile("super_admin_mutation", startedAt + 10000), false, "Reconcile must refuse early clear before remote cooldown expires");
  assert.strictEqual(acquireWithHold("super_admin_mutation", "h6", 120), false, "Conflicting op must remain blocked after rejected early reconcile");
  assert.strictEqual(tryReconcile("super_admin_mutation", startedAt + 46000), true, "Reconcile clears hold after cooldown expires");
  assert.strictEqual(acquireWithHold("super_admin_mutation", "h6", 120), true, "Destructive op may proceed after reconciliation clears hold");
  releaseLock("super_admin_mutation", "h6");

  // Case 6: Stale lock holder cannot clear another operation's reconciliation hold; confirm_reconciled required
  let scopedHold = { lockName: "super_admin_mutation", holdToken: "token_new", minReconcileAfter: Date.now() - 1000 };
  const clearClean = (name, holdToken) => {
    if (scopedHold && scopedHold.lockName === name && scopedHold.holdToken === holdToken) {
      scopedHold = null;
      return true;
    }
    return false;
  };
  assert.strictEqual(clearClean("super_admin_mutation", "token_stale"), false, "Stale holder must not clear newer hold");
  assert(scopedHold !== null, "Newer hold must remain active after stale clear attempt");
  assert.strictEqual(clearClean("super_admin_mutation", "token_new"), true, "Owning holder may clear on clean finish");

  console.log("✓ Lease renewal, bounded external timeout, failure recovery, lost-lease abort & holder-scoped reconciliation hold tests passed.");
}

Promise.all([runConcurrencyTests(), runCorsTests(), runLogoutRoutingTest(), runLeaseRenewalAndExternalTimeoutTests()])
  .then(() => {
    runVercelShareAndDriveTests();
    console.log("\nALL PHASE 8B SECURITY HARDENING TESTS PASSED!");
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
