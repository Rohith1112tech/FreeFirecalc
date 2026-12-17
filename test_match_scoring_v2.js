/**
 * Phase 5 — Manual Match Scoring & Auto-Paste Workspace Regression Tests
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
const scoringCss = fs.readFileSync(path.join(root, "styles", "scoring.css"), "utf8");
const appJs = fs.readFileSync(path.join(root, "app.js"), "utf8");

console.log("Running Phase 5 Match Scoring & Auto-Paste Regression Tests...");

// 1. Setup & scoring DOM IDs preserved + new Phase 5 review/header elements present
assert(indexHtml.includes('href="styles/scoring.css?v=1"'), "index.html must link styles/scoring.css");
const requiredIds = [
  "view-match-input",
  "scoring-match-subtitle",
  "match-select-dropdown",
  "btn-mode-manual",
  "btn-mode-auto",
  "match-tabs-container",
  "match-validation-alert",
  "match-success-alert",
  "manual-match-container",
  "match-teams-grid-container",
  "save-status-info",
  "btn-save-match-data",
  "save-match-btn-text",
  "auto-match-container",
  "auto-paste-title",
  "btn-auto-sample-table",
  "auto-match-paste-input",
  "btn-parse-auto-match",
  "btn-parse-auto-match-text",
  "btn-clear-auto-match",
  "auto-match-alert",
  "auto-match-preview-wrap",
  "btn-apply-auto-match",
  "auto-match-review-summary",
  "auto-preview-tbody"
];
requiredIds.forEach((id) => {
  assert(indexHtml.includes(`id="${id}"`), `Required scoring DOM id="${id}" missing from index.html`);
});
console.log("✓ All 25 match scoring & auto-paste DOM IDs verified.");

// 2. styles/scoring.css table, responsive card layout & static rules
assert(scoringCss.includes(".jse-scoring-table-head"), "Desktop scoring table header must exist");
assert(scoringCss.includes("@media (max-width: 900px)"), "Mobile compact scoring card breakpoint must exist");
assert(!/@keyframes/i.test(scoringCss), "styles/scoring.css must not contain @keyframes animations");
assert(!/backdrop-filter/i.test(scoringCss), "styles/scoring.css must not use glassmorphism backdrop-filter");
console.log("✓ styles/scoring.css desktop table, mobile card layout, and static rules verified.");

// 3. app.js Phase 5 scoring, player details, and auto-paste review safeguards
assert(appJs.includes("expandedMatchPlayerRows"), "UI-only expandedMatchPlayerRows must exist");
assert(appJs.includes("toggleMatchPlayerDetails"), "toggleMatchPlayerDetails must exist");
assert(appJs.includes("handleApplyReviewedAutoMatch"), "handleApplyReviewedAutoMatch review confirmation must exist");
assert(appJs.includes("renderAutoMatchReviewSummary"), "renderAutoMatchReviewSummary must exist");
assert(appJs.includes("isSavingMatchData"), "isSavingMatchData duplicate-submit guard must exist");
assert(appJs.includes("parseMatchResultsTable"), "parseMatchResultsTable must be preserved");
assert(appJs.includes("calculateTeamMatchScore"), "calculateTeamMatchScore must be preserved");
console.log("✓ app.js scoring table, expandable player eliminations, and auto-paste review guards verified.");

console.log("\nALL PHASE 5 MATCH SCORING & AUTO-PASTE TESTS PASSED!");
