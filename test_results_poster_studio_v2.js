/**
 * Phase 6 — Overall Standings, Cumulative Matrix, Slot List & Poster Studio Tests
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
const resultsCss = fs.readFileSync(path.join(root, "styles", "results.css"), "utf8");
const studioCss = fs.readFileSync(path.join(root, "styles", "poster-studio.css"), "utf8");
const scoringCss = fs.readFileSync(path.join(root, "styles", "scoring.css"), "utf8");
const appJs = fs.readFileSync(path.join(root, "app.js"), "utf8");
const luxuryPosters = require(path.join(root, "assets", "luxury_posters.js"));

console.log("Running Phase 6 Results & Luxury Poster Studio Tests...");

// 1. Luxury Posters module & 4 themes + 3 aspect ratios
assert.deepStrictEqual(
  Object.keys(luxuryPosters.LUXURY_THEMES),
  ["luxury-gold", "platinum-silver", "minimal-crimson", "midnight-blue"],
  "Must define all 4 luxury poster themes"
);
assert.strictEqual(luxuryPosters.ASPECT_RATIOS["4:5"].width, 1080);
assert.strictEqual(luxuryPosters.ASPECT_RATIOS["4:5"].height, 1350);
assert.strictEqual(luxuryPosters.ASPECT_RATIOS["16:9"].width, 1920);
assert.strictEqual(luxuryPosters.ASPECT_RATIOS["16:9"].height, 1080);
assert.strictEqual(luxuryPosters.ASPECT_RATIOS["1:1"].width, 1080);
assert.strictEqual(luxuryPosters.ASPECT_RATIOS["1:1"].height, 1080);

// Mock canvas rendering test for all 4 luxury themes & 3 aspect ratios + slot list
const mockCtx = {
  fillStyle: "",
  strokeStyle: "",
  lineWidth: 1,
  font: "",
  textAlign: "left",
  textBaseline: "top",
  fillRect: () => {},
  beginPath: () => {},
  moveTo: () => {},
  lineTo: () => {},
  arcTo: () => {},
  closePath: () => {},
  stroke: () => {},
  fill: () => {},
  measureText: (txt) => ({ width: String(txt || "").length * 10 }),
  fillText: () => {}
};
const mockCanvas = { width: 0, height: 0, getContext: () => mockCtx };
const sampleStandings = Array.from({ length: 12 }, (_, i) => ({
  teamName: `Team ${i + 1} ™ Esports`,
  booyahs: i === 0 ? 1 : 0,
  placementPoints: 12 - i,
  eliminationPoints: 5 + i,
  totalPoints: 17
}));
Object.keys(luxuryPosters.LUXURY_THEMES).forEach((themeId) => {
  Object.keys(luxuryPosters.ASPECT_RATIOS).forEach((aspect) => {
    const out = luxuryPosters.drawLeaderboardPoster(mockCanvas, {
      themeId,
      aspectRatio: aspect,
      tournamentTitle: "TEST CUP",
      lobbyLabel: "LOBBY 1",
      completedMatches: 2,
      totalMatches: 3,
      isFinalized: false,
      standings: sampleStandings
    });
    assert(out, `Leaderboard draw failed for ${themeId} ${aspect}`);
    assert.strictEqual(mockCanvas.width, luxuryPosters.ASPECT_RATIOS[aspect].width);
    assert.strictEqual(mockCanvas.height, luxuryPosters.ASPECT_RATIOS[aspect].height);
  });
  const slotOut = luxuryPosters.drawSlotListPoster(mockCanvas, {
    themeId,
    tournamentTitle: "TEST SLOTS",
    lobbyLabel: "LOBBY 1",
    registeredCount: 12,
    teams: sampleStandings.map((s) => s.teamName)
  });
  assert(slotOut, `Slot list draw failed for ${themeId}`);
  assert.strictEqual(mockCanvas.width, 1080);
  assert.strictEqual(mockCanvas.height, 1350);
});
const luxuryPostersSrc = fs.readFileSync(path.join(root, "assets", "luxury_posters.js"), "utf8");
assert(!luxuryPostersSrc.includes("CONFIRMED LINEUP"), "CONFIRMED LINEUP footer text must be removed from luxury_posters.js");
assert(luxuryPostersSrc.includes('fillText("JACK SPARROW POINTS MAKER 2.0", W / 2'), "Slot list footer must center JACK SPARROW POINTS MAKER 2.0");
assert(luxuryPostersSrc.includes("const cardH = 106;"), "Slot list card height must be compact (106px, ~40% reduction)");
assert(luxuryPostersSrc.includes("const badgeSize = 48;"), "Slot list badge size (48px) must be preserved");
assert(luxuryPostersSrc.includes("ctx.fillText(tFit.lines[0], badgeX + badgeSize + 16, y + cardH / 2 + 1, maxTextW)"), "Slot list team names must be vertically centered and bounded by maxTextW");
assert(luxuryPosters.getTournamentMonogram("Jack Sparrow Paid Scrims") === "JS", "Monogram for Jack Sparrow Paid Scrims must be JS");
assert(luxuryPosters.getTournamentMonogram("Nexis Esports") === "NE", "Monogram for Nexis Esports must be NE");
assert(luxuryPosters.getTournamentMonogram("Royal Gaming") === "RG", "Monogram for Royal Gaming must be RG");
assert(luxuryPosters.getTournamentMonogram("Free Fire Championship") === "FF", "Monogram for Free Fire Championship must be FF");
assert(luxuryPosters.getTournamentMonogram("Titans") === "TI", "Monogram for Titans must be TI");
assert(luxuryPosters.getTournamentMonogram("ns") === "NS", "Monogram for ns must be NS");
assert(luxuryPosters.getTournamentMonogram("   ") === "", "Monogram for empty string must be empty");

const capturedTexts = [];
const slotCheckCtx = {
  ...mockCtx,
  fillText: (txt, x, y) => capturedTexts.push({ txt, x, y })
};
["luxury-gold", "platinum-silver", "minimal-crimson", "midnight-blue"].forEach((themeId) => {
  capturedTexts.length = 0;
  luxuryPosters.drawSlotListPoster({ width: 0, height: 0, getContext: () => slotCheckCtx }, {
    themeId,
    tournamentTitle: "Nexis Cup ™",
    lobbyLabel: "LOBBY 2",
    registeredCount: 12,
    teams: sampleStandings.map((s) => s.teamName)
  });
  assert(capturedTexts.some((c) => c.txt === "NC"), `Dynamic monogram NC missing for ${themeId}`);
  assert(capturedTexts.some((c) => c.txt === "Nexis Cup ™"), `Exact title missing for ${themeId}`);
  assert(!capturedTexts.some((c) => String(c.txt).includes("JACK SPARROW ESPORTS")), `Hardcoded header brand must be removed for ${themeId}`);
  assert(!capturedTexts.some((c) => String(c.txt).includes("LOBBY 2")), `Lobby label must not appear in header for ${themeId}`);
  assert(!capturedTexts.some((c) => String(c.txt).includes("CONFIRMED LINEUP")), `CONFIRMED LINEUP must not be drawn for ${themeId}`);
  assert(capturedTexts.some((c) => c.txt === "JACK SPARROW POINTS MAKER 2.0" && c.x === 540), `Centered footer missing for ${themeId}`);

  ["4:5", "16:9", "1:1"].forEach((aspect) => {
    capturedTexts.length = 0;
    const expectedCenter = luxuryPosters.ASPECT_RATIOS[aspect].width / 2;
    luxuryPosters.drawLeaderboardPoster({ width: 0, height: 0, getContext: () => slotCheckCtx }, {
      themeId,
      aspectRatio: aspect,
      tournamentTitle: "Nexis Cup ™",
      lobbyLabel: "LOBBY 2",
      completedMatches: 2,
      totalMatches: 3,
      isFinalized: false,
      standings: sampleStandings
    });
    assert(capturedTexts.some((c) => c.txt === "NC"), `Leaderboard monogram NC missing for ${themeId} ${aspect}`);
    assert(capturedTexts.some((c) => c.txt === "Nexis Cup ™"), `Leaderboard exact title missing for ${themeId} ${aspect}`);
    assert(!capturedTexts.some((c) => String(c.txt).includes("JACK SPARROW ESPORTS")), `Leaderboard hardcoded brand must be removed for ${themeId} ${aspect}`);
    assert(!capturedTexts.some((c) => String(c.txt).includes("LOBBY 2")), `Leaderboard lobby label must not appear for ${themeId} ${aspect}`);
    assert(!capturedTexts.some((c) => String(c.txt).includes("OVERALL STANDINGS")), `Leaderboard OVERALL STANDINGS footer must be removed for ${themeId} ${aspect}`);
    assert(capturedTexts.some((c) => c.txt === "JACK SPARROW POINTS MAKER 2.0" && c.x === expectedCenter), `Leaderboard centered footer missing for ${themeId} ${aspect}`);
  });
});
assert(!luxuryPostersSrc.includes("OVERALL STANDINGS · PLACEMENT"), "OVERALL STANDINGS footer text must be removed from luxury_posters.js");
console.log("✓ Luxury Gold, Platinum Silver, Minimal Crimson & Midnight Blue canvas rendering, dynamic monogram, exact title, and centered footer verified.");

// 2. index.html required DOM IDs & preserved legacy themes
assert(indexHtml.includes('href="styles/results.css?v=1"'));
assert(indexHtml.includes('href="styles/poster-studio.css?v=1"'));
assert(indexHtml.includes('src="assets/luxury_posters.js?v=1"'));
[
  "standings-top3-showcase",
  "standings-live-table",
  "standings-live-tbody",
  "standings-matches-badge",
  "standings-teams-badge",
  "standings-state-badge",
  "leaderboard-poster-studio",
  "poster-theme-buttons",
  "poster-aspect-buttons",
  "share-results-modal-backdrop",
  "share-link-input",
  "btn-copy-share-link",
  "btn-close-share-modal",
  "btn-done-share-modal",
  "share-modal-feedback",
  "poster-format-buttons",
  "luxury-poster-canvas-wrap",
  "luxury-poster-canvas",
  "btn-download-results-bottom",
  "btn-copy-poster-image",
  "btn-share-results-bottom",
  "slot-list-theme-buttons",
  "luxury-slot-canvas-wrap",
  "luxury-slot-canvas",
  "btn-download-slot-list",
  "btn-copy-slot-list-bottom",
  "matrix-table",
  "matrix-header-row",
  "matrix-body-rows"
].forEach((id) => {
  assert(indexHtml.includes(`id="${id}"`), `Missing Phase 6 id="${id}"`);
});
assert(!indexHtml.includes('id="slot-list-poster-capture"'), "Legacy slot-list-poster-capture preview must be removed");
assert(!indexHtml.includes('id="scrims-poster-capture"'), "Legacy scrims-poster-capture preview must be removed");
["luxury-gold", "platinum-silver", "minimal-crimson", "midnight-blue"].forEach((t) => {
  assert(indexHtml.includes(`data-theme="${t}"`), `Luxury leaderboard theme ${t} must be present`);
  assert(indexHtml.includes(`data-slot-theme="${t}"`), `Luxury slot theme ${t} must be present`);
});
["red", "cyan", "green", "orange", "pink", "cyan-purple", "purple-blue", "nexis"].forEach((t) => {
  assert(!indexHtml.includes(`data-theme="${t}"`), `Legacy leaderboard theme ${t} must be removed from UI`);
});
["crimson", "cyan", "purple", "orange", "military"].forEach((t) => {
  assert(!indexHtml.includes(`data-slot-theme="${t}"`), `Legacy slot theme ${t} must be removed from UI`);
});
assert(!indexHtml.includes("Legacy poster themes"), "Legacy poster themes sublabel must be removed");
assert(!indexHtml.includes("Legacy poster templates"), "Legacy poster templates sublabel must be removed");
assert(indexHtml.includes("Poster Themes"), "Poster Themes label must exist");
assert(indexHtml.includes("Aspect Ratio"), "Aspect Ratio label must exist");
assert(!indexHtml.includes("Aspect ratio (luxury templates)"), "Old Aspect ratio (luxury templates) label must be removed");
assert(appJs.includes("normalizeLuxuryPosterTheme"), "normalizeLuxuryPosterTheme fallback helper must exist in app.js");
console.log("✓ All Phase 6 DOM IDs, 4 Luxury themes, cleaned labels, and legacy theme UI removal verified.");

// 3. CSS static rules & Phase 5 button polish
[resultsCss, studioCss].forEach((css) => {
  assert(!/@keyframes/i.test(css), "Phase 6 CSS must not contain @keyframes");
  assert(!/backdrop-filter/i.test(css), "Phase 6 CSS must not contain backdrop-filter");
});
assert(scoringCss.includes("#btn-parse-auto-match") && scoringCss.includes("clip-path: none"), "Phase 5 auto-paste button clip-path polish must exist");
assert(appJs.includes("renderOverallStandingsUI"), "renderOverallStandingsUI must exist in app.js");
assert(appJs.includes("handleCopyPosterImage"), "handleCopyPosterImage must exist in app.js");
assert(appJs.includes("existingRow"), "Partial auto-paste unmatched-team preservation must exist");
assert(!appJs.includes("Downloaded ${filename}"), "Download success notifications must be removed from both poster studios");
console.log("✓ CSS static rules, Phase 5 button polish, and partial-import safeguard verified.");

console.log("\nALL PHASE 6 RESULTS & POSTER STUDIO TESTS PASSED!");
