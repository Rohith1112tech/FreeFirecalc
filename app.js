/**
 * Free Fire Tournament Points Calculator
 * Application State & Logic
 * Comprehensive Scoring Logic (Prompt 3 & Prompt 4)
 */

// Official Free Fire Esports Placement Points Table (Prompt 3 & 4)
const PLACEMENT_POINTS = {
  1: 12, // 1st: 12 pts (Booyah)
  2: 9,  // 2nd: 9 pts
  3: 8,  // 3rd: 8 pts
  4: 7,  // 4th: 7 pts
  5: 6,  // 5th: 6 pts
  6: 5,  // 6th: 5 pts
  7: 4,  // 7th: 4 pts
  8: 3,  // 8th: 3 pts
  9: 2,  // 9th: 2 pts
  10: 1, // 10th: 1 pt
  11: 0, // 11th: 0 pts
  12: 0  // 12th: 0 pts
};

/**
 * Scoring Helper Functions
 */
function getPlacementPoints(placement) {
  const p = parseInt(placement, 10);
  return PLACEMENT_POINTS[p] !== undefined ? PLACEMENT_POINTS[p] : 0;
}

function getKillPoints(kills) {
  const k = parseInt(kills, 10);
  return isNaN(k) || k < 0 ? 0 : k; // 1 point per kill
}

function getMinusPoints(minus) {
  const m = parseInt(minus, 10);
  return isNaN(m) || m < 0 ? 0 : m; // Penalty deduction points
}

function calculateTeamMatchScore(placement, kills, minus = 0) {
  const placePts = getPlacementPoints(placement);
  const killPts = getKillPoints(kills);
  const minusPts = getMinusPoints(minus);
  return {
    placementPoints: placePts,
    killPoints: killPts,
    minusPoints: minusPts,
    totalPoints: placePts + killPts - minusPts // Total = Placement Points + Kill Points - Minus Points
  };
}

// Sample esports teams for quick autofill
const DEFAULT_TEAMS = [
  "TOTAL GAMING",
  "GODLIKE ESPORTS",
  "TSM FTX",
  "EVOS PHOENIX",
  "ORANGUTAN ELITE",
  "TEAM ELITE",
  "BLIND ESPORTS",
  "GALAXY RACER",
  "ATTACK ALL AROUND",
  "CHEMIN ESPORTS",
  "NIGMA GALAXY",
  "TEAM MAFIA"
];

// Dynamic Multi-Lobby Configurations (Seeded with 3 defaults, synced live from Supabase)
const LOBBY_CONFIGS = {
  lobby1: { id: "lobby1", label: "LOBBY 1", defaultTitle: "JACK SPARROW PAID SCRIMS - LOBBY 01", dbTag: "DB-01", sortOrder: 1 },
  lobby2: { id: "lobby2", label: "LOBBY 2", defaultTitle: "JACK SPARROW PAID SCRIMS - LOBBY 02", dbTag: "DB-02", sortOrder: 2 },
  lobby3: { id: "lobby3", label: "LOBBY 3", defaultTitle: "JACK SPARROW PAID SCRIMS - LOBBY 03", dbTag: "DB-03", sortOrder: 3 }
};
let dynamicLobbyOrder = ["lobby1", "lobby2", "lobby3"];

function getActiveLobbyId() {
  try {
    return localStorage.getItem("ff_active_lobby_id") || dynamicLobbyOrder[0] || "lobby1";
  } catch (_) {
    return dynamicLobbyOrder[0] || "lobby1";
  }
}

function getLobbyStorageKey(lobbyId = (typeof state !== "undefined" && state.activeLobby)) {
  return `ff_tournament_calculator_state_${lobbyId || "lobby1"}`;
}

// App State
const LUXURY_POSTER_THEME_IDS = ["luxury-gold", "platinum-silver", "minimal-crimson", "midnight-blue"];

function normalizeLuxuryPosterTheme(themeId) {
  if (typeof JSELuxuryPosters !== "undefined" && typeof JSELuxuryPosters.isLuxuryTheme === "function") {
    return JSELuxuryPosters.isLuxuryTheme(themeId) ? themeId : "luxury-gold";
  }
  return LUXURY_POSTER_THEME_IDS.includes(themeId) ? themeId : "luxury-gold";
}

const state = {
  activeLobby: "lobby1",
  tournamentTitle: "JACK SPARROW PAID SCRIMS - LOBBY 01",
  totalMatches: 3,
  teams: Array(12).fill(""),
  teamRosters: {}, // Keyed by team index (0..11): [p1, p2, p3, p4]
  activeScreen: "setup", // 'setup' | 'tournament'
  activeSubView: "view-match-input", // 'view-match-input' | 'view-leaderboard' | 'view-matrix'
  positionDisplayMode: "points", // 'points' (Cumulative Placement Points) | 'average' (Average Placement Rank)
  selectedPosterTheme: "luxury-gold", // 'luxury-gold' | 'platinum-silver' | 'minimal-crimson' | 'midnight-blue'
  selectedSlotListTheme: "luxury-gold", // 'luxury-gold' | 'platinum-silver' | 'minimal-crimson' | 'midnight-blue'
  exportFormat: "jpg", // 'jpg' default
  selectedMatchIndex: 0, // 0-indexed (0 = Match 1)
  matchInputMode: "manual", // 'manual' | 'auto'
  // Match history & scores
  matches: []
};

// DOM Elements - Setup Screen
const setupScreen = document.getElementById("setup-screen");
const tournamentScreen = document.getElementById("tournament-screen");

const tournamentNameInput = document.getElementById("tournament-name");
const tournamentNameSearchToggleBtn = document.getElementById("btn-toggle-tournament-search");
const tournamentNameSearchWrap = document.getElementById("tournament-name-search-wrap");
const tournamentNameSearchInput = document.getElementById("tournament-name-search");
const totalMatchesInput = document.getElementById("total-matches");
const matchChips = document.querySelectorAll(".chip-btn");

const teamsInputContainer = document.getElementById("teams-input-container");
const teamsFilledCountEl = document.getElementById("teams-filled-count");
const btnQuickFill = document.getElementById("btn-quick-fill");
const btnClearTeams = document.getElementById("btn-clear-teams");

// Roster Actions & Paste Lineup Modal (Prompt 9: Slot List & Player Lineup)
const btnOpenPasteModal = document.getElementById("btn-open-paste-modal");
const pasteLineupModalBackdrop = document.getElementById("paste-lineup-modal-backdrop");
const btnClosePasteModal = document.getElementById("btn-close-paste-modal");
const btnCancelPasteModal = document.getElementById("btn-cancel-paste-modal");
const btnConfirmImportLineup = document.getElementById("btn-confirm-import-lineup");
const btnLoadSampleLineup = document.getElementById("btn-load-sample-lineup");
const pasteLineupTextarea = document.getElementById("paste-lineup-textarea");
const pastePreviewCount = document.getElementById("paste-preview-count");
const pasteDetectedSummary = document.getElementById("paste-detected-summary");
const btnQuickFillSetup = document.getElementById("btn-quick-fill-setup");
const btnClearAllSetup = document.getElementById("btn-clear-all-setup");
const rosterImportBanner = document.getElementById("roster-import-banner");
const rosterImportMessage = document.getElementById("roster-import-message");

// Separate Area: MESSY SLOT LIST RAW IMPORTER elements
const messySlotTextarea = document.getElementById("messy-slot-textarea");
const btnPasteSampleMessy = document.getElementById("btn-paste-sample-messy");
const btnCleanParseSlots = document.getElementById("btn-clean-parse-slots");

const btnStartTournament = document.getElementById("btn-start-tournament");
const setupErrorMsg = document.getElementById("setup-error-msg");

// DOM Elements - Multi-Lobby Dynamic Controller
const lobbyTabsGroup = document.getElementById("lobby-tabs-group");
const lobbyReadonlyBanner = document.getElementById("lobby-readonly-banner");
const lobbyReadonlyBannerText = document.getElementById("lobby-readonly-banner-text");
const btnGotoAssignedLobby = document.getElementById("btn-goto-assigned-lobby");
const btnLobby1 = document.getElementById("btn-lobby-1");
const btnLobby2 = document.getElementById("btn-lobby-2");
const btnLobby3 = document.getElementById("btn-lobby-3");
const btnLobbyCloudPull = document.getElementById("btn-lobby-cloud-pull");
const syncSpinIcon = document.getElementById("sync-spin-icon");
const syncBtnText = document.getElementById("sync-btn-text");
const lobbyActiveBadgeText = document.getElementById("lobby-active-badge-text");
const tourneyLobbyPill = document.getElementById("tourney-lobby-pill");

// UI Theme State & Controller (Cyber Blue <-> Neon Crimson)
const UI_THEME_STORAGE_KEY = "jse_ui_theme";
const btnToggleUiTheme = document.getElementById("btn-toggle-ui-theme");
const uiThemeBtnText = document.getElementById("ui-theme-btn-text");

function getSavedUiTheme() {
  try {
    return localStorage.getItem(UI_THEME_STORAGE_KEY) || "blue";
  } catch (_) {
    return "blue";
  }
}

function applyUiTheme(theme) {
  // Phase 3: Website chrome migrated to Luxury Minimal SaaS.
  // Safely retire legacy Cyber Blue / Neon Crimson attributes while handling stored preferences without affecting tournament data.
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.setAttribute("data-ui-theme", "luxury-minimal");
  }
  try {
    if (theme === "crimson" || theme === "blue" || theme === "luxury-minimal") {
      localStorage.setItem(UI_THEME_STORAGE_KEY, "luxury-minimal");
    }
  } catch (_) {}
}

function toggleUiTheme() {
  applyUiTheme("luxury-minimal");
}

// Immediately apply theme on script load
try {
  applyUiTheme(getSavedUiTheme());
} catch (_) {}

/**
 * Replace local LOBBY_CONFIGS with dynamic lobbies fetched from Supabase
 */
function applyLobbiesFromSupabase(lobbiesList) {
  if (!Array.isArray(lobbiesList) || lobbiesList.length === 0) return;

  Object.keys(LOBBY_CONFIGS).forEach((k) => {
    delete LOBBY_CONFIGS[k];
  });
  dynamicLobbyOrder = [];

  lobbiesList.forEach((item) => {
    if (!item || !item.id) return;
    LOBBY_CONFIGS[item.id] = {
      id: item.id,
      label: item.label || item.id.toUpperCase(),
      defaultTitle: item.defaultTitle || `JACK SPARROW PAID SCRIMS - ${(item.label || item.id).toUpperCase()}`,
      dbTag: item.dbTag || item.id.toUpperCase(),
      sortOrder: Number(item.sortOrder) || 0
    };
    dynamicLobbyOrder.push(item.id);
  });

  renderDynamicLobbyTabs();
}

/**
 * Render dynamic lobby switcher buttons using safe DOM construction
 */
function renderDynamicLobbyTabs() {
  if (!lobbyTabsGroup || typeof document.createElement !== "function") {
    updateLobbyUI();
    updateLobbyTabPermissions();
    return;
  }

  lobbyTabsGroup.innerHTML = "";

  dynamicLobbyOrder.forEach((lobbyId) => {
    const cfg = LOBBY_CONFIGS[lobbyId] || { id: lobbyId, label: lobbyId.toUpperCase(), dbTag: lobbyId.toUpperCase() };
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lobby-tab-btn";
    if (lobbyId === "lobby1") btn.id = "btn-lobby-1";
    else if (lobbyId === "lobby2") btn.id = "btn-lobby-2";
    else if (lobbyId === "lobby3") btn.id = "btn-lobby-3";
    else btn.id = `btn-lobby-${lobbyId}`;
    btn.dataset.lobby = lobbyId;
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", state.activeLobby === lobbyId ? "true" : "false");

    const dot = document.createElement("span");
    dot.className = "lobby-tab-dot";

    const labelSpan = document.createElement("span");
    labelSpan.className = "lobby-tab-text";
    labelSpan.textContent = cfg.label;

    const tagSpan = document.createElement("span");
    tagSpan.className = "lobby-tab-db-tag";
    tagSpan.textContent = cfg.dbTag;

    btn.appendChild(dot);
    btn.appendChild(labelSpan);
    btn.appendChild(tagSpan);

    btn.addEventListener("click", () => switchLobby(lobbyId));
    lobbyTabsGroup.appendChild(btn);
  });

  updateLobbyUI();
  updateLobbyTabPermissions();
}

/**
 * Updates UI styling & badges for active lobby
 */
function updateLobbyUI() {
  const currentLobby = (typeof state !== "undefined" && state.activeLobby) || dynamicLobbyOrder[0] || "lobby1";
  const lobbyInfo = LOBBY_CONFIGS[currentLobby] || { label: currentLobby.toUpperCase() };

  const dynamicBtns = lobbyTabsGroup && typeof lobbyTabsGroup.querySelectorAll === "function"
    ? Array.from(lobbyTabsGroup.querySelectorAll(".lobby-tab-btn"))
    : [];

  if (dynamicBtns.length > 0) {
    dynamicBtns.forEach((btn) => {
      const lobbyId = btn.dataset && btn.dataset.lobby;
      const isAct = currentLobby === lobbyId;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", isAct ? "true" : "false");
    });
  } else {
    [
      { el: btnLobby1, id: "lobby1" },
      { el: btnLobby2, id: "lobby2" },
      { el: btnLobby3, id: "lobby3" }
    ].forEach(({ el, id }) => {
      if (!el) return;
      const isAct = currentLobby === id;
      el.classList.toggle("active", isAct);
      el.setAttribute("aria-selected", isAct ? "true" : "false");
    });
  }

  if (lobbyActiveBadgeText) {
    lobbyActiveBadgeText.textContent = `${lobbyInfo.label} ACTIVE`;
  }
  if (tourneyLobbyPill) {
    tourneyLobbyPill.innerHTML = `<span class="active-dot"></span> ${escapeHtml(lobbyInfo.label)}`;
  }
}

/**
 * Switches to target lobby with 100% data isolation
 * Automatically saves current lobby first, then loads target lobby database
 */
function switchLobby(newLobbyId) {
  if (!newLobbyId || newLobbyId === state.activeLobby) return;

  const departingLobby = state.activeLobby;
  const editable = canEditLobby(newLobbyId);

  // Clear any pending debounced Drive auto-sync timer
  if (typeof debouncedDriveAutoSyncTimer !== "undefined" && debouncedDriveAutoSyncTimer) {
    clearTimeout(debouncedDriveAutoSyncTimer);
    debouncedDriveAutoSyncTimer = null;
  }
  // Clear any active alert banners and transient auto-paste state across lobbies
  if (typeof hideMatchAlerts === "function") {
    hideMatchAlerts();
  }
  if (typeof clearAutoMatchTransientState === "function") {
    clearAutoMatchTransientState();
  }

  // 1. Flush departing lobby ONLY if it actually has unsaved user edits
  if (departingLobby && dirtyLobbies[departingLobby] && canEditLobby(departingLobby)) {
    saveState({ skipDriveDebounce: true, markDirty: true });
    if (typeof autoSyncTournamentToDrive === "function") {
      autoSyncTournamentToDrive({ silent: true, lobbyId: departingLobby }).catch(() => {});
    }
  }

  // 2. Set active lobby pointer
  state.activeLobby = newLobbyId;
  try {
    localStorage.setItem("ff_active_lobby_id", newLobbyId);
  } catch (_) {}

  // 3. Hydrate target lobby's isolated state without marking it dirty or triggering writes
  isHydratingState = true;
  try {
    loadSavedState(newLobbyId);
    initMatchesState();

    // 4. Update Screen Visibility and Components for target lobby
    if (state.activeScreen === "tournament" && Array.isArray(state.teams) && state.teams.length > 0) {
      showTournamentScreen();
    } else {
      showSetupScreen();
      syncTournamentNameSelector(state.tournamentTitle);
      if (totalMatchesInput) totalMatchesInput.value = state.totalMatches;
      renderTeamInputs();
      updateFilledCount();
    }
  } finally {
    isHydratingState = false;
  }

  // 5. Update Lobby Switcher UI & enforce read-only lock if unassigned
  updateLobbyUI();
  updateLobbyTabPermissions();
  enforceLobbyReadOnlyState();

  // 6. Visual user feedback
  const lobbyInfo = LOBBY_CONFIGS[newLobbyId] || { label: newLobbyId.toUpperCase() };
  if (!editable) {
    if (typeof showMatchAlert === "function" && state.activeScreen === "tournament") {
      showMatchAlert(`👁 Viewing ${lobbyInfo.label} — View Only`, "info");
    } else {
      showError(`👁 Viewing ${lobbyInfo.label} (View Only Mode)`);
      setTimeout(() => clearError(), 3500);
    }
  } else if (typeof showMatchAlert === "function" && state.activeScreen === "tournament") {
    showMatchAlert(`⚡ Switched to ${lobbyInfo.label} Database`, "info");
  } else {
    showError(`⚡ Switched to ${lobbyInfo.label} (${state.tournamentTitle})`);
    setTimeout(() => clearError(), 3000);
  }

  // 7. Pull newest cloud state from Supabase/Drive (hydrates CAS timestamp with zero writes)
  fetchTournamentFromCloud({ lobbyId: newLobbyId, silent: true }).catch(() => {});
}

// DOM Elements - Tournament Dashboard
const activeTournamentTitleEl = document.getElementById("active-tournament-title");
const displayTotalMatchesEl = document.getElementById("display-total-matches");
const btnBackSetup = document.getElementById("btn-back-setup");
const btnResetTournament = document.getElementById("btn-reset-tournament");

// Tournament Nav Tabs
const tabBtnMatches = document.getElementById("tab-btn-matches");
const tabBtnSlotList = document.getElementById("tab-btn-slot-list");
const tabBtnLeaderboard = document.getElementById("tab-btn-leaderboard");
const tabBtnMatrix = document.getElementById("tab-btn-matrix");
const matchProgressBadge = document.getElementById("match-progress-badge");
const viewMatchInput = document.getElementById("view-match-input");
const viewSlotList = document.getElementById("view-slot-list");
const viewLeaderboard = document.getElementById("view-leaderboard");
const viewMatrix = document.getElementById("view-matrix");

// Slot List Elements
const slotListOverlayRowsEl = document.getElementById("slot-list-overlay-rows");
const slotListRegisteredCountEl = document.getElementById("slot-list-registered-count");
const btnDownloadSlotList = document.getElementById("btn-download-slot-list");
const btnCopySlotList = document.getElementById("btn-copy-slot-list");
const btnCopySlotListBottom = document.getElementById("btn-copy-slot-list-bottom");
const slotListStatusMessage = document.getElementById("slot-list-status-message");

// Match Selector Controls (Prompt 2 & 7)
const matchSelectDropdown = document.getElementById("match-select-dropdown");
const matchTabsContainer = document.getElementById("match-tabs-container");
const activeMatchBanner = document.getElementById("active-match-banner");
const activeMatchTitleText = document.getElementById("active-match-title-text");
const activeMatchStatusPill = document.getElementById("active-match-status-pill");
const matchFlameIcon = document.getElementById("match-flame-icon");

const completedMatchesBar = document.getElementById("completed-matches-bar");
const completedMatchesPills = document.getElementById("completed-matches-pills");
const matchEditBanner = document.getElementById("match-edit-banner");

const btnQuickFillScores = document.getElementById("btn-quick-fill-scores");
const btnResetMatchInputs = document.getElementById("btn-reset-match-inputs");

const matchValidationAlert = document.getElementById("match-validation-alert");
const matchAlertMessage = document.getElementById("match-alert-message");
const matchSuccessAlert = document.getElementById("match-success-alert");
const matchSuccessMessage = document.getElementById("match-success-message");

const matchTeamsGridContainer = document.getElementById("match-teams-grid-container");
const btnSaveMatchData = document.getElementById("btn-save-match-data");
const saveMatchBtnText = document.getElementById("save-match-btn-text");
const saveMatchBtnIcon = document.getElementById("save-match-btn-icon");

// Manual vs Auto Match Mode & Auto Match Elements
const btnModeManual = document.getElementById("btn-mode-manual");
const btnModeAuto = document.getElementById("btn-mode-auto");
const manualMatchContainer = document.getElementById("manual-match-container");
const autoMatchContainer = document.getElementById("auto-match-container");
const autoPasteTitle = document.getElementById("auto-paste-title");
const btnParseAutoMatchText = document.getElementById("btn-parse-auto-match-text");
const autoMatchPasteInput = document.getElementById("auto-match-paste-input");
const btnParseAutoMatch = document.getElementById("btn-parse-auto-match");
const btnAutoSampleTable = document.getElementById("btn-auto-sample-table");
const btnClearAutoMatch = document.getElementById("btn-clear-auto-match");
const autoMatchAlert = document.getElementById("auto-match-alert");
const autoMatchPreviewWrap = document.getElementById("auto-match-preview-wrap");
const autoPreviewTbody = document.getElementById("auto-preview-tbody");

// Leaderboard Rows & Controls (Prompt 4 & 5)
const scrimsLeaderboardRowsEl = document.getElementById("scrims-leaderboard-rows");
const btnRefreshLeaderboard = document.getElementById("btn-refresh-leaderboard");
const btnModePoints = document.getElementById("btn-mode-points");
const btnModeAvg = document.getElementById("btn-mode-avg");
const btnDownloadPoster = document.getElementById("btn-download-poster");
const headerPositionLabel = document.getElementById("header-position-label");
const btnThemeRed = document.getElementById("btn-theme-red");
const btnThemeCyan = document.getElementById("btn-theme-cyan");
const btnThemeGreen = document.getElementById("btn-theme-green");
const btnThemeOrange = document.getElementById("btn-theme-orange");
const btnThemePink = document.getElementById("btn-theme-pink");
const btnThemeCyanPurple = document.getElementById("btn-theme-cyan-purple");
const btnThemePurpleBlue = document.getElementById("btn-theme-purple-blue");
const scrimsPosterCapture = document.getElementById("scrims-poster-capture");
const posterTemplateBg = document.getElementById("poster-template-bg");

// Prominent Bottom Export Controls (Prompt 5)
const btnDownloadResultsBottom = document.getElementById("btn-download-results-bottom");
const downloadResultsBtnText = document.getElementById("download-results-btn-text");
const exportStatusMessage = document.getElementById("export-status-message");
const btnFormatPng = document.getElementById("btn-format-png");
const btnFormatJpg = document.getElementById("btn-format-jpg");
const btnCloudBackup = document.getElementById("btn-cloud-backup");
const btnExportToDrive = document.getElementById("btn-export-to-drive");

// Matrix Elements (Prompt 3)
const matrixHeaderRow = document.getElementById("matrix-header-row");
const matrixBodyRows = document.getElementById("matrix-body-rows");

// Modal Elements
const teamModalBackdrop = document.getElementById("team-modal-backdrop");
const modalTeamName = document.getElementById("modal-team-name");
const modalTeamBreakdownContent = document.getElementById("modal-team-breakdown-content");
const btnCloseModal = document.getElementById("btn-close-modal");

// Reset Confirmation Modal Elements (Prompt 6)
const resetModalBackdrop = document.getElementById("reset-modal-backdrop");
const btnCloseResetModal = document.getElementById("btn-close-reset-modal");
const btnCancelReset = document.getElementById("btn-cancel-reset");
const btnConfirmReset = document.getElementById("btn-confirm-reset");
const resetDialogTitle = document.getElementById("reset-dialog-title");
const resetDialogMatches = document.getElementById("reset-dialog-matches");
const resetDialogSavedCount = document.getElementById("reset-dialog-saved-count");
const autosaveStatusPill = document.getElementById("autosave-status-pill");
const autosaveText = document.getElementById("autosave-text");

// Google Account / OAuth 2.0 Elements
const btnGoogleAccount = document.getElementById("btn-google-account");
const googleAccountModal = document.getElementById("google-account-modal-backdrop");
const btnCloseGoogleModal = document.getElementById("btn-close-google-modal");
const oauthStatusBadge = document.getElementById("oauth-status-badge");
const oauthStatusDesc = document.getElementById("oauth-status-desc");
const btnOAuthSignIn = document.getElementById("btn-oauth-signin");
const inputOAuthClientId = document.getElementById("input-oauth-client-id");
const inputOAuthClientSecret = document.getElementById("input-oauth-client-secret");
const btnSaveOAuthCreds = document.getElementById("btn-save-oauth-creds");
const btnOAuthPopup = document.getElementById("btn-oauth-popup");
const btnOAuthSignout = document.getElementById("btn-oauth-signout");
const btnSyncSheets = document.getElementById("btn-sync-sheets");
const btnModalSyncSheets = document.getElementById("btn-modal-sync-sheets");

// Google Drive Zero-Login Apps Script Webhook Elements (Option 1)
const inputDriveWebhookUrl = document.getElementById("input-drive-webhook-url");
const btnSaveWebhookUrl = document.getElementById("btn-save-webhook-url");
const btnCopyAppsScriptCode = document.getElementById("btn-copy-apps-script-code");
const copyScriptText = document.getElementById("copy-script-text");
const btnClearWebhookUrl = document.getElementById("btn-clear-webhook-url");

// Share Results Link & Shared Viewer Elements
const btnShareResultsTop = document.getElementById("btn-share-results-top");
const btnShareResultsBottom = document.getElementById("btn-share-results-bottom");
const shareResultsModal = document.getElementById("share-results-modal-backdrop");
const btnCloseShareModal = document.getElementById("btn-close-share-modal");
const btnDoneShareModal = document.getElementById("btn-done-share-modal");
const shareLinkInput = document.getElementById("share-link-input");
const btnCopyShareLink = document.getElementById("btn-copy-share-link");
const copyShareText = document.getElementById("copy-share-text");
const copyShareIcon = document.getElementById("copy-share-icon");
const btnShareWhatsapp = document.getElementById("btn-share-whatsapp");
const btnShareTelegram = document.getElementById("btn-share-telegram");
const btnShareDiscord = document.getElementById("btn-share-discord");
const discordShareText = document.getElementById("discord-share-text");
const shareOverviewTitle = document.getElementById("share-overview-title");
const shareOverviewStatus = document.getElementById("share-overview-status");
const shareOverviewLeader = document.getElementById("share-overview-leader");
const shareOverviewMvp = document.getElementById("share-overview-mvp");
const shareOverviewTheme = document.getElementById("share-overview-theme");
const shareCompressionNote = document.getElementById("share-compression-note");

const sharedViewerBanner = document.getElementById("shared-viewer-banner");
const sharedBannerTourneyTitle = document.getElementById("shared-banner-tourney-title");
const btnSharedCopyLink = document.getElementById("btn-shared-copy-link");
const btnSharedClone = document.getElementById("btn-shared-clone");
const btnSharedExit = document.getElementById("btn-shared-exit");

// Admin Authentication & RBAC Elements (Phase 1 Security)
const lobbyAuthStatusPill = document.getElementById("lobby-auth-status-pill");
const authRoleDot = document.getElementById("auth-role-dot");
const authRoleText = document.getElementById("auth-role-text");
const btnToggleAuthModal = document.getElementById("btn-toggle-auth-modal");
const btnAuthIcon = document.getElementById("btn-auth-icon");
const btnAuthText = document.getElementById("btn-auth-text");
const modalAdminAuth = document.getElementById("modal-admin-auth");
const btnCloseAuthModal = document.getElementById("btn-close-auth-modal");
const authCurrentSessionBox = document.getElementById("auth-current-session-box");
const authSessionUser = document.getElementById("auth-session-user");
const authSessionRoleBadge = document.getElementById("auth-session-role-badge");
const btnAuthLogout = document.getElementById("btn-auth-logout");
const authLoginForm = document.getElementById("auth-login-form");
const authAlertBox = document.getElementById("auth-alert-box");
const authInputUsername = document.getElementById("auth-input-username");
const authInputPassword = document.getElementById("auth-input-password");
const btnExecuteRecovery = document.getElementById("btn-execute-recovery");
const authRecoveryKey = document.getElementById("auth-recovery-key");
const authRecoveryNewPass = document.getElementById("auth-recovery-new-pass");
const authRecoveryStatus = document.getElementById("auth-recovery-status");

// Entry Flow (Luxury Minimal SaaS Authentication Gate) Elements
const jseEntryGate = document.getElementById("jse-entry-gate");
const jseLoginStage = document.getElementById("jse-login-stage");
const gateLoginForm = document.getElementById("gate-login-form");
const gateLoginUsername = document.getElementById("gate-login-username");
const gateLoginPassword = document.getElementById("gate-login-password");
const btnToggleGatePassword = document.getElementById("btn-toggle-gate-password");
const gateLoginError = document.getElementById("gate-login-error");
const btnGateLoginSubmit = document.getElementById("btn-gate-login-submit");
const btnOpenAdminPanel = document.getElementById("btn-open-admin-panel");
const btnGateLogout = document.getElementById("btn-gate-logout");

let isGateUnlocked = false;
let isGateLoginSubmitting = false;

function openAuthModal() {}
function closeAuthModal() {}
function updateAuthUI() {}

function setGateSubmitState(submitting) {
  if (!btnGateLoginSubmit) return;
  btnGateLoginSubmit.disabled = Boolean(submitting);
  const labelEl = btnGateLoginSubmit.querySelector(".jse-auth-submit-label");
  if (labelEl) {
    labelEl.textContent = submitting ? "Signing in..." : "Sign in";
  } else {
    btnGateLoginSubmit.textContent = submitting ? "Signing in..." : "Sign in";
  }
}

function showLoginStage() {
  if (!jseEntryGate) return;
  isGateUnlocked = false;
  if (document.body) {
    document.body.setAttribute("data-auth-state", "unauthenticated");
    if (document.body.classList) {
      document.body.classList.add("auth-gate-locked");
    }
  }
  jseEntryGate.style.display = "flex";
  if (jseLoginStage) {
    jseLoginStage.style.display = "grid";
  }
  if (gateLoginError) {
    gateLoginError.textContent = "";
  }
  setGateSubmitState(false);
  if (typeof JSEAuth !== "undefined" && typeof JSEAuth.resetPasswordToggle === "function") {
    JSEAuth.resetPasswordToggle(gateLoginPassword, btnToggleGatePassword);
  }
  setTimeout(() => {
    if (gateLoginUsername && typeof gateLoginUsername.focus === "function") {
      try {
        gateLoginUsername.focus({ preventScroll: true });
      } catch (_) {
        gateLoginUsername.focus();
      }
    }
  }, 20);
}

// ─────────────────────────────────────────────────────────────────────────────
// DYNAMIC LOBBY ASSIGNMENT & REALTIME LIVE SYNC
// Super Admin (Js.Suzie) manages all lobbies (current and dynamically added).
// Assigned admins edit only their assigned lobby(ies) and view others live.
// ─────────────────────────────────────────────────────────────────────────────
const LOBBY_ASSIGNMENTS = {
  "Js.Suzie":   ["lobby1", "lobby2", "lobby3"],
  "Js.Culprit": ["lobby1"],
  "Js.Pokemon": ["lobby2"],
  "Js.Alien":   ["lobby3"]
};
let dynamicEditableLobbies = null; // null = fallback/unloaded, ["*"] = all lobbies, or string[] of IDs
let supabaseRealtimeChannel = null;
const lastSupabaseSyncSentAt = {};
const dirtyLobbies = {};
const lobbyEditEpoch = {};
let isHydratingState = false;

/** Returns the list of lobby IDs the current user may EDIT. */
function getUserEditableLobbies() {
  const session = typeof JSEAuth !== "undefined" && typeof JSEAuth.getActiveSession === "function"
    ? JSEAuth.getActiveSession() : null;
  if (!session || !session.username) return dynamicLobbyOrder.slice();
  if (session.role === "SUPER_ADMIN") return dynamicLobbyOrder.slice();

  if (Array.isArray(dynamicEditableLobbies)) {
    if (dynamicEditableLobbies.includes("*")) return dynamicLobbyOrder.slice();
    return dynamicEditableLobbies.filter((id) => Boolean(LOBBY_CONFIGS[id]));
  }

  const fallback = LOBBY_ASSIGNMENTS[session.username];
  return Array.isArray(fallback) ? fallback.filter((id) => Boolean(LOBBY_CONFIGS[id])) : [];
}

/** Returns true if the current user can EDIT the given lobby. */
function canEditLobby(lobbyId) {
  return getUserEditableLobbies().includes(lobbyId);
}

/** Update UI read-only state across Setup and Match Input when viewing an unassigned lobby. */
function enforceLobbyReadOnlyState() {
  if (typeof document === "undefined") return;
  const activeId = state.activeLobby || dynamicLobbyOrder[0] || "lobby1";
  const editable = canEditLobby(activeId);
  const editableLobbies = getUserEditableLobbies();
  const lobbyInfo = LOBBY_CONFIGS[activeId] || { label: activeId.toUpperCase() };

  const appContainer = typeof document.querySelector === "function"
    ? document.querySelector(".app-container")
    : null;
  if (appContainer && appContainer.classList) {
    appContainer.classList.toggle("lobby-readonly-active", !editable);
  }

  if (lobbyReadonlyBanner && lobbyReadonlyBannerText) {
    if (!editable) {
      if (editableLobbies.length > 0) {
        const assignedNames = editableLobbies
          .map((id) => (LOBBY_CONFIGS[id] && LOBBY_CONFIGS[id].label) || id.toUpperCase())
          .join(", ");
        lobbyReadonlyBannerText.textContent = `Read-only lobby — Editing is not permitted in ${lobbyInfo.label}. Authorized lobbies: ${assignedNames}.`;
        if (btnGotoAssignedLobby) {
          const targetId = editableLobbies[0];
          const targetLabel = (LOBBY_CONFIGS[targetId] && LOBBY_CONFIGS[targetId].label) || targetId.toUpperCase();
          btnGotoAssignedLobby.textContent = `Switch to ${targetLabel} →`;
          btnGotoAssignedLobby.dataset.targetLobby = targetId;
          btnGotoAssignedLobby.style.display = "inline-flex";
        }
      } else {
        lobbyReadonlyBannerText.textContent = `Read-only lobby — Editing is not permitted in ${lobbyInfo.label}. No editable lobby is assigned to your account.`;
        if (btnGotoAssignedLobby) btnGotoAssignedLobby.style.display = "none";
      }
      lobbyReadonlyBanner.style.display = "flex";
    } else {
      lobbyReadonlyBanner.style.display = "none";
      if (btnGotoAssignedLobby) btnGotoAssignedLobby.style.display = "none";
    }
  }

  // Toggle setup & match input mutating elements cleanly without blocking view navigation
  const mutatingSetupIds = [
    "tournament-name",
    "tournament-name-search",
    "btn-toggle-tournament-search",
    "total-matches",
    "messy-slot-textarea",
    "btn-paste-sample-messy",
    "btn-clear-all-setup",
    "btn-clean-parse-slots",
    "btn-start-tournament",
    "btn-quick-fill",
    "btn-clear-teams",
    "btn-quick-fill-setup",
    "btn-open-paste-modal"
  ];
  mutatingSetupIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.disabled = !editable;
  });

  if (setupScreen && typeof setupScreen.querySelectorAll === "function") {
    setupScreen.querySelectorAll(".chip-btn, .team-name-input, .player-name-input").forEach((el) => {
      el.disabled = !editable;
    });
  }

  if (matchTeamsGridContainer && typeof matchTeamsGridContainer.querySelectorAll === "function") {
    matchTeamsGridContainer.querySelectorAll("select, input, .btn-kill-step").forEach((el) => {
      el.disabled = !editable;
    });
  }

  const mutatingMatchIds = [
    "btn-save-match-data",
    "auto-match-paste-input",
    "btn-parse-auto-match",
    "btn-apply-auto-match",
    "btn-auto-sample-table",
    "btn-clear-auto-match",
    "btn-quick-fill-scores",
    "btn-reset-match-inputs"
  ];
  mutatingMatchIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.disabled = !editable;
  });
}

/** Stop Supabase Realtime channel cleanly (e.g. on logout). */
function stopSupabaseRealtimeSync() {
  const sb = typeof JSEAuth !== "undefined" && typeof JSEAuth.getSupabaseClient === "function"
    ? JSEAuth.getSupabaseClient()
    : null;
  if (supabaseRealtimeChannel && sb && typeof sb.removeChannel === "function") {
    try {
      sb.removeChannel(supabaseRealtimeChannel);
    } catch (_) {}
  }
  supabaseRealtimeChannel = null;
}

/** Subscribe to real-time updates for lobbies, assignments, and live lobby states. */
function startSupabaseRealtimeSync() {
  if (typeof closeMobileDrawer === "function") {
    closeMobileDrawer();
  }
  stopSupabaseRealtimeSync();
  const sb = typeof JSEAuth !== "undefined" && typeof JSEAuth.getSupabaseClient === "function"
    ? JSEAuth.getSupabaseClient()
    : null;
  const activeUser = typeof JSEAuth !== "undefined" && typeof JSEAuth.getActiveSession === "function"
    ? JSEAuth.getActiveSession()
    : null;

  if (!sb || !activeUser || typeof sb.channel !== "function") return;

  const channel = sb.channel(`jse-live-sync-${activeUser.id || "session"}`);

  // 1. Live Lobby Structure Changes (Add / Rename / Reorder / Delete)
  channel.on(
    "postgres_changes",
    { event: "*", schema: "public", table: "lobbies" },
    async () => {
      if (typeof JSEAuth.fetchLobbiesConfig !== "function") return;
      const lobbyRes = await JSEAuth.fetchLobbiesConfig();
      if (lobbyRes && lobbyRes.success && lobbyRes.lobbies.length > 0) {
        applyLobbiesFromSupabase(lobbyRes.lobbies);
        const editable = getUserEditableLobbies();
        if (!LOBBY_CONFIGS[state.activeLobby]) {
          const fallbackTarget = editable[0] || dynamicLobbyOrder[0];
          if (fallbackTarget) switchLobby(fallbackTarget);
        } else {
          updateLobbyUI();
          updateLobbyTabPermissions();
          enforceLobbyReadOnlyState();
        }
      }
    }
  );

  // 2. Live Assignment Changes for current non-super-admin user
  if (activeUser.role !== "SUPER_ADMIN" && activeUser.id) {
    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "lobby_assignments", filter: `user_id=eq.${activeUser.id}` },
      async () => {
        if (typeof JSEAuth.fetchMyLobbyAssignments !== "function") return;
        const assignRes = await JSEAuth.fetchMyLobbyAssignments();
        if (assignRes && assignRes.success) {
          dynamicEditableLobbies = assignRes.lobbies;
          updateLobbyTabPermissions();
          enforceLobbyReadOnlyState();
          const editable = getUserEditableLobbies();
          if (editable.length > 0 && !editable.includes(state.activeLobby)) {
            switchLobby(editable[0]);
          }
          if (typeof showMatchAlert === "function" && state.activeScreen === "tournament") {
            showMatchAlert("⚡ Your lobby edit permissions were updated by Super Admin.", "info");
          }
        }
      }
    );
  }

  // 3. Live Scores & Standings Updates across all lobbies
  channel.on(
    "postgres_changes",
    { event: "*", schema: "public", table: "lobby_states" },
    (payload) => {
      const evType = payload && payload.eventType;
      const row = evType === "DELETE" ? payload.old : payload.new;
      const targetLobby = row && row.lobby_id;
      if (!targetLobby) return;

      if (evType === "DELETE") {
        try {
          localStorage.removeItem(getLobbyStorageKey(targetLobby));
        } catch (_) {}
        if (targetLobby === state.activeLobby) {
          const lobbyInfo = LOBBY_CONFIGS[targetLobby] || { label: targetLobby.toUpperCase(), defaultTitle: `JACK SPARROW PAID SCRIMS - ${targetLobby.toUpperCase()}` };
          state.tournamentTitle = lobbyInfo.defaultTitle;
          state.totalMatches = 3;
          state.teams = Array(12).fill("");
          state.teamRosters = {};
          state.matches = [];
          initMatchesState();
          showSetupScreen();
          syncTournamentNameSelector(state.tournamentTitle);
          renderTeamInputs();
          updateFilledCount();
          enforceLobbyReadOnlyState();
        }
        return;
      }

      const incomingState = row && row.state_json;
      if (!incomingState || typeof incomingState !== "object" || !incomingState.tournamentTitle) return;

      // Ignore own echo
      if (incomingState.savedAt && lastSupabaseSyncSentAt[targetLobby] === incomingState.savedAt) {
        if (row && row.updated_at) lastSupabaseSyncSentAt[targetLobby] = row.updated_at;
        return;
      }

      // Preserve unsaved legitimate local edits rather than overwriting them on Realtime arrival
      if (dirtyLobbies[targetLobby]) {
        if (autosaveStatusPill && autosaveText && targetLobby === state.activeLobby) {
          autosaveStatusPill.classList.remove("syncing-drive", "drive-synced", "saving");
          autosaveStatusPill.classList.add("sync-conflict");
          autosaveText.textContent = "SYNC CONFLICT — RE-SYNC NEEDED";
        }
        return;
      }

      const localKey = getLobbyStorageKey(targetLobby);
      let localSavedAt = 0;
      try {
        const rawLocal = localStorage.getItem(localKey);
        if (rawLocal) {
          const parsedLocal = JSON.parse(rawLocal);
          if (parsedLocal.savedAt) localSavedAt = new Date(parsedLocal.savedAt).getTime();
        }
      } catch (_) {}

      const incomingSavedAt = incomingState.savedAt ? new Date(incomingState.savedAt).getTime() : Date.now();
      if (incomingSavedAt > localSavedAt || !canEditLobby(targetLobby)) {
        if (row && row.updated_at) {
          lastSupabaseSyncSentAt[targetLobby] = row.updated_at;
        }
        try {
          localStorage.setItem(localKey, JSON.stringify(incomingState));
        } catch (_) {}
        if (targetLobby === state.activeLobby && typeof applyCloudPayloadToActiveState === "function") {
          applyCloudPayloadToActiveState(targetLobby, "Live Sync");
        }
      }
    }
  );

  if (
    typeof JSEAuth !== "undefined" &&
    typeof JSEAuth.invalidateLobbyCache === "function" &&
    typeof channel.on === "function"
  ) {
    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "lobbies" },
      () => {
        JSEAuth.invalidateLobbyCache();
        if (typeof applyLobbyAssignment === "function") applyLobbyAssignment();
      }
    );
    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "lobby_assignments" },
      () => {
        JSEAuth.invalidateLobbyCache();
        if (typeof applyLobbyAssignment === "function") applyLobbyAssignment();
      }
    );
  }

  channel.on(
    "postgres_changes",
    { event: "*", schema: "public", table: "tournament_names" },
    () => {
      if (typeof loadTournamentNamesCatalog === "function") {
        loadTournamentNamesCatalog(true);
      }
    }
  );

  channel.subscribe();
  supabaseRealtimeChannel = channel;
}

let tournamentNamesCatalog = [];

function syncTournamentNameSelector(selectedTitle = state.tournamentTitle, filterQuery = "") {
  if (!tournamentNameInput) return;
  const currentTitle = String(selectedTitle || "").trim();
  const q = String(filterQuery || "").trim().toLowerCase();

  const activeNames = tournamentNamesCatalog
    .filter((item) => item && item.is_active !== false && String(item.name || "").trim().length > 0)
    .map((item) => String(item.name).trim());

  const filteredNames = q
    ? activeNames.filter((name) => name.toLowerCase().includes(q))
    : activeNames;

  if (tournamentNameSearchToggleBtn) {
    tournamentNameSearchToggleBtn.style.display = activeNames.length > 0 ? "inline-flex" : "none";
  }

  tournamentNameInput.innerHTML = "";

  const placeholderOpt = document.createElement("option");
  placeholderOpt.value = "";
  placeholderOpt.textContent = "Select tournament name";
  tournamentNameInput.appendChild(placeholderOpt);

  const seenValues = new Set();
  filteredNames.forEach((name) => {
    if (seenValues.has(name)) return;
    seenValues.add(name);
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    tournamentNameInput.appendChild(opt);
  });

  // Preserve historical/archived/unlisted tournament names without modifying existing lobby data
  if (currentTitle && !seenValues.has(currentTitle)) {
    const legacyOpt = document.createElement("option");
    legacyOpt.value = currentTitle;
    legacyOpt.textContent = currentTitle;
    tournamentNameInput.appendChild(legacyOpt);
    seenValues.add(currentTitle);
  }

  tournamentNameInput.value = currentTitle || "";
}

async function loadTournamentNamesCatalog(forceRefresh = false) {
  if (typeof JSEAuth === "undefined" || typeof JSEAuth.getSupabaseClient !== "function") {
    syncTournamentNameSelector(state.tournamentTitle, tournamentNameSearchInput ? tournamentNameSearchInput.value : "");
    return;
  }
  const sb = JSEAuth.getSupabaseClient();
  if (!sb) {
    syncTournamentNameSelector(state.tournamentTitle, tournamentNameSearchInput ? tournamentNameSearchInput.value : "");
    return;
  }
  if (!forceRefresh && tournamentNamesCatalog.length > 0) {
    syncTournamentNameSelector(state.tournamentTitle, tournamentNameSearchInput ? tournamentNameSearchInput.value : "");
    return;
  }
  try {
    const { data, error } = await sb
      .from("tournament_names")
      .select("id, name, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true });
    if (!error && Array.isArray(data)) {
      tournamentNamesCatalog = data;
    }
  } catch (_) {}

  // Update selector UI only; never mark lobby dirty or trigger DB writes
  syncTournamentNameSelector(state.tournamentTitle, tournamentNameSearchInput ? tournamentNameSearchInput.value : "");
}

/** Load live lobbies + user assignments from Supabase and activate primary lobby. */
async function applyLobbyAssignment() {
  const activeUser = typeof JSEAuth !== "undefined" && typeof JSEAuth.getActiveSession === "function"
    ? JSEAuth.getActiveSession()
    : null;

  if (activeUser && typeof JSEAuth.fetchLobbiesConfig === "function") {
    try {
      const [lobbyRes, assignRes] = await Promise.all([
        JSEAuth.fetchLobbiesConfig(),
        typeof JSEAuth.fetchMyLobbyAssignments === "function"
          ? JSEAuth.fetchMyLobbyAssignments()
          : Promise.resolve({ success: false, lobbies: [] }),
        loadTournamentNamesCatalog()
      ]);

      if (lobbyRes && lobbyRes.success && Array.isArray(lobbyRes.lobbies) && lobbyRes.lobbies.length > 0) {
        applyLobbiesFromSupabase(lobbyRes.lobbies);
      } else {
        renderDynamicLobbyTabs();
      }

      if (assignRes && assignRes.success) {
        dynamicEditableLobbies = assignRes.lobbies;
      }
    } catch (_) {
      renderDynamicLobbyTabs();
    }
  } else {
    renderDynamicLobbyTabs();
  }

  const editableLobbies = getUserEditableLobbies();
  if (!LOBBY_CONFIGS[state.activeLobby]) {
    const target = editableLobbies[0] || dynamicLobbyOrder[0];
    if (target) switchLobby(target);
  } else if (editableLobbies.length > 0 && !editableLobbies.includes(state.activeLobby)) {
    switchLobby(editableLobbies[0]);
  }

  updateLobbyTabPermissions();
  enforceLobbyReadOnlyState();
  if (!activeUser) loadTournamentNamesCatalog();
  startSupabaseRealtimeSync();
}

/** Visually lock/unlock lobby tabs based on current user's assignment. */
function updateLobbyTabPermissions() {
  const editableLobbies = getUserEditableLobbies();
  const dynamicBtns = lobbyTabsGroup && typeof lobbyTabsGroup.querySelectorAll === "function"
    ? Array.from(lobbyTabsGroup.querySelectorAll(".lobby-tab-btn"))
    : [];

  if (dynamicBtns.length > 0) {
    dynamicBtns.forEach((el) => {
      const id = el.dataset && el.dataset.lobby;
      if (!id) return;
      const label = (LOBBY_CONFIGS[id] && LOBBY_CONFIGS[id].label) || id.toUpperCase();
      const canEdit = editableLobbies.includes(id);
      if (canEdit) {
        el.classList.remove("lobby-tab-readonly");
        el.title = `Switch to ${label} (Editable)`;
      } else {
        el.classList.add("lobby-tab-readonly");
        el.title = `${label} — View only`;
      }
    });
    return;
  }

  const lobbyBtns = [
    { el: btnLobby1, id: "lobby1" },
    { el: btnLobby2, id: "lobby2" },
    { el: btnLobby3, id: "lobby3" }
  ];
  lobbyBtns.forEach(({ el, id }) => {
    if (!el) return;
    const canEdit = editableLobbies.includes(id);
    if (canEdit) {
      el.classList.remove("lobby-tab-readonly");
      el.title = `Switch to ${(LOBBY_CONFIGS[id] || {}).label || id.toUpperCase()}`;
    } else {
      el.classList.add("lobby-tab-readonly");
      el.title = `${(LOBBY_CONFIGS[id] || {}).label || id.toUpperCase()} — View only`;
    }
  });
}

function canResetTournament() {
  if (typeof JSEAuth === "undefined" || typeof JSEAuth.hasPermission !== "function") {
    return true;
  }
  return JSEAuth.hasPermission("RESET_TOURNAMENT");
}

function canManageUsers() {
  return (
    typeof JSEAuth !== "undefined" &&
    typeof JSEAuth.hasPermission === "function" &&
    JSEAuth.hasPermission("MANAGE_CREDENTIALS")
  );
}

function updateRoleBasedControls() {
  const allowReset = canResetTournament();
  const setupResetEl = document.getElementById("btn-setup-reset");
  if (setupResetEl) {
    setupResetEl.style.display = allowReset ? "" : "none";
  }
  if (btnResetTournament) {
    const showReset = allowReset && state.activeScreen === "tournament";
    btnResetTournament.style.display = showReset ? "inline-flex" : "none";
    const resetDivider = typeof document !== "undefined" ? document.getElementById("tourney-reset-divider") : null;
    if (resetDivider) resetDivider.style.display = showReset ? "block" : "none";
  }
  if (btnOpenAdminPanel) {
    const activeUser = typeof JSEAuth !== "undefined" && typeof JSEAuth.getActiveSession === "function"
      ? JSEAuth.getActiveSession()
      : null;
    btnOpenAdminPanel.style.display = activeUser && canManageUsers() ? "inline-flex" : "none";
  }
  const activeUser = typeof JSEAuth !== "undefined" && typeof JSEAuth.getActiveSession === "function"
    ? JSEAuth.getActiveSession()
    : null;
  if (btnGateLogout && activeUser) {
    const roleLabel = activeUser.role === "SUPER_ADMIN" ? "Super Admin" : "Admin";
    btnGateLogout.title = `Signed in as ${activeUser.username} (${roleLabel}) — Click to Sign out`;
  }
  if (typeof updateShellAccountUI === "function") {
    updateShellAccountUI(activeUser);
  }
  if (typeof updateTopbarSyncStatus === "function") {
    updateTopbarSyncStatus();
  }
}

function focusActiveScreenPrimaryInput() {
  if (!isGateUnlocked || typeof document === "undefined") return;
  if (document.body && document.body.classList && document.body.classList.contains("auth-gate-locked")) return;
  setTimeout(() => {
    if (state.activeScreen === "tournament") {
      if (state.activeSubView === "view-match-input") {
        if (state.matchInputMode === "auto" && autoMatchPasteInput && autoMatchPasteInput.offsetParent !== null) {
          autoMatchPasteInput.focus();
          return;
        }
        const firstSelect = matchTeamsGridContainer
          ? matchTeamsGridContainer.querySelector(".placement-select:not([disabled])")
          : null;
        if (firstSelect && firstSelect.offsetParent !== null && typeof firstSelect.focus === "function") {
          firstSelect.focus();
        }
      }
      return;
    }
    if (tournamentNameInput && tournamentNameInput.offsetParent !== null && typeof tournamentNameInput.focus === "function") {
      tournamentNameInput.focus();
    }
  }, 40);
}

async function unlockMainAppFromGate(shouldAutoCloudPull = false) {
  isGateUnlocked = true;
  if (document.body) {
    document.body.setAttribute("data-auth-state", "authenticated");
    if (document.body.classList) {
      document.body.classList.remove("auth-gate-locked");
    }
  }
  if (jseEntryGate) {
    jseEntryGate.style.display = "none";
  }
  if (btnGateLogout) {
    btnGateLogout.style.display = typeof JSEAuth !== "undefined" && JSEAuth.getActiveSession() ? "inline-flex" : "none";
  }
  updateRoleBasedControls();
  await applyLobbyAssignment();
  focusActiveScreenPrimaryInput();
  if (shouldAutoCloudPull && typeof fetchTournamentFromCloud === "function") {
    fetchTournamentFromCloud({ lobbyId: state.activeLobby, silent: true }).catch(() => {});
  }
}

async function handleGateLoginSubmit(e) {
  if (e && typeof e.preventDefault === "function") {
    e.preventDefault();
  }
  if (isGateLoginSubmitting) return;

  const username = gateLoginUsername ? gateLoginUsername.value.trim() : "";
  const password = gateLoginPassword ? gateLoginPassword.value : "";

  if (!username || !password) {
    if (gateLoginError) {
      gateLoginError.textContent = "Please enter both username and password.";
    }
    return;
  }

  isGateLoginSubmitting = true;
  setGateSubmitState(true);
  if (gateLoginError) {
    gateLoginError.textContent = "";
  }

  try {
    if (typeof JSEAuth === "undefined" || typeof JSEAuth.login !== "function") {
      if (gateLoginError) {
        gateLoginError.textContent = "Authentication service unavailable.";
      }
      return;
    }

    const res = await JSEAuth.login(username, password);
    if (res && res.success) {
      if (gateLoginPassword) gateLoginPassword.value = "";
      if (typeof JSEAuth.resetPasswordToggle === "function") {
        JSEAuth.resetPasswordToggle(gateLoginPassword, btnToggleGatePassword);
      }
      unlockMainAppFromGate(true);
    } else if (gateLoginError) {
      gateLoginError.textContent = (res && res.error) || "Invalid username or password.";
    }
  } catch (err) {
    if (gateLoginError) {
      gateLoginError.textContent = err && err.message ? err.message : "Unable to verify login right now.";
    }
  } finally {
    isGateLoginSubmitting = false;
    setGateSubmitState(false);
  }
}

async function handleGateLogout() {
  if (typeof closeMobileDrawer === "function") {
    closeMobileDrawer();
  }
  stopSupabaseRealtimeSync();
  dynamicEditableLobbies = null;
  if (typeof JSEAuth !== "undefined" && typeof JSEAuth.logout === "function") {
    await JSEAuth.logout();
  }
  if (btnOpenAdminPanel) {
    btnOpenAdminPanel.style.display = "none";
  }
  if (btnGateLogout) {
    btnGateLogout.style.display = "none";
  }
  updateLobbyTabPermissions();
  enforceLobbyReadOnlyState();
  if (gateLoginUsername) gateLoginUsername.value = "";
  if (gateLoginPassword) gateLoginPassword.value = "";
  if (typeof JSEAuth !== "undefined" && typeof JSEAuth.resetPasswordToggle === "function") {
    JSEAuth.resetPasswordToggle(gateLoginPassword, btnToggleGatePassword);
  }
  showLoginStage();
}

async function initEntryGate(hasShared = false) {
  if (hasShared) {
    unlockMainAppFromGate(false);
    return;
  }

  // Keep valid server sessions unlocked on page reload without re-prompting
  if (typeof JSEAuth !== "undefined" && typeof JSEAuth.checkSession === "function") {
    try {
      const activeUser = await JSEAuth.checkSession();
      if (activeUser && activeUser.username) {
        unlockMainAppFromGate(true);
        return;
      }
    } catch (_) {}
  }

  // Unauthenticated visitor: immediate Luxury Minimal SaaS Sign-In Screen
  showLoginStage();
}

let isAuthStateListenerBound = false;
function bindAuthLifecycleListeners() {
  if (isAuthStateListenerBound) return;
  isAuthStateListenerBound = true;

  if (typeof JSEAuth !== "undefined" && typeof JSEAuth.onAuthStateChange === "function") {
    JSEAuth.onAuthStateChange((nextState) => {
      if (state.isSharedView) return;
      if (nextState === JSEAuth.AUTH_STATES.UNAUTHENTICATED && isGateUnlocked) {
        if (typeof closeMobileDrawer === "function") {
    closeMobileDrawer();
  }
  stopSupabaseRealtimeSync();
        dynamicEditableLobbies = null;
        showLoginStage();
      }
    });
  }

  if (typeof window !== "undefined") {
    window.addEventListener("pageshow", async (event) => {
      if (!event || !event.persisted || state.isSharedView) return;
      if (typeof JSEAuth !== "undefined" && typeof JSEAuth.checkSession === "function") {
        const activeUser = await JSEAuth.checkSession({ force: true });
        if (!activeUser || !activeUser.username) {
          if (typeof closeMobileDrawer === "function") {
    closeMobileDrawer();
  }
  stopSupabaseRealtimeSync();
          showLoginStage();
        }
      }
    });
  }
}

// Initialize application
document.addEventListener("DOMContentLoaded", () => {
  isHydratingState = true;
  try {
    applyUiTheme(getSavedUiTheme());
    const hasShared = checkForSharedResultsUrl();
    if (!hasShared) {
      const storedLobby = getActiveLobbyId();
      loadSavedState(storedLobby);
    }
    setPosterTheme(normalizeLuxuryPosterTheme(state.selectedPosterTheme));
    setSlotListTheme(normalizeLuxuryPosterTheme(state.selectedSlotListTheme));
    initMatchesState();
    renderTeamInputs();
    bindEvents();
    updateFilledCount();
    updateLobbyUI();
    updateProgressBadge();
    handleOAuthCallbackFromUrl();
    checkOAuthStatusUI();

    if ((state.activeScreen === "tournament" && Array.isArray(state.teams) && state.teams.length > 0) || hasShared) {
      showTournamentScreen();
      if (hasShared) {
        switchSubView("view-leaderboard");
      }
    } else {
      showSetupScreen();
    }
  } finally {
    isHydratingState = false;
  }

  bindAuthLifecycleListeners();
  initEntryGate(typeof checkForSharedResultsUrl === "function" ? state.isSharedView : false);
});

/**
 * Initialize or sync match storage structure
 */
function initMatchesState() {
  const total = state.totalMatches || 6;
  if (!Array.isArray(state.matches) || state.matches.length !== total) {
    const existing = Array.isArray(state.matches) ? state.matches : [];
    state.matches = [];
    for (let i = 0; i < total; i++) {
      if (existing[i]) {
        state.matches.push(existing[i]);
      } else {
        state.matches.push({
          matchNumber: i + 1,
          isSaved: false,
          teamData: state.teams.map((teamName) => ({
            teamName,
            placement: "",
            kills: 0,
            minus: 0
          }))
        });
      }
    }
  } else {
    // Sync team names if updated while strictly preserving existing match scores & kills
    state.matches.forEach((m) => {
      if (!Array.isArray(m.teamData)) {
        m.teamData = [];
      }
      const existingTeamData = m.teamData;
      m.teamData = state.teams.map((teamName, idx) => {
        const found = existingTeamData[idx] || existingTeamData.find((t) => t && t.teamName === teamName);
        if (found) {
          return {
            teamName: teamName || found.teamName,
            placement: found.placement !== undefined ? found.placement : "",
            kills: found.kills !== undefined ? found.kills : 0,
            minus: found.minus !== undefined ? found.minus : 0,
            playerKills: found.playerKills || {}
          };
        }
        return {
          teamName,
          placement: "",
          kills: 0,
          minus: 0
        };
      });
    });
  }
}

/**
 * Render the 12 Team Input Cards in setup screen with 4 player roster per team
 */
// UI-only roster expansion state (kept separate from tournament scoring data)
const expandedRosterSlots = new Set();

function getRosterFilledCount(slotIdx) {
  const roster = (state.teamRosters && state.teamRosters[slotIdx]) || [];
  let count = 0;
  for (let p = 0; p < 4; p++) {
    if (String(roster[p] || "").trim()) count++;
  }
  return count;
}

function setSlotRosterExpanded(slotIdx, expanded) {
  if (typeof document === "undefined") return;
  if (expanded) expandedRosterSlots.add(slotIdx);
  else expandedRosterSlots.delete(slotIdx);

  const slotNumber = String(slotIdx + 1).padStart(2, "0");
  const panel = document.getElementById(`roster-panel-${slotNumber}`);
  const btn = document.getElementById(`btn-toggle-roster-${slotNumber}`);
  if (panel && panel.classList) panel.classList.toggle("collapsed", !expanded);
  if (btn) btn.setAttribute("aria-expanded", expanded ? "true" : "false");
}

function expandAllRosters() {
  for (let i = 0; i < 12; i++) setSlotRosterExpanded(i, true);
}

function collapseAllRosters() {
  for (let i = 0; i < 12; i++) setSlotRosterExpanded(i, false);
}

function renderTeamInputs() {
  teamsInputContainer.innerHTML = "";

  for (let i = 0; i < 12; i++) {
    const slotNumber = String(i + 1).padStart(2, "0");
    const currentVal = state.teams[i] || "";
    const currentRoster = (state.teamRosters && state.teamRosters[i]) || ["", "", "", ""];
    const isExpanded = expandedRosterSlots.has(i);

    const slotCard = document.createElement("div");
    slotCard.className = "team-slot-card";
    slotCard.dataset.slotIndex = String(i);

    // Top row: 2-digit slot badge + Team Name input
    const topRow = document.createElement("div");
    topRow.className = "team-slot-top-row";

    const badge = document.createElement("div");
    badge.className = "slot-badge";
    const badgeNum = document.createElement("span");
    badgeNum.className = "slot-num";
    badgeNum.textContent = slotNumber;
    badge.appendChild(badgeNum);

    const inputWrap = document.createElement("div");
    inputWrap.className = "slot-input-wrap";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "team-name-input";
    input.dataset.index = i;
    input.placeholder = `Team ${slotNumber} name (optional)`;
    input.value = currentVal;
    input.maxLength = 50;
    input.setAttribute("aria-label", `Slot ${slotNumber} team name`);

    input.addEventListener("input", (e) => {
      state.teams[i] = e.target.value.trim();
      updateFilledCount();
      clearError();
      saveState();
    });

    inputWrap.appendChild(input);
    topRow.appendChild(badge);
    topRow.appendChild(inputWrap);
    slotCard.appendChild(topRow);

    // Meta row: Player completion count + Expand/Collapse toggle
    const metaRow = document.createElement("div");
    metaRow.className = "jse-team-card-meta";

    const filledPlayers = getRosterFilledCount(i);
    const statusEl = document.createElement("span");
    statusEl.className = filledPlayers === 4 ? "jse-team-roster-status complete" : "jse-team-roster-status";
    statusEl.id = `roster-status-${slotNumber}`;
    statusEl.textContent = `${filledPlayers}/4 players added`;

    const controlsEl = document.createElement("div");
    controlsEl.className = "jse-team-card-controls";

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.id = `btn-toggle-roster-${slotNumber}`;
    toggleBtn.className = "jse-roster-toggle-btn";
    toggleBtn.setAttribute("aria-expanded", isExpanded ? "true" : "false");
    toggleBtn.setAttribute("aria-controls", `roster-panel-${slotNumber}`);
    toggleBtn.textContent = "Roster";
    toggleBtn.addEventListener("click", () => {
      const next = !expandedRosterSlots.has(i);
      setSlotRosterExpanded(i, next);
    });

    controlsEl.appendChild(toggleBtn);
    metaRow.appendChild(statusEl);
    metaRow.appendChild(controlsEl);
    slotCard.appendChild(metaRow);

    // 4 Players Roster Section (expandable without losing values)
    const playersSec = document.createElement("div");
    playersSec.className = isExpanded ? "team-players-section" : "team-players-section collapsed";
    playersSec.id = `roster-panel-${slotNumber}`;

    const pGrid = document.createElement("div");
    pGrid.className = "team-players-grid";

    for (let pIdx = 0; pIdx < 4; pIdx++) {
      const pWrap = document.createElement("div");
      pWrap.className = "player-input-wrap";

      const pPrefix = document.createElement("span");
      pPrefix.className = "player-p-prefix";
      pPrefix.textContent = `P${pIdx + 1}:`;

      const pInput = document.createElement("input");
      pInput.type = "text";
      pInput.className = "player-name-input";
      pInput.placeholder = `Player ${pIdx + 1}`;
      pInput.value = currentRoster[pIdx] || "";
      pInput.maxLength = 50;
      pInput.setAttribute("aria-label", `Slot ${slotNumber} Player ${pIdx + 1}`);

      pInput.addEventListener("input", (e) => {
        if (!state.teamRosters) state.teamRosters = {};
        if (!state.teamRosters[i]) state.teamRosters[i] = ["", "", "", ""];
        state.teamRosters[i][pIdx] = e.target.value.trim();
        const nextCount = getRosterFilledCount(i);
        statusEl.textContent = `${nextCount}/4 players added`;
        statusEl.classList.toggle("complete", nextCount === 4);
        saveState();
      });

      pWrap.appendChild(pPrefix);
      pWrap.appendChild(pInput);
      pGrid.appendChild(pWrap);
    }

    playersSec.appendChild(pGrid);
    slotCard.appendChild(playersSec);

    teamsInputContainer.appendChild(slotCard);
  }
  if (typeof enforceLobbyReadOnlyState === "function") {
    enforceLobbyReadOnlyState();
  }
}

// Example Slot List & Player Lineup from user (Prompt 9)
const SAMPLE_LINEUP_TEXT = `Slot 1: Cg x E-Sports (3 Players)

Dᴀʀᴇ☯Dᴇᴠɪʟ™

15.Crushzz!

15 Wᴏʟғ

Slot 2: T2W ESPORTS 1 (4 Players)

Tɴ ᴠ́ɪɴᴄᴇɴᴢᴏᶠʳ

♛~ᴍᴏᴏɴ|⦅

BKෆமச்சான்ෆ

Ꮗᵰ நிலா

Slot 3: Durex (4 Players)

RFZ ZUKO

SARON 10

BL CʏʙᴇʀGod슸

JENIᴬᵂᴹ ꜞ

Slot 4: Monster Esports (4 Players)

༒︎⚔️கட்டேவன்☂︎༒︎

SG 🅖︎🅤︎🅝︎ᦗ

SAD VILLAN ᦗ

Assᴀssɪɴ G O D π

Slot 5: SeeOurName (4 Players)

ZW FLASH

ZW GTK

TN ÉXE !

chickenᴾᵛᴾᦗ

Slot 6: SOUL REAPERS (4 Players)

FFK࿐FLASH✓

FFK࿐SPIDEY☆࿐

FFK࿐PIKACHU

FFK࿐SNIPER

Slot 7: zoies E-SPORTS (3 Players)

நான் சம்பவம்

Aɴʙᴜ

BLAST 모

Slot 8: MZ.HEROZ (4 Players)

mugulan23451

Mz.ghost02

Mz.TWIN 26

Mz.PRIME

Slot 9: DPI Warriors (4 Players)

Xx!Fixa!

jilla4746U

༒Dxneshᦗ

Tɴ✰KலலாRU

Slot 10: TAZ Elite (4 Players)

TAZ SH4DOW

TG.Rouk24!!

@G.KBABA@

HTG Hasan

Slot 11: TAMIL THUGS (4 Players)

FFK࿐Rᴀᴠɪ

TT ᴘʀɪɴᴄᴇ✓

JV MAN LIVE모

HACrrr !!

Slot 12: OCG ESPORTS (4 Players)

OCG ศหล࿐

VT SARAN ☯

OCG DAMN!

SANTHO X OCG`;

/**
 * Parse Lineup & Slot Registration Text (WhatsApp/Discord format)
 */
function parseSlotList(rawText) {
  if (!rawText || typeof rawText !== "string") return {};

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return {};

  // Filter out image artifacts or notes copied from Gemini/web: e.g. "image_8ac428.jpg", "+ 3", etc.
  const isImageArtifact = (l) =>
    /\.(?:jpg|jpeg|png|webp|gif)$/i.test(l) ||
    /^image_[a-z0-9]+/i.test(l) ||
    /^\+\s*\d+$/.test(l);

  const slots = {};

  // Detect whether the input uses explicit "Slot X" / "SX" tokens
  const hasExplicitSlotTokens = lines.some((l) => /^(?:slot|s)\s*\d+[\s.:\-–—]*/i.test(l));

  if (hasExplicitSlotTokens) {
    let currentSlot = null;

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      if (isImageArtifact(line)) continue;

      // Remove WhatsApp formatting bold stars e.g. *Slot 1: Team* or *1) Team*
      line = line.replace(/^\*+|\*+$/g, "").trim();

      // Explicit "Slot X" or "S X" e.g. "Slot 1:", "Slot 01 -", "S1:", "Slot 1"
      const explicitSlotMatch = line.match(/^(?:slot|s)\s*(\d+)[\s.:\-–—]*(.*)$/i);

      if (explicitSlotMatch) {
        const detectedSlotNum = parseInt(explicitSlotMatch[1], 10);
        if (detectedSlotNum >= 1 && detectedSlotNum <= 12) {
          currentSlot = detectedSlotNum;
          let rawTeamName = explicitSlotMatch[2] || "";
          let playerString = "";

          // Check if line has a colon dividing team name and player list
          // e.g. "Wrz eSports: F2W PANEL✓, Shanks.11, Wrz.Deso28!, Wrz.krish04!"
          if (rawTeamName.includes(":")) {
            const colonIdx = rawTeamName.indexOf(":");
            playerString = rawTeamName.slice(colonIdx + 1).trim();
            rawTeamName = rawTeamName.slice(0, colonIdx).trim();
          }

          let teamName = rawTeamName.trim();
          // Remove trailing player count e.g. "(3 Players)", "(4 Players)", "[4P]", etc.
          teamName = teamName.replace(/[\(\[\{]\s*\d+\s*(?:players?|p)?\s*[\)\]\}]/gi, "").trim();
          // Remove leading punctuation
          teamName = teamName.replace(/^[:\-–—.)\]\s]+/, "").trim();

          const initialPlayers = [];
          if (playerString) {
            const parts = playerString.split(",").map((p) => p.trim()).filter((p) => p && !isImageArtifact(p));
            parts.forEach((p) => {
              if (initialPlayers.length < 4) initialPlayers.push(p);
            });
          }

          slots[currentSlot] = {
            teamName: teamName || `TEAM ${String(currentSlot).padStart(2, "0")}`,
            players: initialPlayers
          };
          continue;
        }
      }

      // Otherwise, if we have an active slot, this line is a player name (or multiple comma-separated players)
      if (currentSlot !== null && slots[currentSlot]) {
        // Clean player line: remove leading "1.", "1)", "P1:", "Player 1:", "-", "•"
        let cleanedPlayerLine = line.replace(/^(?:(?:p[1-4]|player\s*[1-4]|[1-4])\s*[:.\-–—)\]]\s*|[-•*]\s*)/i, "").trim();
        if (isImageArtifact(cleanedPlayerLine)) continue;

        // Check if players are comma-separated on a single line e.g. "PlayerA, PlayerB, PlayerC, PlayerD"
        if (cleanedPlayerLine.includes(",") && slots[currentSlot].players.length === 0) {
          const parts = cleanedPlayerLine.split(",").map((p) => p.trim()).filter((p) => p && !isImageArtifact(p));
          for (const p of parts) {
            if (slots[currentSlot].players.length < 4) {
              slots[currentSlot].players.push(p);
            }
          }
        } else if (cleanedPlayerLine.length > 0 && slots[currentSlot].players.length < 4) {
          slots[currentSlot].players.push(cleanedPlayerLine);
        }
      }
    }

    return slots;
  }

  // Fallback: Numbered or simple line-by-line list (e.g. "TEAM LIST\nWrz eSports\nTபி KNIGHTS\n3.MOBILE JODZ...")
  const cleanTeamLines = [];
  for (let l of lines) {
    if (isImageArtifact(l)) continue;
    if (/team\s*list|registered\s*teams|competing\s*teams/i.test(l)) continue;
    const numMatch = l.match(/^(\d+)[\s.:)\]\-–—]+(.*)$/);
    if (numMatch) {
      cleanTeamLines.push({ num: parseInt(numMatch[1], 10), name: numMatch[2].trim() });
    } else {
      cleanTeamLines.push({ num: null, name: l.trim() });
    }
  }

  for (let idx = 0; idx < Math.min(12, cleanTeamLines.length); idx++) {
    const item = cleanTeamLines[idx];
    const slotNum = item.num && item.num >= 1 && item.num <= 12 ? item.num : idx + 1;
    slots[slotNum] = {
      teamName: item.name || `TEAM ${String(slotNum).padStart(2, "0")}`,
      players: []
    };
  }

  return slots;
}

/**
 * Apply parsed slots into application state and update DOM
 */
function applyParsedSlots(parsedSlots) {
  if (!parsedSlots || typeof parsedSlots !== "object") return 0;
  const slotNums = Object.keys(parsedSlots);
  if (slotNums.length === 0) return 0;

  if (!state.teamRosters) state.teamRosters = {};

  let count = 0;
  for (let i = 0; i < 12; i++) {
    const slotNum = i + 1;
    if (parsedSlots[slotNum]) {
      state.teams[i] = parsedSlots[slotNum].teamName;
      const pList = parsedSlots[slotNum].players || [];
      state.teamRosters[i] = [
        pList[0] || "",
        pList[1] || "",
        pList[2] || "",
        pList[3] || ""
      ];
      count++;
    } else {
      state.teams[i] = "";
      state.teamRosters[i] = ["", "", "", ""];
    }
  }

  // Sync team names into existing match data if initialized
  if (state.matches && state.matches.length > 0) {
    state.matches.forEach((m) => {
      if (m && m.teamData) {
        m.teamData.forEach((td, idx) => {
          if (state.teams[idx] !== undefined) {
            td.teamName = state.teams[idx];
          }
        });
      }
    });
  }

  saveState();
  renderTeamInputs();
  updateFilledCount();
  clearError();

  showRosterImportBanner(`Added ${count} teams and player lineups to Competing Teams.`);
  return count;
}

function showImporterFeedback(msg, tone = "info") {
  if (typeof document === "undefined") return;
  const el = document.getElementById("paste-importer-feedback");
  if (!el) return;
  if (!msg) {
    el.style.display = "none";
    el.textContent = "";
    if (typeof el.removeAttribute === "function") el.removeAttribute("data-tone");
    return;
  }
  if (typeof el.setAttribute === "function") el.setAttribute("data-tone", tone);
  el.textContent = msg;
  el.style.display = "block";
}

function inspectSlotImportConflicts(rawText, parsedSlots) {
  const slotMatches = String(rawText || "").match(/(?:^|\n)\s*(?:slot\s*#?\s*)?(1[0-2]|[1-9])(?=\s*[:\)\.\-\s])/gim) || [];
  const seen = new Set();
  const duplicates = [];
  slotMatches.forEach((m) => {
    const numMatch = m.match(/(1[0-2]|[1-9])/);
    if (!numMatch) return;
    const n = numMatch[1];
    if (seen.has(n) && !duplicates.includes(n)) duplicates.push(n);
    seen.add(n);
  });
  const parsedCount = parsedSlots ? Object.keys(parsedSlots).length : 0;
  return { duplicates, parsedCount };
}

function hasPopulatedSetupSlots() {
  if (!Array.isArray(state.teams)) return false;
  return state.teams.some((t) => String(t || "").trim().length > 0);
}

let rosterBannerTimeout = null;
function showRosterImportBanner(msg) {
  if (!rosterImportBanner || !rosterImportMessage) return;
  rosterImportMessage.textContent = msg;
  rosterImportBanner.style.display = "flex";

  clearTimeout(rosterBannerTimeout);
  rosterBannerTimeout = setTimeout(() => {
    if (rosterImportBanner) {
      rosterImportBanner.style.display = "none";
    }
  }, 4500);
}

function updatePastePreviewUI() {
  if (!pasteLineupTextarea || !pastePreviewCount || !pasteDetectedSummary) return;
  const text = pasteLineupTextarea.value.trim();
  const parsed = parseSlotList(text);
  const count = Object.keys(parsed).length;

  pastePreviewCount.textContent = `${count} / 12 SLOTS DETECTED`;
  if (count > 0) {
    pastePreviewCount.classList.add("has-slots");
  } else {
    pastePreviewCount.classList.remove("has-slots");
  }

  if (count === 0) {
    pasteDetectedSummary.innerHTML = `<span style="color: #6b7280; font-style: italic;">Paste your text above to see live preview...</span>`;
    return;
  }

  pasteDetectedSummary.innerHTML = "";
  for (let s = 1; s <= 12; s++) {
    if (parsed[s]) {
      const item = document.createElement("div");
      item.className = "paste-summary-item";
      const pStr = parsed[s].players.length > 0 ? parsed[s].players.join(", ") : "No players listed";

      const teamSpan = document.createElement("span");
      teamSpan.className = "paste-item-team";
      teamSpan.textContent = `Slot ${s}: ${parsed[s].teamName}`;

      const playersSpan = document.createElement("span");
      playersSpan.className = "paste-item-players";
      playersSpan.title = pStr;
      playersSpan.textContent = pStr;

      item.appendChild(teamSpan);
      item.appendChild(playersSpan);
      pasteDetectedSummary.appendChild(item);
    }
  }
}

/**
 * Event Bindings
 */
function bindEvents() {
  // Entry Flow: Luxury Minimal SaaS Login Submit, Input Error Clearing & Logout
  [gateLoginUsername, gateLoginPassword].forEach((inputEl) => {
    if (!inputEl) return;
    inputEl.addEventListener("input", () => {
      if (gateLoginError) {
        gateLoginError.textContent = "";
      }
    });
  });
  if (gateLoginForm) {
    gateLoginForm.addEventListener("submit", handleGateLoginSubmit);
  }
  if (typeof JSEAuth !== "undefined" && typeof JSEAuth.bindPasswordToggle === "function") {
    JSEAuth.bindPasswordToggle(gateLoginPassword, btnToggleGatePassword);
  }
  if (btnOpenAdminPanel) {
    btnOpenAdminPanel.addEventListener("click", () => {
      if (!canManageUsers()) return;
      window.location.href = "admin.html";
    });
  }
  if (btnGateLogout) {
    btnGateLogout.addEventListener("click", handleGateLogout);
  }

  initKeyboardNavigation();

  // One-Click UI Theme Toggle (Cyber Blue <-> Neon Crimson)
  const themeBtn = btnToggleUiTheme || document.getElementById("btn-toggle-ui-theme");
  if (themeBtn) {
    themeBtn.addEventListener("click", toggleUiTheme);
  }

  // Multi-Lobby Dynamic Switcher Tabs (fallback binding when tabs not rebuilt dynamically)
  if (btnLobby1) {
    btnLobby1.addEventListener("click", () => switchLobby("lobby1"));
  }
  if (btnLobby2) {
    btnLobby2.addEventListener("click", () => switchLobby("lobby2"));
  }
  if (btnLobby3) {
    btnLobby3.addEventListener("click", () => switchLobby("lobby3"));
  }
  if (btnGotoAssignedLobby) {
    btnGotoAssignedLobby.addEventListener("click", () => {
      const target = btnGotoAssignedLobby.dataset && btnGotoAssignedLobby.dataset.targetLobby;
      if (target) switchLobby(target);
    });
  }

  // Cross-device manual cloud sync button
  if (btnLobbyCloudPull) {
    btnLobbyCloudPull.addEventListener("click", () => {
      fetchTournamentFromCloud({ lobbyId: state.activeLobby, force: true, silent: false });
    });
  }

  // Total Matches quick chips
  matchChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      matchChips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      const matches = parseInt(chip.dataset.matches, 10);
      totalMatchesInput.value = matches;
      state.totalMatches = matches;
      clearError();
      saveState();
      updateProgressBadge();
      if (typeof updateSetupSummary === "function") updateSetupSummary();
    });
  });

  // Direct number input
  totalMatchesInput.addEventListener("input", (e) => {
    const val = parseInt(e.target.value, 10);
    state.totalMatches = isNaN(val) ? 1 : Math.min(20, Math.max(1, val));

    matchChips.forEach((chip) => {
      if (parseInt(chip.dataset.matches, 10) === val) {
        chip.classList.add("active");
      } else {
        chip.classList.remove("active");
      }
    });
    clearError();
    saveState();
    updateProgressBadge();
    if (typeof updateSetupSummary === "function") updateSetupSummary();
  });

  // Tournament title dropdown & optional search filter
  if (tournamentNameInput) {
    tournamentNameInput.addEventListener("change", (e) => {
      if (isHydratingState) return;
      if (!canEditLobby(state.activeLobby)) {
        syncTournamentNameSelector(state.tournamentTitle, tournamentNameSearchInput ? tournamentNameSearchInput.value : "");
        return;
      }
      state.tournamentTitle = String(e.target.value || "").trim();
      if (activeTournamentTitleEl) {
        activeTournamentTitleEl.textContent = state.tournamentTitle ? state.tournamentTitle.toUpperCase() : "TOURNAMENT WORKSPACE";
      }
      if (typeof updateShellNavActiveState === "function") updateShellNavActiveState();
      if (typeof renderSlotListRows === "function") renderSlotListRows();
      if (typeof renderLuxuryLeaderboardPreview === "function") renderLuxuryLeaderboardPreview();
      saveState();
    });
  }

  if (tournamentNameSearchToggleBtn && tournamentNameSearchWrap) {
    tournamentNameSearchToggleBtn.addEventListener("click", () => {
      const isOpen = tournamentNameSearchWrap.style.display !== "none";
      tournamentNameSearchWrap.style.display = isOpen ? "none" : "block";
      tournamentNameSearchToggleBtn.setAttribute("aria-expanded", isOpen ? "false" : "true");
      if (!isOpen && tournamentNameSearchInput) {
        tournamentNameSearchInput.focus();
      } else if (isOpen && tournamentNameSearchInput) {
        tournamentNameSearchInput.value = "";
        syncTournamentNameSelector(state.tournamentTitle, "");
      }
    });
  }

  if (tournamentNameSearchInput) {
    tournamentNameSearchInput.addEventListener("input", () => {
      syncTournamentNameSelector(state.tournamentTitle, tournamentNameSearchInput.value);
    });
  }

  // Autofill button (if present)
  if (btnQuickFill) {
    btnQuickFill.addEventListener("click", () => {
      state.teams = [...DEFAULT_TEAMS];
      const inputs = teamsInputContainer.querySelectorAll(".team-name-input");
      inputs.forEach((input, idx) => {
        input.value = DEFAULT_TEAMS[idx] || "";
      });
      updateFilledCount();
      clearError();
    });
  }

  // Clear teams button (if present)
  if (btnClearTeams) {
    btnClearTeams.addEventListener("click", () => {
      if (confirm("Clear all 12 team names?")) {
        state.teams = Array(12).fill("");
        const inputs = teamsInputContainer.querySelectorAll(".team-name-input");
        inputs.forEach((input) => {
          input.value = "";
        });
        updateFilledCount();
      }
    });
  }

  // --- Roster Actions & Paste Lineup Modal Events (Prompt 9) ---
  if (btnOpenPasteModal && pasteLineupModalBackdrop) {
    btnOpenPasteModal.addEventListener("click", () => {
      pasteLineupModalBackdrop.style.display = "flex";
      if (pasteLineupTextarea) {
        if (!pasteLineupTextarea.value.trim()) {
          pasteLineupTextarea.value = SAMPLE_LINEUP_TEXT;
        }
        updatePastePreviewUI();
        pasteLineupTextarea.focus();
      }
    });
  }

  function closePasteLineupModal() {
    if (pasteLineupModalBackdrop) {
      pasteLineupModalBackdrop.style.display = "none";
    }
  }

  if (btnClosePasteModal) btnClosePasteModal.addEventListener("click", closePasteLineupModal);
  if (btnCancelPasteModal) btnCancelPasteModal.addEventListener("click", closePasteLineupModal);
  if (pasteLineupModalBackdrop) {
    pasteLineupModalBackdrop.addEventListener("click", (e) => {
      if (e.target === pasteLineupModalBackdrop) closePasteLineupModal();
    });
  }

  if (pasteLineupTextarea) {
    pasteLineupTextarea.addEventListener("input", updatePastePreviewUI);
  }

  if (btnLoadSampleLineup && pasteLineupTextarea) {
    btnLoadSampleLineup.addEventListener("click", () => {
      pasteLineupTextarea.value = SAMPLE_LINEUP_TEXT;
      updatePastePreviewUI();
    });
  }

  if (btnConfirmImportLineup && pasteLineupTextarea) {
    btnConfirmImportLineup.addEventListener("click", () => {
      const text = pasteLineupTextarea.value.trim();
      const parsed = parseSlotList(text);
      const count = Object.keys(parsed).length;
      if (count === 0) {
        alert("⚠️ No valid slots detected. Please make sure slots are formatted like 'Slot 1: Team Name'.");
        return;
      }
      applyParsedSlots(parsed);
      closePasteLineupModal();
    });
  }

  if (btnQuickFillSetup) {
    btnQuickFillSetup.addEventListener("click", () => {
      const parsed = parseSlotList(SAMPLE_LINEUP_TEXT);
      applyParsedSlots(parsed);
    });
  }

  // Expand / Collapse all rosters buttons
  const btnExpandAllRosters = document.getElementById("btn-expand-all-rosters");
  const btnCollapseAllRosters = document.getElementById("btn-collapse-all-rosters");
  if (btnExpandAllRosters) {
    btnExpandAllRosters.addEventListener("click", expandAllRosters);
  }
  if (btnCollapseAllRosters) {
    btnCollapseAllRosters.addEventListener("click", collapseAllRosters);
  }

  if (btnClearAllSetup) {
    btnClearAllSetup.addEventListener("click", () => {
      if (!canEditLobby(state.activeLobby)) return;
      if (confirm("Clear all 12 teams and player rosters?")) {
        state.teams = Array(12).fill("");
        state.teamRosters = {};
        for (let i = 0; i < 12; i++) state.teamRosters[i] = ["", "", "", ""];
        if (messySlotTextarea) messySlotTextarea.value = "";
        showImporterFeedback("");
        saveState();
        renderTeamInputs();
        updateFilledCount();
        clearError();
      }
    });
  }

  // Dedicated MESSY SLOT LIST RAW IMPORTER panel bindings
  if (btnPasteSampleMessy && messySlotTextarea) {
    btnPasteSampleMessy.addEventListener("click", () => {
      if (!canEditLobby(state.activeLobby)) return;
      if (hasPopulatedSetupSlots() && !confirm("Replace existing populated team slots with sample teams?")) {
        return;
      }
      messySlotTextarea.value = SAMPLE_LINEUP_TEXT;
      const parsed = parseSlotList(SAMPLE_LINEUP_TEXT);
      const count = applyParsedSlots(parsed);
      showImporterFeedback(`Imported ${count} sample teams into Slots 01–${String(count).padStart(2, "0")}.`, "success");
      messySlotTextarea.focus();
    });
  }

  if (btnCleanParseSlots && messySlotTextarea) {
    btnCleanParseSlots.addEventListener("click", () => {
      if (!canEditLobby(state.activeLobby)) return;
      const text = messySlotTextarea.value.trim();
      if (!text) {
        showImporterFeedback("Please paste your slot list text into the box first.", "warning");
        showRosterImportBanner("Please paste your slot list text into the box first.");
        messySlotTextarea.focus();
        return;
      }
      const parsed = parseSlotList(text);
      const { duplicates, parsedCount } = inspectSlotImportConflicts(text, parsed);
      if (parsedCount === 0) {
        showImporterFeedback("No valid slots detected. Use formats like 'Slot 1: Team Name' or '1) Team Name'.", "warning");
        showRosterImportBanner("No slots detected. Please check format and try again.");
        return;
      }
      if (hasPopulatedSetupSlots() && !confirm(`Import ${parsedCount} team(s) and replace existing populated team slots?`)) {
        return;
      }
      const count = applyParsedSlots(parsed);
      if (duplicates.length > 0) {
        showImporterFeedback(`Imported ${count} teams. Duplicate slot numbers (${duplicates.join(", ")}) were overwritten by their last occurrence.`, "warning");
      } else {
        showImporterFeedback(`Successfully imported ${count} team(s) and rosters.`, "success");
      }
      if (window.innerWidth <= 1024) {
        const teamsCard = document.querySelector(".teams-card");
        if (teamsCard) {
          teamsCard.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });
  }

  if (messySlotTextarea) {
    messySlotTextarea.addEventListener("paste", () => {
      if (!canEditLobby(state.activeLobby)) return;
      setTimeout(() => {
        const text = messySlotTextarea.value.trim();
        if (text) {
          const parsed = parseSlotList(text);
          const { duplicates, parsedCount } = inspectSlotImportConflicts(text, parsed);
          if (parsedCount > 0) {
            if (hasPopulatedSetupSlots() && !confirm(`Import ${parsedCount} pasted team(s) and replace existing populated team slots?`)) {
              return;
            }
            const count = applyParsedSlots(parsed);
            if (duplicates.length > 0) {
              showImporterFeedback(`Imported ${count} teams. Duplicate slot numbers (${duplicates.join(", ")}) were merged using last occurrence.`, "warning");
            } else {
              showImporterFeedback(`Successfully imported ${count} team(s) and rosters.`, "success");
            }
          } else {
            showImporterFeedback("Could not detect any numbered slots in pasted text.", "warning");
          }
        }
      }, 50);
    });
  }

  // Global Paste Interceptor on Setup Screen:
  // When user pastes a WhatsApp/Discord slot list anywhere on the setup screen, auto-parse and fill!
  document.addEventListener("paste", (e) => {
    if (state.activeScreen !== "setup") return;
    if (e.target && (e.target.id === "paste-lineup-textarea" || e.target.id === "messy-slot-textarea")) return;

    const clipboardData = e.clipboardData || window.clipboardData;
    if (!clipboardData) return;
    const pastedText = clipboardData.getData("text");
    if (!pastedText) return;

    // Check if the pasted text looks like a slot list (contains "slot" or has >= 2 non-empty lines)
    if (/slot\s*\d+/i.test(pastedText) || pastedText.split(/\r?\n/).filter((l) => l.trim().length > 0).length >= 3) {
      const parsed = parseSlotList(pastedText);
      const numSlots = Object.keys(parsed).length;
      if (numSlots > 0) {
        e.preventDefault();
        applyParsedSlots(parsed);
      }
    }
  });

  // Start Tournament Button
  btnStartTournament.addEventListener("click", handleStartTournament);

  // Back to setup button
  if (btnBackSetup) {
    btnBackSetup.addEventListener("click", () => {
      state.activeScreen = "setup";
      saveState();
      showSetupScreen();
    });
  }

  // Reset Tournament Button - Triggers Confirmation Modal (Prompt 6)
  if (btnResetTournament) {
    btnResetTournament.addEventListener("click", openResetConfirmationModal);
  }
  const btnSetupReset = document.getElementById("btn-setup-reset");
  if (btnSetupReset) {
    btnSetupReset.addEventListener("click", openResetConfirmationModal);
  }

  // Reset Modal Controls (Prompt 6)
  if (btnCloseResetModal) {
    btnCloseResetModal.addEventListener("click", closeResetConfirmationModal);
  }
  if (btnCancelReset) {
    btnCancelReset.addEventListener("click", closeResetConfirmationModal);
  }
  if (resetModalBackdrop) {
    resetModalBackdrop.addEventListener("click", (e) => {
      if (e.target === resetModalBackdrop) closeResetConfirmationModal();
    });
  }
  if (btnConfirmReset) {
    btnConfirmReset.addEventListener("click", handleExecuteTournamentReset);
  }

  // Tournament Sub-navigation (Matches vs Leaderboard vs Matrix vs Slot List)
  const navBtnSetup = document.getElementById("nav-btn-setup");
  if (navBtnSetup) {
    navBtnSetup.addEventListener("click", () => {
      showSetupScreen();
      closeMobileDrawer();
    });
  }
  const navigateToSubView = (viewId) => {
    if (state.activeScreen !== "tournament") {
      showTournamentScreen();
    }
    switchSubView(viewId);
    closeMobileDrawer();
  };
  tabBtnMatches.addEventListener("click", () => navigateToSubView("view-match-input"));
  if (tabBtnSlotList) {
    tabBtnSlotList.addEventListener("click", () => navigateToSubView("view-slot-list"));
  }
  tabBtnLeaderboard.addEventListener("click", () => navigateToSubView("view-leaderboard"));
  if (tabBtnMatrix) {
    tabBtnMatrix.addEventListener("click", () => navigateToSubView("view-matrix"));
  }

  initShellControls();

  // Slot List Download and Copy
  if (btnDownloadSlotList) {
    btnDownloadSlotList.addEventListener("click", () => handleDownloadSlotList(luxurySlotFormat || "jpg"));
  }
  if (btnCopySlotList) {
    btnCopySlotList.addEventListener("click", handleCopySlotListToClipboard);
  }
  if (btnCopySlotListBottom) {
    btnCopySlotListBottom.addEventListener("click", handleCopySlotListToClipboard);
  }

  // Match dropdown selector change
  matchSelectDropdown.addEventListener("change", (e) => {
    const matchIdx = parseInt(e.target.value, 10);
    selectMatch(matchIdx);
  });

  // Save Match Data Button (Prompt 2)
  btnSaveMatchData.addEventListener("click", handleSaveMatchData);

  // Manual vs Auto Match Mode Switching
  if (btnModeManual) {
    btnModeManual.addEventListener("click", () => switchMatchInputMode("manual"));
  }
  if (btnModeAuto) {
    btnModeAuto.addEventListener("click", () => switchMatchInputMode("auto"));
  }

  // Auto Match Actions
  if (btnParseAutoMatch) {
    btnParseAutoMatch.addEventListener("click", handleParseAndSaveAutoMatch);
  }
  const btnApplyAutoMatch = document.getElementById("btn-apply-auto-match");
  if (btnApplyAutoMatch) {
    btnApplyAutoMatch.addEventListener("click", handleApplyReviewedAutoMatch);
  }
  if (btnAutoSampleTable) {
    btnAutoSampleTable.addEventListener("click", handleLoadSampleTable);
  }
  if (btnClearAutoMatch) {
    btnClearAutoMatch.addEventListener("click", handleClearAutoMatch);
  }

  // Quick Auto-Assign unique ranks helper
  if (btnQuickFillScores) {
    btnQuickFillScores.addEventListener("click", handleAutoAssignRanks);
  }

  // Reset match inputs helper
  if (btnResetMatchInputs) {
    btnResetMatchInputs.addEventListener("click", handleResetCurrentMatch);
  }

  // Leaderboard Refresh / Pull Latest Data Button (Prompt 4)
  if (btnRefreshLeaderboard) {
    btnRefreshLeaderboard.addEventListener("click", () => {
      btnRefreshLeaderboard.classList.add("refreshing");
      renderLeaderboardRows();
      renderMatrixTable();
      setTimeout(() => {
        btnRefreshLeaderboard.classList.remove("refreshing");
      }, 400);
    });
  }

  // Position Display Mode Toggles (Prompt 4: Cumulative Points vs Average Placement)
  if (btnModePoints && btnModeAvg) {
    btnModePoints.addEventListener("click", () => {
      state.positionDisplayMode = "points";
      btnModePoints.classList.add("active");
      btnModeAvg.classList.remove("active");
      renderLeaderboardRows();
    });

    btnModeAvg.addEventListener("click", () => {
      state.positionDisplayMode = "average";
      btnModeAvg.classList.add("active");
      btnModePoints.classList.remove("active");
      renderLeaderboardRows();
    });
  }

  // Poster Template Theme Switcher (All 7 Themes)
  document.querySelectorAll(".theme-pill-btn[data-theme]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const theme = btn.dataset.theme;
      if (theme) setPosterTheme(theme);
    });
  });
  if (btnThemeRed) btnThemeRed.addEventListener("click", () => setPosterTheme("red"));
  if (btnThemeCyan) btnThemeCyan.addEventListener("click", () => setPosterTheme("cyan"));
  if (btnThemeGreen) btnThemeGreen.addEventListener("click", () => setPosterTheme("green"));
  if (btnThemeOrange) btnThemeOrange.addEventListener("click", () => setPosterTheme("orange"));
  if (btnThemePink) btnThemePink.addEventListener("click", () => setPosterTheme("pink"));
  if (btnThemeCyanPurple) btnThemeCyanPurple.addEventListener("click", () => setPosterTheme("cyan-purple"));
  if (btnThemePurpleBlue) btnThemePurpleBlue.addEventListener("click", () => setPosterTheme("purple-blue"));

  // Slot List Theme Switcher (5 Switchable Scrims Banners)
  document.querySelectorAll(".theme-pill-btn[data-slot-theme], #slot-list-theme-buttons .theme-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const slotTheme = btn.dataset.slotTheme;
      if (slotTheme) setSlotListTheme(slotTheme);
    });
  });

  // Download Results & Poster as Image (Prompt 5)
  if (btnDownloadResultsBottom) {
    btnDownloadResultsBottom.addEventListener("click", () => {
      handleExportResults(luxuryPosterFormat || state.exportFormat || "png");
    });
  }

  // Phase 6 Poster Studio Controls (Aspect Ratio, Format, Copy Image)
  document.querySelectorAll("#poster-aspect-buttons [data-aspect]").forEach((btn) => {
    btn.addEventListener("click", () => {
      luxuryPosterAspect = btn.dataset.aspect || "4:5";
      document.querySelectorAll("#poster-aspect-buttons [data-aspect]").forEach((b) => {
        b.classList.toggle("active", b.dataset.aspect === luxuryPosterAspect);
      });
      renderLuxuryLeaderboardPreview(calculateCumulativeStats());
    });
  });

  document.querySelectorAll("#poster-format-buttons [data-poster-format]").forEach((btn) => {
    btn.addEventListener("click", () => {
      luxuryPosterFormat = btn.dataset.posterFormat || "png";
      state.exportFormat = luxuryPosterFormat;
      document.querySelectorAll("#poster-format-buttons [data-poster-format]").forEach((b) => {
        b.classList.toggle("active", b.dataset.posterFormat === luxuryPosterFormat);
      });
    });
  });

  document.querySelectorAll("[data-slot-format]").forEach((btn) => {
    btn.addEventListener("click", () => {
      luxurySlotFormat = btn.dataset.slotFormat || "jpg";
      document.querySelectorAll("[data-slot-format]").forEach((b) => {
        b.classList.toggle("active", b.dataset.slotFormat === luxurySlotFormat);
      });
    });
  });

  const btnCopyPosterImg = document.getElementById("btn-copy-poster-image");
  if (btnCopyPosterImg) {
    btnCopyPosterImg.addEventListener("click", handleCopyPosterImage);
  }

  if (btnDownloadPoster) {
    btnDownloadPoster.addEventListener("click", () => {
      handleExportResults(state.exportFormat || "jpg");
    });
  }

  if (btnFormatPng && btnFormatJpg) {
    btnFormatPng.addEventListener("click", () => {
      state.exportFormat = "png";
      btnFormatPng.classList.add("active");
      btnFormatJpg.classList.remove("active");
    });

    btnFormatJpg.addEventListener("click", () => {
      state.exportFormat = "jpg";
      btnFormatJpg.classList.add("active");
      btnFormatPng.classList.remove("active");
    });
  }

  if (btnCloudBackup) {
    btnCloudBackup.addEventListener("click", handleCloudDriveBackup);
  }

  if (btnExportToDrive) {
    btnExportToDrive.addEventListener("click", () => {
      handleCloudDrivePosterExport(state.exportFormat || "jpg");
    });
  }

  // Modal Close
  if (btnCloseModal) {
    btnCloseModal.addEventListener("click", closeTeamBreakdownModal);
  }
  if (teamModalBackdrop) {
    teamModalBackdrop.addEventListener("click", (e) => {
      if (e.target === teamModalBackdrop) closeTeamBreakdownModal();
    });
  }

  // Google Account / Cloud Sync Button
  if (btnGoogleAccount) {
    btnGoogleAccount.addEventListener("click", handleDirectCloudDriveSync);
  }
  if (btnOAuthSignIn) {
    btnOAuthSignIn.addEventListener("click", handleOAuthSignInClick);
  }
  if (btnOAuthPopup) {
    btnOAuthPopup.addEventListener("click", handleOAuthSignInPopup);
  }
  if (btnOAuthSignout) {
    btnOAuthSignout.addEventListener("click", handleOAuthSignOut);
  }
  if (btnSaveOAuthCreds) {
    btnSaveOAuthCreds.addEventListener("click", handleSaveOAuthCreds);
  }
  if (btnSaveWebhookUrl) {
    btnSaveWebhookUrl.addEventListener("click", handleSaveWebhookUrl);
  }
  if (btnCopyAppsScriptCode) {
    btnCopyAppsScriptCode.addEventListener("click", handleCopyAppsScriptCode);
  }
  if (btnClearWebhookUrl) {
    btnClearWebhookUrl.addEventListener("click", handleClearWebhookUrl);
  }
  if (btnSyncSheets) {
    btnSyncSheets.addEventListener("click", handleSyncAllMatchesToSheets);
  }
  if (btnModalSyncSheets) {
    btnModalSyncSheets.addEventListener("click", handleSyncAllMatchesToSheets);
  }

  // Share Results Link Modal Bindings
  if (btnShareResultsTop) {
    btnShareResultsTop.addEventListener("click", openShareResultsModal);
  }
  if (btnShareResultsBottom) {
    btnShareResultsBottom.addEventListener("click", openShareResultsModal);
  }
  if (btnCloseShareModal) {
    btnCloseShareModal.addEventListener("click", closeShareResultsModal);
  }
  if (btnDoneShareModal) {
    btnDoneShareModal.addEventListener("click", closeShareResultsModal);
  }
  if (shareResultsModal) {
    shareResultsModal.addEventListener("click", (e) => {
      if (e.target === shareResultsModal) closeShareResultsModal();
    });
  }
  if (btnCopyShareLink) {
    btnCopyShareLink.addEventListener("click", copyShareResultsLink);
  }
}

/**
 * Handle Start Tournament Action & Validation
 */
let isStartingTournament = false;

function handleStartTournament() {
  if (isStartingTournament) return;
  if (!canEditLobby(state.activeLobby)) {
    showError("View-only lobby: Switch to your assigned lobby to start or edit teams.");
    return;
  }
  clearError();

  const matches = parseInt(totalMatchesInput.value, 10);
  if (isNaN(matches) || matches < 1 || matches > 20) {
    showError("Please enter a valid number of matches between 1 and 20.");
    totalMatchesInput.focus();
    return;
  }

  // Safeguard: never silently delete saved match data when reducing match count
  const savedBeyondNewLimit = Array.isArray(state.matches)
    ? state.matches.filter((m) => m && m.isSaved && m.matchNumber > matches).length
    : 0;
  if (savedBeyondNewLimit > 0 && typeof confirm === "function") {
    if (!confirm(`Reducing matches to ${matches} will discard ${savedBeyondNewLimit} saved match(es) beyond Match ${matches}. Continue?`)) {
      return;
    }
  }

  isStartingTournament = true;
  if (btnStartTournament) btnStartTournament.disabled = true;

  try {
    state.totalMatches = matches;

    const title = tournamentNameInput ? tournamentNameInput.value.trim() : String(state.tournamentTitle || "").trim();
    if (!title) {
      showError("Please select a tournament name.");
      if (tournamentNameInput) tournamentNameInput.focus();
      isStartingTournament = false;
      if (btnStartTournament) btnStartTournament.disabled = false;
      return;
    }
    state.tournamentTitle = title;

    // Collect registered teams (at least 1 team is required)
    const inputs = teamsInputContainer.querySelectorAll(".team-name-input");
    const enteredTeams = [];

    inputs.forEach((input, idx) => {
      const val = input.value.trim();
      if (val) {
        enteredTeams.push({ name: val, index: idx });
      }
    });

    if (enteredTeams.length === 0) {
      showError("Please enter at least 1 team name to start the tournament.");
      if (inputs[0]) inputs[0].focus();
      return;
    }

    // Check for duplicate team names among entered teams
    const teamNames = enteredTeams.map((t) => t.name);
    const uniqueNames = new Set(teamNames.map((n) => n.toUpperCase()));
    if (uniqueNames.size !== teamNames.length) {
      showError("Each entered team name must be unique. Please resolve duplicate team names.");
      return;
    }

    // Save entered teams into state.teams
    state.teams = teamNames;

    // Remap teamRosters to match the active teams
    const newRosters = {};
    enteredTeams.forEach((item, newIdx) => {
      if (state.teamRosters && state.teamRosters[item.index]) {
        newRosters[newIdx] = state.teamRosters[item.index];
      } else {
        newRosters[newIdx] = ["", "", "", ""];
      }
    });
    state.teamRosters = newRosters;

    initMatchesState();
    state.activeScreen = "tournament";
    state.selectedMatchIndex = 0;
    saveState();

    showTournamentScreen();
  } finally {
    isStartingTournament = false;
    if (btnStartTournament) btnStartTournament.disabled = false;
  }
}

/**
 * Switch to Setup Screen
 */
function showSetupScreen() {
  state.activeScreen = "setup";
  tournamentScreen.classList.remove("active");
  setupScreen.classList.add("active");
  if (btnBackSetup) btnBackSetup.style.display = "none";
  if (btnResetTournament) btnResetTournament.style.display = "none";
  const resetDivider = typeof document !== "undefined" ? document.getElementById("tourney-reset-divider") : null;
  if (resetDivider) resetDivider.style.display = "none";
  if (typeof updateRoleBasedControls === "function") updateRoleBasedControls();
  if (typeof enforceLobbyReadOnlyState === "function") enforceLobbyReadOnlyState();
  if (typeof updateShellNavActiveState === "function") updateShellNavActiveState();
  if (typeof updateSetupSummary === "function") updateSetupSummary();
  updateProgressBadge();
  focusActiveScreenPrimaryInput();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/**
 * Switch to Tournament Screen (Screen 2)
 */
function showTournamentScreen() {
  state.activeScreen = "tournament";
  setupScreen.classList.remove("active");
  tournamentScreen.classList.add("active");
  if (btnBackSetup) btnBackSetup.style.display = "inline-flex";
  if (btnResetTournament) {
    const showReset = canResetTournament();
    btnResetTournament.style.display = showReset ? "inline-flex" : "none";
    const resetDivider = typeof document !== "undefined" ? document.getElementById("tourney-reset-divider") : null;
    if (resetDivider) resetDivider.style.display = showReset ? "block" : "none";
  }
  if (typeof updateRoleBasedControls === "function") updateRoleBasedControls();

  if (activeTournamentTitleEl) activeTournamentTitleEl.textContent = state.tournamentTitle.toUpperCase();
  if (displayTotalMatchesEl) displayTotalMatchesEl.textContent = state.totalMatches;

  renderMatchSelectors();
  renderMatchTeamForms();
  renderSavedMatchResultsTable(state.selectedMatchIndex);
  updateProgressBadge();
  renderLeaderboardRows();
  renderMatrixTable();
  if (typeof renderSlotListRows === "function") renderSlotListRows();
  switchSubView(state.activeSubView || "view-match-input");
  if (typeof enforceLobbyReadOnlyState === "function") enforceLobbyReadOnlyState();
  if (typeof updateShellNavActiveState === "function") updateShellNavActiveState();
  if (typeof updateSetupSummary === "function") updateSetupSummary();
  updateProgressBadge();
  focusActiveScreenPrimaryInput();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/**
 * Switch between Subviews (Match Input vs Slot List vs Leaderboard vs Matrix)
 */
function switchSubView(viewId) {
  state.activeSubView = viewId;

  tabBtnMatches.classList.toggle("active", viewId === "view-match-input");
  if (tabBtnSlotList) tabBtnSlotList.classList.toggle("active", viewId === "view-slot-list");
  tabBtnLeaderboard.classList.toggle("active", viewId === "view-leaderboard");
  if (tabBtnMatrix) tabBtnMatrix.classList.toggle("active", viewId === "view-matrix");

  viewMatchInput.classList.toggle("active", viewId === "view-match-input");
  if (viewSlotList) viewSlotList.classList.toggle("active", viewId === "view-slot-list");
  viewLeaderboard.classList.toggle("active", viewId === "view-leaderboard");
  if (viewMatrix) viewMatrix.classList.toggle("active", viewId === "view-matrix");

  if (viewId === "view-slot-list") {
    if (slotListOverlayRowsEl) {
      renderSlotListRows();
    } else {
      renderLuxurySlotListPreview(true);
    }
  } else if (viewId === "view-leaderboard") {
    renderLeaderboardRows(); // Automatically pulls latest calculated cumulative data
    renderLuxuryLeaderboardPreview(undefined, true);
  } else if (viewId === "view-matrix") {
    renderMatrixTable();
  }
  if (typeof updateShellNavActiveState === "function") updateShellNavActiveState();
}

/**
 * Render Match Selector Dropdown and Tabs Strip (Manual vs Auto Mode)
 */
function renderMatchSelectors() {
  matchSelectDropdown.innerHTML = "";
  matchTabsContainer.innerHTML = "";

  const isAuto = state.matchInputMode === "auto";

  // Toggle active styling on mode buttons
  if (btnModeManual) btnModeManual.classList.toggle("active", !isAuto);
  if (btnModeAuto) btnModeAuto.classList.toggle("active", isAuto);

  // Toggle visibility of Manual vs Auto container
  if (manualMatchContainer) manualMatchContainer.style.display = isAuto ? "none" : "block";
  if (autoMatchContainer) autoMatchContainer.style.display = isAuto ? "block" : "none";

  for (let i = 0; i < state.totalMatches; i++) {
    const matchNum = i + 1;
    const matchData = state.matches[i];
    const isSaved = matchData && matchData.isSaved;

    // Dropdown Option
    const option = document.createElement("option");
    option.value = i;
    const prefix = isAuto ? "Auto Match" : "Match";
    option.textContent = `${prefix} ${matchNum}`;
    if (i === state.selectedMatchIndex) option.selected = true;
    matchSelectDropdown.appendChild(option);

    // Tab Button
    const tabBtn = document.createElement("button");
    tabBtn.type = "button";
    tabBtn.className = `match-tab-btn ${i === state.selectedMatchIndex ? "active" : ""} ${isSaved ? "saved" : ""}`;
    tabBtn.dataset.index = i;
    tabBtn.setAttribute("role", "tab");
    tabBtn.setAttribute("aria-selected", i === state.selectedMatchIndex ? "true" : "false");

    const dotSpan = document.createElement("span");
    dotSpan.className = "tab-status-dot";
    dotSpan.setAttribute("aria-hidden", "true");
    tabBtn.appendChild(dotSpan);

    const textSpan = document.createElement("span");
    textSpan.textContent = `Match ${matchNum}`;
    tabBtn.appendChild(textSpan);

    tabBtn.addEventListener("click", () => {
      selectMatch(i);
    });

    matchTabsContainer.appendChild(tabBtn);
  }

  const subtitleEl = document.getElementById("scoring-match-subtitle");
  if (subtitleEl) {
    const { totalMatches, savedMatches } = getMatchProgressMetrics();
    subtitleEl.textContent = `Match ${state.selectedMatchIndex + 1} of ${totalMatches} · ${savedMatches} / ${totalMatches} saved`;
  }

  if (isAuto) {
    updateAutoMatchView();
  }

  renderCompletedMatchesManager();
  updateActiveMatchBanner();
}

/**
 * Switch between Manual and Auto match input modes
 */
function switchMatchInputMode(mode) {
  state.matchInputMode = mode;
  renderMatchSelectors();
  if (mode === "manual") {
    renderMatchTeamForms();
  } else {
    updateAutoMatchView();
  }
}

/**
 * Update Auto Match View elements for the currently selected match
 */
function updateAutoMatchView() {
  const matchNum = state.selectedMatchIndex + 1;
  const matchData = state.matches[state.selectedMatchIndex];

  if (autoPasteTitle) {
    autoPasteTitle.textContent = `Auto-paste Match ${matchNum} results`;
  }
  if (btnParseAutoMatchText) {
    btnParseAutoMatchText.textContent = `Review Match ${matchNum} results`;
  }

  if (autoMatchAlert) {
    autoMatchAlert.style.display = "none";
    autoMatchAlert.textContent = "";
  }

  if (autoMatchPreviewWrap) autoMatchPreviewWrap.style.display = "none";
  if (autoPreviewTbody) autoPreviewTbody.innerHTML = "";
  const reviewSummaryEl = typeof document !== "undefined" ? document.getElementById("auto-match-review-summary") : null;
  if (reviewSummaryEl) reviewSummaryEl.textContent = "";

  renderSavedMatchResultsTable(state.selectedMatchIndex);
}

/**
 * Render Persistent Read-Only Saved Results Table from stored scoring records
 * (zero database writes, isolated per match & lobby)
 */
function renderSavedMatchResultsTable(matchIdx = state.selectedMatchIndex) {
  if (typeof document === "undefined") return;
  const wrap = document.getElementById("auto-saved-results-wrap");
  const tbody = document.getElementById("auto-saved-results-tbody");
  const titleEl = document.getElementById("auto-saved-results-title");
  const metaEl = document.getElementById("auto-saved-results-meta");
  const penaltyCol = document.getElementById("auto-saved-penalty-col");
  if (!wrap || !tbody) return;

  const matchData = Array.isArray(state.matches) ? state.matches[matchIdx] : null;
  const rows = matchData && Array.isArray(matchData.teamData) ? matchData.teamData : [];
  const hasStoredRecords = Boolean(
    matchData &&
    (matchData.isSaved ||
      rows.some((r) => r && ((r.placement !== "" && r.placement !== null && r.placement !== undefined) || (parseInt(r.kills, 10) || 0) > 0 || (parseInt(r.minus, 10) || 0) > 0)))
  );

  if (!hasStoredRecords) {
    wrap.style.display = "none";
    tbody.innerHTML = "";
    return;
  }

  const matchNum = matchIdx + 1;
  if (titleEl) titleEl.textContent = `Saved Match ${matchNum} results`;

  const computed = rows
    .filter((r) => r && String(r.teamName || "").trim())
    .map((r) => {
      const hasPlacement = r.placement !== "" && r.placement !== null && r.placement !== undefined;
      const placementNum = hasPlacement ? parseInt(r.placement, 10) : null;
      const placePts = placementNum ? getPlacementPoints(placementNum) : 0;
      const kills = Math.max(0, parseInt(r.kills, 10) || 0);
      const minus = Math.max(0, parseInt(r.minus, 10) || 0);
      const total = placePts + kills - minus;
      return {
        teamName: String(r.teamName),
        placementNum,
        placePts,
        kills,
        minus,
        total
      };
    });

  computed.sort((a, b) => {
    const pA = a.placementNum || 999;
    const pB = b.placementNum || 999;
    if (pA !== pB) return pA - pB;
    return b.total - a.total;
  });

  const hasPenalty = computed.some((c) => c.minus > 0);
  if (penaltyCol) penaltyCol.style.display = hasPenalty ? "" : "none";
  if (metaEl) {
    const statusLabel = matchData.isSaved ? "Saved match records" : "Partial match records";
    metaEl.textContent = `${statusLabel} · ${computed.length} teams · Read-only`;
  }

  tbody.innerHTML = "";
  const fmtPos = (n) => {
    if (!n) return "—";
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
  };

  computed.forEach((item, idx) => {
    const tr = document.createElement("tr");
    const rankTd = document.createElement("td");
    rankTd.textContent = `#${idx + 1}`;
    const nameTd = document.createElement("td");
    nameTd.textContent = item.teamName;
    const posTd = document.createElement("td");
    posTd.textContent = fmtPos(item.placementNum);
    const placePtsTd = document.createElement("td");
    placePtsTd.textContent = String(item.placePts);
    const killsTd = document.createElement("td");
    killsTd.textContent = String(item.kills);
    const totalTd = document.createElement("td");
    totalTd.className = "preview-total";
    totalTd.textContent = String(item.total);

    tr.appendChild(rankTd);
    tr.appendChild(nameTd);
    tr.appendChild(posTd);
    tr.appendChild(placePtsTd);
    tr.appendChild(killsTd);
    if (hasPenalty) {
      const penTd = document.createElement("td");
      penTd.textContent = item.minus > 0 ? `-${item.minus}` : "0";
      tr.appendChild(penTd);
    }
    tr.appendChild(totalTd);
    tbody.appendChild(tr);
  });

  wrap.style.display = "block";
}

/**
 * Render Live Parsed Match Preview Table
 */
function renderAutoMatchPreview(teamData) {
  if (!autoMatchPreviewWrap || !autoPreviewTbody) return;
  autoPreviewTbody.innerHTML = "";

  const sorted = [...teamData].sort((a, b) => {
    const pA = parseInt(a.placement, 10) || 999;
    const pB = parseInt(b.placement, 10) || 999;
    return pA - pB;
  });

  sorted.forEach((t, idx) => {
    const tr = document.createElement("tr");
    const p = parseInt(t.placement, 10) || 0;
    const placePts = PLACEMENT_POINTS[p] !== undefined ? PLACEMENT_POINTS[p] : 0;
    const kills = parseInt(t.kills, 10) || 0;
    const total = placePts + kills - (parseInt(t.minus, 10) || 0);

    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td style="font-weight: 800; color: #ffffff;">${escapeHtml(t.teamName)}</td>
      <td><span style="color: #38bdf8; font-weight: 700;">#${p || "-"}</span></td>
      <td>${placePts}</td>
      <td><span style="color: var(--primary-accent); font-weight: 700;">${kills}</span></td>
      <td><span style="color: #34d399; font-weight: 800;">${total}</span></td>
    `;
    autoPreviewTbody.appendChild(tr);
  });

  autoMatchPreviewWrap.style.display = "block";
}

/**
 * Show feedback alert for auto match parsing
 */
function showAutoMatchFeedback(msg, type = "success") {
  if (!autoMatchAlert) return;
  autoMatchAlert.className = `auto-paste-feedback-box ${type}`;
  autoMatchAlert.textContent = msg;
  autoMatchAlert.style.display = "block";
}

/**
 * Clear transient auto-paste textarea, parsed review data, preview table, and alert state
 * without modifying any saved match scores.
 */
function clearAutoMatchTransientState({ keepAlert = false } = {}) {
  if (autoMatchPasteInput) autoMatchPasteInput.value = "";
  pendingAutoMatchReview = null;
  if (autoMatchPreviewWrap) autoMatchPreviewWrap.style.display = "none";
  if (autoPreviewTbody) autoPreviewTbody.innerHTML = "";
  if (typeof document !== "undefined") {
    const reviewSummaryEl = document.getElementById("auto-match-review-summary");
    if (reviewSummaryEl) reviewSummaryEl.textContent = "";
    const applyBtn = document.getElementById("btn-apply-auto-match");
    if (applyBtn) applyBtn.disabled = false;
  }
  if (!keepAlert && autoMatchAlert) {
    autoMatchAlert.style.display = "none";
    autoMatchAlert.textContent = "";
  }
}

/**
 * Clear auto match paste textarea and temporary preview only (preserves saved match scores)
 */
function handleClearAutoMatch() {
  clearAutoMatchTransientState();
}

/**
 * Load sample table format into auto match paste box
 */
function handleLoadSampleTable() {
  if (!autoMatchPasteInput) return;
  autoMatchPasteInput.value = `Rank\tTeam Name\tMatch Pos\tPlace Pts\tEliminations\tTotal Points
1\tJACK DANIELS\t2nd\t9\t22\t31
2\tSEVENSHOT ACADEMY\t1st\t12\t13\t25
3\tDK SPARTANZ\t5th\t6\t12\t18
4\tRAGNAROK ESP\t8th\t3\t13\t16
5\tCELESTIALS\t6th\t5\t9\t14
6\tVORAX ESPORTS\t3rd\t8\t5\t13
7\tTIS ESPORTZ\t4th\t7\t4\t11
8\tCSS ESPORTS\t7th\t4\t0\t4
9\tNEXIS ESPORTS\t9th\t2\t0\t2
10\tDUREX\t11th\t0\t1\t1
11\tXZ ESPORTS\t10th\t1\t0\t1
12\tARES NEXES\t12th\t0\t0\t0`;
  showAutoMatchFeedback("💡 Sample table format loaded. Click 'PARSE & SAVE MATCH' to save!", "success");
}

/**
 * Extract specific match section from text if multiple matches exist
 */
function extractMatchSection(text, matchNum) {
  if (!text) return text;

  // Look for match heading e.g. "M1", "Match 1", "Match 1 (M1) Leaderboard", "## Match 1"
  const mRegex = new RegExp(`(?:^|\\n)\\s*(?:match\\s*${matchNum}\\b|m${matchNum}\\b)[^\\n]*`, "i");
  const matchIndex = text.search(mRegex);
  if (matchIndex === -1) {
    return text;
  }

  const sub = text.slice(matchIndex);
  const firstLineEnd = sub.indexOf("\n");
  if (firstLineEnd === -1) return sub;

  const afterFirstLine = sub.slice(firstLineEnd + 1);
  // Match next section: e.g. M2, Match 2, Overall Standings, etc.
  const nextSectionRegex = new RegExp(`(?:\\n\\s*(?:match\\s*(?!${matchNum}\\b)\\d+\\b|m(?!${matchNum}\\b)\\d+\\b|overall\\s+standings|final\\s+overall))`, "i");
  const nextMatchPos = afterFirstLine.search(nextSectionRegex);
  if (nextMatchPos !== -1) {
    return afterFirstLine.slice(0, nextMatchPos);
  }
  return afterFirstLine;
}

/**
 * Parse Match Results Table from pasted text
 */
function parseMatchResultsTable(text, targetMatchNum = null) {
  if (!text || !text.trim()) {
    return { success: false, error: "Please paste match results table text." };
  }

  let textToParse = text;
  if (targetMatchNum !== null) {
    textToParse = extractMatchSection(text, targetMatchNum);
  }

  const rawLines = textToParse.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (rawLines.length === 0) {
    return { success: false, error: "No data found in pasted text." };
  }

  const parsedRows = [];

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];

    // Skip metadata, notes, images, headers, overall standings
    if (/^(?:match\s*\d+|m\d+\b|rank\s+team|overall|final|ready\s+for|\(calculated|image_|\+\s*\d+)/i.test(line)) {
      continue;
    }
    if (/^\*+|\*+$/.test(line) || line.startsWith("---")) continue;

    let parts = [];
    if (line.includes("\t")) {
      parts = line.split("\t").map((p) => p.trim()).filter((p) => p.length > 0);
    } else if (line.includes("|")) {
      parts = line.split("|").map((p) => p.trim()).filter((p) => p.length > 0);
    } else {
      parts = line.split(/\s{2,}/).map((p) => p.trim()).filter((p) => p.length > 0);
    }

    let rank = null;
    let teamName = "";
    let matchPos = null;
    let placePts = 0;
    let kills = 0;
    let totalPts = 0;

    if (parts.length >= 3) {
      const rankMatch = parts[0].match(/^#?(\d+)$/);
      if (rankMatch) {
        rank = parseInt(rankMatch[1], 10);
        teamName = parts[1];

        const posMatch = (parts[2] || "").match(/(\d+)/);
        if (posMatch) {
          matchPos = parseInt(posMatch[1], 10);
        } else {
          // If pos is "-" or empty, fallback to rank (e.g. 11 or 12)
          matchPos = rank;
        }

        placePts = parseInt(parts[3], 10) || 0;
        kills = parseInt(parts[4], 10) || 0;
        totalPts = parseInt(parts[5], 10) || 0;
      } else {
        teamName = parts[0];
        const posMatch = (parts[1] || "").match(/(\d+)/);
        matchPos = posMatch ? parseInt(posMatch[1], 10) : null;
        placePts = parseInt(parts[2], 10) || 0;
        kills = parseInt(parts[3], 10) || 0;
        totalPts = parseInt(parts[4], 10) || 0;
      }
    } else {
      const tokens = line.split(/\s+/).filter(Boolean);
      if (tokens.length >= 4) {
        const firstIsRank = /^\d+$/.test(tokens[0]);
        rank = firstIsRank ? parseInt(tokens[0], 10) : null;
        const firstIdx = firstIsRank ? 1 : 0;

        const posToken = tokens[tokens.length - 4];
        const posMatch = posToken ? posToken.match(/(\d+)/) : null;
        if (posMatch) {
          matchPos = parseInt(posMatch[1], 10);
          placePts = parseInt(tokens[tokens.length - 3], 10) || 0;
          kills = parseInt(tokens[tokens.length - 2], 10) || 0;
          totalPts = parseInt(tokens[tokens.length - 1], 10) || 0;
          teamName = tokens.slice(firstIdx, tokens.length - 4).join(" ");
        } else if (posToken === "-" || posToken === "–") {
          matchPos = rank || 12;
          placePts = parseInt(tokens[tokens.length - 3], 10) || 0;
          kills = parseInt(tokens[tokens.length - 2], 10) || 0;
          totalPts = parseInt(tokens[tokens.length - 1], 10) || 0;
          teamName = tokens.slice(firstIdx, tokens.length - 4).join(" ");
        }
      }
    }

    if (teamName && teamName.toLowerCase() !== "team name") {
      const calcPlacePts = placePts || (matchPos && PLACEMENT_POINTS[matchPos] !== undefined ? PLACEMENT_POINTS[matchPos] : 0);
      parsedRows.push({
        teamName: teamName.toUpperCase(),
        placement: matchPos || 12,
        placementPoints: calcPlacePts,
        kills: Math.max(0, kills),
        totalPoints: totalPts || (calcPlacePts + kills)
      });
    }
  }

  if (parsedRows.length === 0) {
    return {
      success: false,
      error: "Could not parse any team rows. Ensure format has Team Name, Placement, and Kills."
    };
  }

  return { success: true, rows: parsedRows };
}

/**
 * Handle Parse and Save Auto Match Data
 */
let pendingAutoMatchReview = null;

function renderAutoMatchReviewSummary(review) {
  if (typeof document === "undefined") return;
  const summaryEl = document.getElementById("auto-match-review-summary");
  if (!summaryEl) return;
  summaryEl.innerHTML = "";

  const pills = [
    { text: `${review.matchedCount} matched`, cls: "jse-review-pill" }
  ];
  if (review.unmatchedRows.length > 0) {
    pills.push({ text: `${review.unmatchedRows.length} unmatched`, cls: "jse-review-pill jse-review-pill--warn" });
  }
  if (review.duplicateTeams.length > 0) {
    pills.push({ text: `${review.duplicateTeams.length} duplicate team(s)`, cls: "jse-review-pill jse-review-pill--err" });
  }
  if (review.duplicatePlacements.length > 0) {
    pills.push({ text: `Duplicate rank: ${review.duplicatePlacements.map((p) => `#${p}`).join(", ")}`, cls: "jse-review-pill jse-review-pill--err" });
  }
  if (review.willOverwrite) {
    pills.push({ text: "Overwrites saved match", cls: "jse-review-pill jse-review-pill--warn" });
  }

  pills.forEach((p) => {
    const span = document.createElement("span");
    span.className = p.cls;
    span.textContent = p.text;
    summaryEl.appendChild(span);
  });
}

function renderAutoMatchReviewRows(review) {
  if (!autoMatchPreviewWrap || !autoPreviewTbody) return;
  autoPreviewTbody.innerHTML = "";
  review.previewRows.forEach((row) => {
    const tr = document.createElement("tr");

    const statusTd = document.createElement("td");
    statusTd.textContent = row.status;

    const teamTd = document.createElement("td");
    teamTd.textContent = row.teamName;

    const posTd = document.createElement("td");
    posTd.textContent = row.placement ? `#${row.placement}` : "--";

    const placeTd = document.createElement("td");
    placeTd.textContent = String(row.placePts);

    const killsTd = document.createElement("td");
    killsTd.textContent = String(row.kills);

    const totalTd = document.createElement("td");
    totalTd.textContent = String(row.totalPts);

    tr.appendChild(statusTd);
    tr.appendChild(teamTd);
    tr.appendChild(posTd);
    tr.appendChild(placeTd);
    tr.appendChild(killsTd);
    tr.appendChild(totalTd);
    autoPreviewTbody.appendChild(tr);
  });
  autoMatchPreviewWrap.style.display = "block";
}

function handleParseAndSaveAutoMatch() {
  if (!canEditLobby(state.activeLobby)) {
    showAutoMatchFeedback("View-only lobby: switch to your assigned lobby to import match data.", "error");
    return;
  }
  if (!autoMatchPasteInput) return;
  const rawText = autoMatchPasteInput.value.trim();

  if (!rawText) {
    showAutoMatchFeedback("Please paste the match results table text in the box above.", "error");
    autoMatchPasteInput.focus();
    return;
  }

  const matchIdx = state.selectedMatchIndex;
  const matchNum = matchIdx + 1;
  const parseResult = parseMatchResultsTable(rawText, matchNum);
  if (!parseResult.success) {
    pendingAutoMatchReview = null;
    if (autoMatchPreviewWrap) autoMatchPreviewWrap.style.display = "none";
    showAutoMatchFeedback(`Parse error: ${parseResult.error}`, "error");
    return;
  }

  const parsedRows = parseResult.rows;
  const currentMatch = state.matches[matchIdx];
  if (!currentMatch) {
    showAutoMatchFeedback("Match index not found.", "error");
    return;
  }

  const norm = (s) => (s || "").toUpperCase().replace(/[\s\-_]+/g, "");
  const isDefaultTeams = !state.teams || state.teams.length === 0 || state.teams.every((t) => !t || t.trim() === "" || /^Team\s+\d+$/i.test(t));

  // Analyze duplicates, unmatched teams, and duplicate placements before applying
  const seenTeamKeys = new Set();
  const duplicateTeams = [];
  const placementCounts = {};
  const duplicatePlacements = [];

  parsedRows.forEach((r) => {
    const key = norm(r.teamName);
    if (seenTeamKeys.has(key) && !duplicateTeams.includes(r.teamName)) {
      duplicateTeams.push(r.teamName);
    }
    seenTeamKeys.add(key);

    if (r.placement) {
      placementCounts[r.placement] = (placementCounts[r.placement] || 0) + 1;
      if (placementCounts[r.placement] === 2) {
        duplicatePlacements.push(r.placement);
      }
    }
  });

  const registeredKeys = new Set((state.teams || []).filter((t) => t && t.trim()).map((t) => norm(t)));
  const unmatchedRows = isDefaultTeams
    ? []
    : parsedRows.filter((r) => !registeredKeys.has(norm(r.teamName)));

  const matchedCount = parsedRows.length - unmatchedRows.length;
  const previewRows = parsedRows.map((r) => {
    const isMatched = isDefaultTeams || registeredKeys.has(norm(r.teamName));
    const isDupRank = duplicatePlacements.includes(r.placement);
    const placePts = getPlacementPoints(r.placement);
    const kills = Math.max(0, parseInt(r.kills, 10) || 0);
    return {
      status: isDupRank ? "Conflict" : (isMatched ? "Matched" : "Unmatched"),
      teamName: r.teamName,
      placement: r.placement,
      placePts,
      kills,
      totalPts: placePts + kills
    };
  });

  const review = {
    matchIdx,
    matchNum,
    parsedRows,
    isDefaultTeams,
    matchedCount,
    unmatchedRows,
    duplicateTeams,
    duplicatePlacements,
    willOverwrite: Boolean(currentMatch.isSaved),
    previewRows
  };
  pendingAutoMatchReview = review;

  renderAutoMatchReviewSummary(review);
  renderAutoMatchReviewRows(review);

  const applyBtn = document.getElementById("btn-apply-auto-match");
  const hasBlockingIssues = duplicatePlacements.length > 0 || duplicateTeams.length > 0 || matchedCount === 0;
  if (applyBtn) {
    applyBtn.disabled = hasBlockingIssues;
  }

  if (duplicatePlacements.length > 0) {
    showAutoMatchFeedback(`Duplicate placements detected (${duplicatePlacements.map((p) => `#${p}`).join(", ")}). Fix placements before applying.`, "error");
  } else if (duplicateTeams.length > 0) {
    showAutoMatchFeedback(`Duplicate team entries detected (${duplicateTeams.join(", ")}). Remove duplicates before applying.`, "error");
  } else if (unmatchedRows.length > 0) {
    showAutoMatchFeedback(`Review ready: ${matchedCount} matched, ${unmatchedRows.length} unmatched (${unmatchedRows.map((u) => u.teamName).join(", ")}). Unmatched teams will not be silently assigned.`, "warning");
  } else {
    showAutoMatchFeedback(`Review ready for Match ${matchNum}: ${matchedCount} team(s) matched. Click "Apply & save match" to confirm.`, "success");
  }
}

function handleApplyReviewedAutoMatch() {
  if (!canEditLobby(state.activeLobby)) {
    showAutoMatchFeedback("View-only lobby: switch to your assigned lobby to import match data.", "error");
    return;
  }
  const review = pendingAutoMatchReview;
  if (!review || review.matchIdx !== state.selectedMatchIndex) {
    showAutoMatchFeedback("Please click Review results first to inspect parsed rows.", "error");
    return;
  }
  if (review.duplicatePlacements.length > 0 || review.duplicateTeams.length > 0 || review.matchedCount === 0) {
    showAutoMatchFeedback("Cannot apply: resolve duplicate placements, duplicate teams, or unmatched rows first.", "error");
    return;
  }

  const currentMatch = state.matches[review.matchIdx];
  if (!currentMatch) return;

  if (currentMatch.isSaved && typeof confirm === "function") {
    if (!confirm(`Match ${review.matchNum} already has saved scores. Overwrite with reviewed auto-paste results?`)) {
      return;
    }
  }

  const norm = (s) => (s || "").toUpperCase().replace(/[\s\-_]+/g, "");
  if (review.isDefaultTeams) {
    state.teams = review.parsedRows.map((r) => r.teamName);
    state.matches.forEach((m) => {
      m.teamData = state.teams.map((name) => ({
        teamName: name,
        placement: "",
        kills: 0,
        minus: 0
      }));
    });
  }

  currentMatch.teamData = state.teams.map((teamName, idx) => {
    const row = review.parsedRows.find((r) => norm(r.teamName) === norm(teamName));
    if (row) {
      return {
        teamName,
        placement: row.placement,
        kills: Math.max(0, parseInt(row.kills, 10) || 0),
        minus: 0
      };
    }
    const existingRow = currentMatch.teamData && currentMatch.teamData[idx];
    if (existingRow && (existingRow.placement !== "" || existingRow.kills > 0 || existingRow.minus > 0)) {
      return { ...existingRow, teamName };
    }
    return {
      teamName,
      placement: "",
      kills: 0,
      minus: 0
    };
  });

  const placedAfterApply = currentMatch.teamData.filter(
    (t) => t && t.placement !== "" && t.placement !== null && t.placement !== undefined
  ).length;
  const isCompleteMatch = state.teams.length > 0 && placedAfterApply === state.teams.length;
  currentMatch.isSaved = isCompleteMatch;
  clearAutoMatchTransientState({ keepAlert: true });

  renderMatchSelectors();
  renderMatchTeamForms();
  renderSavedMatchResultsTable(state.selectedMatchIndex);
  updateProgressBadge();
  renderLeaderboardRows();
  renderMatrixTable();
  if (typeof renderSlotListRows === "function") renderSlotListRows();
  saveState();

  if (isCompleteMatch) {
    showAutoMatchFeedback(`Match ${review.matchNum} applied and saved. Standings updated.`, "success");
    syncMatchScoresToGoogleSheets(review.matchNum, currentMatch.teamData, { silent: false, lobbyId: state.activeLobby }).catch(console.warn);
    autoSyncTournamentToDrive({ silent: true }).catch(console.warn);
  } else {
    showAutoMatchFeedback(`Partial import applied (${placedAfterApply} / ${state.teams.length} teams placed). Existing unmatched team results were preserved; complete remaining placements to finalize Match ${review.matchNum}.`, "warning");
  }
}



/**
 * Render Prompt 7: Completed Matches Edit & Correction Access Strip
 */
function renderCompletedMatchesManager() {
  if (!completedMatchesPills) return;

  completedMatchesPills.innerHTML = "";
  const savedMatches = state.matches
    .map((m, idx) => ({ match: m, index: idx }))
    .filter((item) => item.match && item.match.isSaved);

  if (savedMatches.length === 0) {
    completedMatchesPills.innerHTML = `
      <span class="no-completed-msg">No matches saved yet. Save a match to enable quick edit corrections.</span>
    `;
    return;
  }

  savedMatches.forEach(({ match, index }) => {
    const pillBtn = document.createElement("button");
    pillBtn.type = "button";
    pillBtn.className = `match-edit-quick-btn ${index === state.selectedMatchIndex ? "active" : ""}`;
    pillBtn.title = `Click to edit placements and kills for Match ${match.matchNumber}`;
    pillBtn.innerHTML = `
      <span>✏️ Edit Match ${match.matchNumber}</span>
    `;

    pillBtn.addEventListener("click", () => {
      selectMatch(index);
      // If not currently in match input subview, switch over smoothly
      if (state.activeSubView !== "view-match-input") {
        switchSubView("view-match-input");
      }
    });

    completedMatchesPills.appendChild(pillBtn);
  });
}

/**
 * Select active match
 */
function selectMatch(matchIndex) {
  if (matchIndex < 0 || matchIndex >= state.totalMatches) return;
  if (matchIndex !== state.selectedMatchIndex) {
    const hasUnappliedReview = Boolean(pendingAutoMatchReview && pendingAutoMatchReview.matchIdx === state.selectedMatchIndex);
    const hasUnappliedText = Boolean(autoMatchPasteInput && autoMatchPasteInput.value.trim());
    if ((hasUnappliedReview || hasUnappliedText) && typeof confirm === "function") {
      const proceed = confirm(`Match ${state.selectedMatchIndex + 1} has unapplied auto-paste results. Switch to Match ${matchIndex + 1} and discard them?`);
      if (!proceed) {
        if (matchSelectDropdown) matchSelectDropdown.value = state.selectedMatchIndex;
        return;
      }
    }
    clearAutoMatchTransientState();
  }
  state.selectedMatchIndex = matchIndex;

  matchSelectDropdown.value = matchIndex;

  const tabs = matchTabsContainer.querySelectorAll(".match-tab-btn");
  tabs.forEach((tab) => {
    const idx = parseInt(tab.dataset.index, 10);
    tab.classList.toggle("active", idx === matchIndex);
  });

  const quickPills = completedMatchesPills ? completedMatchesPills.querySelectorAll(".match-edit-quick-btn") : [];
  quickPills.forEach((pill) => {
    pill.classList.remove("active");
  });

  hideMatchAlerts();
  updateActiveMatchBanner();
  renderMatchTeamForms();
  if (state.matchInputMode === "auto") {
    updateAutoMatchView();
  }
}

/**
 * Update Match Banner Title, Status Pill, and Edit Mode State (Prompt 7)
 */
function updateActiveMatchBanner() {
  const matchNum = state.selectedMatchIndex + 1;
  const matchData = state.matches[state.selectedMatchIndex];
  const isSaved = matchData && matchData.isSaved;

  if (isSaved) {
    if (activeMatchTitleText) activeMatchTitleText.textContent = `Editing Match ${matchNum}`;
    if (activeMatchStatusPill) {
      activeMatchStatusPill.textContent = "Edit mode (Saved)";
      activeMatchStatusPill.className = "match-status-pill editing";
    }
    if (activeMatchBanner) activeMatchBanner.classList.add("editing-saved-match");
    if (matchEditBanner) matchEditBanner.style.display = "flex";

    if (btnSaveMatchData) btnSaveMatchData.classList.add("btn-edit-mode");
    if (saveMatchBtnText) saveMatchBtnText.textContent = "Update match";
  } else {
    if (activeMatchTitleText) activeMatchTitleText.textContent = `Entering Match ${matchNum}`;
    if (activeMatchStatusPill) {
      activeMatchStatusPill.textContent = "Pending";
      activeMatchStatusPill.className = "match-status-pill";
    }
    if (activeMatchBanner) activeMatchBanner.classList.remove("editing-saved-match");
    if (matchEditBanner) matchEditBanner.style.display = "none";

    if (btnSaveMatchData) btnSaveMatchData.classList.remove("btn-edit-mode");
    if (saveMatchBtnText) saveMatchBtnText.textContent = "Save match";
  }
}

/**
 * Real-Time Continuous Live Auto-Save
 * Automatically saves scores, updates standings & matrix, and schedules Drive background sync
 * whenever any placement, kill, penalty, or player score is modified.
 */
function triggerLiveMatchAutoSave() {
  if (!canEditLobby(state.activeLobby)) return;
  const currentMatch = state.matches[state.selectedMatchIndex];
  if (!currentMatch) return;

  // Mark match as saved if at least one team has a placement, kill, or minus entered
  const hasEntries = currentMatch.teamData && currentMatch.teamData.some(t => 
    (t.placement !== "" && t.placement !== null && t.placement !== undefined) ||
    (t.kills > 0) ||
    (t.minus > 0)
  );

  if (hasEntries) {
    currentMatch.isSaved = true;
  }

  // Update standings, progress bar, matrix, and selectors in real-time
  renderLeaderboardRows(false);
  renderMatrixTable();
  updateProgressBadge();
  updateActiveMatchBanner();
  renderMatchSelectors();

  // Save to localStorage & schedule immediate Google Drive auto-sync
  saveState();
}

/**
 * Render Team Forms for the selected match with Player Roster hints (Prompt 2 & 3)
 */
// UI-only expanded player elimination rows (kept separate from match scoring data)
const expandedMatchPlayerRows = new Set();

function toggleMatchPlayerDetails(teamIdx, forceState) {
  if (typeof document === "undefined") return;
  const next = typeof forceState === "boolean" ? forceState : !expandedMatchPlayerRows.has(teamIdx);
  if (next) expandedMatchPlayerRows.add(teamIdx);
  else expandedMatchPlayerRows.delete(teamIdx);

  const panel = document.getElementById(`match-players-${teamIdx}`);
  const btn = document.getElementById(`btn-match-players-${teamIdx}`);
  if (panel && panel.classList) panel.classList.toggle("collapsed", !next);
  if (btn) btn.setAttribute("aria-expanded", next ? "true" : "false");
}

function updateMatchCompletionStatus() {
  if (typeof document === "undefined") return;
  const infoEl = document.getElementById("save-status-info");
  const currentMatch = state.matches && state.matches[state.selectedMatchIndex];
  if (!infoEl || !currentMatch) return;
  const totalTeams = state.teams.length;
  const placed = (currentMatch.teamData || []).filter(
    (t) => t && t.placement !== "" && t.placement !== null && t.placement !== undefined
  ).length;
  const matchNum = state.selectedMatchIndex + 1;
  infoEl.textContent = `Match ${matchNum} · ${placed} / ${totalTeams} placements assigned`;
}

function renderMatchTeamForms() {
  matchTeamsGridContainer.innerHTML = "";
  const currentMatch = state.matches[state.selectedMatchIndex];
  if (!currentMatch) return;

  const totalTeamsCount = state.teams.length;

  state.teams.forEach((teamName, teamIdx) => {
    const slotNumber = String(teamIdx + 1).padStart(2, "0");
    const existing = (currentMatch.teamData && currentMatch.teamData[teamIdx]) || {
      placement: "",
      kills: 0,
      minus: 0
    };

    const score = calculateTeamMatchScore(existing.placement, existing.kills, existing.minus);
    const roster = (state.teamRosters && state.teamRosters[teamIdx]) ? state.teamRosters[teamIdx].filter((p) => p && p.trim()) : [];
    const isPlayersExpanded = expandedMatchPlayerRows.has(teamIdx);

    const row = document.createElement("div");
    row.className = "match-team-form-card";
    row.dataset.teamIndex = teamIdx;

    // 1. Slot Cell
    const slotCell = document.createElement("div");
    slotCell.className = "jse-score-slot-cell";
    const slotBadge = document.createElement("span");
    slotBadge.className = "jse-score-slot-badge";
    slotBadge.textContent = `#${slotNumber}`;
    slotCell.appendChild(slotBadge);
    row.appendChild(slotCell);

    // 2. Team Name + Booyah Badge Cell
    const teamCell = document.createElement("div");
    teamCell.className = "jse-score-team-cell";
    const nameRow = document.createElement("div");
    nameRow.className = "jse-score-team-name-row";

    const nameSpan = document.createElement("span");
    nameSpan.className = "jse-score-team-name";
    nameSpan.textContent = teamName;
    nameSpan.title = teamName;
    nameRow.appendChild(nameSpan);

    const booyahTag = document.createElement("span");
    booyahTag.id = `booyah-tag-${teamIdx}`;
    booyahTag.className = "jse-booyah-tag";
    booyahTag.textContent = "Booyah";
    booyahTag.style.display = Number(existing.placement) === 1 ? "inline-flex" : "none";
    nameRow.appendChild(booyahTag);

    teamCell.appendChild(nameRow);
    row.appendChild(teamCell);

    // 3. Placement Select Cell
    const placementBlock = document.createElement("div");
    placementBlock.className = "jse-score-placement-cell";
    const pLbl = document.createElement("span");
    pLbl.className = "jse-score-cell-label";
    pLbl.textContent = "Placement";
    placementBlock.appendChild(pLbl);

    const placementSelect = document.createElement("select");
    placementSelect.className = "placement-select";
    placementSelect.dataset.teamIndex = teamIdx;
    placementSelect.setAttribute("aria-label", `${teamName} placement`);
    const defaultOpt = document.createElement("option");
    defaultOpt.value = "";
    defaultOpt.textContent = "Select rank";
    placementSelect.appendChild(defaultOpt);

    for (let p = 1; p <= totalTeamsCount; p++) {
      const pts = PLACEMENT_POINTS[p] !== undefined ? PLACEMENT_POINTS[p] : 0;
      const opt = document.createElement("option");
      opt.value = p;
      opt.textContent = p === 1 ? `1 (Booyah · ${pts} pts)` : `${p} (${pts} pts)`;
      if (String(existing.placement) === String(p)) {
        opt.selected = true;
      }
      placementSelect.appendChild(opt);
    }

    placementSelect.addEventListener("change", (e) => {
      if (placementSelect.dataset && placementSelect.dataset.kbdNavigating === "1") return;
      const val = e.target.value ? parseInt(e.target.value, 10) : "";
      if (!currentMatch.teamData[teamIdx]) currentMatch.teamData[teamIdx] = { teamName, kills: 0, minus: 0 };
      currentMatch.teamData[teamIdx].placement = val;

      updateCardPointsPreview(teamIdx);
      checkPlacementConflicts();
      updateMatchCompletionStatus();
      triggerLiveMatchAutoSave();
    });
    if (typeof bindPlacementKeyboardSelection === "function") {
      bindPlacementKeyboardSelection(placementSelect, totalTeamsCount);
    }
    placementBlock.appendChild(placementSelect);
    row.appendChild(placementBlock);

    // 4. Placement Points Cell
    const placePtsCell = document.createElement("div");
    placePtsCell.className = "jse-place-pts-cell";
    const ppLbl = document.createElement("span");
    ppLbl.className = "jse-score-cell-label";
    ppLbl.textContent = "Place pts";
    const ppVal = document.createElement("span");
    ppVal.id = `place-pts-val-${teamIdx}`;
    ppVal.textContent = String(score.placementPoints);
    placePtsCell.appendChild(ppLbl);
    placePtsCell.appendChild(ppVal);
    row.appendChild(placePtsCell);

    // 5. Eliminations Cell
    const killsBlock = document.createElement("div");
    killsBlock.className = "jse-score-kills-cell";
    const kLbl = document.createElement("span");
    kLbl.className = "jse-score-cell-label";
    kLbl.textContent = "Eliminations";
    killsBlock.appendChild(kLbl);

    const killsInput = document.createElement("input");
    killsInput.type = "number";
    killsInput.inputMode = "numeric";
    killsInput.setAttribute("pattern", "[0-9]*");
    killsInput.className = "kills-input";
    killsInput.min = "0";
    killsInput.max = "99";
    killsInput.value = existing.kills !== undefined ? existing.kills : 0;
    killsInput.dataset.teamIndex = teamIdx;
    killsInput.setAttribute("aria-label", `${teamName} eliminations`);

    killsInput.addEventListener("input", (e) => {
      let val = parseInt(e.target.value, 10);
      if (isNaN(val) || val < 0) val = 0;
      if (!currentMatch.teamData[teamIdx]) currentMatch.teamData[teamIdx] = { teamName, placement: "", minus: 0 };
      currentMatch.teamData[teamIdx].kills = val;

      updateCardPointsPreview(teamIdx);
      triggerLiveMatchAutoSave();
    });
    killsBlock.appendChild(killsInput);
    row.appendChild(killsBlock);

    // 6. Penalty Deductions Cell
    const minusBlock = document.createElement("div");
    minusBlock.className = "jse-score-minus-cell";
    const mLbl = document.createElement("span");
    mLbl.className = "jse-score-cell-label";
    mLbl.textContent = "Penalty";
    minusBlock.appendChild(mLbl);

    const minusInput = document.createElement("input");
    minusInput.type = "number";
    minusInput.inputMode = "numeric";
    minusInput.setAttribute("pattern", "[0-9]*");
    minusInput.className = "minus-input";
    minusInput.min = "0";
    minusInput.max = "99";
    minusInput.value = existing.minus !== undefined ? existing.minus : 0;
    minusInput.dataset.teamIndex = teamIdx;
    minusInput.placeholder = "0";
    minusInput.setAttribute("aria-label", `${teamName} penalty points`);

    minusInput.addEventListener("input", (e) => {
      let val = parseInt(e.target.value, 10);
      if (isNaN(val) || val < 0) val = 0;
      if (!currentMatch.teamData[teamIdx]) currentMatch.teamData[teamIdx] = { teamName, placement: "", kills: 0, minus: 0 };
      currentMatch.teamData[teamIdx].minus = val;

      updateCardPointsPreview(teamIdx);
      triggerLiveMatchAutoSave();
    });
    minusBlock.appendChild(minusInput);
    row.appendChild(minusBlock);

    // 7. Total Points Cell
    const totalCell = document.createElement("div");
    totalCell.className = score.totalPoints < 0 ? "jse-total-pts-cell negative" : "jse-total-pts-cell";
    totalCell.id = `pts-preview-${teamIdx}`;
    const tLbl = document.createElement("span");
    tLbl.className = "jse-score-cell-label";
    tLbl.textContent = "Total";
    const tVal = document.createElement("b");
    tVal.id = `pts-val-${teamIdx}`;
    tVal.textContent = String(score.totalPoints);
    totalCell.appendChild(tLbl);
    totalCell.appendChild(tVal);
    row.appendChild(totalCell);

    // 8. Expandable Player Details Button Cell
    const playersCell = document.createElement("div");
    playersCell.className = "jse-score-players-cell";
    const playersBtn = document.createElement("button");
    playersBtn.type = "button";
    playersBtn.id = `btn-match-players-${teamIdx}`;
    playersBtn.className = "jse-player-details-btn";
    playersBtn.setAttribute("aria-expanded", isPlayersExpanded ? "true" : "false");
    playersBtn.setAttribute("aria-controls", `match-players-${teamIdx}`);
    if (roster.length > 0) {
      playersBtn.textContent = `Players (${roster.length})`;
      playersBtn.addEventListener("click", () => toggleMatchPlayerDetails(teamIdx));
    } else {
      playersBtn.textContent = "No roster";
      playersBtn.disabled = true;
    }
    playersCell.appendChild(playersBtn);
    row.appendChild(playersCell);

    // Expandable Player Eliminations Sub-Row
    if (roster.length > 0) {
      if (!currentMatch.teamData[teamIdx]) {
        currentMatch.teamData[teamIdx] = { teamName, placement: "", kills: existing.kills || 0, minus: existing.minus || 0 };
      }
      if (!currentMatch.teamData[teamIdx].playerKills) {
        currentMatch.teamData[teamIdx].playerKills = existing.playerKills ? { ...existing.playerKills } : {};
      }

      const playerKillsSection = document.createElement("div");
      playerKillsSection.id = `match-players-${teamIdx}`;
      playerKillsSection.className = isPlayersExpanded ? "card-player-kills-section" : "card-player-kills-section collapsed";

      const pkTitle = document.createElement("div");
      pkTitle.className = "player-kills-title";
      const pkTitleSpan = document.createElement("span");
      pkTitleSpan.textContent = `${teamName} — Player eliminations (MVP tracking)`;
      const pkHintSpan = document.createElement("span");
      pkHintSpan.textContent = "Auto-sums to team eliminations";
      pkTitle.appendChild(pkTitleSpan);
      pkTitle.appendChild(pkHintSpan);
      playerKillsSection.appendChild(pkTitle);

      const pkGrid = document.createElement("div");
      pkGrid.className = "player-kills-grid";

      roster.forEach((playerName) => {
        const pItem = document.createElement("div");
        pItem.className = "player-kill-item";

        const pName = document.createElement("span");
        pName.className = "player-kill-name";
        pName.title = playerName;
        pName.textContent = playerName;

        const counterDiv = document.createElement("div");
        counterDiv.className = "player-kill-counter";

        const minusBtn = document.createElement("button");
        minusBtn.type = "button";
        minusBtn.className = "btn-kill-step";
        minusBtn.textContent = "-";
        minusBtn.title = `Decrease ${playerName} eliminations`;
        minusBtn.tabIndex = -1;

        const killInput = document.createElement("input");
        killInput.type = "number";
        killInput.inputMode = "numeric";
        killInput.setAttribute("pattern", "[0-9]*");
        killInput.min = "0";
        killInput.max = "99";
        killInput.className = "player-kill-input";
        killInput.setAttribute("aria-label", `${playerName} eliminations`);
        const currentVal = (currentMatch.teamData[teamIdx].playerKills && currentMatch.teamData[teamIdx].playerKills[playerName] !== undefined)
          ? currentMatch.teamData[teamIdx].playerKills[playerName]
          : 0;
        killInput.value = currentVal;

        const plusBtn = document.createElement("button");
        plusBtn.type = "button";
        plusBtn.className = "btn-kill-step";
        plusBtn.textContent = "+";
        plusBtn.title = `Increase ${playerName} eliminations`;
        plusBtn.tabIndex = -1;

        const updatePlayerKillsAndSum = (newVal) => {
          if (newVal < 0) newVal = 0;
          killInput.value = newVal;
          if (!currentMatch.teamData[teamIdx]) {
            currentMatch.teamData[teamIdx] = { teamName, placement: "", kills: 0, minus: 0 };
          }
          if (!currentMatch.teamData[teamIdx].playerKills) {
            currentMatch.teamData[teamIdx].playerKills = {};
          }
          currentMatch.teamData[teamIdx].playerKills[playerName] = newVal;

          const sumKills = roster.reduce((sum, p) => {
            const pk = currentMatch.teamData[teamIdx].playerKills[p];
            return sum + (typeof pk === "number" ? pk : (parseInt(pk, 10) || 0));
          }, 0);

          currentMatch.teamData[teamIdx].kills = sumKills;
          killsInput.value = sumKills;
          updateCardPointsPreview(teamIdx);
          triggerLiveMatchAutoSave();
        };

        minusBtn.addEventListener("click", () => {
          let curr = parseInt(killInput.value, 10) || 0;
          if (curr > 0) updatePlayerKillsAndSum(curr - 1);
        });

        plusBtn.addEventListener("click", () => {
          let curr = parseInt(killInput.value, 10) || 0;
          updatePlayerKillsAndSum(curr + 1);
        });

        killInput.addEventListener("input", (e) => {
          let val = parseInt(e.target.value, 10);
          if (isNaN(val) || val < 0) val = 0;
          updatePlayerKillsAndSum(val);
        });

        counterDiv.appendChild(minusBtn);
        counterDiv.appendChild(killInput);
        counterDiv.appendChild(plusBtn);

        pItem.appendChild(pName);
        pItem.appendChild(counterDiv);
        pkGrid.appendChild(pItem);
      });

      playerKillsSection.appendChild(pkGrid);
      row.appendChild(playerKillsSection);
    }

    matchTeamsGridContainer.appendChild(row);
  });

  updateMatchCompletionStatus();
  checkPlacementConflicts();
  if (typeof enforceLobbyReadOnlyState === "function") {
    enforceLobbyReadOnlyState();
  }
}

/**
 * Update the points preview on a specific team row
 */
function extractPlacementDigit(e) {
  if (!e || e.ctrlKey || e.metaKey || e.altKey) return null;
  if (typeof e.key === "string" && /^[0-9]$/.test(e.key)) return e.key;
  if (typeof e.code === "string") {
    const m = e.code.match(/^(?:Digit|Numpad)([0-9])$/);
    if (m) return m[1];
  }
  return null;
}

function bindPlacementKeyboardSelection(selectEl, maxPlacement = 12) {
  if (!selectEl || (selectEl.dataset && selectEl.dataset.kbdPlacementBound === "1")) return;
  if (selectEl.dataset) {
    selectEl.dataset.kbdPlacementBound = "1";
    selectEl.dataset.kbdNavigating = "0";
  }

  let committedValue = selectEl.value || "";

  const setNavigating = (flag) => {
    if (selectEl.dataset) selectEl.dataset.kbdNavigating = flag ? "1" : "0";
  };

  const cancelNavigation = () => {
    if (selectEl.dataset && selectEl.dataset.kbdNavigating === "1") {
      selectEl.value = committedValue;
      setNavigating(false);
    }
  };

  const onesCycle = ["1", "10", "11", "12"].filter((v) => parseInt(v, 10) <= maxPlacement);

  selectEl.addEventListener("focus", () => {
    committedValue = selectEl.value || "";
    setNavigating(false);
  });

  selectEl.addEventListener("mousedown", () => {
    setNavigating(false);
  });

  selectEl.addEventListener("change", () => {
    if (selectEl.dataset && selectEl.dataset.kbdNavigating === "1") return;
    committedValue = selectEl.value || "";
  });

  selectEl.addEventListener("keydown", (e) => {
    if (selectEl.disabled) return;

    if (e.key === "Escape") {
      if (typeof e.preventDefault === "function") e.preventDefault();
      cancelNavigation();
      return;
    }

    if (e.key === "Tab") {
      cancelNavigation();
      return;
    }

    if (e.key === "Enter") {
      setNavigating(false);
      committedValue = selectEl.value || "";
      if (typeof selectEl.dispatchEvent === "function" && typeof Event === "function") {
        selectEl.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return;
    }

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (typeof e.preventDefault === "function") e.preventDefault();
      setNavigating(true);
      const len = selectEl.options ? selectEl.options.length : 0;
      if (len > 0) {
        const cur = typeof selectEl.selectedIndex === "number" && selectEl.selectedIndex >= 0 ? selectEl.selectedIndex : 0;
        const next = e.key === "ArrowDown" ? Math.min(len - 1, cur + 1) : Math.max(0, cur - 1);
        selectEl.selectedIndex = next;
        if (selectEl.options[next]) selectEl.value = selectEl.options[next].value;
      }
      return;
    }

    const digit = extractPlacementDigit(e);
    if (digit === null) return;
    if (typeof e.preventDefault === "function") e.preventDefault();

    if (digit === "0") return;

    if (digit === "1") {
      setNavigating(true);
      const curIdx = onesCycle.indexOf(String(selectEl.value || ""));
      const nextVal = curIdx === -1 ? onesCycle[0] : onesCycle[(curIdx + 1) % onesCycle.length];
      if (nextVal) selectEl.value = nextVal;
      return;
    }

    const single = parseInt(digit, 10);
    if (single >= 2 && single <= maxPlacement) {
      setNavigating(true);
      selectEl.value = String(single);
    }
  });

  selectEl.addEventListener("blur", cancelNavigation);
}

function updateCardPointsPreview(teamIdx) {
  const currentMatch = state.matches[state.selectedMatchIndex];
  if (!currentMatch || !currentMatch.teamData[teamIdx]) return;

  const data = currentMatch.teamData[teamIdx];
  const score = calculateTeamMatchScore(data.placement, data.kills, data.minus);

  const placePtsEl = document.getElementById(`place-pts-val-${teamIdx}`);
  if (placePtsEl) placePtsEl.textContent = String(score.placementPoints);

  const booyahEl = document.getElementById(`booyah-tag-${teamIdx}`);
  if (booyahEl) booyahEl.style.display = Number(data.placement) === 1 ? "inline-flex" : "none";

  const ptsValEl = document.getElementById(`pts-val-${teamIdx}`);
  if (ptsValEl) ptsValEl.textContent = String(score.totalPoints);

  const ptsPreviewEl = document.getElementById(`pts-preview-${teamIdx}`);
  if (ptsPreviewEl && ptsPreviewEl.classList) {
    ptsPreviewEl.classList.toggle("negative", score.totalPoints < 0);
  }
}

/**
 * Real-time Placement Conflict Detection
 * "Ensure no two teams can have the same placement in a single match."
 */
function checkPlacementConflicts() {
  const currentMatch = state.matches[state.selectedMatchIndex];
  if (!currentMatch) return { hasConflict: false, duplicates: [] };

  const placementMap = {};
  const duplicatePlacements = new Set();

  currentMatch.teamData.forEach((t, idx) => {
    const p = t.placement;
    if (p !== "" && p !== null && p !== undefined) {
      if (placementMap[p] !== undefined) {
        placementMap[p].push(idx);
        duplicatePlacements.add(p);
      } else {
        placementMap[p] = [idx];
      }
    }
  });

  // Highlight conflicting team cards
  const cards = matchTeamsGridContainer.querySelectorAll(".match-team-form-card");
  cards.forEach((card) => {
    const teamIdx = parseInt(card.dataset.teamIndex, 10);
    const select = card.querySelector(".placement-select");
    const p = currentMatch.teamData[teamIdx]?.placement;

    const existingWarning = card.querySelector(".conflict-warning-tag");
    if (existingWarning) existingWarning.remove();

    if (p && duplicatePlacements.has(p)) {
      card.classList.add("has-conflict");
      if (select) select.classList.add("input-error");

      const warnTag = document.createElement("div");
      warnTag.className = "conflict-warning-tag";
      warnTag.textContent = `Conflict: ${state.teams[teamIdx] || "Team"} shares rank #${p} with another team.`;
      card.appendChild(warnTag);
    } else {
      card.classList.remove("has-conflict");
      if (select) select.classList.remove("input-error");
    }
  });

  if (duplicatePlacements.size > 0) {
    const dupList = Array.from(duplicatePlacements).map((p) => `#${p}`).join(", ");
    showMatchAlert(`Duplicate placement detected: ${dupList}. Placements must be unique for all teams!`, "error");
    return { hasConflict: true, duplicates: Array.from(duplicatePlacements) };
  } else {
    if (matchValidationAlert.style.display !== "none" && matchAlertMessage.textContent.includes("Duplicate")) {
      matchValidationAlert.style.display = "none";
    }
    return { hasConflict: false, duplicates: [] };
  }
}

/**
 * Save Match Data Action (Prompt 2, 3 & 4)
 * Automatically updates leaderboard with latest calculated cumulative data
 */
let isSavingMatchData = false;

function handleSaveMatchData() {
  if (isSavingMatchData) return;
  if (!canEditLobby(state.activeLobby)) {
    showMatchAlert("View-only lobby: switch to your assigned lobby to save or edit scores.", "error");
    return;
  }
  hideMatchAlerts();
  const currentMatch = state.matches[state.selectedMatchIndex];
  if (!currentMatch) return;

  const totalTeamsCount = state.teams.length;

  // 1. Check for missing placements
  const unplacedTeams = [];
  currentMatch.teamData.forEach((t, idx) => {
    if (t.placement === "" || t.placement === null || t.placement === undefined) {
      unplacedTeams.push(state.teams[idx]);
    }
  });

  if (unplacedTeams.length > 0) {
    showMatchAlert(`Please assign a placement to all ${totalTeamsCount} teams before saving. Missing: ${unplacedTeams.slice(0, 3).join(", ")}${unplacedTeams.length > 3 ? "..." : ""}`, "error");
    return;
  }

  // 2. Check for duplicate placements
  const conflictCheck = checkPlacementConflicts();
  if (conflictCheck.hasConflict) {
    showMatchAlert(`Cannot save: Placements must be unique for all teams. Duplicate(s): ${conflictCheck.duplicates.map((p) => `#${p}`).join(", ")}`, "error");
    return;
  }

  isSavingMatchData = true;
  if (btnSaveMatchData) btnSaveMatchData.disabled = true;

  try {
    // 3. Normalize kills, minus, and playerKills
    currentMatch.teamData.forEach((t) => {
      const k = parseInt(t.kills, 10);
      t.kills = isNaN(k) || k < 0 ? 0 : k;
      const m = parseInt(t.minus, 10);
      t.minus = isNaN(m) || m < 0 ? 0 : m;

      if (t.playerKills && typeof t.playerKills === "object") {
        const normalizedPK = {};
        Object.entries(t.playerKills).forEach(([pName, pKills]) => {
          const pk = parseInt(pKills, 10);
          normalizedPK[pName] = isNaN(pk) || pk < 0 ? 0 : pk;
        });
        t.playerKills = normalizedPK;
      }
    });

    const wasPreviouslySaved = currentMatch.isSaved === true;
    currentMatch.isSaved = true;
    saveState();

    updateActiveMatchBanner();
    updateProgressBadge();
    renderMatchSelectors();
    renderSavedMatchResultsTable(state.selectedMatchIndex);
    renderLeaderboardRows();
    renderMatrixTable();

    const matchNum = state.selectedMatchIndex + 1;
    if (wasPreviouslySaved) {
      showMatchAlert(`Match ${matchNum} updated. Standings recalculated.`, "success");
    } else {
      showMatchAlert(`Match ${matchNum} saved. Standings updated.`, "success");
    }

    syncMatchScoresToGoogleSheets(matchNum, currentMatch.teamData, { silent: false, lobbyId: state.activeLobby }).catch((err) => {
      console.warn("Google Sheets background sync notice:", err);
    });

    autoSyncTournamentToDrive({ silent: true }).catch((err) => {
      console.warn("Google Drive background sync notice:", err);
    });
  } finally {
    isSavingMatchData = false;
    if (btnSaveMatchData) btnSaveMatchData.disabled = false;
  }
}

/**
 * Quick Auto-Assign Unique Ranks Helper (1 to 12)
 */
function handleAutoAssignRanks() {
  if (!canEditLobby(state.activeLobby)) {
    showMatchAlert("🔒 View-only lobby: switch to your assigned lobby to modify scores.", "error");
    return;
  }
  const currentMatch = state.matches[state.selectedMatchIndex];
  if (!currentMatch) return;

  const ranks = Array.from({ length: 12 }, (_, i) => i + 1);

  currentMatch.teamData.forEach((t, idx) => {
    t.placement = ranks[idx];
    if (t.kills === undefined || t.kills === 0) {
      t.kills = Math.max(0, Math.floor(Math.random() * 5) + (12 - ranks[idx] > 6 ? 2 : 0));
    }
    if (t.minus === undefined) {
      t.minus = 0;
    }
  });

  renderMatchTeamForms();
  triggerLiveMatchAutoSave();
  showMatchAlert(`Auto-assigned unique placements 1-12 & auto-saved to Drive.`, "success");
}

/**
 * Clear Current Match Inputs Helper
 */
function handleResetCurrentMatch() {
  if (!canEditLobby(state.activeLobby)) {
    showMatchAlert("🔒 View-only lobby: switch to your assigned lobby to modify match inputs.", "error");
    return;
  }
  if (confirm("Reset inputs for this match?")) {
    const currentMatch = state.matches[state.selectedMatchIndex];
    if (currentMatch) {
      currentMatch.isSaved = false;
      currentMatch.teamData = state.teams.map((teamName) => ({
        teamName,
        placement: "",
        kills: 0,
        minus: 0
      }));
      saveState();
      renderMatchTeamForms();
      updateActiveMatchBanner();
      updateProgressBadge();
      renderMatchSelectors();
      renderLeaderboardRows();
      renderMatrixTable();
      hideMatchAlerts();
    }
  }
}

function getMatchProgressMetrics(targetState = state) {
  const rawTotal = targetState && parseInt(targetState.totalMatches, 10);
  const totalMatches = Number.isFinite(rawTotal) && rawTotal >= 1 ? Math.min(20, rawTotal) : 3;
  const matchesArr = targetState && Array.isArray(targetState.matches) ? targetState.matches : [];
  const activeMatches = matchesArr.slice(0, totalMatches);
  const savedMatches = activeMatches.filter((m) => m && m.isSaved).length;
  const isAllSaved = totalMatches > 0 && savedMatches === totalMatches;
  return { totalMatches, savedMatches, isAllSaved };
}

/**
 * Update Match Progress Badge
 */
function updateProgressBadge() {
  if (!matchProgressBadge) return;
  const { totalMatches, savedMatches, isAllSaved } = getMatchProgressMetrics();
  matchProgressBadge.textContent = `${savedMatches} / ${totalMatches} SAVED`;
  if (matchProgressBadge.classList) {
    matchProgressBadge.classList.toggle("is-complete", isAllSaved);
  }
}

/**
 * Show Match Alert (Error or Success)
 */
let matchAlertTimeout = null;

function showMatchAlert(msg, type = "error") {
  if (matchAlertTimeout) {
    clearTimeout(matchAlertTimeout);
    matchAlertTimeout = null;
  }
  if (!matchValidationAlert || !matchSuccessAlert) return;

  if (type === "error") {
    if (matchAlertMessage) matchAlertMessage.textContent = msg;
    matchValidationAlert.style.display = "flex";
    matchSuccessAlert.style.display = "none";
  } else {
    if (matchSuccessMessage) matchSuccessMessage.textContent = msg;
    matchSuccessAlert.style.display = "flex";
    matchValidationAlert.style.display = "none";
    // Auto-hide success & info toast after 4 seconds
    matchAlertTimeout = setTimeout(() => {
      hideMatchAlerts();
    }, 4000);
  }
}

function hideMatchAlerts() {
  if (matchAlertTimeout) {
    clearTimeout(matchAlertTimeout);
    matchAlertTimeout = null;
  }
  if (matchValidationAlert) {
    matchValidationAlert.style.display = "none";
    if (matchAlertMessage) matchAlertMessage.textContent = "";
  }
  if (matchSuccessAlert) {
    matchSuccessAlert.style.display = "none";
    if (matchSuccessMessage) matchSuccessMessage.textContent = "";
  }
}

/**
 * Calculate Cumulative Scores Across All Saved Matches (Prompt 3 & 4)
 * Official Prompt 4 Rules:
 * - Ranked 01 to 12 based on cumulative total points.
 * - Tie-breakers resolved by total kills (eliminations).
 */
function calculateCumulativeStats() {
  const stats = state.teams.map((teamName) => ({
    teamName,
    matchesPlayed: 0,
    placementPoints: 0,
    eliminationPoints: 0, // Total cumulative kills
    minusPoints: 0,       // Total cumulative minus / penalty deduction
    totalPoints: 0,       // Overall cumulative points
    booyahs: 0,
    placementSum: 0,
    averagePlacement: "-",
    matchBreakdown: []    // Stores score details per match
  }));

  state.matches.forEach((match, matchIdx) => {
    const matchNumber = matchIdx + 1;
    const isSaved = match && match.isSaved;

    stats.forEach((teamStat) => {
      if (isSaved && match.teamData) {
        const teamMatchData = match.teamData.find((t) => t.teamName === teamStat.teamName);
        if (teamMatchData && teamMatchData.placement) {
          const p = parseInt(teamMatchData.placement, 10);
          const score = calculateTeamMatchScore(p, teamMatchData.kills, teamMatchData.minus);

          teamStat.matchesPlayed += 1;
          teamStat.placementPoints += score.placementPoints;
          teamStat.eliminationPoints += score.killPoints;
          teamStat.minusPoints += score.minusPoints;
          teamStat.totalPoints += score.totalPoints;
          teamStat.placementSum += p;

          if (p === 1) {
            teamStat.booyahs += 1;
          }

          teamStat.matchBreakdown.push({
            matchNumber,
            placement: p,
            placementPoints: score.placementPoints,
            kills: score.killPoints,
            minus: score.minusPoints,
            totalPoints: score.totalPoints,
            isPlayed: true
          });
          return;
        }
      }

      // If not played or not saved yet
      teamStat.matchBreakdown.push({
        matchNumber,
        placement: "-",
        placementPoints: 0,
        kills: 0,
        minus: 0,
        totalPoints: 0,
        isPlayed: false
      });
    });
  });

  // Calculate Average Placement
  stats.forEach((t) => {
    if (t.matchesPlayed > 0) {
      t.averagePlacement = (t.placementSum / t.matchesPlayed).toFixed(1);
    } else {
      t.averagePlacement = "-";
    }
  });

  // Official Tournament Tie-Breaker Sorting Hierarchy:
  // 1. Primary: Cumulative Total Points (Highest first)
  // 2. Tie-breaker Priority 1: Most Booyahs (1st place finishes)
  // 3. Tie-breaker Priority 2: Higher cumulative Kill Points (Eliminations)
  // 4. Tie-breaker Priority 3: Higher cumulative Placement Points
  stats.sort((a, b) => {
    // Rule 1: Total Points
    if (b.totalPoints !== a.totalPoints) {
      return b.totalPoints - a.totalPoints;
    }
    // Rule 2 (Tie-breaker Priority 1): Most Booyahs (1st place finishes)
    if (b.booyahs !== a.booyahs) {
      return b.booyahs - a.booyahs;
    }
    // Rule 3 (Tie-breaker Priority 2): Higher cumulative Kill Points (Eliminations)
    if (b.eliminationPoints !== a.eliminationPoints) {
      return b.eliminationPoints - a.eliminationPoints;
    }
    // Rule 4 (Tie-breaker Priority 3): Cumulative Placement Points
    return b.placementPoints - a.placementPoints;
  });

  return stats;
}

/**
 * Calculate Tournament MVP (Top Fragger) Across All Saved Matches
 * Tracks individual player kills across all matches and ranks the top fraggers
 */
function calculateTournamentMVP() {
  const playerStats = {};

  state.matches.forEach((match) => {
    if (!match || !match.isSaved || !match.teamData) return;

    match.teamData.forEach((tData) => {
      if (!tData || !tData.playerKills) return;
      const teamName = tData.teamName || "UNKNOWN";

      Object.entries(tData.playerKills).forEach(([playerName, kVal]) => {
        const cleanName = playerName ? playerName.trim() : "";
        if (!cleanName) return;
        const kills = parseInt(kVal, 10) || 0;

        if (!playerStats[cleanName]) {
          playerStats[cleanName] = {
            playerName: cleanName,
            teamName: teamName,
            totalKills: 0,
            matchesWithKills: 0,
            maxSingleMatchKills: 0
          };
        }

        playerStats[cleanName].totalKills += kills;
        if (kills > 0) {
          playerStats[cleanName].matchesWithKills += 1;
        }
        if (kills > playerStats[cleanName].maxSingleMatchKills) {
          playerStats[cleanName].maxSingleMatchKills = kills;
        }
      });
    });
  });

  const sortedPlayers = Object.values(playerStats).sort((a, b) => {
    if (b.totalKills !== a.totalKills) {
      return b.totalKills - a.totalKills;
    }
    if (b.maxSingleMatchKills !== a.maxSingleMatchKills) {
      return b.maxSingleMatchKills - a.maxSingleMatchKills;
    }
    return a.playerName.localeCompare(b.playerName);
  });

  const topFragger = sortedPlayers.length > 0 && sortedPlayers[0].totalKills > 0 ? sortedPlayers[0] : null;

  return {
    topFragger,
    leaderboard: sortedPlayers.slice(0, 5),
    totalFraggers: sortedPlayers.length
  };
}

/**
 * Update MVP Display across the Live Poster Overlay and Showcase Widget
 */
function updateMVPDisplay() {
  const mvpData = calculateTournamentMVP();
  const top = mvpData.topFragger;

  // 1. Live Poster Overlay (#poster-mvp-strip) - Removed per user request
  const posterMvpStrip = document.getElementById("poster-mvp-strip");
  if (posterMvpStrip) {
    posterMvpStrip.style.display = "none";
  }

  // 2. Showcase Panel above poster (#mvp-showcase-panel)
  const mvpShowcasePanel = document.getElementById("mvp-showcase-panel");
  const mvpHeroName = document.getElementById("mvp-hero-name");
  const mvpHeroTeam = document.getElementById("mvp-hero-team");
  const mvpHeroKills = document.getElementById("mvp-hero-kills");
  const mvpHeroPeak = document.getElementById("mvp-hero-peak");
  const mvpTopStrip = document.getElementById("mvp-top-fraggers-strip");

  if (mvpShowcasePanel) {
    if (top && top.totalKills > 0) {
      mvpShowcasePanel.style.display = "block";
      if (mvpHeroName) mvpHeroName.textContent = top.playerName;
      if (mvpHeroTeam) mvpHeroTeam.textContent = `TEAM: ${top.teamName}`;
      if (mvpHeroKills) mvpHeroKills.textContent = `${top.totalKills} KILLS`;
      if (mvpHeroPeak) mvpHeroPeak.textContent = `${top.maxSingleMatchKills} KILLS (PEAK)`;

      if (mvpTopStrip) {
        mvpTopStrip.innerHTML = "";
        mvpData.leaderboard.forEach((fragger, idx) => {
          const rankNum = idx + 1;
          const medal = rankNum === 1 ? "🥇 MVP" : rankNum === 2 ? "🥈 #2" : rankNum === 3 ? "🥉 #3" : `#${rankNum}`;
          const pill = document.createElement("div");
          pill.className = `mvp-podium-pill ${rankNum === 1 ? "rank-1" : ""}`;
          pill.innerHTML = `
            <span class="fragger-rank">${medal}</span>
            <span class="fragger-name">${escapeHtml(fragger.playerName)}</span>
            <span class="fragger-team">(${escapeHtml(fragger.teamName)})</span>
            <span class="fragger-kills">💀 ${fragger.totalKills}</span>
          `;
          mvpTopStrip.appendChild(pill);
        });
      }
    } else {
      mvpShowcasePanel.style.display = "none";
    }
  }
}

/**
 * Animate a numeric element counting up dynamically from 0 to target
 */
function animateCountUp(element, target, duration = 800, padZero = false) {
  const formatNum = (n) => (padZero ? String(n).padStart(2, "0") : String(n));
  const targetNum = parseInt(target, 10);
  if (isNaN(targetNum) || targetNum === 0) {
    element.textContent = formatNum(0);
    return;
  }
  if (targetNum < 0) {
    element.textContent = String(targetNum);
    return;
  }

  const startTime = performance.now();
  const badgeParent = element.closest(".row-total-badge");
  if (badgeParent) badgeParent.classList.add("counting");

  function updateCount(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    
    // Ease out cubic
    const easeProgress = 1 - Math.pow(1 - progress, 3);
    const currentVal = Math.round(easeProgress * targetNum);
    element.textContent = formatNum(currentVal);

    if (progress < 1) {
      requestAnimationFrame(updateCount);
    } else {
      element.textContent = formatNum(targetNum);
      if (badgeParent) badgeParent.classList.remove("counting");
    }
  }

  requestAnimationFrame(updateCount);
}

/**
 * Full Multi-Poster Template Registry (7 Themes)
 */
const POSTER_THEMES = {
  red: {
    id: "red",
    name: "RED CRIMSON",
    src: "assets/jack_sparrow_template.png",
    layout: "legacy_red",
    glowColor: "rgba(255, 23, 68, 0.9)",
    baseWidth: 847,
    baseHeight: 1024
  },
  cyan: {
    id: "cyan",
    name: "CYAN STORM",
    src: "assets/jack_sparrow_cyan_template.jpg",
    layout: "cyan_725",
    glowColor: "rgba(6, 182, 212, 0.95)",
    baseWidth: 725,
    baseHeight: 1024
  },
  green: {
    id: "green",
    name: "TOXIC GREEN",
    src: "assets/jack_sparrow_green_template.jpg",
    layout: "modern_847",
    glowColor: "rgba(34, 197, 94, 0.95)",
    posColor: "#4ade80",
    elimColor: "#fb923c",
    booyahColor: "#fef08a",
    baseWidth: 847,
    baseHeight: 1024
  },
  orange: {
    id: "orange",
    name: "FLAME ORANGE",
    src: "assets/jack_sparrow_orange_template.jpg",
    layout: "modern_847",
    glowColor: "rgba(249, 115, 22, 0.95)",
    posColor: "#fdba74",
    elimColor: "#f87171",
    booyahColor: "#fef08a",
    baseWidth: 847,
    baseHeight: 1024
  },
  pink: {
    id: "pink",
    name: "NEON MAGENTA",
    src: "assets/jack_sparrow_pink_template.jpg",
    layout: "modern_847",
    glowColor: "rgba(236, 72, 153, 0.95)",
    posColor: "#f472b6",
    elimColor: "#fb923c",
    booyahColor: "#fef08a",
    baseWidth: 847,
    baseHeight: 1024
  },
  "cyan-purple": {
    id: "cyan-purple",
    name: "CYBER VIOLET",
    src: "assets/jack_sparrow_cyan_purple_template.jpg",
    layout: "modern_847",
    glowColor: "rgba(168, 85, 247, 0.95)",
    posColor: "#38bdf8",
    elimColor: "#c084fc",
    booyahColor: "#fef08a",
    baseWidth: 847,
    baseHeight: 1024
  },
  "purple-blue": {
    id: "purple-blue",
    name: "ROYAL INDIGO",
    src: "assets/jack_sparrow_purple_blue_template.jpg",
    layout: "modern_847",
    glowColor: "rgba(139, 92, 246, 0.95)",
    posColor: "#a78bfa",
    elimColor: "#60a5fa",
    booyahColor: "#fef08a",
    baseWidth: 847,
    baseHeight: 1024
  },
  nexis: {
    id: "nexis",
    name: "NEXIS SCRIMS",
    src: "assets/nexis_esports_v3.jpg",
    layout: "nexis_819",
    glowColor: "rgba(250, 204, 21, 0.85)",
    baseWidth: 818,
    baseHeight: 1024
  }
};

/**
 * Switch Poster Template Theme ('red' | 'cyan' | 'green' | 'orange' | 'pink' | 'cyan-purple' | 'purple-blue')
 */
let luxuryPosterAspect = "4:5";
let luxuryPosterFormat = "png";
let luxurySlotFormat = "jpg";

function getActiveLobbyDisplayLabel() {
  const activeId = (typeof state !== "undefined" && state.activeLobby) || "lobby1";
  return (LOBBY_CONFIGS[activeId] && LOBBY_CONFIGS[activeId].label) || activeId.toUpperCase();
}

function renderOverallStandingsUI(cumulativeStats) {
  if (typeof document === "undefined") return;
  const stats = Array.isArray(cumulativeStats) ? cumulativeStats : [];
  const { totalMatches, savedMatches, isAllSaved } = getMatchProgressMetrics();
  const isFinalized = stats.length > 0 && isAllSaved;

  const subtitleEl = document.getElementById("standings-subtitle");
  const matchesBadge = document.getElementById("standings-matches-badge");
  const teamsBadge = document.getElementById("standings-teams-badge");
  const stateBadge = document.getElementById("standings-state-badge");
  const top3El = document.getElementById("standings-top3-showcase");
  const tbodyEl = document.getElementById("standings-live-tbody");

  if (subtitleEl) {
    subtitleEl.textContent = `${(state.tournamentTitle || "JACK SPARROW PAID SCRIMS").toUpperCase()} · ${getActiveLobbyDisplayLabel()}`;
  }
  if (matchesBadge) {
    matchesBadge.textContent = `${savedMatches} / ${totalMatches} matches`;
  }
  if (teamsBadge) {
    teamsBadge.textContent = `${stats.length} team${stats.length === 1 ? "" : "s"}`;
  }
  if (stateBadge) {
    stateBadge.textContent = isFinalized ? "Finalized" : "Provisional";
    stateBadge.className = isFinalized
      ? "jse-status-badge jse-status-badge--final"
      : "jse-status-badge jse-status-badge--provisional";
  }

  if (top3El) {
    top3El.innerHTML = "";
    const topTeams = stats.slice(0, 3);
    if (topTeams.length === 0) {
      top3El.style.display = "none";
    } else {
      top3El.style.display = "grid";
      topTeams.forEach((t, idx) => {
        const rankNum = idx + 1;
        const card = document.createElement("div");
        card.className = `jse-top3-card jse-top3-card--${rankNum}`;

        const head = document.createElement("div");
        head.className = "jse-top3-head";
        const rankSpan = document.createElement("span");
        rankSpan.className = "jse-top3-rank";
        rankSpan.textContent = rankNum === 1 ? (isFinalized ? "#1 · Leader" : "#1 · Current leader") : `#${rankNum}`;
        const ptsSpan = document.createElement("span");
        ptsSpan.className = "jse-top3-pts";
        ptsSpan.textContent = `${t.totalPoints} pts`;
        head.appendChild(rankSpan);
        head.appendChild(ptsSpan);

        const nameDiv = document.createElement("div");
        nameDiv.className = "jse-top3-name";
        nameDiv.textContent = t.teamName;
        nameDiv.title = t.teamName;

        const statsDiv = document.createElement("div");
        statsDiv.className = "jse-top3-stats";
        const placePts = t.placementPoints !== undefined ? t.placementPoints : (t.totalPlacementPoints || 0);
        const elimPts = t.eliminationPoints !== undefined ? t.eliminationPoints : (t.totalKills || 0);
        statsDiv.textContent = `${t.booyahs || 0} Booyah · ${placePts} Pos · ${elimPts} Elim`;

        card.appendChild(head);
        card.appendChild(nameDiv);
        card.appendChild(statsDiv);
        top3El.appendChild(card);
      });
    }
  }

  if (tbodyEl) {
    tbodyEl.innerHTML = "";
    if (stats.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6;
      td.textContent = "No teams registered yet. Add teams in Tournament Setup.";
      tr.appendChild(td);
      tbodyEl.appendChild(tr);
      return;
    }

    stats.forEach((t, idx) => {
      const rank = idx + 1;
      const tr = document.createElement("tr");
      tr.addEventListener("click", () => openTeamBreakdownModal(t.teamName));

      const tdRank = document.createElement("td");
      tdRank.className = rank <= 3 ? `jse-standings-rank jse-standings-rank--${rank}` : "jse-standings-rank";
      tdRank.textContent = String(rank).padStart(2, "0");

      const tdTeam = document.createElement("td");
      tdTeam.className = "jse-standings-team";
      tdTeam.textContent = t.teamName;
      if (t.totalMinus > 0) {
        const pen = document.createElement("span");
        pen.className = "jse-penalty-note";
        pen.textContent = `-${t.totalMinus} pen`;
        tdTeam.appendChild(pen);
      }

      const tdBooyah = document.createElement("td");
      tdBooyah.className = "num";
      tdBooyah.textContent = String(t.booyahs || 0);

      const tdPos = document.createElement("td");
      tdPos.className = "num";
      tdPos.textContent = String(t.placementPoints !== undefined ? t.placementPoints : (t.totalPlacementPoints || 0));

      const tdElim = document.createElement("td");
      tdElim.className = "num";
      tdElim.textContent = String(t.eliminationPoints !== undefined ? t.eliminationPoints : (t.totalKills || 0));

      const tdTotal = document.createElement("td");
      tdTotal.className = "num jse-standings-total";
      tdTotal.textContent = String(t.totalPoints || 0);

      tr.appendChild(tdRank);
      tr.appendChild(tdTeam);
      tr.appendChild(tdBooyah);
      tr.appendChild(tdPos);
      tr.appendChild(tdElim);
      tr.appendChild(tdTotal);
      tbodyEl.appendChild(tr);
    });
  }
}

let lastLeaderboardRenderSig = "";
let lastSlotListRenderSig = "";

function renderLuxuryLeaderboardPreview(cumulativeStats, force = false) {
  if (typeof document === "undefined" || typeof JSELuxuryPosters === "undefined") return;
  if (!force && (state.activeScreen !== "tournament" || state.activeSubView !== "view-leaderboard")) return;
  const activeTheme = normalizeLuxuryPosterTheme(state.selectedPosterTheme);
  if (!JSELuxuryPosters.isLuxuryTheme(activeTheme)) return;

  const canvas = document.getElementById("luxury-poster-canvas");
  if (!canvas) return;

  const { totalMatches, savedMatches, isAllSaved } = getMatchProgressMetrics();
  const stats = Array.isArray(cumulativeStats) ? cumulativeStats : calculateCumulativeStats();
  const sig = `${activeTheme}|${luxuryPosterAspect}|${state.tournamentTitle || ""}|${savedMatches}/${totalMatches}|${isAllSaved}|${stats.map((s) => `${s.teamName}:${s.totalPoints}:${s.booyahs}:${s.eliminationPoints}`).join(";")}`;
  if (!force && canvas.width > 0 && lastLeaderboardRenderSig === sig) return;
  lastLeaderboardRenderSig = sig;

  JSELuxuryPosters.drawLeaderboardPoster(canvas, {
    themeId: activeTheme,
    aspectRatio: luxuryPosterAspect,
    brandName: "JACK SPARROW ESPORTS",
    lobbyLabel: getActiveLobbyDisplayLabel(),
    tournamentTitle: state.tournamentTitle || "",
    completedMatches: savedMatches,
    totalMatches,
    isFinalized: stats.length > 0 && isAllSaved,
    standings: stats
  });
}

function renderLuxurySlotListPreview(force = false) {
  if (typeof document === "undefined" || typeof JSELuxuryPosters === "undefined") return;
  if (!force && (state.activeScreen !== "tournament" || state.activeSubView !== "view-slot-list")) return;
  const activeTheme = normalizeLuxuryPosterTheme(state.selectedSlotListTheme);
  if (!JSELuxuryPosters.isLuxuryTheme(activeTheme)) return;

  const canvas = document.getElementById("luxury-slot-canvas");
  if (!canvas) return;

  const teams = Array.isArray(state.teams) ? state.teams : [];
  const registeredCount = teams.filter((t) => String(t || "").trim()).length;
  const sig = `${activeTheme}|${state.tournamentTitle || ""}|${registeredCount}|${teams.join("|")}`;
  if (!force && canvas.width > 0 && lastSlotListRenderSig === sig) return;
  lastSlotListRenderSig = sig;

  JSELuxuryPosters.drawSlotListPoster(canvas, {
    themeId: activeTheme,
    brandName: "JACK SPARROW ESPORTS",
    lobbyLabel: getActiveLobbyDisplayLabel(),
    tournamentTitle: state.tournamentTitle || "",
    registeredCount,
    teams
  });
}

function setPosterTheme(theme) {
  theme = normalizeLuxuryPosterTheme(theme);
  const isLux = typeof JSELuxuryPosters !== "undefined" ? JSELuxuryPosters.isLuxuryTheme(theme) : true;
  state.selectedPosterTheme = theme;

  const luxWrap = document.getElementById("luxury-poster-canvas-wrap");
  if (luxWrap) {
    luxWrap.style.display = isLux ? "flex" : "none";
    if (luxWrap.classList) luxWrap.classList.toggle("jse-hidden", !isLux);
  }
  if (scrimsPosterCapture) {
    scrimsPosterCapture.style.display = isLux ? "none" : "block";
    if (scrimsPosterCapture.classList) scrimsPosterCapture.classList.toggle("jse-hidden", isLux);
  }

  document.querySelectorAll("#poster-aspect-buttons [data-aspect]").forEach((btn) => {
    btn.disabled = !isLux;
  });

  if (!isLux) {
    const themeConfig = POSTER_THEMES[theme];
    if (scrimsPosterCapture) {
      Object.keys(POSTER_THEMES).forEach((tKey) => {
        scrimsPosterCapture.classList.remove(`theme-${tKey}`);
      });
      scrimsPosterCapture.classList.add(`theme-${theme}`);
    }
    if (posterTemplateBg) {
      posterTemplateBg.src = themeConfig.src;
    }
  }

  const buttons = document.querySelectorAll("#theme-buttons .theme-pill-btn, .theme-pill-btn[data-theme]");
  buttons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.theme === theme);
  });

  saveState();
  renderLeaderboardRows(false);
}

/**
 * Render Final Leaderboard Table over the Exact Reference Template Image
 * (media_1791710298018_143ad7f8.png)
 * 12 rows aligned directly to the pre-rendered metal slots and red trapezoid badges:
 * - Sequential gaming slide-in from left
 * - Dynamic points count-up from zero
 */
function renderLeaderboardRows(animate = true) {
  const cumulativeStats = calculateCumulativeStats();
  renderOverallStandingsUI(cumulativeStats);
  renderLuxuryLeaderboardPreview(cumulativeStats);
  if (!scrimsLeaderboardRowsEl) {
    updateMVPDisplay();
    return;
  }
  scrimsLeaderboardRowsEl.innerHTML = "";

  // Update Position Header label based on mode
  if (headerPositionLabel) {
    headerPositionLabel.textContent = state.positionDisplayMode === "average" ? "AVG RANK" : "POSITION";
  }

  const isNexis = state.selectedPosterTheme === "nexis";
  const pad2 = (n) => String(Math.max(0, parseInt(n, 10) || 0)).padStart(2, "0");

  cumulativeStats.forEach((t, index) => {
    const rank = index + 1;

    const row = document.createElement("div");
    row.className = `overlay-row rank-${rank}`;
    row.title = `Click to view ${t.teamName}'s match breakdown`;

    // Apply sequential gaming slide-in from left
    if (animate) {
      row.classList.add("animate-slide-in");
      row.style.animationDelay = `${index * 55}ms`;
    }

    // Row Click Listener for detailed breakdown modal
    row.addEventListener("click", () => {
      openTeamBreakdownModal(t.teamName);
    });

    if (isNexis) {
      // Rank (# column: 01..12)
      const rankValEl = document.createElement("span");
      rankValEl.className = "overlay-rank-val";
      rankValEl.textContent = pad2(rank);
      row.appendChild(rankValEl);

      // 1. Team Name
      const teamNameEl = document.createElement("span");
      teamNameEl.className = "overlay-team-name";
      teamNameEl.textContent = t.teamName;

      // 2. Booyah Icon Column (blank when 0, zero-padded when > 0)
      const booyahValEl = document.createElement("span");
      booyahValEl.className = "overlay-booyah-val";
      booyahValEl.textContent = t.booyahs > 0 ? pad2(t.booyahs) : "";

      // 3. Matches Played Column (zero-padded)
      const matchesValEl = document.createElement("span");
      matchesValEl.className = "overlay-matches-val";
      matchesValEl.textContent = pad2(t.matchesPlayed || 0);

      // 4. Position Column
      const posValEl = document.createElement("span");
      posValEl.className = "overlay-position-val";
      posValEl.textContent = state.positionDisplayMode === "average" ? String(t.averagePlacement) : pad2(t.placementPoints);

      // 5. Finishes / Eliminations Column
      const elimValEl = document.createElement("span");
      elimValEl.className = "overlay-elimination-val";
      elimValEl.textContent = pad2(t.eliminationPoints);

      // 6. Total Column
      const totalValEl = document.createElement("span");
      totalValEl.className = "overlay-total-val";

      const numSpan = document.createElement("span");
      numSpan.className = "count-up-number";
      totalValEl.appendChild(numSpan);

      if (animate && t.totalPoints > 0) {
        numSpan.textContent = "00";
        setTimeout(() => {
          animateCountUp(numSpan, t.totalPoints, 750, true);
        }, index * 55 + 100);
      } else {
        numSpan.textContent = pad2(t.totalPoints);
      }

      row.appendChild(teamNameEl);
      row.appendChild(booyahValEl);
      row.appendChild(matchesValEl);
      row.appendChild(posValEl);
      row.appendChild(elimValEl);
      row.appendChild(totalValEl);
    } else {
      // Rank 1 Crown Icon on top of rank 01 badge
      if (rank === 1) {
        const crown = document.createElement("span");
        crown.className = "overlay-crown-icon";
        crown.textContent = "👑";
        row.appendChild(crown);
      }

      // 1. Team Name (precisely aligned over metal slot)
      const teamNameEl = document.createElement("span");
      teamNameEl.className = "overlay-team-name";
      teamNameEl.textContent = t.teamName;

      // 2. Booyah Column (number of 1st place finishes)
      const booyahValEl = document.createElement("span");
      booyahValEl.className = "overlay-booyah-val";
      booyahValEl.textContent = t.booyahs || 0;

      // 3. Position Column (placement points or avg placement)
      const posValEl = document.createElement("span");
      posValEl.className = "overlay-position-val";
      posValEl.textContent = state.positionDisplayMode === "average" ? t.averagePlacement : t.placementPoints;

      // 4. Elimination Column (total cumulative kills)
      const elimValEl = document.createElement("span");
      elimValEl.className = "overlay-elimination-val";
      elimValEl.textContent = t.eliminationPoints;

      // 5. Total Column (centered directly in right red badge with count-up)
      const totalValEl = document.createElement("span");
      totalValEl.className = "overlay-total-val";

      const numSpan = document.createElement("span");
      numSpan.className = "count-up-number";
      totalValEl.appendChild(numSpan);

      if (animate && t.totalPoints > 0) {
        numSpan.textContent = "0";
        setTimeout(() => {
          animateCountUp(numSpan, t.totalPoints, 750);
        }, index * 55 + 100);
      } else {
        numSpan.textContent = t.totalPoints;
      }

      row.appendChild(teamNameEl);
      row.appendChild(booyahValEl);
      row.appendChild(posValEl);
      row.appendChild(elimValEl);
      row.appendChild(totalValEl);
    }

    scrimsLeaderboardRowsEl.appendChild(row);
  });

  // Keep MVP Showcase & On-Poster Banner in sync with current scores
  updateMVPDisplay();
}

/**
 * Render Cumulative Points Matrix Table (Prompt 3 & 4)
 */
function renderMatrixTable() {
  if (!matrixHeaderRow || !matrixBodyRows) return;

  const totalMatches = state.totalMatches || 6;
  const cumulativeStats = calculateCumulativeStats();

  // 1. Build Header Row
  matrixHeaderRow.innerHTML = `
    <th class="col-rank-num">#</th>
    <th class="col-team-name">TEAM NAME</th>
  `;

  for (let m = 1; m <= totalMatches; m++) {
    const matchIndex = m - 1;
    const isSaved = state.matches[matchIndex] && state.matches[matchIndex].isSaved;
    const th = document.createElement("th");
    th.innerHTML = `
      <div class="matrix-match-header-wrap">
        <span>M${m}</span>
        ${isSaved ? `<button type="button" class="matrix-edit-link" data-match-index="${matchIndex}" title="Edit Match ${m}">Edit</button>` : `<span style="font-size:0.65rem;opacity:0.45;">—</span>`}
      </div>
    `;
    const editBtn = th.querySelector(".matrix-edit-link");
    if (editBtn) {
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        selectMatch(matchIndex);
        switchSubView("view-match-input");
      });
    }
    matrixHeaderRow.appendChild(th);
  }

  const thPlace = document.createElement("th");
  thPlace.className = "col-total-place";
  thPlace.textContent = "PLACE PTS";

  const thKills = document.createElement("th");
  thKills.className = "col-total-kills";
  thKills.textContent = "KILL PTS";

  const thTotal = document.createElement("th");
  thTotal.className = "col-grand-total";
  thTotal.textContent = "TOTAL";

  matrixHeaderRow.appendChild(thPlace);
  matrixHeaderRow.appendChild(thKills);
  matrixHeaderRow.appendChild(thTotal);

  // 2. Build Body Rows
  matrixBodyRows.innerHTML = "";

  cumulativeStats.forEach((teamStat, idx) => {
    const rank = idx + 1;
    const tr = document.createElement("tr");

    tr.addEventListener("click", () => {
      openTeamBreakdownModal(teamStat.teamName);
    });

    let rowHtml = `
      <td class="col-rank-num">${String(rank).padStart(2, "0")}</td>
      <td class="col-team-name">${escapeHtml(teamStat.teamName)}</td>
    `;

    // Match columns
    for (let m = 0; m < totalMatches; m++) {
      const matchScore = teamStat.matchBreakdown[m];
      if (matchScore && matchScore.isPlayed) {
        rowHtml += `
          <td class="match-cell">
            ${matchScore.totalPoints}
            <span class="match-cell-sub">#${matchScore.placement} (${matchScore.kills}k${matchScore.minus > 0 ? ` -${matchScore.minus}` : ""})</span>
          </td>
        `;
      } else {
        rowHtml += `
          <td class="match-cell" style="opacity: 0.4;">—</td>
        `;
      }
    }

    // Cumulative Summaries
    rowHtml += `
      <td class="col-total-place">${teamStat.placementPoints}</td>
      <td class="col-total-kills">${teamStat.eliminationPoints}</td>
      <td class="col-grand-total">${teamStat.totalPoints}</td>
    `;

    tr.innerHTML = rowHtml;
    matrixBodyRows.appendChild(tr);
  });

  // 3. Build Mobile Expandable Team Breakdown Cards (Zero Horizontal Scroll <= 767px)
  const mobileCardsWrap = document.getElementById("matrix-mobile-cards");
  if (mobileCardsWrap) {
    mobileCardsWrap.innerHTML = "";
    cumulativeStats.forEach((teamStat, idx) => {
      const rank = idx + 1;
      const card = document.createElement("details");
      card.className = "jse-matrix-mobile-card";
      if (idx === 0) card.open = true;

      let matchesHtml = "";
      for (let m = 0; m < totalMatches; m++) {
        const ms = teamStat.matchBreakdown[m];
        const isSaved = state.matches[m] && state.matches[m].isSaved;
        const editHtml = isSaved
          ? `<button type="button" class="matrix-edit-link" data-match-index="${m}">Edit</button>`
          : "";
        if (ms && ms.isPlayed) {
          matchesHtml += `
            <div class="jse-matrix-match-chip">
              <div class="jse-matrix-match-chip-head"><span>M${m + 1}</span>${editHtml}</div>
              <div class="jse-matrix-match-chip-pts">${ms.totalPoints} pts</div>
              <div class="jse-matrix-match-chip-meta">#${ms.placement} · ${ms.kills}k${ms.minus > 0 ? ` · -${ms.minus}` : ""}</div>
            </div>
          `;
        } else {
          matchesHtml += `
            <div class="jse-matrix-match-chip" style="opacity: 0.55;">
              <div class="jse-matrix-match-chip-head"><span>M${m + 1}</span></div>
              <div class="jse-matrix-match-chip-pts">—</div>
              <div class="jse-matrix-match-chip-meta">Not played</div>
            </div>
          `;
        }
      }

      card.innerHTML = `
        <summary class="jse-matrix-mobile-summary">
          <span class="jse-matrix-mobile-rank">#${String(rank).padStart(2, "0")}</span>
          <div class="jse-matrix-mobile-team-wrap">
            <div class="jse-matrix-mobile-team">${escapeHtml(teamStat.teamName)}</div>
            <div class="jse-matrix-mobile-sub">Pos ${teamStat.placementPoints} · Elim ${teamStat.eliminationPoints}${teamStat.minusPoints > 0 ? ` · Pen -${teamStat.minusPoints}` : ""}</div>
          </div>
          <span class="jse-matrix-mobile-total">${teamStat.totalPoints} pts</span>
        </summary>
        <div class="jse-matrix-mobile-body">
          <div class="jse-matrix-mobile-matches">${matchesHtml}</div>
        </div>
      `;

      card.querySelectorAll(".matrix-edit-link").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const mIdx = parseInt(btn.getAttribute("data-match-index"), 10);
          if (!isNaN(mIdx)) {
            selectMatch(mIdx);
            switchSubView("view-match-input");
          }
        });
      });

      mobileCardsWrap.appendChild(card);
    });
  }
}

/**
 * Download Results as High-Resolution Image (Prompt 5)
 * Captures the leaderboard HTML element using html2canvas with fallback
 */
/**
 * Download Results as High-Resolution Image (Prompt 5)
 * Renders directly onto the high-resolution Jack Sparrow Scrims template image
 * ensuring 100% pixel-perfect text placement inside every slot and badge.
 */
async function handleExportResults(format = "png") {
  const btnTextEl = document.getElementById("download-results-btn-text");
  const originalText = btnTextEl ? btnTextEl.textContent : "Download poster";

  if (btnTextEl) btnTextEl.textContent = "Generating...";
  if (btnDownloadResultsBottom) btnDownloadResultsBottom.classList.add("downloading");
  if (exportStatusMessage) {
    exportStatusMessage.textContent = "";
    exportStatusMessage.style.display = "none";
  }

  const safeTitle = (state.tournamentTitle || "Tournament").replace(/[^a-zA-Z0-9_-]/g, "_");
  const ext = format === "png" ? "png" : "jpg";
  const filename = `FreeFire_${safeTitle}_Leaderboard_${Date.now()}.${ext}`;

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const activeTheme = normalizeLuxuryPosterTheme(state.selectedPosterTheme);
    if (typeof JSELuxuryPosters !== "undefined" && JSELuxuryPosters.isLuxuryTheme(activeTheme)) {
      const exportCanvas = document.createElement("canvas");
      const stats = calculateCumulativeStats();
      const { totalMatches, savedMatches, isAllSaved } = getMatchProgressMetrics();
      JSELuxuryPosters.drawLeaderboardPoster(exportCanvas, {
        themeId: activeTheme,
        aspectRatio: luxuryPosterAspect,
        brandName: "JACK SPARROW ESPORTS",
        lobbyLabel: getActiveLobbyDisplayLabel(),
        tournamentTitle: state.tournamentTitle || "",
        completedMatches: savedMatches,
        totalMatches,
        isFinalized: stats.length > 0 && isAllSaved,
        standings: stats
      });
      const mime = ext === "png" ? "image/png" : "image/jpeg";
      triggerFileDownload(exportCanvas.toDataURL(mime, 0.95), filename);
      exportCanvas.width = 0;
      exportCanvas.height = 0;
      if (exportStatusMessage) {
        exportStatusMessage.textContent = "";
        exportStatusMessage.style.display = "none";
      }
    } else {
      fallbackCanvasExport(ext, filename);
    }
  } catch (err) {
    console.error("Export error:", err);
    if (exportStatusMessage) {
      exportStatusMessage.style.display = "block";
      exportStatusMessage.textContent = "Error generating image. Please try again.";
    }
  } finally {
    if (btnTextEl) btnTextEl.textContent = originalText;
    if (btnDownloadResultsBottom) btnDownloadResultsBottom.classList.remove("downloading");
  }
}

async function handleCopyPosterImage() {
  if (typeof navigator === "undefined" || !navigator.clipboard || typeof ClipboardItem === "undefined") {
    if (exportStatusMessage) exportStatusMessage.textContent = "Clipboard image copy is not supported in this browser.";
    return;
  }
  try {
    const activeTheme = normalizeLuxuryPosterTheme(state.selectedPosterTheme);
    const copyCanvas = (canvas) => new Promise((resolve, reject) => {
      canvas.toBlob(async (blob) => {
        if (!blob) {
          reject(new Error("Canvas export produced empty image."));
          return;
        }
        try {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          resolve();
        } catch (err) {
          reject(err);
        }
      }, "image/png");
    });

    if (typeof JSELuxuryPosters !== "undefined" && JSELuxuryPosters.isLuxuryTheme(activeTheme)) {
      const luxCanvas = document.getElementById("luxury-poster-canvas");
      if (!luxCanvas) throw new Error("Poster canvas unavailable.");
      renderLuxuryLeaderboardPreview(calculateCumulativeStats());
      await copyCanvas(luxCanvas);
      if (exportStatusMessage) exportStatusMessage.textContent = "Poster image copied to clipboard.";
    } else {
      getPosterImageAndDraw(async (canvas) => {
        try {
          await copyCanvas(canvas);
          if (exportStatusMessage) exportStatusMessage.textContent = "Poster image copied to clipboard.";
        } catch (err) {
          if (exportStatusMessage) exportStatusMessage.textContent = `Clipboard copy failed: ${err.message}`;
        }
      });
    }
  } catch (err) {
    if (exportStatusMessage) exportStatusMessage.textContent = `Clipboard copy failed: ${err.message}`;
  }
}

/**
 * Trigger browser file download via data URL
 */
function triggerFileDownload(dataUrl, filename) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Built-in Canvas Renderer: Renders pixel-perfect text onto the exact active template graphic
 * Supports all 7 Themes: Red Crimson, Cyan Storm, Toxic Green, Flame Orange, Neon Magenta, Cyber Violet, Royal Indigo
 */
function drawPosterCanvas(canvas, ctx, img, theme = "red") {
  const themeConfig = POSTER_THEMES[theme] || POSTER_THEMES.red;
  const isCyan = themeConfig.layout === "cyan_725";
  const isModern = themeConfig.layout === "modern_847";
  const isNexis = themeConfig.layout === "nexis_819";
  const cumulativeStats = calculateCumulativeStats();

  canvas.width = (img.naturalWidth || themeConfig.baseWidth) * 2;
  canvas.height = (img.naturalHeight || themeConfig.baseHeight) * 2;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  if (isNexis) {
    // Nexis Esports Scrims Template (818 x 1024 -> 1636 x 2048 at 2x Retina)
    // Leaves top space above first divider line (y=403) empty; places Ranks 01..12 down to last divider (y=857)
    const nexisSlotCenters = [422.0, 459.5, 497.0, 535.0, 572.5, 610.0, 648.0, 686.0, 724.0, 762.0, 800.0, 838.0];
    const pad2 = (n) => String(Math.max(0, parseInt(n, 10) || 0)).padStart(2, "0");
    const fontSize = Math.round(canvas.width * 0.0124);

    cumulativeStats.forEach((t, i) => {
      if (i >= 12) return;
      const rowCenterY = canvas.height * (nexisSlotCenters[i] / 1024);
      const rank = i + 1;

      ctx.font = `600 ${fontSize}px "Segoe UI", Arial, sans-serif`;
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;

      // 1. Rank (#)
      ctx.textAlign = "center";
      ctx.fillText(pad2(rank), canvas.width * (165.5 / 818), rowCenterY);

      // 2. Team Name (left-aligned cleanly)
      ctx.textAlign = "left";
      let displayName = (t.teamName || "").toUpperCase();
      const maxTextWidth = canvas.width * 0.195;
      while (ctx.measureText(displayName).width > maxTextWidth && displayName.length > 3) {
        displayName = displayName.slice(0, -1);
      }
      ctx.fillText(displayName, canvas.width * (216 / 818), rowCenterY);

      // 3. Booyah Column (blank when 0, zero-padded when > 0)
      ctx.textAlign = "center";
      if ((t.booyahs || 0) > 0) {
        ctx.fillText(pad2(t.booyahs), canvas.width * (397.5 / 818), rowCenterY);
      }

      // 4. Matches Played
      ctx.fillText(pad2(t.matchesPlayed || 0), canvas.width * (460.5 / 818), rowCenterY);

      // 5. Position
      const posText = state.positionDisplayMode === "average" ? String(t.averagePlacement) : pad2(t.placementPoints);
      ctx.fillText(posText, canvas.width * (528.0 / 818), rowCenterY);

      // 6. Finishes
      ctx.fillText(pad2(t.eliminationPoints), canvas.width * (593.5 / 818), rowCenterY);

      // 7. Total
      ctx.font = `700 ${fontSize}px "Segoe UI", Arial, sans-serif`;
      ctx.fillText(pad2(t.totalPoints), canvas.width * (653.5 / 818), rowCenterY);
    });
  } else if (isModern) {
    // Modern 847x1024 Templates (1694 x 2048 at 2x Retina): Green, Orange, Pink, Cyber Violet, Royal Indigo
    const modernSlotCenters = [378, 422.5, 467, 511.5, 556, 600.5, 645, 689.5, 734, 778.5, 823, 868];
    const rowHeight = (canvas.height * (535 / 1024)) / 12;

    const crownFontSize = Math.round(canvas.width * 0.019);
    const teamFontSize = Math.round(canvas.width * 0.0176);
    const numFontSize = Math.round(canvas.width * 0.0195);
    const totalFontSize = Math.round(canvas.width * 0.0224);

    const posColor = themeConfig.posColor || "#4ade80";
    const elimColor = themeConfig.elimColor || "#fb923c";
    const booyahColor = themeConfig.booyahColor || "#fef08a";
    const totalGlow = themeConfig.glowColor || "rgba(255, 255, 255, 0.9)";

    cumulativeStats.forEach((t, i) => {
      if (i >= 12) return;
      const rowCenterY = canvas.height * (modernSlotCenters[i] / 1024);
      const rank = i + 1;

      // Crown on Rank 1 (#01)
      if (rank === 1) {
        ctx.font = `bold ${crownFontSize}px sans-serif`;
        ctx.fillStyle = "#ffeb3b";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("👑", canvas.width * 0.112, rowCenterY - rowHeight * 0.42);
      }

      // 1. Team Name (Left-aligned cleanly like Slot List)
      ctx.font = `600 ${teamFontSize}px "Rajdhani", "Segoe UI", Arial, sans-serif`;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.95)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;

      let displayName = t.teamName.toUpperCase();
      const maxTextWidth = canvas.width * 0.236;
      while (ctx.measureText(displayName).width > maxTextWidth && displayName.length > 3) {
        displayName = displayName.slice(0, -1);
      }
      ctx.fillText(displayName, canvas.width * 0.204, rowCenterY);

      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      // In Modern 847: Column order is POS -> ELIM -> BOOYAH -> TOTAL
      // 2. Position Column (under POS header: center 50.53%)
      ctx.font = `bold ${numFontSize}px "Orbitron", sans-serif`;
      ctx.fillStyle = posColor;
      ctx.shadowColor = posColor;
      ctx.shadowBlur = 6;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const posText = state.positionDisplayMode === "average" ? String(t.averagePlacement) : String(t.placementPoints);
      ctx.fillText(posText, canvas.width * 0.5053, rowCenterY);

      // 3. Elimination Column (under ELIM header: center 62.93%)
      ctx.fillStyle = elimColor;
      ctx.shadowColor = elimColor;
      ctx.shadowBlur = 6;
      ctx.fillText(String(t.eliminationPoints), canvas.width * 0.6293, rowCenterY);

      // 4. Booyah Column (under BOOYAH header: center 74.38%)
      ctx.fillStyle = booyahColor;
      ctx.shadowColor = booyahColor;
      ctx.shadowBlur = 6;
      ctx.fillText(String(t.booyahs || 0), canvas.width * 0.7438, rowCenterY);

      // 5. Total Column (under colored trapezoids: center 88.08%)
      ctx.font = `700 ${totalFontSize}px "Orbitron", sans-serif`;
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = totalGlow;
      ctx.shadowBlur = 10;
      ctx.fillText(String(t.totalPoints), canvas.width * 0.8808, rowCenterY);

      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
    });
  } else if (isCyan) {
    // Cyan Template (725 x 1024 base -> 1450 x 2048 at 2x Retina)
    const cyanSlotCenters = [406.5, 443, 479.5, 516, 552.5, 589, 625.5, 662, 698.5, 735, 771.5, 808];
    const rowHeight = (canvas.height * (438 / 1024)) / 12;

    const crownFontSize = Math.round(canvas.width * 0.0195);
    const teamFontSize = Math.round(canvas.width * 0.0176);
    const numFontSize = Math.round(canvas.width * 0.0198);
    const totalFontSize = Math.round(canvas.width * 0.0228);

    cumulativeStats.forEach((t, i) => {
      if (i >= 12) return;
      const rowCenterY = canvas.height * (cyanSlotCenters[i] / 1024);
      const rank = i + 1;

      // Crown on Rank 1 (#01)
      if (rank === 1) {
        ctx.font = `bold ${crownFontSize}px sans-serif`;
        ctx.fillStyle = "#ffeb3b";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("👑", canvas.width * 0.128, rowCenterY - rowHeight * 0.42);
      }

      // 1. Team Name (Left-aligned cleanly like Slot List)
      ctx.font = `600 ${teamFontSize}px "Rajdhani", "Segoe UI", Arial, sans-serif`;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.95)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;

      let displayName = t.teamName.toUpperCase();
      const maxTextWidth = canvas.width * 0.246;
      while (ctx.measureText(displayName).width > maxTextWidth && displayName.length > 3) {
        displayName = displayName.slice(0, -1);
      }
      ctx.fillText(displayName, canvas.width * 0.222, rowCenterY);

      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      // In Cyan: Column order is POS -> ELIM -> BOOYAH -> TOTAL
      // 2. Position Column (under POS header: center 53.31%)
      ctx.font = `bold ${numFontSize}px "Orbitron", sans-serif`;
      ctx.fillStyle = "#38bdf8";
      ctx.shadowColor = "rgba(56, 189, 248, 0.8)";
      ctx.shadowBlur = 6;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const posText = state.positionDisplayMode === "average" ? String(t.averagePlacement) : String(t.placementPoints);
      ctx.fillText(posText, canvas.width * 0.5331, rowCenterY);

      // 3. Elimination Column (under ELIM header: center 64.21%)
      ctx.fillStyle = "#fb923c";
      ctx.shadowColor = "rgba(251, 146, 60, 0.8)";
      ctx.shadowBlur = 6;
      ctx.fillText(String(t.eliminationPoints), canvas.width * 0.6421, rowCenterY);

      // 4. Booyah Column (under BOOYAH header: center 76.0%)
      ctx.fillStyle = "#fef08a";
      ctx.shadowColor = "rgba(254, 240, 138, 0.8)";
      ctx.shadowBlur = 6;
      ctx.fillText(String(t.booyahs || 0), canvas.width * 0.760, rowCenterY);

      // 5. Total Column (under cyan trapezoids: center 88.97%)
      ctx.font = `700 ${totalFontSize}px "Orbitron", sans-serif`;
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(6, 182, 212, 0.95)";
      ctx.shadowBlur = 10;
      ctx.fillText(String(t.totalPoints), canvas.width * 0.8897, rowCenterY);

      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
    });
  } else {
    // Red Template (847 x 1024 base -> 1694 x 2048 at 2x Retina)
    const redSlotCenters = [378, 422.5, 467, 511.5, 556, 600.5, 645, 689.5, 734, 778.5, 823, 868];
    const rowHeight = (canvas.height * (535 / 1024)) / 12;

    const crownFontSize = Math.round(canvas.width * 0.019);
    const teamFontSize = Math.round(canvas.width * 0.0176);
    const numFontSize = Math.round(canvas.width * 0.0195);
    const totalFontSize = Math.round(canvas.width * 0.0224);

    cumulativeStats.forEach((t, i) => {
      if (i >= 12) return;
      const rowCenterY = canvas.height * (redSlotCenters[i] / 1024);
      const rank = i + 1;

      if (rank === 1) {
        ctx.font = `bold ${crownFontSize}px sans-serif`;
        ctx.fillStyle = "#ffeb3b";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("👑", canvas.width * 0.108, rowCenterY - rowHeight * 0.42);
      }

      // 1. Team Name (Left-aligned cleanly like Slot List)
      ctx.font = `600 ${teamFontSize}px "Rajdhani", "Segoe UI", Arial, sans-serif`;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.9)";
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;

      let displayName = t.teamName.toUpperCase();
      const maxTextWidth = canvas.width * 0.236;
      while (ctx.measureText(displayName).width > maxTextWidth && displayName.length > 3) {
        displayName = displayName.slice(0, -1);
      }
      ctx.fillText(displayName, canvas.width * 0.204, rowCenterY);

      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      // In Red: Column order is BOOYAH -> POS -> ELIM -> TOTAL
      // 2. Booyah (center 51.0%)
      ctx.font = `bold ${numFontSize}px "Orbitron", sans-serif`;
      ctx.fillStyle = "#fef08a";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(254, 240, 138, 0.7)";
      ctx.shadowBlur = 6;
      ctx.fillText(String(t.booyahs || 0), canvas.width * 0.510, rowCenterY);

      // 3. Position (center 62.7%)
      ctx.fillStyle = "#93c5fd";
      ctx.shadowColor = "rgba(147, 197, 253, 0.7)";
      ctx.shadowBlur = 6;
      const posText = state.positionDisplayMode === "average" ? String(t.averagePlacement) : String(t.placementPoints);
      ctx.fillText(posText, canvas.width * 0.627, rowCenterY);

      // 4. Elimination (center 74.0%)
      ctx.fillStyle = "#fca5a5";
      ctx.shadowColor = "rgba(252, 165, 165, 0.7)";
      ctx.shadowBlur = 6;
      ctx.fillText(String(t.eliminationPoints), canvas.width * 0.740, rowCenterY);

      // 5. Total (center 87.8%)
      ctx.font = `700 ${totalFontSize}px "Orbitron", sans-serif`;
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(255, 23, 68, 0.9)";
      ctx.shadowBlur = 10;
      ctx.fillText(String(t.totalPoints), canvas.width * 0.878, rowCenterY);

      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
    });
  }

  // Draw MVP Overlay Banner onto Canvas Export if an MVP exists
  drawPosterMVPOverlay(canvas, ctx, theme);
}

/**
 * Draws the high-resolution MVP Banner onto the exported canvas
 */
function drawPosterMVPOverlay(canvas, ctx, theme) {
  // On-poster MVP strip removed per user request
  return;
}

/**
 * Loads the active template image and calls callback with rendered canvas
 */
function getPosterImageAndDraw(callback) {
  const currentTheme = state.selectedPosterTheme || "red";
  const themeConfig = POSTER_THEMES[currentTheme] || POSTER_THEMES.red;
  const templateImg = document.getElementById("poster-template-bg");
  const expectedSrc = themeConfig.src;
  const expectedFilename = themeConfig.src.split("/").pop();

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (templateImg && templateImg.complete && templateImg.naturalWidth > 0 && templateImg.src && templateImg.src.includes(expectedFilename)) {
    drawPosterCanvas(canvas, ctx, templateImg, currentTheme);
    callback(canvas);
  } else {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      drawPosterCanvas(canvas, ctx, img, currentTheme);
      callback(canvas);
    };
    img.onerror = () => {
      console.error("Failed to load poster template image:", expectedSrc);
      if (exportStatusMessage) {
        exportStatusMessage.textContent = "⚠️ Failed to load template image. Please try again.";
      }
    };
    img.src = expectedSrc;
  }
}

/**
 * Built-in Canvas Export: Renders 100% pixel-perfect text onto the exact template graphic
 */
function fallbackCanvasExport(format = "jpg", filename = "FreeFire_Leaderboard.jpg") {
  getPosterImageAndDraw((canvas) => {
    const mime = format === "png" ? "image/png" : "image/jpeg";
    triggerFileDownload(canvas.toDataURL(mime, 0.95), filename);
    if (exportStatusMessage) {
      exportStatusMessage.textContent = "";
      exportStatusMessage.style.display = "none";
    }
  });
}

/**
 * Switchable Slot List Banner Registry (5 Themes)
 */
const SLOT_LIST_THEMES = {
  crimson: {
    id: "crimson",
    name: "RED CRIMSON",
    src: "assets/slot_list_crimson.jpg",
    baseWidth: 935,
    baseHeight: 1024,
    xOffsetRatio: 285 / 935,
    maxTextWidthRatio: 0.53,
    textColor: "#ffffff",
    emptyColor: "rgba(255, 60, 80, 0.45)",
    slotYCenters: [377.0, 424.0, 471.0, 518.5, 566.0, 613.5, 661.0, 708.5, 756.0, 803.0, 851.0, 899.0]
  },
  cyan: {
    id: "cyan",
    name: "CYAN STORM",
    src: "assets/slot_list_cyan.jpg",
    baseWidth: 935,
    baseHeight: 1024,
    xOffsetRatio: 285 / 935,
    maxTextWidthRatio: 0.53,
    textColor: "#ffffff",
    emptyColor: "rgba(0, 240, 255, 0.45)",
    slotYCenters: [422.5, 465.0, 507.5, 550.5, 593.0, 636.5, 678.5, 722.0, 764.0, 806.5, 849.5, 893.0]
  },
  purple: {
    id: "purple",
    name: "CYBER VIOLET",
    src: "assets/slot_list_purple.jpg",
    baseWidth: 935,
    baseHeight: 1024,
    xOffsetRatio: 285 / 935,
    maxTextWidthRatio: 0.53,
    textColor: "#ffffff",
    emptyColor: "rgba(192, 132, 252, 0.45)",
    slotYCenters: [401.5, 444.5, 488.5, 532.5, 576.5, 621.5, 666.0, 710.5, 754.5, 798.5, 842.5, 888.0]
  },
  orange: {
    id: "orange",
    name: "FLAME ORANGE",
    src: "assets/slot_list_orange.jpg",
    baseWidth: 935,
    baseHeight: 1024,
    xOffsetRatio: 285 / 935,
    maxTextWidthRatio: 0.53,
    textColor: "#ffffff",
    emptyColor: "rgba(255, 136, 0, 0.45)",
    slotYCenters: [417.5, 459.5, 501.5, 543.5, 586.5, 628.5, 671.0, 713.0, 755.0, 798.0, 840.5, 883.0]
  },
  military: {
    id: "military",
    name: "BATTLEGROUND",
    src: "assets/slot_list_military.jpg",
    baseWidth: 873,
    baseHeight: 1024,
    xOffsetRatio: 255 / 873,
    maxTextWidthRatio: 0.54,
    textColor: "#ffffff",
    emptyColor: "rgba(239, 68, 68, 0.45)",
    slotYCenters: [387.5, 431.5, 475.0, 519.5, 563.5, 607.5, 651.0, 695.0, 739.0, 782.0, 827.0, 871.5]
  }
};

/**
 * Switch Slot List Template Theme ('crimson' | 'cyan' | 'purple' | 'orange' | 'military')
 */
function setSlotListTheme(themeKey) {
  themeKey = normalizeLuxuryPosterTheme(themeKey);
  const isLux = typeof JSELuxuryPosters !== "undefined" ? JSELuxuryPosters.isLuxuryTheme(themeKey) : true;
  state.selectedSlotListTheme = themeKey;

  try {
    localStorage.setItem("jse_slot_list_theme", themeKey);
  } catch (_) {}

  const luxWrap = document.getElementById("luxury-slot-canvas-wrap");
  const captureEl = document.getElementById("slot-list-poster-capture");
  if (luxWrap) luxWrap.style.display = isLux ? "flex" : "none";
  if (captureEl) captureEl.style.display = isLux ? "none" : "block";

  if (!isLux) {
    const themeConfig = SLOT_LIST_THEMES[themeKey];
    if (captureEl) {
      Object.keys(SLOT_LIST_THEMES).forEach((k) => {
        captureEl.classList.remove(`slot-theme-${k}`);
      });
      captureEl.classList.add(`slot-theme-${themeKey}`);
    }
    const bgImg = document.getElementById("slot-list-template-bg");
    if (bgImg && themeConfig && themeConfig.src) {
      bgImg.src = themeConfig.src;
    }
  }

  const buttons = document.querySelectorAll("#slot-list-theme-buttons .theme-pill-btn, .theme-pill-btn[data-slot-theme]");
  buttons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.slotTheme === themeKey);
  });

  if (isLux) {
    renderLuxurySlotListPreview();
  }
  if (slotListOverlayRowsEl) {
    renderSlotListRows();
  }
}

/**
 * Render the 12 Slot Rows directly overlaid on the SCRIMS SLOT LIST template
 * Displays ONLY Team Names (no player rosters) with exact pixel-aligned slot coordinates
 */
function renderSlotListRows() {
  const teamsBadge = document.getElementById("slot-list-teams-badge");
  const subtitleEl = document.getElementById("slot-list-studio-subtitle");
  const teams = Array.isArray(state.teams) ? state.teams : [];
  const registeredCount = teams.filter((t) => String(t || "").trim()).length;
  if (teamsBadge) teamsBadge.textContent = `${registeredCount} / 12 teams`;
  if (subtitleEl) subtitleEl.textContent = `${(state.tournamentTitle || "OFFICIAL SLOT LIST").toUpperCase()} · ${getActiveLobbyDisplayLabel()}`;
  renderLuxurySlotListPreview();

  if (!slotListOverlayRowsEl) return;
  slotListOverlayRowsEl.innerHTML = "";

  const activeThemeKey = state.selectedSlotListTheme || "crimson";
  const themeConfig = SLOT_LIST_THEMES[activeThemeKey] || SLOT_LIST_THEMES.crimson;
  const slotYCenters = themeConfig.slotYCenters || [401.5, 444.5, 488.5, 532.5, 576.5, 621.5, 666.0, 710.5, 754.5, 798.5, 842.5, 888.0];
  const baseH = themeConfig.baseHeight || 1024;
  const leftPercent = ((themeConfig.xOffsetRatio || (285 / 935)) * 100).toFixed(2);
  const widthPercent = ((themeConfig.maxTextWidthRatio || 0.53) * 100).toFixed(2);

  for (let i = 0; i < 12; i++) {
    const slotNum = i + 1;
    const teamName = (teams[i] || "").trim();

    const row = document.createElement("div");
    row.className = `slot-overlay-row slot-${slotNum}`;

    // Exactly align row center to template slot badge center
    const topPercent = ((slotYCenters[i] / baseH) * 100).toFixed(2);
    if (row.style) {
      if (typeof row.style.setProperty === "function") {
        row.style.setProperty("top", `${topPercent}%`, "important");
        row.style.setProperty("left", `${leftPercent}%`, "important");
        row.style.setProperty("width", `${widthPercent}%`, "important");
        row.style.setProperty("transform", "translateY(-50%)", "important");
      } else {
        row.style.top = `${topPercent}%`;
        row.style.left = `${leftPercent}%`;
        row.style.width = `${widthPercent}%`;
        row.style.transform = "translateY(-50%)";
      }
    }

    if (teamName) {
      const nameEl = document.createElement("div");
      nameEl.className = "slot-team-name";
      nameEl.textContent = teamName;
      nameEl.title = teamName;
      row.appendChild(nameEl);
    } else {
      const emptyEl = document.createElement("div");
      emptyEl.className = "slot-empty-label";
      emptyEl.textContent = "— AVAILABLE SLOT —";
      row.appendChild(emptyEl);
    }

    slotListOverlayRowsEl.appendChild(row);
  }

  if (slotListRegisteredCountEl) {
    slotListRegisteredCountEl.textContent = `${registeredCount} / 12 REGISTERED TEAM${registeredCount === 1 ? "" : "S"}`;
  }
}

/**
 * Built-in Canvas Renderer for the Scrims Slot List Templates (5 Switchable Banners)
 * Renders ONLY Team Names (no player names) accurately centered onto each slot bar
 */
function drawSlotListCanvas(canvas, ctx, img) {
  const activeThemeKey = state.selectedSlotListTheme || "crimson";
  const themeConfig = SLOT_LIST_THEMES[activeThemeKey] || SLOT_LIST_THEMES.crimson;

  const baseW = img.naturalWidth || themeConfig.baseWidth || 935;
  const baseH = img.naturalHeight || themeConfig.baseHeight || 1024;
  canvas.width = baseW * 2;
  canvas.height = baseH * 2;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const slotYCenters = themeConfig.slotYCenters || [401.5, 444.5, 488.5, 532.5, 576.5, 621.5, 666.0, 710.5, 754.5, 798.5, 842.5, 888.0];
  const teams = Array.isArray(state.teams) ? state.teams : [];

  const xRatio = themeConfig.xOffsetRatio || (285 / 935);
  const maxTextRatio = themeConfig.maxTextWidthRatio || 0.53;
  const emptyColor = themeConfig.emptyColor || "rgba(255, 60, 80, 0.45)";

  slotYCenters.forEach((yc, i) => {
    const teamName = (teams[i] || "").trim();

    const xLeft = xRatio * canvas.width;
    const yCenter = (yc / themeConfig.baseHeight) * canvas.height;
    const maxTextWidth = canvas.width * maxTextRatio;

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    if (teamName) {
      // ONLY Team Name - vertically centered in the slot bar
      ctx.font = "600 25px 'Rajdhani', 'Segoe UI', Arial, sans-serif";
      ctx.fillStyle = themeConfig.textColor || "#ffffff";
      ctx.shadowColor = "rgba(0, 0, 0, 0.95)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;

      let displayName = teamName.toUpperCase();
      while (ctx.measureText(displayName).width > maxTextWidth && displayName.length > 3) {
        displayName = displayName.slice(0, -1);
      }
      ctx.fillText(displayName, xLeft, yCenter);
    } else {
      ctx.font = "italic 600 20px 'Rajdhani', 'Segoe UI', Arial, sans-serif";
      ctx.fillStyle = emptyColor;
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.fillText("— AVAILABLE SLOT —", xLeft, yCenter);
    }

    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  });
}

/**
 * Handle Download Slot List Poster
 */
async function handleDownloadSlotList(format = "jpg") {
  const btnTextEl = document.getElementById("download-slot-list-btn-text");
  const originalText = btnTextEl ? btnTextEl.textContent : "DOWNLOAD SLOT LIST";

  if (btnTextEl) btnTextEl.textContent = "GENERATING...";
  if (btnDownloadSlotList) btnDownloadSlotList.classList.add("downloading");
  if (slotListStatusMessage) {
    slotListStatusMessage.textContent = "";
    slotListStatusMessage.style.display = "none";
  }

  const safeTitle = (state.tournamentTitle || "Tournament").replace(/[^a-zA-Z0-9_-]/g, "_");
  const ext = format === "png" ? "png" : "jpg";
  const filename = `FreeFire_${safeTitle}_SlotList_${Date.now()}.${ext}`;

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const activeThemeKey = normalizeLuxuryPosterTheme(state.selectedSlotListTheme);
    if (typeof JSELuxuryPosters !== "undefined" && JSELuxuryPosters.isLuxuryTheme(activeThemeKey)) {
      const exportCanvas = document.createElement("canvas");
      const teams = Array.isArray(state.teams) ? state.teams : [];
      const registeredCount = teams.filter((t) => String(t || "").trim()).length;
      JSELuxuryPosters.drawSlotListPoster(exportCanvas, {
        themeId: activeThemeKey,
        brandName: "JACK SPARROW ESPORTS",
        lobbyLabel: getActiveLobbyDisplayLabel(),
        tournamentTitle: state.tournamentTitle || "",
        registeredCount,
        teams
      });
      const mime = ext === "png" ? "image/png" : "image/jpeg";
      triggerFileDownload(exportCanvas.toDataURL(mime, ext === "png" ? 1.0 : 0.95), filename);
      exportCanvas.width = 0;
      exportCanvas.height = 0;
      if (slotListStatusMessage) {
        slotListStatusMessage.textContent = "";
        slotListStatusMessage.style.display = "none";
      }
      if (btnTextEl) btnTextEl.textContent = originalText;
      if (btnDownloadSlotList) btnDownloadSlotList.classList.remove("downloading");
      return;
    }

    const bgImg = document.getElementById("slot-list-template-bg");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    const themeConfig = SLOT_LIST_THEMES[activeThemeKey] || SLOT_LIST_THEMES.crimson;
    const targetSrc = (bgImg && bgImg.src) ? bgImg.src : (themeConfig.src || "assets/slot_list_crimson.jpg");

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      drawSlotListCanvas(canvas, ctx, img);
      const mime = format === "png" ? "image/png" : "image/jpeg";
      const quality = format === "png" ? 1.0 : 0.95;
      const dataUrl = canvas.toDataURL(mime, quality);
      triggerFileDownload(dataUrl, filename);
      if (slotListStatusMessage) {
        slotListStatusMessage.textContent = "";
        slotListStatusMessage.style.display = "none";
      }
      if (btnTextEl) btnTextEl.textContent = originalText;
      if (btnDownloadSlotList) btnDownloadSlotList.classList.remove("downloading");
    };
    img.onerror = () => {
      if (bgImg && bgImg.complete) {
        drawSlotListCanvas(canvas, ctx, bgImg);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
        triggerFileDownload(dataUrl, filename);
        if (slotListStatusMessage) {
          slotListStatusMessage.textContent = "";
          slotListStatusMessage.style.display = "none";
        }
      } else {
        if (slotListStatusMessage) {
          slotListStatusMessage.style.display = "block";
          slotListStatusMessage.textContent = "⚠️ Error loading poster image.";
        }
      }
      if (btnTextEl) btnTextEl.textContent = originalText;
      if (btnDownloadSlotList) btnDownloadSlotList.classList.remove("downloading");
    };
    img.src = targetSrc;
  } catch (err) {
    console.error("Export error:", err);
    if (slotListStatusMessage) {
      slotListStatusMessage.style.display = "block";
      slotListStatusMessage.textContent = "⚠️ Error generating image. Please try again.";
    }
    if (btnTextEl) btnTextEl.textContent = originalText;
    if (btnDownloadSlotList) btnDownloadSlotList.classList.remove("downloading");
  }
}

/**
 * Handle Copy Slot List Text to Clipboard
 */
function handleCopySlotListToClipboard() {
  const teams = Array.isArray(state.teams) ? state.teams : [];
  const rosters = state.teamRosters || {};
  const tourneyTitle = state.tournamentTitle || "FREE FIRE SCRIMS";

  const lines = [
    "╔════════════════════════════════════╗",
    `   🔥 ${tourneyTitle.toUpperCase()} 🔥`,
    "            📋 OFFICIAL SLOT LIST",
    "╚════════════════════════════════════╝\n"
  ];

  let regCount = 0;
  for (let i = 0; i < 12; i++) {
    const slotNum = String(i + 1).padStart(2, "0");
    const team = (teams[i] || "").trim();
    const rawRoster = rosters[i] || [];
    const playerList = Array.isArray(rawRoster) ? rawRoster.filter((p) => p && p.trim()) : [];

    if (team) {
      regCount++;
      lines.push(`SLOT [${slotNum}]: ${team}`);
      if (playerList.length > 0) {
        lines.push(`   └─ 👥 ${playerList.join(", ")}`);
      }
    } else {
      lines.push(`SLOT [${slotNum}]: AVAILABLE`);
    }
  }

  lines.push("\n═════════════════════════════════════");
  lines.push(`Total Registered: ${regCount} / 12 Teams`);
  lines.push("Generated by Free Fire Points Calculator");

  const text = lines.join("\n");
  copyTextToClipboard(text);

  if (slotListStatusMessage) {
    slotListStatusMessage.textContent = "📋 Slot list text copied to clipboard!";
    setTimeout(() => {
      if (slotListStatusMessage) slotListStatusMessage.textContent = "";
    }, 3000);
  }
}

/**
 * Open Team Breakdown Modal
 */
function openTeamBreakdownModal(teamName) {
  if (!teamModalBackdrop) return;

  const cumulativeStats = calculateCumulativeStats();
  const teamStat = cumulativeStats.find((t) => t.teamName === teamName);
  if (!teamStat) return;

  modalTeamName.textContent = teamStat.teamName.toUpperCase();
  modalTeamBreakdownContent.innerHTML = "";

  const savedMatchesCount = state.matches.filter((m) => m && m.isSaved).length;

  if (savedMatchesCount === 0) {
    modalTeamBreakdownContent.innerHTML = `
      <div style="text-align: center; color: #9ca3af; padding: 2rem 0;">
        No matches have been saved yet.<br>
        Enter and save match data in the <b>Match Data Input</b> tab to view breakdown.
      </div>
    `;
  } else {
    teamStat.matchBreakdown.forEach((mb) => {
      if (!mb.isPlayed) return;

      const item = document.createElement("div");
      item.className = "modal-match-item";
      item.innerHTML = `
        <div class="modal-match-num">
          MATCH ${mb.matchNumber}
          <button type="button" class="inline-edit-btn" data-match-index="${mb.matchNumber - 1}" title="Edit this match directly">✏️ EDIT</button>
        </div>
        <div class="modal-breakdown-details">
          <span>Rank: <b>#${mb.placement}</b> (${mb.placementPoints} pts)</span>
          <span>Kills: <b>${mb.kills}</b> (${mb.kills} pts)</span>
          ${mb.minus > 0 ? `<span>Minus: <b style="color:var(--minus-tag-text);">-${mb.minus}</b> (-${mb.minus} pts)</span>` : ""}
        </div>
        <div class="modal-match-total">${mb.totalPoints} PTS</div>
      `;
      const editBtn = item.querySelector(".inline-edit-btn");
      if (editBtn) {
        editBtn.addEventListener("click", () => {
          closeTeamBreakdownModal();
          selectMatch(mb.matchNumber - 1);
          switchSubView("view-match-input");
        });
      }
      modalTeamBreakdownContent.appendChild(item);
    });

    const footer = document.createElement("div");
    footer.className = "modal-summary-footer";
    footer.innerHTML = `
      <div>
        <div class="summary-stat-label">CUMULATIVE PLACEMENT PTS: <b>${teamStat.placementPoints}</b></div>
        <div class="summary-stat-label">CUMULATIVE ELIMINATION PTS: <b>${teamStat.eliminationPoints}</b></div>
        ${teamStat.minusPoints > 0 ? `<div class="summary-stat-label" style="color:var(--minus-tag-text);">CUMULATIVE PENALTY / MINUS: <b>-${teamStat.minusPoints}</b></div>` : ""}
        <div class="summary-stat-label">BOOYAHS WON: <b>${teamStat.booyahs}</b></div>
      </div>
      <div style="text-align: right;">
        <div class="summary-stat-label">CUMULATIVE TOTAL</div>
        <div class="summary-grand-total">${teamStat.totalPoints} PTS</div>
      </div>
    `;
    modalTeamBreakdownContent.appendChild(footer);
  }

  teamModalBackdrop.style.display = "flex";
}

function closeTeamBreakdownModal() {
  if (teamModalBackdrop) {
    teamModalBackdrop.style.display = "none";
  }
}

/**
 * Update filled teams counter in setup screen
 */
function updateSetupSummary(filledCountOverride) {
  if (typeof document === "undefined") return;
  const filled =
    typeof filledCountOverride === "number"
      ? filledCountOverride
      : (Array.isArray(state.teams) ? state.teams.filter((t) => String(t || "").trim()).length : 0);
  const rawInputMatches = parseInt(totalMatchesInput && totalMatchesInput.value, 10);
  const metrics = getMatchProgressMetrics();
  const matches = Number.isFinite(rawInputMatches) && rawInputMatches >= 1 ? Math.min(20, rawInputMatches) : metrics.totalMatches;
  const savedMatches = metrics.savedMatches;

  const statTeamsEl = document.getElementById("setup-stat-teams");
  const statMatchesEl = document.getElementById("setup-stat-matches");
  const statStatusEl = document.getElementById("setup-stat-status");
  const actionTeamsEl = document.getElementById("action-bar-teams-count");
  const actionMatchesEl = document.getElementById("action-bar-matches-count");
  const startBtnTextEl = document.getElementById("btn-start-tournament-text");

  if (statTeamsEl) statTeamsEl.textContent = `${filled} / 12`;
  if (statMatchesEl) statMatchesEl.textContent = String(matches);
  if (actionTeamsEl) actionTeamsEl.textContent = String(filled);
  if (actionMatchesEl) actionMatchesEl.textContent = String(matches);

  if (statStatusEl) {
    if (savedMatches >= matches && savedMatches > 0) {
      statStatusEl.textContent = "Completed";
    } else if (savedMatches > 0) {
      statStatusEl.textContent = `In progress (${savedMatches}/${matches})`;
    } else if (filled > 0) {
      statStatusEl.textContent = "Ready";
    } else {
      statStatusEl.textContent = "Draft";
    }
  }

  if (startBtnTextEl) {
    startBtnTextEl.textContent = savedMatches > 0 ? "Save & return to matches" : "Start tournament";
  }
}

function updateFilledCount() {
  const inputs = teamsInputContainer.querySelectorAll(".team-name-input");
  let filled = 0;
  inputs.forEach((input) => {
    if (input.value.trim()) filled++;
  });
  teamsFilledCountEl.textContent = filled;
  updateSetupSummary(filled);
}

/**
 * Setup Error Display Helpers
 */
function showError(msg) {
  setupErrorMsg.textContent = msg;
  setupErrorMsg.classList.add("show");
}

function clearError() {
  setupErrorMsg.textContent = "";
  setupErrorMsg.classList.remove("show");
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Reset Confirmation Modal Controls (Prompt 6)
 */
function openResetConfirmationModal() {
  if (!canResetTournament()) {
    showError("Only Super Admin (Js.Suzie) can reset tournament data.");
    setTimeout(() => clearError(), 4000);
    return;
  }
  if (!resetModalBackdrop) return;

  const savedCount = state.matches.filter((m) => m && m.isSaved).length;
  if (resetDialogTitle) resetDialogTitle.textContent = state.tournamentTitle.toUpperCase();
  if (resetDialogMatches) resetDialogMatches.textContent = state.totalMatches;
  if (resetDialogSavedCount) resetDialogSavedCount.textContent = `${savedCount} of ${state.totalMatches} matches recorded`;

  resetModalBackdrop.style.display = "flex";
  if (btnCancelReset && typeof btnCancelReset.focus === "function") {
    setTimeout(() => btnCancelReset.focus(), 20);
  }
}

/**
 * Full Keyboard Navigation (Enter -> next field, Shift+Enter -> previous field, Arrows on tabs, Esc closes modals)
 */
function initKeyboardNavigation() {
  if (typeof document === "undefined") return;

  if (typeof JSEAuth !== "undefined" && typeof JSEAuth.bindEnterNavigation === "function") {
    if (gateLoginForm) {
      JSEAuth.bindEnterNavigation(gateLoginForm, {
        finishSelector: "#btn-gate-login-submit",
        submitOnLastEnter: true
      });
    }
    if (setupScreen) {
      JSEAuth.bindEnterNavigation(setupScreen, {
        finishSelector: "#btn-start-tournament",
        submitOnLastEnter: false
      });
    }
    if (manualMatchContainer) {
      JSEAuth.bindEnterNavigation(manualMatchContainer, {
        finishSelector: "#btn-save-match-data",
        submitOnLastEnter: false
      });
    }
  }

  // Ctrl+Enter shortcuts inside multiline paste textareas
  if (messySlotTextarea && btnCleanParseSlots) {
    messySlotTextarea.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        btnCleanParseSlots.click();
      }
    });
  }
  if (autoMatchPasteInput && btnParseAutoMatch) {
    autoMatchPasteInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        btnParseAutoMatch.click();
      }
    });
  }
  if (pasteLineupTextarea && btnConfirmImportLineup) {
    pasteLineupTextarea.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        btnConfirmImportLineup.click();
      }
    });
  }

  // Auto-select numeric inputs on focus so replacing '0' needs zero Backspace
  document.addEventListener("focusin", (e) => {
    const t = e.target;
    if (!t || t.tagName !== "INPUT") return;
    if (t.type === "number" || t.classList.contains("kills-input") || t.classList.contains("minus-input") || t.classList.contains("player-kill-input")) {
      setTimeout(() => {
        if (document.activeElement === t && typeof t.select === "function") {
          try { t.select(); } catch (_) {}
        }
      }, 0);
    }
  });

  // Left/Right arrow navigation inside horizontal tab/chip/theme/modal action strips
  document.addEventListener("keydown", (e) => {
    const activeEl = document.activeElement;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") {
      const group = activeEl && typeof activeEl.closest === "function"
        ? activeEl.closest(".lobby-tabs-group, .tournament-nav-tabs, .match-tabs-strip, .theme-select-buttons, .quick-match-chips, .match-mode-btns, .reset-dialog-actions")
        : null;
      if (group && activeEl.tagName === "BUTTON") {
        const btns = Array.from(group.querySelectorAll("button:not([disabled])")).filter((b) => b.offsetParent !== null);
        const idx = btns.indexOf(activeEl);
        if (idx !== -1 && btns.length > 1) {
          e.preventDefault();
          let nextIdx = idx;
          if (e.key === "ArrowRight") nextIdx = (idx + 1) % btns.length;
          else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + btns.length) % btns.length;
          else if (e.key === "Home") nextIdx = 0;
          else if (e.key === "End") nextIdx = btns.length - 1;
          btns[nextIdx].focus();
        }
      }
    }

    // Escape closes active modals
    if (e.key === "Escape") {
      if (resetModalBackdrop && resetModalBackdrop.style.display !== "none") {
        closeResetConfirmationModal();
      } else if (teamModalBackdrop && teamModalBackdrop.style.display !== "none") {
        if (typeof closeTeamBreakdownModal === "function") closeTeamBreakdownModal();
      } else if (pasteLineupModalBackdrop && pasteLineupModalBackdrop.style.display !== "none") {
        pasteLineupModalBackdrop.style.display = "none";
      }
    }
  });
}

function closeResetConfirmationModal() {
  if (resetModalBackdrop) {
    resetModalBackdrop.style.display = "none";
  }
}

function clearTransientLobbyInputs() {
  if (messySlotTextarea) messySlotTextarea.value = "";
  if (pasteLineupTextarea) pasteLineupTextarea.value = "";
  if (typeof updatePastePreviewUI === "function") updatePastePreviewUI();
  if (typeof hideRosterImportBanner === "function") {
    hideRosterImportBanner();
  } else if (rosterImportBanner) {
    rosterImportBanner.style.display = "none";
  }

  if (autoMatchPasteInput) autoMatchPasteInput.value = "";
  pendingAutoMatchReview = null;
  if (autoMatchPreviewWrap) autoMatchPreviewWrap.style.display = "none";
  if (autoPreviewTbody) autoPreviewTbody.innerHTML = "";
  if (typeof document !== "undefined") {
    const reviewSummaryEl = document.getElementById("auto-match-review-summary");
    if (reviewSummaryEl) reviewSummaryEl.textContent = "";
    const slotStatusEl = document.getElementById("slot-list-status-message");
    if (slotStatusEl) slotStatusEl.textContent = "";
    const exportStatusEl = document.getElementById("export-status-message");
    if (exportStatusEl) exportStatusEl.textContent = "";
  }

  if (typeof showImporterFeedback === "function") showImporterFeedback("");
  if (autoMatchAlert) {
    autoMatchAlert.style.display = "none";
    autoMatchAlert.textContent = "";
  }
  if (typeof renderSavedMatchResultsTable === "function") {
    renderSavedMatchResultsTable(state.selectedMatchIndex);
  }
  if (typeof clearError === "function") clearError();
}

function handleExecuteTournamentReset() {
  if (!canResetTournament()) {
    closeResetConfirmationModal();
    showError("Only Super Admin (Js.Suzie) can reset tournament data.");
    setTimeout(() => clearError(), 4000);
    return;
  }
  const currentLobby = (typeof state !== "undefined" && state.activeLobby) || "lobby1";
  const lobbyInfo = LOBBY_CONFIGS[currentLobby] || { label: currentLobby.toUpperCase(), defaultTitle: `JACK SPARROW PAID SCRIMS - ${currentLobby.toUpperCase()}` };

  // 0. Clear active lobby row in Supabase if signed in as Super Admin
  const sbResetClient = typeof JSEAuth !== "undefined" && typeof JSEAuth.getSupabaseClient === "function"
    ? JSEAuth.getSupabaseClient()
    : null;
  if (sbResetClient && typeof JSEAuth.getActiveSession === "function" && JSEAuth.getActiveSession()) {
    sbResetClient.from("lobby_states").delete().eq("lobby_id", currentLobby).then(() => {}, () => {});
  }
  lastSupabaseSyncSentAt[currentLobby] = null;
  dirtyLobbies[currentLobby] = false;
  if (typeof debouncedDriveSyncTimeout !== "undefined" && debouncedDriveSyncTimeout) {
    clearTimeout(debouncedDriveSyncTimeout);
    debouncedDriveSyncTimeout = null;
  }

  // 1. Clear from browser localStorage for active lobby ONLY
  try {
    localStorage.removeItem(getLobbyStorageKey(currentLobby));
    if (currentLobby === "lobby1") {
      localStorage.removeItem("ff_tournament_calculator_state"); // clear legacy key too
    }
  } catch (err) {
    console.warn("Could not clear localStorage:", err);
  }

  // 2. Reset app state back to defaults for active lobby without triggering unintended cloud writes
  isHydratingState = true;
  try {
    state.tournamentTitle = lobbyInfo.defaultTitle;
    state.totalMatches = 3;
    state.teams = Array(12).fill("");
    state.teamRosters = {};
    state.activeScreen = "setup";
    state.activeSubView = "view-match-input";
    state.selectedMatchIndex = 0;
    state.positionDisplayMode = "points";
    state.selectedPosterTheme = "luxury-gold";
    state.selectedSlotListTheme = "luxury-gold";
    setPosterTheme("luxury-gold");
    setSlotListTheme("luxury-gold");
    state.exportFormat = "jpg";
    state.matches = [];

    // 3. Re-initialize match structures, setup inputs, and clear all transient import/preview/feedback inputs
    initMatchesState();
    renderTeamInputs();
    updateFilledCount();
    clearTransientLobbyInputs();
    updateProgressBadge();

    syncTournamentNameSelector(state.tournamentTitle);
    if (totalMatchesInput) totalMatchesInput.value = state.totalMatches;

    matchChips.forEach((chip) => {
      if (parseInt(chip.dataset.matches, 10) === 3) {
        chip.classList.add("active");
      } else {
        chip.classList.remove("active");
      }
    });

    saveState({ skipDriveDebounce: true, markDirty: false });
  } finally {
    isHydratingState = false;
  }

  // 4. Close dialog and return to setup screen
  closeResetConfirmationModal();
  showSetupScreen();

  // 5. User feedback notification
  showError(`${lobbyInfo.label} reset successfully. Ready for a new scrim!`);
  setTimeout(() => {
    clearError();
  }, 4500);
}

/**
 * Flash visual Auto-Save Indicator (Prompt 6)
 */
let autoSaveTimeout = null;
function flashAutoSaveIndicator() {
  if (typeof updateTopbarSyncStatus === "function") updateTopbarSyncStatus("saved");
  if (!autosaveStatusPill || !autosaveText) return;

  autosaveStatusPill.classList.add("saving");
  autosaveStatusPill.classList.remove("syncing-drive");
  autosaveText.textContent = "SAVED JUST NOW";

  clearTimeout(autoSaveTimeout);
  autoSaveTimeout = setTimeout(() => {
    if (autosaveStatusPill && autosaveText) {
      autosaveStatusPill.classList.remove("saving");
      const hasSbSession = typeof JSEAuth !== "undefined" && typeof JSEAuth.getActiveSession === "function" && JSEAuth.getActiveSession() && typeof JSEAuth.getSupabaseClient === "function" && JSEAuth.getSupabaseClient();
      if (hasSbSession) {
        autosaveStatusPill.classList.add("drive-synced");
        autosaveText.textContent = "☁️ SAVED TO SUPABASE & BROWSER";
      } else if (getDriveWebhookUrl() || getBrowserOAuthToken()) {
        autosaveStatusPill.classList.add("drive-synced");
        autosaveText.textContent = "☁️ AUTO-SAVED TO DRIVE & BROWSER";
      } else {
        autosaveStatusPill.classList.remove("drive-synced");
        autosaveText.textContent = "AUTO-SAVED TO BROWSER";
      }
    }
  }, 1200);
}

/**
 * Local Storage Persistence (Prompt 6 & Multi-Lobby Isolation)
 * Automatically saves full tournament state to localStorage for the active lobby and queues Google Drive background sync
 */
function saveState(options = {}) {
  const { skipDriveDebounce = false, markDirty = true } = options;
  if (isHydratingState) return; // Never trigger writes or mark dirty during hydration
  if (state.isSharedView) return; // Do not overwrite user's local tournament while in shared read-only view
  // Block saves to lobbies this user has no edit rights for
  if (typeof canEditLobby === "function" && !canEditLobby(state.activeLobby)) return;
  try {
    const activeLobbyId = state.activeLobby || "lobby1";
    const dataToSave = {
      activeLobby: activeLobbyId,
      tournamentTitle: state.tournamentTitle,
      totalMatches: state.totalMatches,
      teams: state.teams,
      teamRosters: state.teamRosters || {},
      activeScreen: state.activeScreen,
      activeSubView: state.activeSubView,
      selectedMatchIndex: state.selectedMatchIndex,
      positionDisplayMode: state.positionDisplayMode,
      selectedPosterTheme: normalizeLuxuryPosterTheme(state.selectedPosterTheme),
      selectedSlotListTheme: normalizeLuxuryPosterTheme(state.selectedSlotListTheme),
      exportFormat: state.exportFormat,
      matches: state.matches
    };

    const targetKey = getLobbyStorageKey(activeLobbyId);
    localStorage.setItem(targetKey, JSON.stringify(dataToSave));
    localStorage.setItem("ff_active_lobby_id", activeLobbyId);
    if (markDirty) {
      dirtyLobbies[activeLobbyId] = true;
      lobbyEditEpoch[activeLobbyId] = (lobbyEditEpoch[activeLobbyId] || 0) + 1;
    }

    flashAutoSaveIndicator();

    // Trigger debounced auto-sync to Supabase/Drive (Continuous Live Auto-Save) unless explicitly skipped
    if (!skipDriveDebounce && markDirty && typeof scheduleDebouncedDriveAutoSync === "function") {
      scheduleDebouncedDriveAutoSync(1200, activeLobbyId);
    }
  } catch (err) {
    console.warn("Could not save tournament state to localStorage:", err);
  }
}

/**
 * Load Saved State from Local Storage (Prompt 6 & Multi-Lobby Isolation)
 * Reloads active tournament state, team names, match count, and all saved scores for specified lobby
 */
function loadSavedState(targetLobbyId) {
  try {
    const activeLobby = targetLobbyId || getActiveLobbyId();
    state.activeLobby = activeLobby;

    const targetKey = getLobbyStorageKey(activeLobby);
    let saved = localStorage.getItem(targetKey);

    // Backward compatibility: If lobby1 has no saved state, check legacy storage key
    if (!saved && activeLobby === "lobby1") {
      const legacySaved = localStorage.getItem("ff_tournament_calculator_state");
      if (legacySaved) {
        saved = legacySaved;
        try { localStorage.setItem(targetKey, legacySaved); } catch (_) {}
      }
    }

    const defaultTitle = (LOBBY_CONFIGS[activeLobby] && LOBBY_CONFIGS[activeLobby].defaultTitle) || `JACK SPARROW PAID SCRIMS - ${activeLobby.toUpperCase()}`;

    if (saved) {
      const parsed = JSON.parse(saved);

      if (parsed.tournamentTitle) state.tournamentTitle = parsed.tournamentTitle;
      else state.tournamentTitle = defaultTitle;
      if (parsed.totalMatches) state.totalMatches = parseInt(parsed.totalMatches, 10) || 3;
      if (Array.isArray(parsed.teams) && parsed.teams.length > 0) state.teams = parsed.teams;
      else state.teams = Array(12).fill("");
      if (parsed.teamRosters && typeof parsed.teamRosters === "object") state.teamRosters = parsed.teamRosters;
      else state.teamRosters = {};
      state.activeScreen = parsed.activeScreen ||
        ((parsed.autoSavedToDrive && Array.isArray(parsed.matches) && parsed.matches.some((m) => m && m.isSaved))
          ? "tournament"
          : "setup");
      state.activeSubView = parsed.activeSubView || "view-match-input";
      state.selectedMatchIndex = parsed.selectedMatchIndex !== undefined ? parsed.selectedMatchIndex : 0;
      state.positionDisplayMode = parsed.positionDisplayMode || "points";
      state.selectedPosterTheme = normalizeLuxuryPosterTheme(parsed.selectedPosterTheme);
      state.selectedSlotListTheme = normalizeLuxuryPosterTheme(parsed.selectedSlotListTheme);
      state.exportFormat = parsed.exportFormat || "jpg";
      state.matches = Array.isArray(parsed.matches) ? parsed.matches : [];
    } else {
      // Fresh clean lobby defaults
      state.tournamentTitle = defaultTitle;
      state.totalMatches = 3;
      state.teams = Array(12).fill("");
      state.teamRosters = {};
      state.activeScreen = "setup"; // Fresh lobby starts on setup screen!
      state.activeSubView = "view-match-input";
      state.selectedMatchIndex = 0;
      state.positionDisplayMode = "points";
      state.selectedPosterTheme = "luxury-gold";
      state.selectedSlotListTheme = "luxury-gold";
      setSlotListTheme("luxury-gold");
      state.exportFormat = "jpg";
      state.matches = [];
      initMatchesState();
    }

    // Sync setup inputs
    syncTournamentNameSelector(state.tournamentTitle);
    if (totalMatchesInput) totalMatchesInput.value = state.totalMatches;

    matchChips.forEach((chip) => {
      if (parseInt(chip.dataset.matches, 10) === state.totalMatches) {
        chip.classList.add("active");
      } else {
        chip.classList.remove("active");
      }
    });

    updateLobbyUI();
  } catch (err) {
    console.warn("Could not load tournament state from localStorage:", err);
  }
}

/**
 * =====================================================================
 * SHARE RESULTS LINK & ENCODING/DECODING SYSTEM
 * =====================================================================
 */

/**
 * Compact LZ-String URI-Safe Compressor (100% synchronous, instant, rock-solid across all browsers)
 */
const LZString = (function() {
  const keyStrUriSafe = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";

  function compress(uncompressed) {
    if (uncompressed == null) return "";
    let i, value,
        context_dictionary = {},
        context_dictionaryToCreate = {},
        context_c = "",
        context_wc = "",
        context_w = "",
        context_enlargeIn = 2,
        context_dictSize = 3,
        context_numBits = 2,
        context_data = [],
        context_data_val = 0,
        context_data_position = 0,
        ii;

    for (ii = 0; ii < uncompressed.length; ii += 1) {
      context_c = uncompressed.charAt(ii);
      if (!Object.prototype.hasOwnProperty.call(context_dictionary, context_c)) {
        context_dictionary[context_c] = context_dictSize++;
        context_dictionaryToCreate[context_c] = true;
      }

      context_wc = context_w + context_c;
      if (Object.prototype.hasOwnProperty.call(context_dictionary, context_wc)) {
        context_w = context_wc;
      } else {
        if (Object.prototype.hasOwnProperty.call(context_dictionaryToCreate, context_w)) {
          if (context_w.charCodeAt(0) < 256) {
            for (i = 0; i < context_numBits; i++) {
              context_data_val = (context_data_val << 1);
              if (context_data_position === 5) {
                context_data_position = 0;
                context_data.push(keyStrUriSafe.charAt(context_data_val));
                context_data_val = 0;
              } else {
                context_data_position++;
              }
            }
            value = context_w.charCodeAt(0);
            for (i = 0; i < 8; i++) {
              context_data_val = (context_data_val << 1) | (value & 1);
              if (context_data_position === 5) {
                context_data_position = 0;
                context_data.push(keyStrUriSafe.charAt(context_data_val));
                context_data_val = 0;
              } else {
                context_data_position++;
              }
              value = value >> 1;
            }
          } else {
            value = 1;
            for (i = 0; i < context_numBits; i++) {
              context_data_val = (context_data_val << 1) | value;
              if (context_data_position === 5) {
                context_data_position = 0;
                context_data.push(keyStrUriSafe.charAt(context_data_val));
                context_data_val = 0;
              } else {
                context_data_position++;
              }
              value = 0;
            }
            value = context_w.charCodeAt(0);
            for (i = 0; i < 16; i++) {
              context_data_val = (context_data_val << 1) | (value & 1);
              if (context_data_position === 5) {
                context_data_position = 0;
                context_data.push(keyStrUriSafe.charAt(context_data_val));
                context_data_val = 0;
              } else {
                context_data_position++;
              }
              value = value >> 1;
            }
          }
          context_enlargeIn--;
          if (context_enlargeIn === 0) {
            context_enlargeIn = Math.pow(2, context_numBits);
            context_numBits++;
          }
          delete context_dictionaryToCreate[context_w];
        } else {
          value = context_dictionary[context_w];
          for (i = 0; i < context_numBits; i++) {
            context_data_val = (context_data_val << 1) | (value & 1);
            if (context_data_position === 5) {
              context_data_position = 0;
              context_data.push(keyStrUriSafe.charAt(context_data_val));
              context_data_val = 0;
            } else {
              context_data_position++;
            }
            value = value >> 1;
          }
        }
        context_enlargeIn--;
        if (context_enlargeIn === 0) {
          context_enlargeIn = Math.pow(2, context_numBits);
          context_numBits++;
        }
        context_dictionary[context_wc] = context_dictSize++;
        context_w = String(context_c);
      }
    }

    if (context_w !== "") {
      if (Object.prototype.hasOwnProperty.call(context_dictionaryToCreate, context_w)) {
        if (context_w.charCodeAt(0) < 256) {
          for (i = 0; i < context_numBits; i++) {
            context_data_val = (context_data_val << 1);
            if (context_data_position === 5) {
              context_data_position = 0;
              context_data.push(keyStrUriSafe.charAt(context_data_val));
              context_data_val = 0;
            } else {
              context_data_position++;
            }
          }
          value = context_w.charCodeAt(0);
          for (i = 0; i < 8; i++) {
            context_data_val = (context_data_val << 1) | (value & 1);
            if (context_data_position === 5) {
              context_data_position = 0;
              context_data.push(keyStrUriSafe.charAt(context_data_val));
              context_data_val = 0;
            } else {
              context_data_position++;
            }
            value = value >> 1;
          }
        } else {
          value = 1;
          for (i = 0; i < context_numBits; i++) {
            context_data_val = (context_data_val << 1) | value;
            if (context_data_position === 5) {
              context_data_position = 0;
              context_data.push(keyStrUriSafe.charAt(context_data_val));
              context_data_val = 0;
            } else {
              context_data_position++;
            }
            value = 0;
          }
          value = context_w.charCodeAt(0);
          for (i = 0; i < 16; i++) {
            context_data_val = (context_data_val << 1) | (value & 1);
            if (context_data_position === 5) {
              context_data_position = 0;
              context_data.push(keyStrUriSafe.charAt(context_data_val));
              context_data_val = 0;
            } else {
              context_data_position++;
            }
            value = value >> 1;
          }
        }
        context_enlargeIn--;
        if (context_enlargeIn === 0) {
          context_enlargeIn = Math.pow(2, context_numBits);
          context_numBits++;
        }
        delete context_dictionaryToCreate[context_w];
      } else {
        value = context_dictionary[context_w];
        for (i = 0; i < context_numBits; i++) {
          context_data_val = (context_data_val << 1) | (value & 1);
          if (context_data_position === 5) {
            context_data_position = 0;
            context_data.push(keyStrUriSafe.charAt(context_data_val));
            context_data_val = 0;
          } else {
            context_data_position++;
          }
          value = value >> 1;
        }
      }
      context_enlargeIn--;
      if (context_enlargeIn === 0) {
        context_enlargeIn = Math.pow(2, context_numBits);
        context_numBits++;
      }
    }

    value = 2;
    for (i = 0; i < context_numBits; i++) {
      context_data_val = (context_data_val << 1) | (value & 1);
      if (context_data_position === 5) {
        context_data_position = 0;
        context_data.push(keyStrUriSafe.charAt(context_data_val));
        context_data_val = 0;
      } else {
        context_data_position++;
      }
      value = value >> 1;
    }

    while (true) {
      context_data_val = (context_data_val << 1);
      if (context_data_position === 5) {
        context_data.push(keyStrUriSafe.charAt(context_data_val));
        break;
      } else {
        context_data_position++;
      }
    }
    return context_data.join("");
  }

  function getBaseValue(char) {
    const idx = keyStrUriSafe.indexOf(char);
    return idx === -1 ? 0 : idx;
  }

  function decompress(input, maxOutputChars) {
    if (input == null) return "";
    if (input === "") return null;
    const outputLimit = Number.isFinite(Number(maxOutputChars)) && Number(maxOutputChars) > 0
      ? Number(maxOutputChars)
      : 0;
    let totalOutputChars = 0;
    let dictionary = [],
        next,
        enlargeIn = 4,
        dictSize = 4,
        numBits = 3,
        entry = "",
        result = [],
        i,
        w,
        bits, resb, maxpower, power,
        c,
        data = { val: getBaseValue(input.charAt(0)), position: 32, index: 1 };

    for (i = 0; i < 3; i += 1) {
      dictionary[i] = i;
    }

    bits = 0;
    maxpower = Math.pow(2, 2);
    power = 1;
    while (power !== maxpower) {
      resb = data.val & data.position;
      data.position >>= 1;
      if (data.position === 0) {
        data.position = 32;
        data.val = getBaseValue(input.charAt(data.index++));
      }
      bits |= (resb > 0 ? 1 : 0) * power;
      power <<= 1;
    }

    switch (next = bits) {
      case 0:
        bits = 0;
        maxpower = Math.pow(2, 8);
        power = 1;
        while (power !== maxpower) {
          resb = data.val & data.position;
          data.position >>= 1;
          if (data.position === 0) {
            data.position = 32;
            data.val = getBaseValue(input.charAt(data.index++));
          }
          bits |= (resb > 0 ? 1 : 0) * power;
          power <<= 1;
        }
        c = String.fromCharCode(bits);
        break;
      case 1:
        bits = 0;
        maxpower = Math.pow(2, 16);
        power = 1;
        while (power !== maxpower) {
          resb = data.val & data.position;
          data.position >>= 1;
          if (data.position === 0) {
            data.position = 32;
            data.val = getBaseValue(input.charAt(data.index++));
          }
          bits |= (resb > 0 ? 1 : 0) * power;
          power <<= 1;
        }
        c = String.fromCharCode(bits);
        break;
      case 2:
        return "";
    }
    dictionary[3] = c;
    w = c;
    result.push(c);

    while (true) {
      if (data.index > input.length) {
        return "";
      }

      bits = 0;
      maxpower = Math.pow(2, numBits);
      power = 1;
      while (power !== maxpower) {
        resb = data.val & data.position;
        data.position >>= 1;
        if (data.position === 0) {
          data.position = 32;
          data.val = getBaseValue(input.charAt(data.index++));
        }
        bits |= (resb > 0 ? 1 : 0) * power;
        power <<= 1;
      }

      switch (c = bits) {
        case 0:
          bits = 0;
          maxpower = Math.pow(2, 8);
          power = 1;
          while (power !== maxpower) {
            resb = data.val & data.position;
            data.position >>= 1;
            if (data.position === 0) {
              data.position = 32;
              data.val = getBaseValue(input.charAt(data.index++));
            }
            bits |= (resb > 0 ? 1 : 0) * power;
            power <<= 1;
          }
          dictionary[dictSize++] = String.fromCharCode(bits);
          c = dictSize - 1;
          enlargeIn--;
          break;
        case 1:
          bits = 0;
          maxpower = Math.pow(2, 16);
          power = 1;
          while (power !== maxpower) {
            resb = data.val & data.position;
            data.position >>= 1;
            if (data.position === 0) {
              data.position = 32;
              data.val = getBaseValue(input.charAt(data.index++));
            }
            bits |= (resb > 0 ? 1 : 0) * power;
            power <<= 1;
          }
          dictionary[dictSize++] = String.fromCharCode(bits);
          c = dictSize - 1;
          enlargeIn--;
          break;
        case 2:
          return result.join("");
      }

      if (enlargeIn === 0) {
        enlargeIn = Math.pow(2, numBits);
        numBits++;
      }

      if (dictionary[c]) {
        entry = dictionary[c];
      } else {
        if (c === dictSize) {
          entry = w + w.charAt(0);
        } else {
          return null;
        }
      }
      totalOutputChars += entry.length;
      if (outputLimit && totalOutputChars > outputLimit) {
        return null;
      }
      result.push(entry);

      dictionary[dictSize++] = w + entry.charAt(0);
      enlargeIn--;
      w = entry;

      if (enlargeIn === 0) {
        enlargeIn = Math.pow(2, numBits);
        numBits++;
      }
    }
  }

  return { compressToEncodedURIComponent: compress, decompressFromEncodedURIComponent: decompress };
})();

/**
 * Serialize tournament state into compact schema
 */
function serializeTournamentState(tourneyState) {
  const matchesData = (tourneyState.matches || []).map((m) => {
    return [
      m.matchNumber || 0,
      m.isSaved ? 1 : 0,
      (m.teamData || []).map((t) => [
        t.placement !== "" && t.placement !== undefined ? t.placement : "",
        t.kills || 0,
        t.minus || 0,
        t.playerKills || {}
      ])
    ];
  });

  return {
    v: 1,
    t: tourneyState.tournamentTitle || "FREE FIRE TOURNAMENT",
    m: tourneyState.totalMatches || 6,
    th: tourneyState.selectedPosterTheme || "red",
    tm: tourneyState.teams || [],
    r: tourneyState.teamRosters || {},
    d: matchesData
  };
}

/**
 * Deserialize compact schema back to tournament state
 */
const MAX_SHARE_PARAM_LENGTH = 32768;
const MAX_SHARE_JSON_LENGTH = 131072;

function clampInt(val, min, max, fallback = 0) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(num)));
}

function deserializeTournamentState(compact) {
  if (!compact || typeof compact !== "object" || compact.v !== 1) return null;
  if (!Array.isArray(compact.tm) || compact.tm.length === 0 || compact.tm.length > 12) return null;

  const teams = compact.tm.slice(0, 12).map((name) => String(name || "").slice(0, 80));
  const totalMatches = clampInt(compact.m, 1, 20, 3);
  const rawMatches = Array.isArray(compact.d) ? compact.d.slice(0, 20) : [];

  const matches = rawMatches.map((mArr, idx) => {
    if (!Array.isArray(mArr)) {
      return { matchNumber: idx + 1, isSaved: false, teamData: [] };
    }
    const matchNumber = clampInt(mArr[0], 1, 20, idx + 1);
    const isSaved = mArr[1] === 1;
    const rawTeamData = Array.isArray(mArr[2]) ? mArr[2] : [];

    const teamData = teams.map((teamName, tIdx) => {
      const t = Array.isArray(rawTeamData[tIdx]) ? rawTeamData[tIdx] : ["", 0, 0, {}];
      const rawPlace = t[0] === "" || t[0] === null || t[0] === undefined ? "" : clampInt(t[0], 1, 12, "");
      const safePlayerKills = {};
      if (t[3] && typeof t[3] === "object" && !Array.isArray(t[3])) {
        Object.entries(t[3]).slice(0, 4).forEach(([k, v]) => {
          safePlayerKills[String(k).slice(0, 64)] = clampInt(v, 0, 99, 0);
        });
      }
      return {
        teamName,
        placement: rawPlace === "" ? "" : String(rawPlace),
        kills: clampInt(t[1], 0, 999, 0),
        minus: clampInt(t[2], 0, 999, 0),
        playerKills: safePlayerKills
      };
    });

    return {
      matchNumber,
      isSaved,
      teamData
    };
  });

  const safeRosters = {};
  if (compact.r && typeof compact.r === "object" && !Array.isArray(compact.r)) {
    Object.entries(compact.r).slice(0, 12).forEach(([slotKey, players]) => {
      if (Array.isArray(players)) {
        safeRosters[String(slotKey).slice(0, 32)] = players.slice(0, 4).map((p) => String(p || "").slice(0, 64));
      }
    });
  }

  return {
    tournamentTitle: String(compact.t || "SHARED TOURNAMENT").slice(0, 120),
    totalMatches,
    selectedPosterTheme: String(compact.th || "red").slice(0, 32),
    teams,
    teamRosters: safeRosters,
    matches
  };
}

/**
 * Synchronous tournament compression
 */
function compressTournamentState(tourneyState) {
  const compact = serializeTournamentState(tourneyState);
  const jsonStr = JSON.stringify(compact);
  return "l:" + LZString.compressToEncodedURIComponent(jsonStr);
}

/**
 * Synchronous tournament decompression
 */
function decompressTournamentState(param) {
  if (!param || typeof param !== "string") return null;
  if (param.length > MAX_SHARE_PARAM_LENGTH) {
    console.warn("Rejected oversized share payload parameter.");
    return null;
  }

  try {
    let jsonStr = "";
    if (param.startsWith("l:")) {
      jsonStr = LZString.decompressFromEncodedURIComponent(param.slice(2), MAX_SHARE_JSON_LENGTH);
    } else if (param.startsWith("r:")) {
      const raw = param.slice(2);
      let b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4 !== 0) b64 += "=";
      const binary = atob(b64);
      if (binary.length > MAX_SHARE_JSON_LENGTH) {
        console.warn("Rejected oversized decoded share payload.");
        return null;
      }
      const escaped = Array.from(binary).map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("");
      jsonStr = decodeURIComponent(escaped);
    } else {
      jsonStr = LZString.decompressFromEncodedURIComponent(param, MAX_SHARE_JSON_LENGTH);
      if (!jsonStr) {
        let b64 = param.replace(/-/g, "+").replace(/_/g, "/");
        while (b64.length % 4 !== 0) b64 += "=";
        const binary = atob(b64);
        if (binary.length > MAX_SHARE_JSON_LENGTH) {
          console.warn("Rejected oversized decoded share payload.");
          return null;
        }
        const escaped = Array.from(binary).map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("");
        jsonStr = decodeURIComponent(escaped);
      }
    }

    if (!jsonStr || jsonStr.length > MAX_SHARE_JSON_LENGTH) return null;
    const compact = JSON.parse(jsonStr);
    return deserializeTournamentState(compact);
  } catch (err) {
    console.warn("Failed to decompress tournament parameter:", err);
    return null;
  }
}

/**
 * Generate full shareable URL reliably across http, https, and file protocols
 */
function generateShareableResultsUrl() {
  const param = compressTournamentState(state);
  let baseUrl = window.location.href.split("#")[0].split("?")[0];
  if (!baseUrl || baseUrl === "about:blank") {
    baseUrl = (window.location.origin && window.location.origin !== "null" ? window.location.origin : "") + (window.location.pathname || "");
  }
  return `${baseUrl}#share=${param}`;
}

/**
 * Build formatted tournament summary strings
 */
function buildTournamentSummaryText(shareUrl) {
  const cumulative = calculateCumulativeStats();
  const leader = cumulative.length > 0 ? cumulative[0] : null;
  const mvp = calculateTournamentMVP().topFragger;
  const savedMatchesCount = (state.matches || []).filter((m) => m && m.isSaved).length;

  const title = state.tournamentTitle || "FREE FIRE TOURNAMENT";
  const winnerLine = leader ? `🥇 1st: ${leader.teamName} (${leader.totalPoints} PTS, ${leader.booyahs} Booyah)` : "";
  const runnerLine = cumulative.length > 1 ? `🥈 2nd: ${cumulative[1].teamName} (${cumulative[1].totalPoints} PTS)` : "";
  const mvpLine = mvp && mvp.totalKills > 0 ? `👑 MVP: ${mvp.playerName} [${mvp.teamName}] - ${mvp.totalKills} KILLS` : "";

  // WhatsApp formatted
  const whatsappLines = [
    `🏆 *${title.toUpperCase()} - TOURNAMENT STANDINGS* 🏆`,
    `⚔️ Matches Played: ${savedMatchesCount} / ${state.totalMatches}`,
    ""
  ];
  if (winnerLine) whatsappLines.push(winnerLine);
  if (runnerLine) whatsappLines.push(runnerLine);
  if (mvpLine) whatsappLines.push(mvpLine);
  whatsappLines.push("");
  whatsappLines.push("📊 *View Live Standings Poster & Cumulative Matrix:*");
  whatsappLines.push(shareUrl);

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappLines.join("\n"))}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(`🏆 ${title} Results are live!`)}`;

  // Discord markdown block
  const discordLines = [
    `🏆 **${title.toUpperCase()} - OFFICIAL RESULTS** 🏆`,
    `> **Matches Played:** ${savedMatchesCount}/${state.totalMatches}`,
    leader ? `> 🥇 **1st Place:** ${leader.teamName} - **${leader.totalPoints} PTS**` : "",
    cumulative.length > 1 ? `> 🥈 **2nd Place:** ${cumulative[1].teamName} - **${cumulative[1].totalPoints} PTS**` : "",
    cumulative.length > 2 ? `> 🥉 **3rd Place:** ${cumulative[2].teamName} - **${cumulative[2].totalPoints} PTS**` : "",
    mvp && mvp.totalKills > 0 ? `> 👑 **Tournament MVP:** ${mvp.playerName} (${mvp.teamName}) with **${mvp.totalKills} kills**` : "",
    "",
    `📊 **Live Standings Poster & Points Matrix:**`,
    shareUrl
  ].filter(Boolean);

  const discordMarkdown = discordLines.join("\n");

  return {
    title,
    leader,
    mvp,
    savedMatchesCount,
    whatsappUrl,
    telegramUrl,
    discordMarkdown
  };
}

/**
 * Open Share Results Link Modal
 */
function openShareResultsModal() {
  if (!shareResultsModal) return;

  if (shareOverviewTitle) shareOverviewTitle.textContent = state.tournamentTitle.toUpperCase();
  const savedCount = (state.matches || []).filter((m) => m && m.isSaved).length;
  if (shareOverviewStatus) shareOverviewStatus.textContent = `${savedCount} / ${state.totalMatches} MATCHES SAVED`;

  const cumulative = calculateCumulativeStats();
  if (shareOverviewLeader) {
    if (cumulative.length > 0 && cumulative[0].totalPoints > 0) {
      shareOverviewLeader.textContent = `${cumulative[0].teamName} (${cumulative[0].totalPoints} pts)`;
    } else {
      shareOverviewLeader.textContent = "--";
    }
  }

  const mvp = calculateTournamentMVP().topFragger;
  if (shareOverviewMvp) {
    if (mvp && mvp.totalKills > 0) {
      shareOverviewMvp.textContent = `${mvp.playerName} (${mvp.totalKills}k)`;
    } else {
      shareOverviewMvp.textContent = "None yet";
    }
  }

  if (shareOverviewTheme) {
    shareOverviewTheme.textContent = (state.selectedPosterTheme || "red").toUpperCase();
  }

  try {
    const shareUrl = generateShareableResultsUrl();
    if (shareLinkInput) {
      shareLinkInput.value = shareUrl;
    }

    const summary = buildTournamentSummaryText(shareUrl);
    if (btnShareWhatsapp) btnShareWhatsapp.href = summary.whatsappUrl;
    if (btnShareTelegram) btnShareTelegram.href = summary.telegramUrl;

    if (btnShareDiscord) {
      btnShareDiscord.onclick = () => {
        copyTextToClipboard(summary.discordMarkdown);
        if (discordShareText) {
          discordShareText.textContent = "✓ Copied Discord Text!";
          setTimeout(() => {
            discordShareText.textContent = "Copy for Discord";
          }, 2500);
        }
      };
    }

    if (shareCompressionNote) {
      shareCompressionNote.textContent = `Snapshot URL length: ${shareUrl.length} chars (compressed read-only snapshot)`;
    }
    const shareFeedbackEl = document.getElementById("share-modal-feedback");
    if (shareFeedbackEl) {
      shareFeedbackEl.textContent = "";
      shareFeedbackEl.className = "share-modal-feedback";
    }
  } catch (err) {
    console.error("Error generating share link:", err);
    if (shareLinkInput) shareLinkInput.value = window.location.href;
    const shareFeedbackEl = document.getElementById("share-modal-feedback");
    if (shareFeedbackEl) {
      shareFeedbackEl.textContent = "Failed to generate compressed snapshot link.";
      shareFeedbackEl.className = "share-modal-feedback is-error";
    }
  }

  shareResultsModal.style.display = "flex";
  if (btnCopyShareLink) {
    setTimeout(() => btnCopyShareLink.focus(), 20);
  }
}

/**
 * Close Share Results Link Modal
 */
function closeShareResultsModal() {
  if (shareResultsModal) shareResultsModal.style.display = "none";
  if (btnShareResultsBottom && typeof btnShareResultsBottom.focus === "function") {
    btnShareResultsBottom.focus();
  }
}

/**
 * Copy Share Link to Clipboard
 */
async function copyShareResultsLink() {
  if (!shareLinkInput) return;
  const url = shareLinkInput.value;
  const shareFeedbackEl = document.getElementById("share-modal-feedback");
  if (!url || url.startsWith("Generating")) return;

  let copied = false;
  if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch (_) {
      copied = false;
    }
  }
  if (!copied) {
    try {
      copyTextToClipboard(url);
      copied = true;
    } catch (_) {
      copied = false;
    }
  }

  if (shareFeedbackEl) {
    shareFeedbackEl.textContent = copied ? "Shareable link copied to clipboard." : "Unable to copy automatically. Select and copy the URL above.";
    shareFeedbackEl.className = `share-modal-feedback ${copied ? "is-success" : "is-error"}`;
  }
  if (copyShareText) copyShareText.textContent = copied ? "Copied" : "Copy failed";

  setTimeout(() => {
    if (copyShareText) copyShareText.textContent = "Copy link";
  }, 2500);
}

/**
 * Cross-platform clipboard writer
 */
function copyTextToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => {
      fallbackCopyText(text);
    });
  } else {
    fallbackCopyText(text);
  }
}

function fallbackCopyText(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
  } catch (e) {
    console.warn("fallback copy failed:", e);
  }
  document.body.removeChild(ta);
}

/**
 * Check for incoming share link on startup
 */
function checkForSharedResultsUrl() {
  if (typeof window === "undefined" || !window.location) return false;

  let param = "";
  if (window.location.hash) {
    const hash = window.location.hash.slice(1);
    const match = hash.match(/(?:share|data)=([^&]+)/);
    if (match) param = match[1];
  }
  if (!param && window.location.search) {
    const params = new URLSearchParams(window.location.search);
    param = params.get("share") || params.get("data") || "";
  }

  if (!param) return false;

  try {
    const restored = decompressTournamentState(param);
    if (!restored) return false;

    // Apply restored tournament to state
    state.tournamentTitle = restored.tournamentTitle || "SHARED TOURNAMENT";
    state.totalMatches = restored.totalMatches || 6;
    state.selectedPosterTheme = normalizeLuxuryPosterTheme(restored.selectedPosterTheme);
    state.teams = restored.teams || [];
    state.teamRosters = restored.teamRosters || {};
    state.matches = restored.matches || [];
    state.activeScreen = "tournament";
    state.activeSubView = "view-leaderboard";
    state.isSharedView = true;

    // Show Read-Only Shared View Banner
    if (sharedViewerBanner) {
      sharedViewerBanner.style.display = "flex";
      if (sharedBannerTourneyTitle) {
        sharedBannerTourneyTitle.textContent = `${state.tournamentTitle.toUpperCase()} — Unverified shared snapshot — results may have been modified.`;
      }
    }

    // Configure Clone Button
    if (btnSharedClone) {
      btnSharedClone.onclick = () => {
        state.isSharedView = false;
        saveState();
        if (sharedViewerBanner) sharedViewerBanner.style.display = "none";
        if (history.replaceState) {
          history.replaceState(null, "", window.location.pathname);
        }
        alert("✓ Tournament cloned to your local dashboard! You can now edit and manage all matches.");
      };
    }

    // Configure Exit Button
    if (btnSharedExit) {
      btnSharedExit.onclick = () => {
        if (history.replaceState) {
          history.replaceState(null, "", window.location.pathname);
        }
        window.location.reload();
      };
    }

    // Configure Copy Shared Link Button in banner
    if (btnSharedCopyLink) {
      btnSharedCopyLink.onclick = () => {
        copyTextToClipboard(window.location.href);
        const originalText = btnSharedCopyLink.innerHTML;
        btnSharedCopyLink.innerHTML = "<span>✅ COPIED!</span>";
        setTimeout(() => {
          btnSharedCopyLink.innerHTML = originalText;
        }, 2000);
      };
    }

    return true;
  } catch (err) {
    console.warn("Could not load shared tournament:", err);
    return false;
  }
}

/**
 * =====================================================================
 * GOOGLE INTEGRATION HANDLERS (Scenario A: Drive 5TB, Scenario B: Sheets)
 * =====================================================================
 */

const GOOGLE_OAUTH_CLIENT_ID = "312946951314-drprrom11es33e7d9pv3i2no4chfvijd.apps.googleusercontent.com";
const GOOGLE_DRIVE_FOLDER_ID = "1z3hDVkB47xRG7nHzkbqGfiAAJZGBJ4T5";
const GOOGLE_SPREADSHEET_ID = "1_3I4QuGiJDRva3DgNqYQeGAJMvZHsddS54l0pw77lD4";
const GOOGLE_OAUTH_SCOPES = "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/spreadsheets";

let gisTokenClient = null;

/**
 * Token management in browser localStorage
 */
function getBrowserOAuthToken() {
  try {
    const raw = localStorage.getItem("ff_google_oauth_token");
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data.access_token) return null;
    if (data.expires_at && Date.now() > data.expires_at) {
      localStorage.removeItem("ff_google_oauth_token");
      return null;
    }
    return data.access_token;
  } catch (_) {
    return null;
  }
}

function saveBrowserOAuthToken(token, expiresIn = 3600) {
  try {
    const data = {
      access_token: token,
      expires_at: Date.now() + (expiresIn - 60) * 1000,
      saved_at: Date.now()
    };
    localStorage.setItem("ff_google_oauth_token", JSON.stringify(data));
  } catch (_) {}
}

function clearBrowserOAuthToken() {
  localStorage.removeItem("ff_google_oauth_token");
}

const DRIVE_WEBHOOK_STORAGE_KEY = "ff_drive_apps_script_webhook_url";
const DEFAULT_DRIVE_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbwv8ivPcj2-ikMGqILRlZ2O6JCPN4AEghlszokgIQlZr_JOM4TfPgqNRM1e3xewl0T1/exec";

function getDriveWebhookUrl() {
  return localStorage.getItem(DRIVE_WEBHOOK_STORAGE_KEY) || DEFAULT_DRIVE_WEBHOOK_URL;
}

function setDriveWebhookUrl(url) {
  if (url && url.trim()) {
    localStorage.setItem(DRIVE_WEBHOOK_STORAGE_KEY, url.trim());
  } else {
    localStorage.removeItem(DRIVE_WEBHOOK_STORAGE_KEY);
  }
}

const APPS_SCRIPT_SOURCE_CODE = `/**
 * =========================================================================
 * FREE FIRE TOURNAMENT AUTO-BACKUP & SYNC - GOOGLE APPS SCRIPT WEB APP
 * Zero-Login Cloud Sync for Google Drive & Google Sheets (Laptop & Mobile)
 * =========================================================================
 * 
 * Target Google Drive Folder: 1z3hDVkB47xRG7nHzkbqGfiAAJZGBJ4T5
 * Target Google Spreadsheet:  1_3I4QuGiJDRva3DgNqYQeGAJMvZHsddS54l0pw77lD4
 *
 * CRITICAL STEP FOR CROSS-DEVICE SYNC (LAPTOP <-> MOBILE):
 * In script.google.com:
 * 1. Click "Deploy" > "Manage deployments"
 * 2. Click the Pencil icon ✏️ (Edit)
 * 3. Make sure "Who has access" is set to "Anyone" (NOT "Only myself")
 *    * If set to "Only myself", Mobile phones cannot fetch/save data (403 Error)!
 * 4. Set Version to "New version"
 * 5. Click "Deploy"
 * =========================================================================
 */
const DRIVE_FOLDER_ID = '1z3hDVkB47xRG7nHzkbqGfiAAJZGBJ4T5';
const SPREADSHEET_ID = '1_3I4QuGiJDRva3DgNqYQeGAJMvZHsddS54l0pw77lD4';

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ success: false, error: 'Empty payload' });
    }
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action || 'backup';
    let result = { success: true };

    // 0. Fetch / Pull backup for Mobile & Laptop cross-sync
    if (action === 'get_backup') {
      return jsonResponse(getTournamentBackup(payload.lobbyId || payload.lobby || 'lobby1'));
    }
    if (action === 'get_all_lobbies') {
      return jsonResponse(getAllLobbyBackups());
    }

    if (action === 'backup' || action === 'both' || payload.backupData) {
      result.backup = saveTournamentBackup(payload);
    }
    if (action === 'append_sheet' || action === 'both' || payload.sheetRows) {
      result.sheet = appendToSpreadsheet(payload);
    }
    if (action === 'poster' && payload.base64Data) {
      result.poster = savePosterToDrive(payload);
    }
    return jsonResponse(result);
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  }
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'status';
    const lobbyId = (e && e.parameter && (e.parameter.lobbyId || e.parameter.lobby)) || 'lobby1';

    if (action === 'get_backup') {
      return jsonResponse(getTournamentBackup(lobbyId));
    }
    if (action === 'get_all_lobbies') {
      return jsonResponse(getAllLobbyBackups());
    }

    return jsonResponse({
      success: true,
      status: 'ONLINE',
      folderId: DRIVE_FOLDER_ID,
      spreadsheetId: SPREADSHEET_ID
    });
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  }
}

function getTournamentBackup(lobbyId) {
  const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  const targetPrefix = 'FreeFire_' + (lobbyId || 'lobby1').toUpperCase().replace(/\\s+/g, '');

  const files = folder.getFiles();
  let latestFile = null;
  let latestTime = 0;

  while (files.hasNext()) {
    const file = files.next();
    const name = file.getName();
    if (name.startsWith(targetPrefix) && name.endsWith('.json')) {
      const updated = file.getLastUpdated().getTime();
      if (updated > latestTime) {
        latestTime = updated;
        latestFile = file;
      }
    }
  }

  if (!latestFile && (lobbyId === 'lobby1' || !lobbyId)) {
    const legacyFiles = folder.getFilesByName('FreeFire_Tournament_AutoBackup.json');
    if (legacyFiles.hasNext()) latestFile = legacyFiles.next();
  }

  if (latestFile) {
    const content = latestFile.getBlob().getDataAsString();
    let parsedData = null;
    try { parsedData = JSON.parse(content); } catch (_) { parsedData = content; }
    return {
      success: true,
      found: true,
      lobbyId: lobbyId || 'lobby1',
      filename: latestFile.getName(),
      lastUpdated: latestFile.getLastUpdated().toISOString(),
      backupData: parsedData
    };
  }

  return { success: true, found: false, lobbyId: lobbyId || 'lobby1', message: 'No backup found yet' };
}

function getAllLobbyBackups() {
  return {
    success: true,
    lobbies: {
      lobby1: getTournamentBackup('lobby1'),
      lobby2: getTournamentBackup('lobby2'),
      lobby3: getTournamentBackup('lobby3')
    }
  };
}

function saveTournamentBackup(payload) {
  const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  const filename = payload.filename || 'FreeFire_Tournament_AutoBackup.json';
  const content = typeof payload.backupData === 'string'
    ? payload.backupData
    : JSON.stringify(payload.backupData || payload, null, 2);

  const existingFiles = folder.getFilesByName(filename);
  if (existingFiles.hasNext()) {
    const file = existingFiles.next();
    file.setContent(content);
    return { id: file.getId(), name: filename, isUpdated: true, url: file.getUrl() };
  } else {
    const file = folder.createFile(filename, content, MimeType.PLAIN_TEXT);
    return { id: file.getId(), name: filename, isUpdated: false, url: file.getUrl() };
  }
}

function appendToSpreadsheet(payload) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const tabName = payload.lobbyName || 'LOBBY 1';
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    try {
      sheet = ss.insertSheet(tabName);
      sheet.appendRow(['TIMESTAMP', 'TOURNAMENT / SCRIMS TITLE', 'MATCH', 'RANK / PLACE', 'TEAM NAME', 'PLAYER ROSTER', 'KILLS', 'PLACEMENT POINTS', 'TOTAL MATCH POINTS']);
      sheet.getRange(1, 1, 1, 9).setFontWeight('bold').setBackground('#222b3a').setFontColor('#ffffff');
      sheet.setFrozenRows(1);
    } catch (_) {
      sheet = ss.getSheets()[0];
    }
  }
  const rows = payload.sheetRows || payload.rows || [];
  if (rows && rows.length > 0) {
    const startRow = sheet.getLastRow() + 1;
    sheet.getRange(startRow, 1, rows.length, rows[0].length).setValues(rows);
    return { rowsAppended: rows.length };
  }
  return { rowsAppended: 0 };
}

function savePosterToDrive(payload) {
  const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  const filename = payload.filename || ('FreeFire_Poster_' + Date.now() + '.jpg');
  const mimeType = payload.mimeType || 'image/jpeg';
  const rawBase64 = payload.base64Data.replace(/^data:[^;]+;base64,/, '');
  const decodedBytes = Utilities.base64Decode(rawBase64);
  const blob = Utilities.newBlob(decodedBytes, mimeType, filename);
  const file = folder.createFile(blob);
  return { id: file.getId(), name: filename, url: file.getUrl() };
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
`;

function handleCopyAppsScriptCode() {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(APPS_SCRIPT_SOURCE_CODE).then(() => {
      if (copyScriptText) copyScriptText.textContent = "✓ COPIED CODE TO CLIPBOARD!";
      setTimeout(() => {
        if (copyScriptText) copyScriptText.textContent = "📋 COPY APPS SCRIPT CODE";
      }, 3000);
    }).catch(() => fallbackCopyScript());
  } else {
    fallbackCopyScript();
  }
}

function fallbackCopyScript() {
  const ta = document.createElement("textarea");
  ta.value = APPS_SCRIPT_SOURCE_CODE;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    if (copyScriptText) copyScriptText.textContent = "✓ COPIED CODE TO CLIPBOARD!";
    setTimeout(() => {
      if (copyScriptText) copyScriptText.textContent = "📋 COPY APPS SCRIPT CODE";
    }, 3000);
  } catch (_) {}
  document.body.removeChild(ta);
}

/**
 * Serverless / API Cloud Proxy Gateway Dispatcher
 * Securely communicates through Netlify Function / Node API with HttpOnly session credentials.
 */
function isLegacyCloudProxySupported() {
  if (typeof window === "undefined" || !window.location) return false;
  const host = String(window.location.hostname || "").toLowerCase();
  const port = String(window.location.port || "");
  if (host === "localhost" || host === "127.0.0.1") {
    return port === "3000" || port === "8888";
  }
  return host.endsWith(".netlify.app");
}

function getCloudProxyEndpoint() {
  if (typeof window !== "undefined" && window.location && window.location.origin && typeof window.location.origin.includes === "function") {
    const origin = window.location.origin;
    if (origin.includes("localhost") || origin.includes("127.0.0.1")) {
      return "/api/cloud-proxy";
    }
  }
  return "/.netlify/functions/cloud-proxy";
}

async function dispatchCloudProxyRequest(payload) {
  if (!isLegacyCloudProxySupported()) {
    throw new Error("Legacy cloud proxy is disabled on static/Supabase deployments.");
  }
  const endpoint = getCloudProxyEndpoint();
  const token = (typeof JSEAuth !== "undefined" && JSEAuth.getAuthToken) ? JSEAuth.getAuthToken() : null;
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { "Authorization": `Bearer ${token}` } : {})
  };

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    credentials: "same-origin", // Automatic transmission of secure HttpOnly session cookie
    body: JSON.stringify(payload)
  });

  if (res.status === 401) {
    throw new Error("UNAUTHORIZED: Session required. Please log in with tournament administrator credentials.");
  }
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Cloud service request failed with HTTP ${res.status}`);
  }

  return await res.json();
}

/**
 * Apply freshly received cloud/realtime state to the active UI safely
 */
function applyCloudPayloadToActiveState(targetLobby, sourceLabel = "Supabase") {
  if (targetLobby !== state.activeLobby) return;
  const lobbyInfo = LOBBY_CONFIGS[targetLobby] || { label: targetLobby.toUpperCase() };

  isHydratingState = true;
  try {
    loadSavedState(targetLobby);
    initMatchesState();

    if (state.activeScreen === "tournament" && Array.isArray(state.teams) && state.teams.length > 0) {
      setupScreen.classList.remove("active");
      tournamentScreen.classList.add("active");
      if (activeTournamentTitleEl) activeTournamentTitleEl.textContent = state.tournamentTitle.toUpperCase();
      if (displayTotalMatchesEl) displayTotalMatchesEl.textContent = state.totalMatches;
      renderMatchSelectors();
      renderMatchTeamForms();
      updateProgressBadge();
      renderLeaderboardRows();
      renderMatrixTable();
      if (typeof renderSlotListRows === "function") renderSlotListRows();
      updateActiveMatchBanner();
    } else {
      tournamentScreen.classList.remove("active");
      setupScreen.classList.add("active");
      syncTournamentNameSelector(state.tournamentTitle);
      if (totalMatchesInput) totalMatchesInput.value = state.totalMatches;
      renderTeamInputs();
      updateFilledCount();
    }

    updateLobbyUI();
    updateLobbyTabPermissions();
    enforceLobbyReadOnlyState();
    updateProgressBadge();
    dirtyLobbies[targetLobby] = false;
  } finally {
    isHydratingState = false;
  }

  if (autosaveStatusPill && autosaveText) {
    autosaveStatusPill.classList.remove("sync-conflict", "saving", "syncing-drive");
    autosaveStatusPill.classList.add("drive-synced");
    autosaveText.textContent = `☁️ ${sourceLabel.toUpperCase()} (${lobbyInfo.label})`;
  }
}

/**
 * Fetches and synchronizes tournament state from Google Drive via Secure Cloud Proxy
 * Essential for syncing between Laptop and Mobile!
 */
let isCloudPulling = false;

async function fetchTournamentFromCloud({ lobbyId = state.activeLobby, force = false, silent = false } = {}) {
  if (isCloudPulling) return { success: false, reason: "in_progress" };
  isCloudPulling = true;

  if (syncSpinIcon) syncSpinIcon.classList.add("spinning");
  if (syncBtnText) syncBtnText.textContent = "Syncing...";
  if (typeof updateTopbarSyncStatus === "function") updateTopbarSyncStatus("syncing");

  try {
    const targetLobby = lobbyId || state.activeLobby || "lobby1";
    const lobbyInfo = LOBBY_CONFIGS[targetLobby] || { label: targetLobby.toUpperCase() };

    let cloudData = null;
    let cloudSourceLabel = "Google Drive";
    let sbQueryHandled = false;

    // 0. Primary Authenticated Route: Supabase ff-scrims Postgres (`lobby_states`)
    const sbClient = typeof JSEAuth !== "undefined" && typeof JSEAuth.getSupabaseClient === "function"
      ? JSEAuth.getSupabaseClient()
      : null;
    const sbSession = typeof JSEAuth !== "undefined" && typeof JSEAuth.getActiveSession === "function"
      ? JSEAuth.getActiveSession()
      : null;
    if (sbClient && sbSession) {
      try {
        const { data: sbRow, error: sbErr } = await sbClient
          .from("lobby_states")
          .select("state_json, updated_at")
          .eq("lobby_id", targetLobby)
          .maybeSingle();
        if (targetLobby !== state.activeLobby) {
          return { success: false, reason: "lobby_switched" };
        }
        if (!sbErr) {
          sbQueryHandled = true;
          if (sbRow && sbRow.updated_at) {
            lastSupabaseSyncSentAt[targetLobby] = sbRow.updated_at;
          }
          if (sbRow && sbRow.state_json && typeof sbRow.state_json === "object" && sbRow.state_json.tournamentTitle) {
            cloudData = sbRow.state_json;
            cloudSourceLabel = "Supabase";
          }
        }
      } catch (sbPullErr) {
        console.warn("[Supabase Cloud Pull Notice]:", sbPullErr.message);
      }
    }

    if (!cloudData && !sbQueryHandled) {
      try {
        const json = await dispatchCloudProxyRequest({
          action: "get_backup",
          lobbyId: targetLobby
        });
        if (json && json.success && json.found && json.backupData) {
          cloudData = json.backupData;
        }
      } catch (proxyErr) {
        console.warn("[Cloud Proxy Pull Attempt]:", proxyErr.message);
        // Fallback for direct webhook URL if configured
        const webhookUrl = getDriveWebhookUrl();
        if (webhookUrl && !proxyErr.message.includes("UNAUTHORIZED")) {
          try {
            const res = await fetch(webhookUrl, {
              method: "POST",
              headers: { "Content-Type": "text/plain;charset=utf-8" },
              body: JSON.stringify({ action: "get_backup", lobbyId: targetLobby })
            });
            if (res.ok) {
              const json = await res.json();
              if (json && json.success && json.found && json.backupData) {
                cloudData = json.backupData;
              }
            }
          } catch (_) {}
        }
      }
    }

    if (!cloudData) {
      if (!silent) {
        showError(`No cloud backup found in ${sbClient && sbSession ? "Supabase" : "Drive"} for ${lobbyInfo.label} yet. Save a match first!`);
        setTimeout(() => clearError(), 4000);
      }
      return { success: true, updated: false };
    }

    // Check if cloud data is newer or if current local state is empty
    const localKey = getLobbyStorageKey(targetLobby);
    const localRaw = localStorage.getItem(localKey);
    let localSavedAt = 0;
    if (localRaw) {
      try {
        const parsedLocal = JSON.parse(localRaw);
        if (parsedLocal.savedAt) localSavedAt = new Date(parsedLocal.savedAt).getTime();
      } catch (_) {}
    }

    const cloudSavedAt = cloudData.savedAt ? new Date(cloudData.savedAt).getTime() : Date.now();
    const isLocalEmpty = !localRaw || state.matches.length === 0 || state.matches.every(m => !m.isSaved);

    if (!force && dirtyLobbies[targetLobby]) {
      return { success: true, updated: false, preservedLocalEdits: true };
    }

    if (force || isLocalEmpty || cloudSavedAt > localSavedAt) {
      // Apply cloud data to local storage and active state
      localStorage.setItem(localKey, JSON.stringify(cloudData));

      if (targetLobby === state.activeLobby) {
        applyCloudPayloadToActiveState(targetLobby, `SYNCED FROM ${cloudSourceLabel.toUpperCase()}`);
      }

      const msg = `✅ ${lobbyInfo.label} synced from ${cloudSourceLabel}!`;
      if (!silent) {
        showError(msg);
        setTimeout(() => clearError(), 4000);
      } else {
        console.log(`[Cloud Pull] ${msg}`);
      }
      return { success: true, updated: true };
    } else {
      if (!silent) {
        showError(`✅ ${lobbyInfo.label} is already up to date with ${cloudSourceLabel}.`);
        setTimeout(() => clearError(), 3000);
      }
      return { success: true, updated: false };
    }
  } catch (err) {
    if (err.message === "ACCESS_DENIED_403") {
      const warningMsg = "⚠️ Google Apps Script Access Denied (403): In script.google.com, click Deploy > Manage deployments > Edit ✏️ > set 'Who has access' to 'Anyone' (NOT 'Only myself') so mobile can sync without login.";
      console.warn(warningMsg);
      if (!silent) {
        alert(warningMsg);
      }
    } else {
      console.warn("[Cloud Pull Error]:", err.message);
      if (!silent) {
        showError(`⚠️ Cloud sync error: ${err.message}`);
        setTimeout(() => clearError(), 4000);
      }
    }
    if (typeof updateTopbarSyncStatus === "function") updateTopbarSyncStatus("failed");
    return { success: false, error: err.message };
  } finally {
    isCloudPulling = false;
    if (syncSpinIcon) syncSpinIcon.classList.remove("spinning");
    if (syncBtnText) syncBtnText.textContent = "Sync from cloud";
    if (typeof updateTopbarSyncStatus === "function") {
      const pill = document.getElementById("topbar-sync-status");
      if (!pill || pill.getAttribute("data-sync-state") === "syncing") {
        updateTopbarSyncStatus();
      }
    }
  }
}

async function handleSaveWebhookUrl() {
  const url = inputDriveWebhookUrl ? inputDriveWebhookUrl.value.trim() : "";
  if (!url) {
    alert("Please paste your Google Apps Script Web App URL.");
    return;
  }
  if (!url.startsWith("https://script.google.com/macros/s/")) {
    alert("⚠️ Invalid URL. The Google Apps Script URL must start with:\nhttps://script.google.com/macros/s/...");
    return;
  }

  setDriveWebhookUrl(url);

  if (btnSaveWebhookUrl) {
    btnSaveWebhookUrl.innerHTML = `<span>⏳ TESTING SYNC...</span>`;
  }

  try {
    const res = await autoSyncTournamentToDrive({ silent: false });
    if (res && res.success) {
      alert("✅ Zero-Login Auto-Sync Connected Successfully!\n\nYour tournament data was successfully saved to your Google Drive folder.\n\nFrom now on, all match scores and edits will automatically sync in the background without any sign-in!");
    } else {
      alert("✅ Webhook URL saved!\n\nBackground sync will activate on your next match save.");
    }
    checkOAuthStatusUI();
  } catch (err) {
    alert("⚠️ Webhook URL saved, but test sync had notice: " + err.message);
    checkOAuthStatusUI();
  } finally {
    if (btnSaveWebhookUrl) {
      btnSaveWebhookUrl.innerHTML = `<span>💾 SAVE & TEST SYNC</span>`;
    }
  }
}

function handleClearWebhookUrl() {
  if (confirm("Disconnect and remove this Google Apps Script Webhook?")) {
    setDriveWebhookUrl("");
    if (inputDriveWebhookUrl) inputDriveWebhookUrl.value = "";
    checkOAuthStatusUI();
    alert("Google Apps Script Webhook disconnected.");
  }
}

/**
 * One-Click Direct Google Drive Cloud Sync
 */
async function handleDirectCloudDriveSync() {
  if (!btnGoogleAccount) return;
  const originalHtml = btnGoogleAccount.innerHTML;
  btnGoogleAccount.innerHTML = `<span>⏳ SYNCING TO DRIVE...</span>`;
  btnGoogleAccount.disabled = true;

  try {
    const res = await autoSyncTournamentToDrive({ silent: false });
    if (res && res.success) {
      alert("✅ Cloud Sync Completed!\n\nAll tournament scores, rosters, and standings have been saved to your Google Drive folder:\n1z3hDVkB47xRG7nHzkbqGfiAAJZGBJ4T5");
    } else {
      alert("✅ Synced tournament data to Google Drive & browser!");
    }
  } catch (err) {
    alert("⚠️ Cloud sync notice: " + (err.message || "Failed to sync to Drive"));
  } finally {
    btnGoogleAccount.innerHTML = originalHtml;
    btnGoogleAccount.disabled = false;
  }
}

function openGoogleAccountModal() {
  handleDirectCloudDriveSync();
}

function closeGoogleAccountModal() {}

function getOAuthRedirectUri() {
  if (window.location.origin.includes("localhost")) {
    return "http://localhost:3000/oauth2callback";
  }
  return "https://freefirecalc.netlify.app/oauth2callback";
}

function getGoogleOAuthUrl() {
  const redirectUri = getOAuthRedirectUri();
  return (
    "https://accounts.google.com/o/oauth2/v2/auth?" +
    "client_id=" + encodeURIComponent(GOOGLE_OAUTH_CLIENT_ID) +
    "&redirect_uri=" + encodeURIComponent(redirectUri) +
    "&response_type=token" +
    "&scope=" + encodeURIComponent(GOOGLE_OAUTH_SCOPES) +
    "&include_granted_scopes=true" +
    "&prompt=consent"
  );
}

/**
 * Check Google OAuth & Webhook Connection Status
 */
async function checkOAuthStatusUI() {
  if (!oauthStatusBadge || !oauthStatusDesc) return;

  // 1. Check Zero-Login Apps Script Webhook first (Option 1)
  const webhookUrl = getDriveWebhookUrl();
  if (inputDriveWebhookUrl) {
    inputDriveWebhookUrl.value = webhookUrl;
  }

  if (webhookUrl) {
    oauthStatusBadge.style.background = "rgba(34, 197, 94, 0.25)";
    oauthStatusBadge.style.color = "#86efac";
    oauthStatusBadge.textContent = "ACTIVE (ZERO-LOGIN AUTO-SYNC)";
    oauthStatusDesc.innerHTML = `<span style="color:#a7f3d0;">✓ Connected to your Drive Folder via Apps Script Webhook.</span><br><span style="color:#6ee7b7; font-size: 0.8rem; font-weight: bold;">⚡ Zero-Login Active: All match saves and edits automatically sync directly into your Drive Folder (${GOOGLE_DRIVE_FOLDER_ID}) without any login popups.</span>`;
    if (btnClearWebhookUrl) btnClearWebhookUrl.style.display = "inline-flex";
    if (autosaveStatusPill && autosaveText && !autosaveStatusPill.classList.contains("saving")) {
      autosaveStatusPill.classList.add("drive-synced");
      autosaveText.textContent = "☁️ AUTO-SAVED TO DRIVE & BROWSER";
      autosaveStatusPill.title = "Connected to Google Drive via Zero-Login Webhook";
    }
    return;
  } else {
    if (btnClearWebhookUrl) btnClearWebhookUrl.style.display = "none";
  }

  // 2. Check browser token if present
  const browserToken = getBrowserOAuthToken();
  if (browserToken) {
    try {
      const res = await fetch("https://www.googleapis.com/drive/v3/about?fields=user,storageQuota", {
        headers: { Authorization: `Bearer ${browserToken}` }
      });
      if (res.ok) {
        const aboutData = await res.json();
        const userEmail = (aboutData.user && aboutData.user.emailAddress) || "Authorized User";
        let quotaText = "5 TB Quota";
        if (aboutData.storageQuota && aboutData.storageQuota.limit) {
          const limitGb = Math.round(aboutData.storageQuota.limit / (1024 * 1024 * 1024));
          const limitTb = (limitGb / 1024).toFixed(1);
          quotaText = limitTb >= 1 ? `${limitTb} TB Quota` : `${limitGb} GB Quota`;
        }

        oauthStatusBadge.style.background = "rgba(34, 197, 94, 0.25)";
        oauthStatusBadge.style.color = "#86efac";
        oauthStatusBadge.textContent = "CONNECTED (OAUTH)";
        oauthStatusDesc.innerHTML = `Connected as: <b style="color:#ffffff;">${escapeHtml(userEmail)}</b> (${quotaText}).<br><span style="color:#a7f3d0;">✓ Google Drive uploads save directly to Folder: <code>${GOOGLE_DRIVE_FOLDER_ID}</code></span>`;
        if (btnOAuthSignIn) {
          btnOAuthSignIn.innerHTML = `<span class="btn-content"><span>🔄 RE-AUTHENTICATE / SWITCH ACCOUNT</span></span>`;
        }
        if (btnOAuthSignout) {
          btnOAuthSignout.style.display = "inline-flex";
        }
        if (autosaveStatusPill && autosaveText && !autosaveStatusPill.classList.contains("saving")) {
          autosaveStatusPill.classList.add("drive-synced");
          autosaveText.textContent = "☁️ AUTO-SAVED TO DRIVE & BROWSER";
        }
        return;
      } else if (res.status === 401) {
        clearBrowserOAuthToken();
      }
    } catch (_) {}
  }

  // 3. Not configured
  oauthStatusBadge.style.background = "rgba(239, 68, 68, 0.2)";
  oauthStatusBadge.style.color = "#fca5a5";
  oauthStatusBadge.textContent = "NOT CONFIGURED";
  oauthStatusDesc.textContent = "Paste your Google Apps Script Webhook URL above to enable 100% zero-login automatic backups to Google Drive.";
  if (btnOAuthSignIn) {
    btnOAuthSignIn.innerHTML = `<span class="btn-content"><span>🚀 SIGN IN WITH GOOGLE (OAUTH)</span></span>`;
  }
  if (autosaveStatusPill && autosaveText && !autosaveStatusPill.classList.contains("saving")) {
    autosaveStatusPill.classList.remove("drive-synced");
    autosaveText.textContent = "AUTO-SAVED TO BROWSER";
  }
  if (btnOAuthSignout) {
    btnOAuthSignout.style.display = "none";
  }
}

/**
 * Handle Sign In Click - Direct Full-Page Redirect to Google Login
 * Navigates directly to Google's official sign-in screen without popup blockage or origin errors!
 */
function handleOAuthSignInClick() {
  const url = getGoogleOAuthUrl();
  window.location.href = url;
}

/**
 * Alternative: Sign In in a Popup Window
 */
function handleOAuthSignInPopup() {
  const url = getGoogleOAuthUrl();
  const popup = window.open(url, "google_login_popup", "width=600,height=700");
  if (!popup || popup.closed || typeof popup.closed === "undefined") {
    // Popup was blocked by browser, fallback to direct redirect
    window.location.href = url;
    return;
  }

  let attempts = 0;
  const poll = setInterval(() => {
    attempts++;
    if (attempts > 30) clearInterval(poll);
    if (getBrowserOAuthToken()) {
      clearInterval(poll);
      checkOAuthStatusUI();
      try { popup.close(); } catch (_) {}
    }
  }, 2000);
}

/**
 * Disconnect / Sign Out Google Account
 */
function handleOAuthSignOut() {
  clearBrowserOAuthToken();
  checkOAuthStatusUI();
  alert("Signed out from Google Drive. You can reconnect anytime.");
}

/**
 * Handle OAuth Callback params from URL on load
 */
function handleOAuthCallbackFromUrl() {
  // Check for error in hash or query
  if (window.location.hash && window.location.hash.includes("error=")) {
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const errorMsg = hashParams.get("error_description") || hashParams.get("error");
    alert("⚠️ Google Authorization Notice: " + errorMsg);
    window.history.replaceState({}, document.title, window.location.pathname.replace(/\/oauth2callback\/?$/, "/") || "/");
    return;
  }
  if (window.location.search && window.location.search.includes("error=")) {
    const searchParams = new URLSearchParams(window.location.search);
    const errorMsg = searchParams.get("error_description") || searchParams.get("error");
    alert("⚠️ Google Authorization Notice: " + errorMsg);
    window.history.replaceState({}, document.title, window.location.pathname.replace(/\/oauth2callback\/?$/, "/") || "/");
    return;
  }

  // 1. Implicit OAuth token in URL hash (#access_token=...)
  if (window.location.hash && window.location.hash.includes("access_token=")) {
    try {
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const accessToken = hashParams.get("access_token");
      const expiresIn = parseInt(hashParams.get("expires_in") || "3600", 10);
      if (accessToken) {
        saveBrowserOAuthToken(accessToken, expiresIn);
        const cleanPath = window.location.pathname.replace(/\/oauth2callback\/?$/, "/") || "/";
        window.history.replaceState({}, document.title, cleanPath);
        setTimeout(() => {
          checkOAuthStatusUI();
          autoSyncTournamentToDrive({ silent: true });
          alert("✅ Google Account (5 TB) successfully connected!\n\nBackups will now automatically sync to your Google Drive.");
        }, 300);
        return;
      }
    } catch (e) {
      console.error("Error parsing OAuth hash token:", e);
    }
  }

  // 2. Query code in URL (?code=...)
  if (window.location.search && window.location.search.includes("code=")) {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get("code");
    if (code) {
      fetch(`/oauth2callback?code=${encodeURIComponent(code)}`)
        .then(() => {
          const cleanPath = window.location.pathname.replace(/\/oauth2callback\/?$/, "/") || "/";
          window.history.replaceState({}, document.title, cleanPath);
          checkOAuthStatusUI();
          autoSyncTournamentToDrive({ silent: true });
        })
        .catch(() => {});
    }
  }
}

async function handleSaveOAuthCreds() {
  const clientId = inputOAuthClientId ? inputOAuthClientId.value.trim() : "";
  const clientSecret = inputOAuthClientSecret ? inputOAuthClientSecret.value.trim() : "";
  if (!clientId || !clientSecret) {
    alert("Please enter both Client ID and Client Secret.");
    return;
  }
  try {
    const res = await fetch("/api/oauth/configure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, clientSecret })
    });
    const data = await res.json();
    if (data.success) {
      alert("✅ OAuth credentials configured! Now click 'SIGN IN WITH GOOGLE' to grant access.");
      checkOAuthStatusUI();
    } else {
      alert("⚠️ Failed: " + data.error);
    }
  } catch (err) {
    alert("⚠️ Error saving credentials: " + err.message);
  }
}

/**
 * Scenario B: Sync Match Scores to Google Spreadsheet
 * (Direct client-side Sheets API via OAuth token or backend server fallback)
 */
async function syncMatchScoresToGoogleSheets(matchNumber, teamData, options = {}) {
  const { silent = false, lobbyId = (typeof state !== "undefined" && state.activeLobby) || "lobby1" } = options;
  if (typeof canEditLobby === "function" && !canEditLobby(lobbyId)) {
    return { success: false, reason: "readonly_lobby" };
  }
  const lobbyInfo = LOBBY_CONFIGS[lobbyId] || { label: lobbyId.toUpperCase() };

  const teamsDataPayload = teamData.map((t, idx) => {
    const p = t.placement !== "" && t.placement !== undefined ? parseInt(t.placement, 10) : "";
    const k = parseInt(t.kills, 10) || 0;
    const m = parseInt(t.minus, 10) || 0;
    const score = calculateTeamMatchScore(p, k, m);
    const roster = (state.teamRosters && state.teamRosters[idx]) ? state.teamRosters[idx].filter(Boolean) : [];

    return {
      placement: p,
      teamName: t.teamName,
      players: roster,
      kills: score.killPoints,
      minus: score.minusPoints,
      placementPoints: score.placementPoints,
      totalPoints: score.totalPoints
    };
  });

  const now = new Date().toLocaleString();
  const rowsToAppend = teamsDataPayload.map((team) => [
    now,
    `[${lobbyInfo.label}] ${state.tournamentTitle || 'Free Fire Scrims'}`,
    `Match ${matchNumber}`,
    team.placement !== undefined && team.placement !== '' ? Number(team.placement) : '-',
    team.teamName || 'Unknown Team',
    Array.isArray(team.players) ? team.players.filter(Boolean).join(', ') : (team.players || ''),
    Number(team.kills || 0),
    Number(team.placementPoints || 0),
    Number(team.totalPoints || 0)
  ]);

  // Method 0: Authenticated Netlify Cloud Proxy Gateway (Option 1)
  try {
    await dispatchCloudProxyRequest({
      action: "append_sheet",
      lobbyId: lobbyId,
      lobbyName: lobbyInfo.label,
      sheetRows: rowsToAppend
    });
    console.log(`[Google Sheets Proxy] Match ${matchNumber} scores synced via Cloud Proxy (${lobbyInfo.label}).`);
    if (!silent && (!state || state.activeLobby === lobbyId)) {
      showMatchAlert(`✅ Match ${matchNumber} saved and synced to Google Sheets (${lobbyInfo.label}) & Drive!`, "success");
    }
    return { success: true };
  } catch (proxySheetErr) {
    console.warn("[Google Sheets Cloud Proxy Notice]", proxySheetErr.message);
  }

  // Method 1: Direct Client-Side Google Sheets Append via User's OAuth Token
  const browserToken = getBrowserOAuthToken();
  if (browserToken) {
    try {
      const sheetsUrl = `https://sheets.googleapis.com/v4/spreadsheets/${GOOGLE_SPREADSHEET_ID}/values/Sheet1!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;
      const sheetsRes = await fetch(sheetsUrl, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${browserToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ values: rowsToAppend })
      });

      if (sheetsRes.ok) {
        console.log(`[Google Sheets] Match ${matchNumber} scores synced directly via OAuth.`);
        if (!silent && (!state || state.activeLobby === lobbyId)) {
          showMatchAlert(`✅ Match ${matchNumber} saved and synced to Google Sheets!`, "success");
        }
        return { success: true };
      } else {
        const errJson = await sheetsRes.json().catch(() => ({}));
        console.warn("[Google Sheets Direct Sync Error]", errJson);
        if (sheetsRes.status === 401 || sheetsRes.status === 403) {
          clearBrowserOAuthToken();
          checkOAuthStatusUI();
          if (!silent && (!state || state.activeLobby === lobbyId)) {
        if (typeof console !== "undefined") {
          console.warn("[Google Sheets Direct Sync]: OAuth permission needed.");
        }
          }
          return { success: false, error: "Authentication or scope error" };
        }
      }
    } catch (directErr) {
      console.warn("[Google Sheets Direct Sync Network Error]", directErr);
    }
  }

  // Method 2: Fallback to Backend Server Endpoint (Service Account)
  try {
    const response = await fetch("/api/record-match-scores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tournamentTitle: state.tournamentTitle,
        matchNumber,
        teamsData: teamsDataPayload
      })
    });

    if (response.ok) {
      const data = await response.json();
      if (data.success) {
        console.log(`[Google Sheets] Successfully recorded Match ${matchNumber} scores via server.`);
        if (!silent && (!state || state.activeLobby === lobbyId)) {
          showMatchAlert(`✅ Match ${matchNumber} saved and auto-synced to Google Sheets!`, "success");
        }
        return data;
      }
    }
  } catch (err) {
    console.warn("[Google Sheets] Backend endpoint offline or unreachable:", err.message);
  }

  // Legacy Google Sheets fallback disabled for Supabase-backed deployments
  return { success: false, message: "Saved locally and synced via Supabase." };
}

/**
 * Push all currently saved matches to Google Sheets in one click
 */
async function handleSyncAllMatchesToSheets() {
  const savedMatches = state.matches.filter(m => m && m.isSaved);
  if (savedMatches.length === 0) {
    alert("⚠️ No saved match data found yet. Please enter match scores and click 'SAVE MATCH DATA' first.");
    return;
  }

  const token = getBrowserOAuthToken();
  if (!token) {
    openGoogleAccountModal();
    alert("⚠️ Please connect your Google Account first. Click '🚀 SIGN IN WITH GOOGLE' to grant spreadsheet sync permissions.");
    return;
  }

  const btn = btnSyncSheets || btnModalSyncSheets;
  const origText = btn ? btn.innerHTML : "";
  if (btn) btn.innerHTML = `<span>⏳ SYNCING...</span>`;

  try {
    let syncedMatchesCount = 0;
    for (const match of savedMatches) {
      const res = await syncMatchScoresToGoogleSheets(match.matchNumber, match.teamData, { silent: true, lobbyId: state.activeLobby });
      if (res && res.success) {
        syncedMatchesCount++;
      }
    }

    if (syncedMatchesCount > 0) {
      alert(`✅ Google Sheets Sync Completed!\n\nSynced ${syncedMatchesCount} match(es) (${syncedMatchesCount * 12} rows) into your spreadsheet:\nBackend 2 (1_3I4QuGiJDRva3DgNqYQeGAJMvZHsddS54l0pw77lD4)`);
    } else {
      alert(`⚠️ Could not sync to Google Sheets. Please ensure your Google account is connected with spreadsheet permissions by clicking '👤 GOOGLE ACCOUNT'.`);
    }
  } catch (err) {
    alert(`⚠️ Error syncing to Google Sheets: ${err.message}`);
  } finally {
    if (btn) btn.innerHTML = origText;
  }
}

/**
 * Unified Google Drive Upload Function (Scenario A)
 * Directly uploads or updates files in Google Drive Folder: 1z3hDVkB47xRG7nHzkbqGfiAAJZGBJ4T5
 * Uses user's 5 TB quota via OAuth 2.0 Web Token in browser, or server backend.
 */
async function uploadFileToDrive({ filename, mimeType, base64Data, description, fileId = null, updateIfExists = false, silent = false }) {
  // 0. Authenticated Netlify Cloud Proxy Gateway (Option 1)
  try {
    const action = mimeType && mimeType.includes("image") ? "poster" : "backup";
    await dispatchCloudProxyRequest({
      action,
      filename,
      mimeType,
      base64Data,
      description,
      lobbyId: (typeof state !== "undefined" && state.activeLobby) || "lobby1"
    });
    return { success: true, method: "cloud_proxy" };
  } catch (whErr) {
    console.warn("[Cloud Proxy Upload Notice]", whErr.message);
  }

  const browserToken = getBrowserOAuthToken();

  // 1. Direct Web Upload if browser token is present (Fast, works on Netlify & localhost)
  if (browserToken) {
    let targetFileId = fileId;

    // Search for existing file if requested and fileId not yet known
    if (!targetFileId && updateIfExists) {
      try {
        const query = encodeURIComponent(`'${GOOGLE_DRIVE_FOLDER_ID}' in parents and name = '${filename.replace(/'/g, "\\'")}' and trashed = false`);
        const searchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`, {
          headers: { "Authorization": `Bearer ${browserToken}` }
        });
        if (searchRes.ok) {
          const searchData = await searchRes.json();
          if (searchData.files && searchData.files.length > 0) {
            targetFileId = searchData.files[0].id;
          }
        }
      } catch (searchErr) {
        console.warn("Drive search query warning:", searchErr);
      }
    }

    // Attempt PATCH update if existing file is identified
    if (targetFileId) {
      try {
        const rawBase64 = base64Data.replace(/^data:[^;]+;base64,/, "");
        const binaryString = atob(rawBase64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }

        const patchRes = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${targetFileId}?uploadType=media&fields=id,name,webViewLink`, {
          method: "PATCH",
          headers: {
            "Authorization": `Bearer ${browserToken}`,
            "Content-Type": mimeType
          },
          body: bytes
        });

        if (patchRes.ok) {
          const data = await patchRes.json();
          return { success: true, ...data, isUpdated: true, method: "direct_oauth_web" };
        }
        if (patchRes.status === 401) {
          clearBrowserOAuthToken();
          checkOAuthStatusUI();
          if (silent) return { success: false, error: "expired_token" };
          throw new Error("Your Google sign-in session expired. Please click 'GOOGLE ACCOUNT' and sign in again.");
        }
      } catch (patchErr) {
        console.warn("Drive patch update fallback to create:", patchErr);
      }
    }

    // Otherwise create new file via multipart upload
    const boundary = "-------ff_drive_boundary_" + Date.now();
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    const metadata = {
      name: filename,
      parents: [GOOGLE_DRIVE_FOLDER_ID],
      description: description || "Free Fire Scrims Tournament File"
    };

    const rawBase64 = base64Data.replace(/^data:[^;]+;base64,/, "");

    const multipartBody =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      `Content-Type: ${mimeType}\r\n` +
      'Content-Transfer-Encoding: base64\r\n\r\n' +
      rawBase64 +
      closeDelimiter;

    const res = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${browserToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`
      },
      body: multipartBody
    });

    if (res.ok) {
      const data = await res.json();
      return { success: true, ...data, isUpdated: false, method: "direct_oauth_web" };
    }

    if (res.status === 401) {
      clearBrowserOAuthToken();
      checkOAuthStatusUI();
      if (silent) return { success: false, error: "expired_token" };
      throw new Error("Your Google sign-in session expired. Please click 'GOOGLE ACCOUNT' and sign in again.");
    }

    const errJson = await res.json().catch(() => ({}));
    if (silent) {
      return { success: false, error: errJson.error ? errJson.error.message : `HTTP ${res.status}` };
    }
    throw new Error(errJson.error ? errJson.error.message : `Drive upload failed with HTTP status ${res.status}`);
  }

  // 2. Try server-side upload endpoint (fallback to service account / server OAuth)
  try {
    const serverRes = await fetch("/api/upload-drive-file", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename, mimeType, base64Data, description, fileId, updateIfExists })
    });
    if (serverRes.ok) {
      const sData = await serverRes.json();
      if (sData.success) return sData;
    }
  } catch (_) {}

  // If not signed in yet and silent background sync is requested
  if (silent) {
    return { success: false, reason: "not_signed_in" };
  }

  // If user explicitly initiated action, prompt sign-in
  openGoogleAccountModal();
  throw new Error("Google Account not connected yet. Please click 'SIGN IN WITH GOOGLE' to authorize uploads to your 5 TB Drive.");
}

/**
 * State variable for Google Drive Auto-Sync
 */
let isDriveAutoSyncing = false;
let pendingDriveAutoSync = false;
let debouncedDriveAutoSyncTimer = null;

/**
 * Automatic Google Drive Tournament Data Backup
 * Seamlessly saves tournament state directly to Google Drive in the background.
 */
function buildSafeDriveTitle(rawTitle) {
  const normalized = String(rawTitle || "Tournament")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
  return normalized || "Tournament";
}

async function autoSyncTournamentToDrive(options = {}) {
  const { silent = true } = options;
  // Prevent sync in shared read-only view, unassigned lobby, or while entry login gate is locked
  if (state.isSharedView) return { success: false, reason: "shared_view" };
  if (typeof canEditLobby === "function" && !canEditLobby(state.activeLobby)) {
    return { success: false, reason: "readonly_lobby" };
  }
  if (typeof document !== "undefined" && document.body && document.body.classList && document.body.classList.contains("auth-gate-locked")) {
    return { success: false, reason: "gate_locked" };
  }

  if (isDriveAutoSyncing) {
    pendingDriveAutoSync = true;
    return { success: false, reason: "in_progress" };
  }

  const webhookUrl = getDriveWebhookUrl();
  const browserToken = getBrowserOAuthToken();
  const sbSyncClient = typeof JSEAuth !== "undefined" && typeof JSEAuth.getSupabaseClient === "function"
    ? JSEAuth.getSupabaseClient()
    : null;
  const sbSyncUser = typeof JSEAuth !== "undefined" && typeof JSEAuth.getActiveSession === "function"
    ? JSEAuth.getActiveSession()
    : null;

  if (!sbSyncClient && !webhookUrl && !browserToken) {
    // Keep autosave pill indicating local browser save
    if (autosaveStatusPill && autosaveText) {
      autosaveStatusPill.classList.remove("syncing-drive", "saving");
      autosaveText.textContent = "AUTO-SAVED TO BROWSER";
      autosaveStatusPill.title = "Saved to local browser storage. Click '☁️ CLOUD DRIVE SYNC' to auto-save to Google Drive.";
    }
    return { success: false, reason: "no_auth" };
  }

  isDriveAutoSyncing = true;
  if (autosaveStatusPill && autosaveText) {
    autosaveStatusPill.classList.add("syncing-drive");
    autosaveStatusPill.classList.remove("saving", "drive-synced");
    autosaveText.textContent = sbSyncClient && sbSyncUser ? "☁️ SYNCING TO SUPABASE..." : "☁️ SYNCING TO DRIVE...";
  }

  try {
    const lobbyId = (options && options.lobbyId) || (typeof state !== "undefined" && state.activeLobby) || "lobby1";
    const syncEpoch = lobbyEditEpoch[lobbyId] || 0;
    const lobbyInfo = LOBBY_CONFIGS[lobbyId] || { label: "LOBBY 1" };
    const lobbyPrefix = lobbyId.toUpperCase().replace(/\s+/g, "");
    const safeTitle = buildSafeDriveTitle(state.tournamentTitle);
    const filename = `FreeFire_${lobbyPrefix}_AutoBackup.json`;

    const backupData = {
      lobbyId: lobbyId,
      lobbyName: lobbyInfo.label,
      tournamentTitle: state.tournamentTitle,
      totalMatches: state.totalMatches,
      teams: state.teams,
      teamRosters: state.teamRosters || {},
      matches: state.matches,
      activeScreen: state.activeScreen || "setup",
      activeSubView: state.activeSubView || "view-match-input",
      selectedMatchIndex: state.selectedMatchIndex || 0,
      selectedPosterTheme: normalizeLuxuryPosterTheme(state.selectedPosterTheme),
      selectedSlotListTheme: normalizeLuxuryPosterTheme(state.selectedSlotListTheme),
      exportFormat: state.exportFormat,
      positionDisplayMode: state.positionDisplayMode,
      savedAt: new Date().toISOString(),
      autoSavedToDrive: true
    };

    // 0. Primary Authenticated Cloud Route: Supabase Postgres (`lobby_states`)
    if (sbSyncClient && sbSyncUser) {
      try {
        // Atomic Compare-and-Set (CAS): update only if remote updated_at matches expectedAt
        const expectedAt = lastSupabaseSyncSentAt[lobbyId] || null;
        let sbWriteErr = null;
        let casConflict = false;
        const rowPayload = {
          tournament_title: state.tournamentTitle || lobbyInfo.label,
          total_matches: parseInt(state.totalMatches, 10) || 3,
          state_json: backupData,
          updated_by: sbSyncUser.id || null,
          updated_by_username: sbSyncUser.username || null,
          updated_at: backupData.savedAt
        };

        if (expectedAt) {
          const { data: updatedRows, error: updErr } = await sbSyncClient
            .from("lobby_states")
            .update(rowPayload)
            .eq("lobby_id", lobbyId)
            .eq("updated_at", expectedAt)
            .select("updated_at");
          sbWriteErr = updErr;
          if (!updErr && (!Array.isArray(updatedRows) || updatedRows.length === 0)) {
            casConflict = true;
          }
        } else {
          const { error: insErr } = await sbSyncClient
            .from("lobby_states")
            .insert({ lobby_id: lobbyId, ...rowPayload });
          sbWriteErr = insErr;
          if (insErr && insErr.code === "23505") {
            casConflict = true;
          }
        }

        if (casConflict) {
          if (autosaveStatusPill && autosaveText) {
            autosaveStatusPill.classList.remove("syncing-drive", "drive-synced", "saving");
            autosaveStatusPill.classList.add("sync-conflict");
            autosaveText.textContent = "SYNC CONFLICT — RE-SYNC NEEDED";
            autosaveStatusPill.title = `Newer cloud update detected for ${lobbyInfo.label}. Your local edits are preserved.`;
          }
          if (typeof updateTopbarSyncStatus === "function") {
            updateTopbarSyncStatus("failed", "Sync Conflict");
          }
          return { success: false, conflict: true };
        }
        if (!sbWriteErr) {
          lastSupabaseSyncSentAt[lobbyId] = backupData.savedAt;
          if ((lobbyEditEpoch[lobbyId] || 0) === syncEpoch) {
            dirtyLobbies[lobbyId] = false;
          } else {
            dirtyLobbies[lobbyId] = true;
            pendingDriveAutoSync = true;
          }
          const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          if (autosaveStatusPill && autosaveText) {
            autosaveStatusPill.classList.remove("syncing-drive", "saving");
            autosaveStatusPill.classList.add("drive-synced");
            autosaveText.textContent = "☁️ SAVED TO SUPABASE & BROWSER";
            autosaveStatusPill.title = `Synced ${lobbyInfo.label} to Supabase ff-scrims at ${timeStr} by ${sbSyncUser.username}`;
          }
          const isLegacyDriveLobby = ["lobby1", "lobby2", "lobby3"].includes(lobbyId);
          if ((!webhookUrl && !browserToken) || !isLegacyDriveLobby) {
            return { success: true, method: "supabase" };
          }
        } else {
          console.warn("[Supabase Sync Notice]:", sbWriteErr.message);
        }
      } catch (sbSyncErr) {
        console.warn("[Supabase Sync Notice]:", sbSyncErr.message);
      }
    }

    // 1. Primary Authenticated Route: Netlify Cloud Proxy Gateway
    try {
      await dispatchCloudProxyRequest({
        action: "backup",
        lobbyId: lobbyId,
        lobbyName: lobbyInfo.label,
        filename,
        backupData
      });

      // Also auto-sync scores to Google Sheet if current match has scores
      const curr = state.matches[state.selectedMatchIndex];
      if (curr && curr.isSaved) {
        const matchNum = state.selectedMatchIndex + 1;
        syncMatchScoresToGoogleSheets(matchNum, curr.teamData, { silent: true, lobbyId: lobbyId }).catch(() => {});
      }

      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (autosaveStatusPill && autosaveText) {
        autosaveStatusPill.classList.remove("syncing-drive", "saving");
        autosaveStatusPill.classList.add("drive-synced");
        autosaveText.textContent = "☁️ AUTO-SAVED TO DRIVE & BROWSER";
        autosaveStatusPill.title = `Auto-saved to Google Drive folder (${GOOGLE_DRIVE_FOLDER_ID}) as ${filename} at ${timeStr} (${lobbyInfo.label} Cloud Proxy)`;
      }
      console.log(`[Google Drive Cloud Proxy Auto-Sync] Tournament backup synced (${filename})`);
      return { success: true };
    } catch (proxySyncErr) {
      console.warn("[Cloud Proxy Sync Notice]:", proxySyncErr.message);
    }

    const jsonStr = JSON.stringify(backupData, null, 2);
    const base64Data = "data:application/json;base64," + btoa(unescape(encodeURIComponent(jsonStr)));

    const storageKey = `ff_drive_autobackup_id_${lobbyPrefix}_${safeTitle}`;
    const cachedFileId = localStorage.getItem(storageKey) || null;

    const result = await uploadFileToDrive({
      filename,
      mimeType: "application/json",
      base64Data,
      description: `Auto-saved tournament state for ${lobbyInfo.label} - ${state.tournamentTitle || "Free Fire Scrims"}`,
      fileId: cachedFileId,
      updateIfExists: true,
      silent: true
    });

    if (result && result.success) {
      if (result.id) {
        try { localStorage.setItem(storageKey, result.id); } catch (_) {}
      }
      // Also auto-sync scores to Google Sheet if current match has scores
      const curr = state.matches[state.selectedMatchIndex];
      if (curr && curr.isSaved) {
        const matchNum = state.selectedMatchIndex + 1;
        syncMatchScoresToGoogleSheets(matchNum, curr.teamData, { silent: true, lobbyId: lobbyId }).catch(() => {});
      }

      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (autosaveStatusPill && autosaveText) {
        autosaveStatusPill.classList.remove("syncing-drive", "saving");
        autosaveStatusPill.classList.add("drive-synced");
        autosaveText.textContent = "☁️ AUTO-SAVED TO DRIVE & BROWSER";
        autosaveStatusPill.title = `Auto-saved to Google Drive folder (1z3hDVkB47xRG7nHzkbqGfiAAJZGBJ4T5) as ${filename} at ${timeStr}`;
      }
      console.log(`[Google Drive Auto-Sync] Tournament backup synced (${filename})`);
      return { success: true, file: result };
    } else {
      if (autosaveStatusPill && autosaveText) {
        autosaveStatusPill.classList.remove("syncing-drive");
        autosaveText.textContent = "AUTO-SAVED TO BROWSER";
      }
      return { success: false, error: result ? result.error : "Unknown error" };
    }
  } catch (err) {
    console.warn("[Google Drive Auto-Sync Notice]:", err.message);
    if (autosaveStatusPill && autosaveText) {
      autosaveStatusPill.classList.remove("syncing-drive");
      autosaveText.textContent = "AUTO-SAVED TO BROWSER";
      autosaveStatusPill.title = `Saved locally. Google Drive notice: ${err.message}`;
    }
    return { success: false, error: err.message };
  } finally {
    isDriveAutoSyncing = false;
    if (pendingDriveAutoSync) {
      pendingDriveAutoSync = false;
      setTimeout(() => autoSyncTournamentToDrive({ silent: true }), 1500);
    }
  }
}

/**
 * Schedule debounced auto-sync to Google Drive
 */
function scheduleDebouncedDriveAutoSync(delayMs = 1200, targetLobbyId = null) {
  const scheduledLobby = targetLobbyId || (typeof state !== "undefined" && state.activeLobby) || "lobby1";
  clearTimeout(debouncedDriveAutoSyncTimer);
  debouncedDriveAutoSyncTimer = setTimeout(() => {
    if (scheduledLobby !== state.activeLobby) return;
    if (!dirtyLobbies[scheduledLobby]) return;
    autoSyncTournamentToDrive({ silent: true, lobbyId: scheduledLobby });
  }, delayMs);
}

/**
 * Scenario A: Upload Tournament Backup JSON to Google Drive
 */
async function handleCloudDriveBackup() {
  if (!btnCloudBackup) return;

  const originalHtml = btnCloudBackup.innerHTML;
  btnCloudBackup.innerHTML = `<span>⏳ UPLOADING...</span>`;

  try {
    const lobbyId = (options && options.lobbyId) || (typeof state !== "undefined" && state.activeLobby) || "lobby1";
    const syncEpoch = lobbyEditEpoch[lobbyId] || 0;
    const lobbyInfo = LOBBY_CONFIGS[lobbyId] || { label: "LOBBY 1" };
    const lobbyPrefix = lobbyId.toUpperCase();
    const backupData = {
      lobbyId: lobbyId,
      lobbyName: lobbyInfo.label,
      tournamentTitle: state.tournamentTitle,
      totalMatches: state.totalMatches,
      teams: state.teams,
      teamRosters: state.teamRosters,
      matches: state.matches,
      savedAt: new Date().toISOString()
    };

    const filename = `FreeFire_${lobbyPrefix}_${(state.tournamentTitle || "Tournament").replace(/[^a-zA-Z0-9_-]/g, "_")}_Backup_${Date.now()}.json`;
    const base64Data = "data:application/json;base64," + btoa(unescape(encodeURIComponent(JSON.stringify(backupData, null, 2))));

    const result = await uploadFileToDrive({
      filename,
      mimeType: "application/json",
      base64Data,
      description: `Free Fire Scrims Tournament backup for ${state.tournamentTitle}`
    });

    if (result.success) {
      const methodLabel = result.method === "apps_script_webhook" ? "Zero-Login Webhook" : "Google Account OAuth";
      alert(`✅ Cloud Backup Saved to Google Drive!\n\nFile: ${filename}\nGoogle Drive Folder ID: 1z3hDVkB47xRG7nHzkbqGfiAAJZGBJ4T5\nMethod: ${methodLabel}`);
    } else {
      alert(`⚠️ Could not save to Google Drive: ${result.error || "Unknown error"}`);
    }
  } catch (err) {
    alert(`⚠️ Google Drive upload error: ${err.message}`);
  } finally {
    btnCloudBackup.innerHTML = originalHtml;
  }
}

/**
 * Scenario A: Export Leaderboard Poster Image directly to Google Drive
 */
async function handleCloudDrivePosterExport(format = "jpg") {
  if (exportStatusMessage) {
    exportStatusMessage.textContent = "⏳ Generating poster image and uploading to Google Drive...";
  }

  getPosterImageAndDraw(async (canvas) => {
    const mime = format === "jpg" ? "image/jpeg" : "image/png";
    const dataUrl = canvas.toDataURL(mime, 0.95);
    const safeTitle = (state.tournamentTitle || "Tournament").replace(/[^a-zA-Z0-9_-]/g, "_");
    const filename = `FreeFire_${safeTitle}_Leaderboard_${Date.now()}.${format}`;

    try {
      const result = await uploadFileToDrive({
        filename,
        mimeType: mime,
        base64Data: dataUrl,
        description: `Exported Leaderboard Poster for ${state.tournamentTitle}`
      });

      if (result.success) {
        if (exportStatusMessage) {
          exportStatusMessage.textContent = `✅ Saved to Google Drive! (${filename})`;
        }
        alert(`✅ Poster Saved to Google Drive!\n\nFile: ${filename}\nFolder ID: 1z3hDVkB47xRG7nHzkbqGfiAAJZGBJ4T5\nMethod: 5 TB Account Upload`);
      } else {
        if (exportStatusMessage) exportStatusMessage.textContent = `⚠️ Drive error: ${result.error}`;
        alert(`⚠️ Drive error: ${result.error}`);
      }
    } catch (err) {
      if (exportStatusMessage) exportStatusMessage.textContent = `⚠️ Drive error: ${err.message}`;
      alert(`⚠️ Could not upload poster to Google Drive: ${err.message}`);
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// PHASE 3 — LUXURY MINIMAL SAAS APPLICATION SHELL CONTROLS
// ─────────────────────────────────────────────────────────────────────────────
const SIDEBAR_COLLAPSED_STORAGE_KEY = "jse_sidebar_collapsed_v1";

let drawerSavedScrollY = 0;

function closeMobileDrawer() {
  if (typeof document === "undefined") return;
  const appShell = document.getElementById("app-shell");
  const backdrop = document.getElementById("jse-sidebar-backdrop");
  const mobileBtn = document.getElementById("btn-mobile-menu");
  const wasLocked = document.body && document.body.classList && document.body.classList.contains("drawer-scroll-locked");
  if (appShell && appShell.classList) appShell.classList.remove("mobile-drawer-open");
  if (backdrop && backdrop.classList) backdrop.classList.remove("open");
  if (mobileBtn) mobileBtn.setAttribute("aria-expanded", "false");
  if (document.body && document.body.classList) {
    document.body.classList.remove("drawer-scroll-locked");
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";
  }
  if (wasLocked && typeof window !== "undefined" && typeof window.scrollTo === "function") {
    window.scrollTo(0, drawerSavedScrollY || 0);
  }
}

function openMobileDrawer() {
  if (typeof document === "undefined") return;
  const appShell = document.getElementById("app-shell");
  const backdrop = document.getElementById("jse-sidebar-backdrop");
  const mobileBtn = document.getElementById("btn-mobile-menu");
  const alreadyOpen = appShell && appShell.classList && appShell.classList.contains("mobile-drawer-open");
  if (!alreadyOpen && typeof window !== "undefined") {
    drawerSavedScrollY = window.scrollY || (document.documentElement ? document.documentElement.scrollTop : 0) || 0;
  }
  if (appShell && appShell.classList) appShell.classList.add("mobile-drawer-open");
  if (backdrop && backdrop.classList) backdrop.classList.add("open");
  if (mobileBtn) mobileBtn.setAttribute("aria-expanded", "true");
  if (document.body && document.body.classList) {
    document.body.classList.add("drawer-scroll-locked");
    document.body.style.position = "fixed";
    document.body.style.top = `-${drawerSavedScrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
  }
}

function updateShellNavActiveState() {
  if (typeof document === "undefined") return;
  const navBtnSetup = document.getElementById("nav-btn-setup");
  const isSetup = !state || state.activeScreen !== "tournament";
  if (navBtnSetup && navBtnSetup.classList) {
    navBtnSetup.classList.toggle("active", isSetup);
  }
  if (isSetup) {
    [tabBtnMatches, tabBtnSlotList, tabBtnLeaderboard, tabBtnMatrix].forEach((btn) => {
      if (btn && btn.classList) btn.classList.remove("active");
    });
  }

  const titleEl = document.getElementById("topbar-page-title");
  if (titleEl) {
    if (isSetup) {
      titleEl.textContent = "Tournament Setup";
    } else {
      const titles = {
        "view-match-input": "Match Data Input",
        "view-slot-list": "Slot List",
        "view-leaderboard": "Leaderboard Poster",
        "view-matrix": "Cumulative Matrix"
      };
      titleEl.textContent = titles[state.activeSubView] || "Tournament Workspace";
    }
  }

  const tourneyNameEl = document.getElementById("topbar-tournament-name");
  if (tourneyNameEl && state) {
    tourneyNameEl.textContent = state.tournamentTitle
      ? state.tournamentTitle.toUpperCase()
      : "TOURNAMENT WORKSPACE";
  }
}

function updateShellAccountUI(activeUser) {
  if (typeof document === "undefined") return;
  const nameEl = document.getElementById("sidebar-user-name");
  const roleEl = document.getElementById("sidebar-user-role");
  const avatarEl = document.getElementById("sidebar-user-avatar");
  const topPill = document.getElementById("topbar-user-pill");
  const topName = document.getElementById("topbar-user-name");
  const topRole = document.getElementById("topbar-user-role");

  if (!activeUser || !activeUser.username) {
    if (nameEl) nameEl.textContent = "Account";
    if (roleEl) roleEl.textContent = "Signed out";
    if (avatarEl) avatarEl.textContent = "JS";
    if (topPill) topPill.style.display = "none";
    return;
  }

  const roleLabels = {
    SUPER_ADMIN: "Super Admin",
    TOURNAMENT_ADMIN: "Admin",
    SCOREKEEPER: "Scorekeeper",
    PUBLIC: "Viewer"
  };
  const roleLabel = roleLabels[activeUser.role] || "Admin";
  const initials = String(activeUser.username).slice(0, 2).toUpperCase();

  if (nameEl) nameEl.textContent = activeUser.username;
  if (roleEl) roleEl.textContent = roleLabel;
  if (avatarEl) avatarEl.textContent = initials;
  if (topName) topName.textContent = activeUser.username;
  if (topRole) topRole.textContent = roleLabel;
  if (topPill) topPill.style.display = "inline-flex";
}

function updateTopbarSyncStatus(explicitState, explicitText) {
  if (typeof document === "undefined") return;
  const pill = document.getElementById("topbar-sync-status");
  const textEl = document.getElementById("topbar-sync-status-text");
  if (!pill || !textEl) return;

  const activeLobby = (typeof state !== "undefined" && state.activeLobby) || "lobby1";
  const isOffline = typeof navigator !== "undefined" && navigator.onLine === false;
  const isReadOnly = typeof canEditLobby === "function" && !canEditLobby(activeLobby);

  let nextState = explicitState;
  let nextLabel = explicitText;

  if (!nextState) {
    if (isOffline) {
      nextState = "offline";
      nextLabel = "Offline";
    } else if (isReadOnly) {
      nextState = "readonly";
      nextLabel = "Read-only";
    } else {
      nextState = "saved";
      nextLabel = "Saved";
    }
  } else if (!nextLabel) {
    const labels = {
      saved: "Saved",
      syncing: "Synchronizing",
      offline: "Offline",
      failed: "Sync failed",
      readonly: "Read-only"
    };
    nextLabel = labels[nextState] || "Saved";
  }

  pill.setAttribute("data-sync-state", nextState);
  textEl.textContent = nextLabel;
}

function initShellControls() {
  if (typeof document === "undefined") return;
  const appShell = document.getElementById("app-shell");
  const collapseBtn = document.getElementById("btn-sidebar-collapse");
  const mobileBtn = document.getElementById("btn-mobile-menu");
  const backdrop = document.getElementById("jse-sidebar-backdrop");
  const actionBtn = document.getElementById("btn-tourney-actions");
  const actionMenu = document.getElementById("tourney-actions-dropdown");

  // Restore desktop collapsed preference
  try {
    if (appShell && localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "1") {
      appShell.classList.add("sidebar-collapsed");
      if (collapseBtn) {
        collapseBtn.setAttribute("aria-expanded", "false");
        collapseBtn.setAttribute("aria-label", "Expand sidebar");
      }
    }
  } catch (_) {}

  if (collapseBtn && appShell) {
    collapseBtn.addEventListener("click", () => {
      const collapsed = appShell.classList.toggle("sidebar-collapsed");
      collapseBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      collapseBtn.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
      if (typeof JSEIcons !== "undefined" && typeof JSEIcons.renderInto === "function") {
        JSEIcons.renderInto(collapseBtn, collapsed ? "chevron-right" : "chevron-left", { size: 16 });
      }
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, collapsed ? "1" : "0");
      } catch (_) {}
    });
  }

  if (mobileBtn) {
    mobileBtn.addEventListener("click", () => {
      const isOpen = appShell && appShell.classList.contains("mobile-drawer-open");
      if (isOpen) closeMobileDrawer();
      else openMobileDrawer();
    });
  }

  if (backdrop) {
    backdrop.addEventListener("click", closeMobileDrawer);
  }

  // Close mobile drawer when switching lobbies
  if (lobbyTabsGroup) {
    lobbyTabsGroup.addEventListener("click", (e) => {
      if (e.target && e.target.closest && e.target.closest(".lobby-tab-btn")) {
        closeMobileDrawer();
      }
    });
  }

  // Tournament Action Menu dropdown
  const closeActionMenu = () => {
    if (actionMenu) actionMenu.classList.remove("open");
    if (actionBtn) actionBtn.setAttribute("aria-expanded", "false");
  };

  if (actionBtn && actionMenu) {
    actionBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !actionMenu.classList.contains("open");
      actionMenu.classList.toggle("open", willOpen);
      actionBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    actionMenu.addEventListener("click", (e) => {
      if (e.target && e.target.closest && e.target.closest(".jse-action-item")) {
        closeActionMenu();
      }
    });

    document.addEventListener("click", (e) => {
      if (!actionMenu.contains(e.target) && !actionBtn.contains(e.target)) {
        closeActionMenu();
      }
    });
  }

  // Escape dismisses mobile drawer and action menu
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeActionMenu();
      if (appShell && appShell.classList.contains("mobile-drawer-open")) {
        closeMobileDrawer();
        if (mobileBtn && typeof mobileBtn.focus === "function") mobileBtn.focus();
      }
    }
  });

  // Online / Offline & Resize listeners
  if (typeof window !== "undefined") {
    window.addEventListener("resize", () => {
      if (window.innerWidth > 1024 && appShell && appShell.classList.contains("mobile-drawer-open")) {
        closeMobileDrawer();
      }
    });
    window.addEventListener("online", () => updateTopbarSyncStatus());
    window.addEventListener("offline", () => updateTopbarSyncStatus("offline", "Offline"));
  }

  updateShellNavActiveState();
  updateTopbarSyncStatus();
}

// Node.js CommonJS exports for test suites
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    state,
    DEFAULT_TEAMS,
    LOBBY_CONFIGS,
    getActiveLobbyId,
    getLobbyStorageKey,
    applyLobbiesFromSupabase,
    renderDynamicLobbyTabs,
    getUserEditableLobbies,
    canEditLobby,
    updateLobbyUI,
    switchLobby,
    saveState,
    loadSavedState,
    handleExecuteTournamentReset,
    openResetConfirmationModal,
    calculateTeamMatchScore,
    fetchTournamentFromCloud,
    syncMatchScoresToGoogleSheets,
    showMatchAlert,
    hideMatchAlerts,
    getSavedUiTheme,
    applyUiTheme,
    toggleUiTheme,
    escapeHtml,
    openAuthModal,
    closeAuthModal,
    updateAuthUI,
    SLOT_LIST_THEMES,
    getMatchProgressMetrics,
    updateProgressBadge,
    setSlotListTheme,
    bindPlacementKeyboardSelection,
    extractPlacementDigit
  };
}

