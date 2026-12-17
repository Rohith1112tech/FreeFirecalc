/**
 * =========================================================================
 * JACK SPARROW POINTS MAKER 2.0 — LUXURY CODE-GENERATED POSTER ENGINE
 * Phase 6: Isolated Canvas rendering for Luxury Gold, Platinum Silver,
 * Minimal Crimson, and Midnight Blue leaderboard & slot list posters.
 * Zero external raster backgrounds; supports 4:5 (1080x1350),
 * 16:9 (1920x1080), and 1:1 (1080x1080) with adaptive typography.
 * =========================================================================
 */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.JSELuxuryPosters = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const LUXURY_THEMES = Object.freeze({
    "luxury-gold": {
      id: "luxury-gold",
      name: "Luxury Gold",
      bg: "#101113",
      surface: "#191A1E",
      elevated: "#202126",
      accent: "#C9A96E",
      text: "#F5F5F5",
      muted: "#909095",
      border: "#2C2D32",
      rowAlt: "#141519"
    },
    "platinum-silver": {
      id: "platinum-silver",
      name: "Platinum Silver",
      bg: "#111214",
      surface: "#1C1D20",
      elevated: "#24262B",
      accent: "#C0C5CE",
      text: "#F5F5F5",
      muted: "#9499A3",
      border: "#2F3136",
      rowAlt: "#16171A"
    },
    "minimal-crimson": {
      id: "minimal-crimson",
      name: "Minimal Crimson",
      bg: "#151112",
      surface: "#21191B",
      elevated: "#2A2023",
      accent: "#E36565",
      text: "#F5F5F5",
      muted: "#A39396",
      border: "#36292C",
      rowAlt: "#1A1416"
    },
    "midnight-blue": {
      id: "midnight-blue",
      name: "Midnight Blue",
      bg: "#0E141D",
      surface: "#151F2C",
      elevated: "#1D2A3B",
      accent: "#79ADFA",
      text: "#F5F5F5",
      muted: "#8D9DB2",
      border: "#263549",
      rowAlt: "#111924"
    }
  });

  const ASPECT_RATIOS = Object.freeze({
    "4:5": { id: "4:5", label: "Portrait 4:5", width: 1080, height: 1350 },
    "16:9": { id: "16:9", label: "Landscape 16:9", width: 1920, height: 1080 },
    "1:1": { id: "1:1", label: "Square 1:1", width: 1080, height: 1080 }
  });

  function isLuxuryTheme(themeId) {
    return Boolean(themeId && LUXURY_THEMES[themeId]);
  }

  function getTheme(themeId) {
    return LUXURY_THEMES[themeId] || LUXURY_THEMES["luxury-gold"];
  }

  function getDimensions(aspectId) {
    return ASPECT_RATIOS[aspectId] || ASPECT_RATIOS["4:5"];
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function getTournamentMonogram(tournamentTitle) {
    const clean = String(tournamentTitle || "").trim();
    if (!clean) return "";
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      const first = Array.from(words[0])[0] || "";
      const second = Array.from(words[1])[0] || "";
      return `${first}${second}`.toUpperCase();
    }
    const chars = Array.from(words[0] || "");
    return chars.slice(0, 2).join("").toUpperCase();
  }

  function fitText(ctx, text, maxWidth, baseSize, weight, family) {
    const clean = String(text || "");
    let size = baseSize;
    while (size > 14) {
      ctx.font = `${weight} ${size}px ${family}`;
      if (ctx.measureText(clean).width <= maxWidth) {
        return { size, lines: [clean] };
      }
      size -= 2;
    }
    ctx.font = `${weight} ${size}px ${family}`;
    return { size, lines: [clean] };
  }

  function drawLeaderboardPoster(canvas, payload = {}) {
    if (!canvas || typeof canvas.getContext !== "function") return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const theme = getTheme(payload.themeId);
    const dims = getDimensions(payload.aspectRatio);
    canvas.width = dims.width;
    canvas.height = dims.height;

    const W = dims.width;
    const H = dims.height;
    const fontStack = '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const isLandscape = W > H;
    const pad = isLandscape ? 56 : 52;

    // 1. Matte Background + Subtle Geometric Frame
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 16);
    ctx.stroke();

    // 2. Header Bar
    const headerY = pad;
    // JS Monogram
    ctx.fillStyle = theme.surface;
    drawRoundedRect(ctx, pad, headerY, 52, 52, 10);
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    const rawTitle = (payload.tournamentTitle !== undefined && payload.tournamentTitle !== null)
      ? String(payload.tournamentTitle).trim()
      : "";
    const monogram = getTournamentMonogram(rawTitle);

    ctx.fillStyle = theme.accent;
    ctx.font = `700 20px ${fontStack}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (monogram) {
      ctx.fillText(monogram, pad + 26, headerY + 27);
    }

    // Dynamic Tournament Title (vertically centered with monogram box)
    const titleFit = fitText(ctx, rawTitle, W - pad * 2 - 320, isLandscape ? 32 : 30, 700, fontStack);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.text;
    ctx.font = `700 ${titleFit.size}px ${fontStack}`;
    ctx.fillText(titleFit.lines[0], pad + 70, headerY + 27);

    // Right Status Pill (Provisional / Final)
    const statusText = payload.isFinalized ? "FINAL STANDINGS" : "PROVISIONAL STANDINGS";
    const matchInfoText = `${payload.completedMatches || 0} / ${payload.totalMatches || 0} MATCHES`;
    ctx.textBaseline = "top";
    ctx.textAlign = "right";
    ctx.fillStyle = theme.accent;
    ctx.font = `700 15px ${fontStack}`;
    ctx.fillText(statusText, W - pad, headerY + 6);
    ctx.fillStyle = theme.muted;
    ctx.font = `600 15px ${fontStack}`;
    ctx.fillText(matchInfoText, W - pad, headerY + 30);

    // Divider
    const dividerY = headerY + 74;
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad, dividerY);
    ctx.lineTo(W - pad, dividerY);
    ctx.stroke();

    // 3. Standings Table
    const rows = Array.isArray(payload.standings) ? payload.standings.slice(0, 12) : [];
    const tableTop = dividerY + 22;
    const footerH = 44;
    const tableH = H - tableTop - footerH - 18;
    const tableW = W - pad * 2;

    // Table Container
    ctx.fillStyle = theme.surface;
    drawRoundedRect(ctx, pad, tableTop, tableW, tableH, 12);
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const headH = isLandscape ? 48 : 54;
    ctx.fillStyle = theme.elevated;
    drawRoundedRect(ctx, pad, tableTop, tableW, headH, 12);
    ctx.fill();

    // Column X coordinates
    const colRankX = pad + 32;
    const colTeamX = pad + 92;
    const colBooyahX = W - pad - 330;
    const colPosX = W - pad - 235;
    const colElimX = W - pad - 140;
    const colTotalX = W - pad - 36;
    const teamMaxW = Math.max(180, colBooyahX - colTeamX - 42);

    ctx.fillStyle = theme.muted;
    ctx.font = `600 14px ${fontStack}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText("RANK", colRankX, tableTop + headH / 2);
    ctx.textAlign = "left";
    ctx.fillText("TEAM", colTeamX, tableTop + headH / 2);
    ctx.textAlign = "center";
    ctx.fillText("BOOYAH", colBooyahX, tableTop + headH / 2);
    ctx.fillText("POS", colPosX, tableTop + headH / 2);
    ctx.fillText("ELIM", colElimX, tableTop + headH / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = theme.accent;
    ctx.fillText("TOTAL", colTotalX, tableTop + headH / 2);

    const rowCount = Math.max(12, rows.length);
    const bodyTop = tableTop + headH;
    const rowH = (tableH - headH) / rowCount;

    rows.forEach((team, idx) => {
      const y = bodyTop + idx * rowH;
      const midY = y + rowH / 2;

      if (idx % 2 === 1) {
        ctx.fillStyle = theme.rowAlt;
        ctx.fillRect(pad + 1, y, tableW - 2, rowH);
      }

      if (idx > 0) {
        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad + 12, y);
        ctx.lineTo(W - pad - 12, y);
        ctx.stroke();
      }

      // Rank
      const rankNum = String(idx + 1).padStart(2, "0");
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (idx === 0) {
        ctx.fillStyle = theme.accent;
      } else if (idx === 1) {
        ctx.fillStyle = "#C0C5CE";
      } else if (idx === 2) {
        ctx.fillStyle = "#B88655";
      } else {
        ctx.fillStyle = theme.muted;
      }
      ctx.font = `700 ${isLandscape ? 19 : 21}px ${fontStack}`;
      ctx.fillText(rankNum, colRankX, midY);

      // Team Name (adaptive fit)
      ctx.textAlign = "left";
      ctx.fillStyle = theme.text;
      const tFit = fitText(ctx, team.teamName || `Team ${idx + 1}`, teamMaxW, isLandscape ? 20 : 22, 600, fontStack);
      ctx.font = `600 ${tFit.size}px ${fontStack}`;
      ctx.fillText(tFit.lines[0], colTeamX, midY);

      // Booyah, Pos, Elim
      ctx.textAlign = "center";
      ctx.font = `500 ${isLandscape ? 18 : 20}px ${fontStack}`;
      ctx.fillStyle = team.booyahs > 0 ? theme.accent : theme.muted;
      ctx.fillText(String(team.booyahs || 0), colBooyahX, midY);

      ctx.fillStyle = theme.text;
      const placePts = team.placementPoints !== undefined ? team.placementPoints : (team.totalPlacementPoints || 0);
      const elimPts = team.eliminationPoints !== undefined ? team.eliminationPoints : (team.totalKills || 0);
      ctx.fillText(String(placePts), colPosX, midY);
      ctx.fillText(String(elimPts), colElimX, midY);

      // Total
      ctx.textAlign = "right";
      ctx.fillStyle = theme.accent;
      ctx.font = `700 ${isLandscape ? 21 : 23}px ${fontStack}`;
      ctx.fillText(String(team.totalPoints || 0), colTotalX, midY);
    });

    // 4. Footer
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.muted;
    ctx.font = `600 14px ${fontStack}`;
    ctx.fillText("JACK SPARROW POINTS MAKER 2.0", W / 2, H - 34);

    return canvas;
  }

  function drawSlotListPoster(canvas, payload = {}) {
    if (!canvas || typeof canvas.getContext !== "function") return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const theme = getTheme(payload.themeId);
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;

    const fontStack = '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const pad = 56;
    const headerY = 72;

    // Matte Background & Frame
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 16);
    ctx.stroke();

    // Header
    ctx.fillStyle = theme.surface;
    drawRoundedRect(ctx, pad, headerY, 52, 52, 10);
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    const rawTitle = (payload.tournamentTitle !== undefined && payload.tournamentTitle !== null)
      ? String(payload.tournamentTitle).trim()
      : "";
    const monogram = getTournamentMonogram(rawTitle);

    ctx.fillStyle = theme.accent;
    ctx.font = `700 20px ${fontStack}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (monogram) {
      ctx.fillText(monogram, pad + 26, headerY + 27);
    }

    const titleFit = fitText(ctx, rawTitle, W - pad * 2 - 220, 30, 700, fontStack);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.text;
    ctx.font = `700 ${titleFit.size}px ${fontStack}`;
    ctx.fillText(titleFit.lines[0], pad + 70, headerY + 27, W - pad * 2 - 220);

    ctx.textBaseline = "top";
    ctx.textAlign = "right";
    ctx.fillStyle = theme.accent;
    ctx.font = `700 16px ${fontStack}`;
    ctx.fillText("SLOT LIST", W - pad, headerY + 8);
    ctx.fillStyle = theme.muted;
    ctx.font = `600 15px ${fontStack}`;
    ctx.fillText(`${payload.registeredCount || 0} / 12 TEAMS`, W - pad, headerY + 32);

    // Subtle Header & Footer Dividers for Balanced Framing
    const headerDividerY = headerY + 76;
    const footerDividerY = H - 104;
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad, headerDividerY);
    ctx.lineTo(W - pad, headerDividerY);
    ctx.moveTo(pad, footerDividerY);
    ctx.lineTo(W - pad, footerDividerY);
    ctx.stroke();

    // Compact 2-Column 12-Slot Grid (Slots 01-06 left, 07-12 right)
    const colGap = 24;
    const rowGap = 32;
    const colW = (W - pad * 2 - colGap) / 2;
    const cardH = 106; // ~40% reduction from previous 177px stretched cards
    const gridTotalH = cardH * 6 + rowGap * 5;
    const availableZoneH = footerDividerY - headerDividerY;
    const gridTop = headerDividerY + Math.round((availableZoneH - gridTotalH) / 2);

    const teams = Array.isArray(payload.teams) ? payload.teams : [];
    for (let i = 0; i < 12; i++) {
      const colIdx = i < 6 ? 0 : 1;
      const rowIdx = i < 6 ? i : i - 6;
      const x = pad + colIdx * (colW + colGap);
      const y = gridTop + rowIdx * (cardH + rowGap);

      ctx.fillStyle = theme.surface;
      drawRoundedRect(ctx, x, y, colW, cardH, 12);
      ctx.fill();
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Slot Badge (Preserved 48x48 size & styling, vertically centered)
      const badgeSize = 48;
      const badgeX = x + 16;
      const badgeY = y + (cardH - badgeSize) / 2;
      ctx.fillStyle = theme.elevated;
      drawRoundedRect(ctx, badgeX, badgeY, badgeSize, badgeSize, 8);
      ctx.fill();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.fillStyle = theme.accent;
      ctx.font = `700 20px ${fontStack}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1).padStart(2, "0"), badgeX + badgeSize / 2, badgeY + badgeSize / 2 + 1);

      // Team Name (Vertically centered, scaled + bounded to prevent clipping)
      const rawName = String(teams[i] || "").trim();
      const displayName = rawName || "Open Slot";
      const maxTextW = colW - (16 + badgeSize + 16 + 16);
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = rawName ? theme.text : theme.muted;
      const tFit = fitText(ctx, displayName, maxTextW, 22, rawName ? 600 : 500, fontStack);
      ctx.font = `${rawName ? 600 : 500} ${tFit.size}px ${fontStack}`;
      ctx.fillText(tFit.lines[0], badgeX + badgeSize + 16, y + cardH / 2 + 1, maxTextW);
    }

    // Footer
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.muted;
    ctx.font = `600 14px ${fontStack}`;
    ctx.fillText("JACK SPARROW POINTS MAKER 2.0", W / 2, H - 58);

    return canvas;
  }

  return {
    LUXURY_THEMES,
    ASPECT_RATIOS,
    isLuxuryTheme,
    getTheme,
    getDimensions,
    getTournamentMonogram,
    drawLeaderboardPoster,
    drawSlotListPoster
  };
});
