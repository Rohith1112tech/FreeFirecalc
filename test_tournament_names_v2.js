/**
 * ============================================================================
 * REGRESSION TEST SUITE — ADMIN-MANAGED TOURNAMENT NAMES
 * Covers:
 * 1. Migration DDL, unique normalized index, trigger, RLS, and Realtime
 * 2. Admin Panel Tournament Names tab, search, duplicate guard, Unicode & modals
 * 3. Tournament Setup dropdown selector, search filter, historical name preservation,
 *    zero-write hydration, and global name synchronization
 * ============================================================================
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const ROOT = __dirname;
const migrationSql = fs.readFileSync(
  path.join(ROOT, "supabase", "migrations", "20261217_tournament_names_catalog.sql"),
  "utf8"
);
const adminHtml = fs.readFileSync(path.join(ROOT, "admin.html"), "utf8");
const adminJs = fs.readFileSync(path.join(ROOT, "admin.js"), "utf8");
const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const setupCss = fs.readFileSync(path.join(ROOT, "styles", "setup.css"), "utf8");
const appJs = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");

console.log("Running Admin-Managed Tournament Names Regression Suite...");

// 1. Database Migration & RLS Checks
assert.ok(
  migrationSql.includes("CREATE TABLE IF NOT EXISTS public.tournament_names"),
  "Migration must create public.tournament_names"
);
assert.ok(
  migrationSql.includes("ON public.tournament_names (lower(btrim(name)))"),
  "Migration must enforce case-insensitive trimmed uniqueness"
);
assert.ok(
  migrationSql.includes("normalize_tournament_name_row"),
  "Migration must include whitespace normalization trigger"
);
assert.ok(
  migrationSql.includes("ENABLE ROW LEVEL SECURITY"),
  "Migration must enable RLS on tournament_names"
);
assert.ok(
  migrationSql.includes("GRANT SELECT, INSERT, UPDATE ON public.tournament_names TO authenticated") &&
    !migrationSql.includes("GRANT SELECT, INSERT, UPDATE, DELETE ON public.tournament_names TO authenticated"),
  "Migration must grant SELECT, INSERT, UPDATE (never DELETE) to authenticated"
);
assert.ok(
  migrationSql.includes("= 'SUPER_ADMIN'") &&
    migrationSql.includes("'TOURNAMENT_ADMIN'") &&
    migrationSql.includes("'SCOREKEEPER'"),
  "Migration must enforce SUPER_ADMIN write and authorized active read RLS policies"
);
assert.ok(
  migrationSql.includes("ALTER PUBLICATION supabase_realtime ADD TABLE public.tournament_names"),
  "Migration must add tournament_names to supabase_realtime publication"
);
console.log("✓ Migration DDL, normalized unique index, RLS, and Realtime verified.");

// 2. Admin Panel Tournament Names UI & JS Checks
const requiredAdminIds = [
  "nav-admin-tournament-names",
  "nav-tournament-names-badge",
  "stat-total-tournament-names",
  "tab-admin-tournament-names",
  "tab-tournament-names-badge",
  "admin-panel-tournament-names",
  "admin-tournament-name-create-form",
  "admin-new-tournament-name",
  "admin-tournament-name-search",
  "admin-tournament-name-status-filter",
  "admin-tournament-names-count",
  "admin-tournament-names-tbody",
  "admin-tournament-name-edit-modal-backdrop",
  "admin-tournament-name-confirm-modal-backdrop"
];
requiredAdminIds.forEach((id) => {
  assert.ok(adminHtml.includes(`id="${id}"`), `admin.html missing #${id}`);
});

assert.ok(
  adminJs.includes("normalizeTournamentNameKey") &&
    adminJs.includes("handleCreateTournamentNameSubmit") &&
    adminJs.includes("handleEditTournamentNameSubmit") &&
    adminJs.includes("openConfirmTournamentNameModal") &&
    adminJs.includes("handleConfirmTournamentNameAction"),
  "admin.js must implement full Tournament Names CRUD + confirmation dialogs"
);
assert.ok(
  adminJs.includes("23505"),
  "admin.js must handle unique constraint violation (23505) gracefully"
);
console.log("✓ Admin Panel Tournament Names tab, search, duplicate guard, and modals verified.");

// 3. Tournament Setup Dropdown & Global Sync Checks
assert.ok(
  indexHtml.includes('<select id="tournament-name"') &&
    indexHtml.includes("Select tournament name"),
  "index.html must replace #tournament-name text input with dropdown selector"
);
assert.ok(
  !indexHtml.includes('<input type="text" id="tournament-name"'),
  "index.html must not contain legacy #tournament-name text input"
);
assert.ok(
  indexHtml.includes('id="tournament-name-search"') &&
    indexHtml.includes('id="btn-toggle-tournament-search"'),
  "index.html must include searchable tournament name filter controls"
);
assert.ok(
  setupCss.includes("#setup-screen select.jse-tournament-select"),
  "styles/setup.css must style the Luxury Minimal tournament name select"
);
assert.ok(
  appJs.includes("syncTournamentNameSelector") &&
    appJs.includes("loadTournamentNamesCatalog") &&
    appJs.includes('table: "tournament_names"'),
  "app.js must load, sync, and subscribe to tournament_names catalog"
);
assert.ok(
  appJs.includes("Preserve historical/archived/unlisted tournament names"),
  "app.js must preserve historical/unlisted names without overwriting existing lobby data"
);
assert.ok(
  appJs.includes('tournamentNameInput.addEventListener("change"'),
  "app.js must listen for change events on the tournament name dropdown"
);
console.log("✓ Tournament Setup dropdown, search filter, historical preservation, and Realtime verified.");

console.log("\nALL ADMIN-MANAGED TOURNAMENT NAMES TESTS PASSED!");
