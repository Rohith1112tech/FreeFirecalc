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
assert(!indexHtml.includes('id="btn-auto-sample-table"'), "Load sample button must be removed from Auto-paste");
assert(!indexHtml.includes("Paste match results from Excel, Google Sheets, or text format"), "Auto-paste helper subtitle must be removed");
assert(!indexHtml.includes("Paste your match results table here"), "Auto-paste textarea placeholder must be removed");
console.log("✓ All 24 match scoring & auto-paste DOM IDs and UI cleanup verified.");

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
assert(appJs.includes("clearAutoMatchTransientState"), "clearAutoMatchTransientState helper must exist");
assert(appJs.includes("clearAutoMatchTransientState({ keepAlert: true })"), "Apply must auto-clear pasted text and preview while keeping feedback");
assert(appJs.includes("renderSavedMatchResultsTable"), "renderSavedMatchResultsTable helper must exist");
assert(indexHtml.includes('id="auto-saved-results-wrap"'), "Persistent saved results table container must exist");
assert(!appJs.includes("To auto-sync into your Google Sheet, click"), "Legacy Google Sheet warning must be removed");
assert(!appJs.includes('pillSpan.textContent = "Saved"'), "Redundant Saved badge must be removed from match tabs");
assert(!appJs.includes('${isSaved ? "(Saved)" : "(Pending)"}'), "Redundant (Saved) suffix must be removed from match dropdown");
assert(scoringCss.includes("background-color: #22c55e;"), "Saved match dot must be #22c55e");
assert(scoringCss.includes("background-color: #606168;"), "Unsaved match dot must be #606168");
assert(appJs.includes("bindPlacementKeyboardSelection"), "bindPlacementKeyboardSelection must exist in app.js");
assert(appJs.includes("extractPlacementDigit"), "extractPlacementDigit must exist in app.js");
assert(appJs.includes('`1 (Booyah · ${pts} pts)`') && appJs.includes('`${p} (${pts} pts)`'), "Placement options must not include # symbol");
assert(!appJs.includes("bufferTimer"), "Old 700ms buffer must be removed");
console.log("✓ app.js scoring table, expandable player eliminations, auto-paste review, saved results, and keyboard placement selection verified.");
assert(appJs.includes("isSavingMatchData"), "isSavingMatchData duplicate-submit guard must exist");
assert(appJs.includes("parseMatchResultsTable"), "parseMatchResultsTable must be preserved");
assert(appJs.includes("calculateTeamMatchScore"), "calculateTeamMatchScore must be preserved");
console.log("✓ app.js scoring table, expandable player eliminations, and auto-paste review guards verified.");

console.log("\nALL PHASE 5 MATCH SCORING & AUTO-PASTE TESTS PASSED!");
