/**
 * Phase 2 — Luxury Minimal SaaS Authentication UI Regression Tests
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
const styleCss = fs.readFileSync(path.join(root, "style.css"), "utf8");
const authCss = fs.readFileSync(path.join(root, "styles", "auth.css"), "utf8");
const appJs = fs.readFileSync(path.join(root, "app.js"), "utf8");
const icons = require(path.join(root, "assets", "icons.js"));

console.log("Running Phase 2 Luxury Minimal SaaS Auth UI Regression Tests...");

// 1. Old welcome splash & 50-span Uiverse circular login removed
assert(!indexHtml.includes("jse-welcome-stage"), "Old welcome splash must be removed from index.html");
assert(!indexHtml.includes("btn-welcome-skip"), "Old welcome skip button must be removed from index.html");
assert(!indexHtml.includes("jse-uiverse-ring"), "Old Uiverse circular ring must be removed from index.html");
assert(!indexHtml.includes('--i:49'), "All 50 spinning ring spans must be removed from index.html");
assert(!styleCss.includes(".jse-welcome-stage"), "Old welcome splash CSS must be removed from style.css");
assert(!styleCss.includes(".jse-uiverse-ring"), "Old Uiverse ring CSS must be removed from style.css");
assert(!appJs.includes("showWelcomeStage"), "showWelcomeStage must be removed from app.js");
assert(!appJs.includes("transitionWelcomeToLogin"), "transitionWelcomeToLogin must be removed from app.js");
console.log("✓ Legacy welcome splash & 50-ring circular login completely removed.");

// 2. New Luxury Minimal SaaS split-screen markup & copy present
assert(indexHtml.includes('href="styles/auth.css?v=1"'), "index.html must link styles/auth.css");
assert(indexHtml.includes("jse-auth-shell"), "Split-screen shell must be present");
assert(indexHtml.includes("jse-auth-brand-panel"), "Left branding panel must be present");
assert(indexHtml.includes("jse-auth-form-panel"), "Right authentication panel must be present");
assert(indexHtml.includes("THE COMPETITIVE EDGE"), "Eyebrow label must be present");
assert(indexHtml.includes("Every match."), "Headline must be present");
assert(indexHtml.includes("Welcome back."), "Form heading must be present");
assert(indexHtml.includes("Sign in to your tournament workspace."), "Form subtitle must be present");
assert(indexHtml.includes("Authorized personnel only"), "Authorized personnel notice must be present");
assert(indexHtml.includes("Jack Sparrow Points Maker"), "Version footer must be present");
console.log("✓ Luxury Minimal SaaS split-screen structure and copy verified.");

// 3. Required DOM contracts, auth bindings & duplicate-submit guard preserved
const requiredIds = [
  "jse-entry-gate",
  "jse-login-stage",
  "gate-login-form",
  "gate-login-username",
  "gate-login-password",
  "btn-toggle-gate-password",
  "gate-login-error",
  "btn-gate-login-submit"
];
requiredIds.forEach((id) => {
  assert(indexHtml.includes(`id="${id}"`), `Required auth DOM id="${id}" missing from index.html`);
});
assert(appJs.includes("JSEAuth.checkSession"), "Session restoration checkSession must remain bound");
assert(appJs.includes("JSEAuth.bindPasswordToggle"), "Password toggle binding must remain bound");
assert(appJs.includes("JSEAuth.bindEnterNavigation"), "Enter navigation binding must remain bound");
assert(appJs.includes("isGateLoginSubmitting"), "Duplicate login submit guard must be present");
assert(appJs.includes("showLoginStage();"), "Unauthenticated entry must go straight to login stage");
console.log("✓ Auth DOM contracts, bindings, and duplicate-submit guard verified.");

// 4. styles/auth.css palette, responsive breakpoints, and zero animations/glows
assert(authCss.includes("body.auth-gate-locked .app-container"), "Dashboard pre-auth lock rule must exist");
assert(authCss.includes("grid-template-columns: 48% 52%"), "Desktop 48/52 split-screen grid must exist");
assert(authCss.includes("#17181b"), "Left branding panel #17181B must be used");
assert(authCss.includes("@media (max-width: 900px)"), "Tablet/mobile single-column breakpoint must exist");
assert(!/@keyframes/i.test(authCss), "styles/auth.css must not contain @keyframes animations");
assert(!/backdrop-filter/i.test(authCss), "styles/auth.css must not use glassmorphism backdrop-filter");
console.log("✓ styles/auth.css palette, layout, and code-only static rules verified.");

// 5. Icons helper includes arrow-right
assert(icons.ICON_NAMES.includes("arrow-right"), "JSEIcons must include arrow-right");
console.log("✓ JSEIcons arrow-right icon verified.");

console.log("\nALL PHASE 2 AUTH UI REGRESSION TESTS PASSED!");
