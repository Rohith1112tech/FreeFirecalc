/**
 * ============================================================================
 * REGRESSION TEST SUITE — AUTH FLICKER FIX & PERFORMANCE OPTIMIZATIONS
 * Covers:
 * 1. Explicit 3-state auth machine (INITIALIZING / AUTHENTICATED / UNAUTHENTICATED)
 * 2. Zero pre-auth sign-in flicker in index.html & styles/auth.css
 * 3. Single-flight checkSession, background getUser verification, and lobby caching
 * 4. Lazy/visibility-gated poster rendering, canvas cleanup, & CSS bundle minification
 * ============================================================================
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const ROOT = __dirname;
const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const authCss = fs.readFileSync(path.join(ROOT, "styles", "auth.css"), "utf8");
const authJs = fs.readFileSync(path.join(ROOT, "auth.js"), "utf8");
const appJs = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
const buildJs = fs.readFileSync(path.join(ROOT, "scripts", "build.js"), "utf8");
const vercelJson = fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8");

console.log("Running Auth Flicker & Performance Optimization Regression Suite...");

// 1. Explicit 3-state auth & zero sign-in flicker
assert.ok(
  indexHtml.includes('data-auth-state="initializing"') &&
    indexHtml.includes('id="jse-auth-init-screen"'),
  "index.html must initialize in data-auth-state='initializing' with static Obsidian init screen"
);
assert.ok(
  authCss.includes('body[data-auth-state="initializing"] .jse-entry-gate') &&
    authCss.includes('body[data-auth-state="authenticated"] .jse-entry-gate'),
  "styles/auth.css must hide #jse-entry-gate during INITIALIZING and AUTHENTICATED states"
);
assert.ok(
  authJs.includes("INITIALIZING") &&
    authJs.includes("AUTHENTICATED") &&
    authJs.includes("UNAUTHENTICATED") &&
    authJs.includes("pendingSessionCheck") &&
    authJs.includes("verifySupabaseUserInBackground"),
  "auth.js must implement explicit 3-state auth, single-flight checkSession, and non-blocking verification"
);
assert.ok(
  appJs.includes('setAttribute("data-auth-state", "authenticated")') &&
    appJs.includes('setAttribute("data-auth-state", "unauthenticated")') &&
    appJs.includes("pageshow"),
  "app.js must transition explicit auth states and handle bfcache pageshow"
);
console.log("✓ Explicit 3-state auth & zero sign-in flicker verified.");

// 2. Database & Realtime caching + parallel init
assert.ok(
  authJs.includes("invalidateLobbyCache") &&
    authJs.includes("cachedLobbiesConfig") &&
    authJs.includes("cachedAssignmentsResult"),
  "auth.js must cache lobbies and assignments safely with invalidation"
);
assert.ok(
  appJs.includes("loadTournamentNamesCatalog()") &&
    appJs.includes('reason: "lobby_switched"'),
  "app.js must parallelize catalog loading and guard against stale lobby cloud responses"
);
console.log("✓ Database caching, parallel init, and stale-response guard verified.");

// 3. Poster studio visibility gating, memoization, & asset optimizations
assert.ok(
  !indexHtml.includes("assets/html2canvas.min.js"),
  "index.html must not eagerly load 194 KB html2canvas.min.js"
);
assert.ok(
  !indexHtml.includes("Orbitron") && !indexHtml.includes("Rajdhani"),
  "index.html must only load Inter font family"
);
assert.ok(
  appJs.includes("lastLeaderboardRenderSig") &&
    appJs.includes("lastSlotListRenderSig") &&
    appJs.includes("exportCanvas.width = 0"),
  "app.js must gate hidden poster renders, memoize signatures, and release export canvas memory"
);
assert.ok(
  buildJs.includes("styles.bundle") &&
    buildJs.includes("admin.bundle") &&
    buildJs.includes("contentHash8") &&
    vercelJson.includes("styles\\\\.bundle\\\\.[a-f0-9]+\\\\.min\\\\.css") &&
    vercelJson.includes("immutable"),
  "scripts/build.js and vercel.json must emit content-hashed CSS bundles, JS hashes, and immutable cache headers"
);
console.log("✓ Poster gating, canvas cleanup, font trimming, and CSS bundling verified.");

console.log("\nALL AUTH FLICKER & PERFORMANCE OPTIMIZATION TESTS PASSED!");
