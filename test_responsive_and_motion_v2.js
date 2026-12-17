/**
 * ============================================================================
 * REGRESSION TEST SUITE — COMPLETE RESPONSIVE DESIGN & MOTION SYSTEM
 * Covers:
 * 1. Global overflow-x: clip, safe-area padding, and mobile 16px input font-size
 * 2. Responsive shell drawer, scroll lock, and 320px-1440px+ breakpoints
 * 3. Mobile manual scoring cards (visible slot pill, 44px tap targets, numeric inputmode)
 * 4. Responsive standings, sticky-column matrix, poster canvas scaling, & modals
 * 5. Luxury Minimal motion tokens & prefers-reduced-motion accessibility
 * ============================================================================
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const ROOT = __dirname;
const tokensCss = fs.readFileSync(path.join(ROOT, "styles", "tokens.css"), "utf8");
const baseCss = fs.readFileSync(path.join(ROOT, "styles", "base.css"), "utf8");
const layoutCss = fs.readFileSync(path.join(ROOT, "styles", "layout.css"), "utf8");
const setupCss = fs.readFileSync(path.join(ROOT, "styles", "setup.css"), "utf8");
const scoringCss = fs.readFileSync(path.join(ROOT, "styles", "scoring.css"), "utf8");
const resultsCss = fs.readFileSync(path.join(ROOT, "styles", "results.css"), "utf8");
const posterCss = fs.readFileSync(path.join(ROOT, "styles", "poster-studio.css"), "utf8");
const adminCss = fs.readFileSync(path.join(ROOT, "styles", "admin.css"), "utf8");
const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const appJs = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");

console.log("Running Responsive Design & Motion System Regression Suite...");

// 1. Motion tokens & reduced motion
assert.ok(
  tokensCss.includes("--ds-ease-out:") &&
    tokensCss.includes("--ds-dur-fast:") &&
    tokensCss.includes("--ds-dur-drawer:"),
  "styles/tokens.css must define motion tokens"
);
assert.ok(
  baseCss.includes("@keyframes jseFadeSlideIn") &&
    baseCss.includes("@keyframes jseModalIn") &&
    baseCss.includes("@media (prefers-reduced-motion: reduce)"),
  "styles/base.css must define subtle motion keyframes and prefers-reduced-motion"
);
assert.ok(
  baseCss.includes("overflow-x: clip") &&
    baseCss.includes("font-size: 16px !important"),
  "styles/base.css must prevent horizontal overflow and iOS input zoom"
);
console.log("✓ Motion tokens, reduced-motion, overflow-x: clip, and iOS 16px input rules verified.");

// 2. Shell drawer, scroll lock, and safe-area padding
assert.ok(
  layoutCss.includes("calc(100vw - 44px)") &&
    layoutCss.includes("safe-area-inset-top") &&
    appJs.includes("drawer-scroll-locked"),
  "Sidebar drawer must fit 320px viewports, use safe-area padding, and lock background scroll"
);
console.log("✓ Responsive shell drawer, scroll lock, and safe-area rules verified.");

// 3. Mobile setup, scoring, results, posters, and admin
assert.ok(
  setupCss.includes("max-width: 374px") &&
    setupCss.includes(".reset-modal-card"),
  "styles/setup.css must support 320px-374px screens and responsive modals"
);
assert.ok(
  scoringCss.includes("min-height: 44px") &&
    scoringCss.includes("flex-wrap: wrap") &&
    scoringCss.includes(".auto-paste-actions") &&
    scoringCss.includes("margin-top: 16px;") &&
    scoringCss.includes("gap: 12px;") &&
    appJs.includes('inputMode = "numeric"'),
  "Manual scoring & Auto-Paste must use 44px tap targets, explicit 16px top margin, 12px button gap, wrapping match tabs, and numeric inputmode"
);
assert.ok(
  resultsCss.includes(".jse-matrix-mobile-card") &&
    indexHtml.includes('id="matrix-mobile-cards"') &&
    resultsCss.includes("calc(100dvh - 24px)"),
  "Cumulative matrix must render expandable mobile cards without horizontal scroll and responsive Share modal"
);
assert.ok(
  layoutCss.includes(".jse-header-user-pill {\n    display: none !important;") ||
    layoutCss.includes(".jse-header-user-pill {\r\n    display: none !important;"),
  "Mobile topbar must hide user/role pill so section title does not truncate"
);
assert.ok(
  appJs.includes("drawerSavedScrollY") &&
    layoutCss.includes("overscroll-behavior: contain"),
  "Mobile drawer must lock background scroll and restore scroll position on close"
);
assert.ok(
  posterCss.includes("max-height: 74dvh") &&
    posterCss.includes("object-fit: contain"),
  "Poster studio previews must scale proportionally on mobile without cropping"
);
assert.ok(
  adminCss.includes("calc(100vw - 24px)") &&
    adminCss.includes("calc(100dvh - 24px)"),
  "Admin panel modals and grids must fit mobile viewports"
);
console.log("✓ Setup, scoring, results, poster studios, and admin responsive rules verified.");

console.log("\nALL RESPONSIVE DESIGN & MOTION SYSTEM TESTS PASSED!");
