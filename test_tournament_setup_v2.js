/**
 * Phase 4 — Tournament Configuration, Team Rosters & Slot Importer Regression Tests
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
const setupCss = fs.readFileSync(path.join(root, "styles", "setup.css"), "utf8");
const appJs = fs.readFileSync(path.join(root, "app.js"), "utf8");

console.log("Running Phase 4 Tournament Configuration & Roster Tests...");

// 1. Setup markup & IDs
assert(indexHtml.includes('href="styles/setup.css?v=1"'), "index.html must link styles/setup.css");
const requiredIds = [
  "setup-stat-teams",
  "setup-stat-matches",
  "setup-stat-status",
  "tournament-name",
  "total-matches",
  "scoring-rules-tbody",
  "paste-roster-sidebar-card",
  "messy-slot-textarea",
  "btn-clear-all-setup",
  "btn-clean-parse-slots",
  "paste-importer-feedback",
  "btn-expand-all-rosters",
  "btn-collapse-all-rosters",
  "teams-filled-count",
  "roster-import-banner",
  "teams-input-container",
  "setup-error-msg",
  "action-bar-teams-count",
  "action-bar-matches-count",
  "btn-start-tournament",
  "btn-start-tournament-text"
];
requiredIds.forEach((id) => {
  assert(indexHtml.includes(`id="${id}"`), `Required setup DOM id="${id}" missing from index.html`);
});
assert(!indexHtml.includes('id="btn-paste-sample-messy"'), "Sample button must be removed from Quick slot import");
assert(!indexHtml.includes("importer-sidebar-status"), "Helper text .importer-sidebar-status must be removed");
assert(!indexHtml.includes("Paste slot list &amp; player lineups here"), "Slot import textarea placeholder must be removed");
assert(!indexHtml.includes("Paste WhatsApp or Discord slot-list messages"), "Quick slot import hint description must be removed");
assert(setupCss.includes("align-items: stretch;"), "Setup grid must use align-items: stretch for equal-height panels");
console.log("✓ All 21 setup workspace DOM IDs and Slot Import UI cleanup verified.");

// 2. Scoring rules table values preserved
[
  "<td>#1 (Booyah)</td><td>12</td>",
  "<td>#2</td><td>9</td>",
  "<td>#3</td><td>8</td>",
  "<td>#4</td><td>7</td>",
  "<td>#5</td><td>6</td>",
  "<td>#6</td><td>5</td>",
  "<td>#7</td><td>4</td>",
  "<td>#8</td><td>3</td>",
  "<td>#9</td><td>2</td>",
  "<td>#10</td><td>1</td>",
  "<td>#11</td><td>0</td>",
  "<td>#12</td><td>0</td>"
].forEach((row) => {
  assert(indexHtml.includes(row), `Scoring rule row missing: ${row}`);
});
console.log("✓ Official 12-placement scoring rules table verified.");

// 3. styles/setup.css architecture & Luxury Minimal SaaS rules
assert(setupCss.includes("grid-template-columns: minmax(310px, 34%) minmax(0, 1fr)"), "Desktop 34% / 66% setup grid must exist");
assert(setupCss.includes("grid-template-columns: repeat(auto-fill, minmax(290px, 1fr))"), "Responsive team grid must exist");
assert(setupCss.includes("@media (max-width: 1120px)"), "Stacked tablet breakpoint must exist");
assert(setupCss.includes("@media (max-width: 640px)"), "Mobile breakpoint must exist");
assert(!/@keyframes/i.test(setupCss), "styles/setup.css must not contain @keyframes animations");
assert(!/backdrop-filter/i.test(setupCss), "styles/setup.css must not use glassmorphism backdrop-filter");
console.log("✓ styles/setup.css layout, breakpoints, and static rules verified.");

// 4. app.js Phase 4 functions & safeguards
assert(appJs.includes("expandedRosterSlots"), "UI-only expandedRosterSlots must exist");
assert(appJs.includes("expandAllRosters"), "expandAllRosters must exist");
assert(appJs.includes("collapseAllRosters"), "collapseAllRosters must exist");
assert(appJs.includes("inspectSlotImportConflicts"), "inspectSlotImportConflicts must exist");
assert(appJs.includes("hasPopulatedSetupSlots"), "hasPopulatedSetupSlots overwrite guard must exist");
assert(appJs.includes("isStartingTournament"), "isStartingTournament duplicate-submit guard must exist");
assert(appJs.includes("savedBeyondNewLimit"), "Match-count truncation safeguard must exist");
assert(!appJs.includes("roster-updated-glow"), "Legacy neon roster-updated-glow animation must be removed");
assert(appJs.includes("clearTransientLobbyInputs"), "clearTransientLobbyInputs helper must exist in app.js");
assert(appJs.includes("messySlotTextarea.value = \"\""), "Reset must clear messySlotTextarea");
assert(appJs.includes("pasteLineupTextarea.value = \"\""), "Reset must clear pasteLineupTextarea");
assert(appJs.includes("autoMatchPasteInput.value = \"\""), "Reset must clear autoMatchPasteInput");
console.log("✓ app.js expandable rosters, overwrite/truncation guards, reset input cleanup, and static polish verified.");

console.log("\nALL PHASE 4 TOURNAMENT CONFIGURATION & ROSTER TESTS PASSED!");
