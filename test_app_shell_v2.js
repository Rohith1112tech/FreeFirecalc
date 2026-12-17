/**
 * Phase 3 — Luxury Minimal SaaS Application Shell, Sidebar & Header Regression Tests
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
const layoutCss = fs.readFileSync(path.join(root, "styles", "layout.css"), "utf8");
const appJs = fs.readFileSync(path.join(root, "app.js"), "utf8");
const icons = require(path.join(root, "assets", "icons.js"));

console.log("Running Phase 3 Luxury Minimal SaaS Application Shell Tests...");

// 1. Legacy header banner & theme toggle removed
assert(!indexHtml.includes('id="header-banner-img"'), "Legacy #header-banner-img must be removed from index.html");
assert(!indexHtml.includes('id="btn-toggle-ui-theme"'), "Legacy #btn-toggle-ui-theme must be removed from index.html");
assert(!indexHtml.includes("tournament-nav-tabs"), "Duplicate .tournament-nav-tabs bar must be removed");
console.log("✓ Legacy header banner, theme toggle, and duplicate nav bar removed.");

// 2. Sidebar, Header, Lobby Selector, Action Menu, and Read-Only Alert present
const requiredIds = [
  "app-shell",
  "app-sidebar",
  "jse-sidebar-backdrop",
  "btn-sidebar-collapse",
  "lobby-selector-bar",
  "lobby-tabs-group",
  "btn-lobby-1",
  "btn-lobby-2",
  "btn-lobby-3",
  "nav-btn-setup",
  "tab-btn-matches",
  "match-progress-badge",
  "tab-btn-slot-list",
  "tab-btn-leaderboard",
  "tab-btn-matrix",
  "btn-open-admin-panel",
  "btn-gate-logout",
  "app-top-header",
  "btn-mobile-menu",
  "topbar-page-title",
  "topbar-tournament-name",
  "lobby-active-sync-badge",
  "lobby-active-badge-text",
  "topbar-sync-status",
  "topbar-sync-status-text",
  "btn-tourney-actions",
  "tourney-actions-dropdown",
  "btn-lobby-cloud-pull",
  "btn-back-setup",
  "btn-reset-tournament",
  "lobby-readonly-banner",
  "lobby-readonly-banner-text",
  "btn-goto-assigned-lobby"
];
requiredIds.forEach((id) => {
  assert(indexHtml.includes(`id="${id}"`), `Required shell DOM id="${id}" missing from index.html`);
});
console.log("✓ All 34 application shell DOM IDs verified.");

// 3. styles/layout.css architecture & strict visual restrictions
assert(layoutCss.includes("--jse-sidebar-bg: #151619"), "Sidebar surface #151619 must be defined");
assert(layoutCss.includes("--jse-sidebar-width: 252px"), "Expanded sidebar width must be defined");
assert(layoutCss.includes("--jse-sidebar-collapsed-width: 68px"), "Collapsed sidebar width must be defined");
assert(layoutCss.includes("--jse-header-height: 64px"), "Top header height must be defined");
assert(layoutCss.includes("@media (max-width: 1024px)"), "Tablet/mobile drawer breakpoint must be defined");
assert(!/@keyframes/i.test(layoutCss), "styles/layout.css must not contain @keyframes animations");
assert(!/backdrop-filter/i.test(layoutCss), "styles/layout.css must not use glassmorphism backdrop-filter");
console.log("✓ styles/layout.css dimensions, breakpoints, and static rules verified.");

// 4. app.js shell wiring & icons
assert(appJs.includes("initShellControls"), "initShellControls must exist in app.js");
assert(appJs.includes("updateTopbarSyncStatus"), "updateTopbarSyncStatus must exist in app.js");
assert(appJs.includes("updateShellNavActiveState"), "updateShellNavActiveState must exist in app.js");
assert(appJs.includes("updateShellAccountUI"), "updateShellAccountUI must exist in app.js");
assert(appJs.includes("closeMobileDrawer"), "closeMobileDrawer must exist in app.js");
assert(icons.ICON_NAMES.includes("chevron-left"), "JSEIcons must include chevron-left");
assert(icons.ICON_NAMES.includes("more-vertical"), "JSEIcons must include more-vertical");
assert(!indexHtml.includes('class="tournament-top-bar"'), "Legacy horizontal tournament summary banner must be removed");
assert(!indexHtml.includes("LIVE TOURNAMENT"), "LIVE TOURNAMENT pill must be removed");
assert(indexHtml.includes('id="topbar-sync-status"'), "Main topbar sync pill must be preserved");
assert(!indexHtml.includes("tourney-nav-btn"), "Legacy slanted .tourney-nav-btn class must be removed from sidebar items");
assert(!indexHtml.includes('class="jse-nav-badge match-progress-badge"'), "Legacy .match-progress-badge class must be removed from #match-progress-badge");
console.log("✓ app.js shell wiring, banner removal, and JSEIcons shell icons verified.");

console.log("\nALL PHASE 3 APPLICATION SHELL TESTS PASSED!");
