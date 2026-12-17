/**
 * =========================================================================
 * JACK SPARROW POINTS MAKER 2.0 — LUCIDE SVG ICON HELPER
 * Safe, zero-dependency, XSS-immune Lucide stroke SVG definitions.
 * Standard sizes: 16, 18, 20, 24 (defaults to 18px).
 * =========================================================================
 */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.JSEIcons = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const ALLOWED_SIZES = new Set([16, 18, 20, 24]);

  // Static Lucide-compatible 24x24 stroke geometry definitions (never accepts raw user markup)
  const ICON_PATHS = Object.freeze({
    dashboard: [
      { tag: "rect", attrs: { width: "7", height: "9", x: "3", y: "3", rx: "1" } },
      { tag: "rect", attrs: { width: "7", height: "5", x: "14", y: "3", rx: "1" } },
      { tag: "rect", attrs: { width: "7", height: "9", x: "14", y: "12", rx: "1" } },
      { tag: "rect", attrs: { width: "7", height: "5", x: "3", y: "16", rx: "1" } }
    ],
    tournament: [
      { tag: "polyline", attrs: { points: "14.5 17.5 3 6 3 3 6 3 17.5 14.5" } },
      { tag: "line", attrs: { x1: "13", y1: "19", x2: "19", y2: "13" } },
      { tag: "line", attrs: { x1: "16", y1: "16", x2: "20", y2: "20" } },
      { tag: "line", attrs: { x1: "19", y1: "21", x2: "21", y2: "19" } }
    ],
    teams: [
      { tag: "path", attrs: { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" } },
      { tag: "circle", attrs: { cx: "9", cy: "7", r: "4" } },
      { tag: "path", attrs: { d: "M22 21v-2a4 4 0 0 0-3-3.87" } },
      { tag: "path", attrs: { d: "M16 3.13a4 4 0 0 1 0 7.75" } }
    ],
    players: [
      { tag: "path", attrs: { d: "M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" } },
      { tag: "circle", attrs: { cx: "12", cy: "7", r: "4" } }
    ],
    trophy: [
      { tag: "path", attrs: { d: "M6 9H4.5a2.5 2.5 0 0 1 0-5H6" } },
      { tag: "path", attrs: { d: "M18 9h1.5a2.5 2.5 0 0 0 0-5H18" } },
      { tag: "path", attrs: { d: "M4 22h16" } },
      { tag: "path", attrs: { d: "M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" } },
      { tag: "path", attrs: { d: "M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" } },
      { tag: "path", attrs: { d: "M18 2H6v7a6 6 0 0 0 12 0V2Z" } }
    ],
    "match-input": [
      { tag: "path", attrs: { d: "M12 20h9" } },
      { tag: "path", attrs: { d: "M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" } }
    ],
    "slot-list": [
      { tag: "line", attrs: { x1: "10", y1: "6", x2: "21", y2: "6" } },
      { tag: "line", attrs: { x1: "10", y1: "12", x2: "21", y2: "12" } },
      { tag: "line", attrs: { x1: "10", y1: "18", x2: "21", y2: "18" } },
      { tag: "path", attrs: { d: "M4 6h1v4" } },
      { tag: "path", attrs: { d: "M4 10h2" } },
      { tag: "path", attrs: { d: "M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" } }
    ],
    leaderboard: [
      { tag: "line", attrs: { x1: "18", y1: "20", x2: "18", y2: "10" } },
      { tag: "line", attrs: { x1: "12", y1: "20", x2: "12", y2: "4" } },
      { tag: "line", attrs: { x1: "6", y1: "20", x2: "6", y2: "14" } }
    ],
    matrix: [
      { tag: "rect", attrs: { width: "18", height: "18", x: "3", y: "3", rx: "2" } },
      { tag: "path", attrs: { d: "M3 9h18" } },
      { tag: "path", attrs: { d: "M3 15h18" } },
      { tag: "path", attrs: { d: "M9 3v18" } }
    ],
    settings: [
      { tag: "circle", attrs: { cx: "12", cy: "12", r: "3" } },
      { tag: "path", attrs: { d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" } }
    ],
    admin: [
      { tag: "path", attrs: { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" } },
      { tag: "circle", attrs: { cx: "12", cy: "11", r: "2.5" } }
    ],
    "cloud-sync": [
      { tag: "path", attrs: { d: "M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" } },
      { tag: "path", attrs: { d: "M3 3v5h5" } },
      { tag: "path", attrs: { d: "M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" } },
      { tag: "path", attrs: { d: "M16 16h5v5" } }
    ],
    download: [
      { tag: "path", attrs: { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" } },
      { tag: "polyline", attrs: { points: "7 10 12 15 17 10" } },
      { tag: "line", attrs: { x1: "12", y1: "15", x2: "12", y2: "3" } }
    ],
    upload: [
      { tag: "path", attrs: { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" } },
      { tag: "polyline", attrs: { points: "17 8 12 3 7 8" } },
      { tag: "line", attrs: { x1: "12", y1: "3", x2: "12", y2: "15" } }
    ],
    edit: [
      { tag: "path", attrs: { d: "M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" } }
    ],
    delete: [
      { tag: "path", attrs: { d: "M3 6h18" } },
      { tag: "path", attrs: { d: "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" } },
      { tag: "path", attrs: { d: "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" } },
      { tag: "line", attrs: { x1: "10", y1: "11", x2: "10", y2: "17" } },
      { tag: "line", attrs: { x1: "14", y1: "11", x2: "14", y2: "17" } }
    ],
    reset: [
      { tag: "path", attrs: { d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" } },
      { tag: "path", attrs: { d: "M3 3v5h5" } }
    ],
    logout: [
      { tag: "path", attrs: { d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" } },
      { tag: "polyline", attrs: { points: "16 17 21 12 16 7" } },
      { tag: "line", attrs: { x1: "21", y1: "12", x2: "9", y2: "12" } }
    ],
    menu: [
      { tag: "line", attrs: { x1: "4", y1: "12", x2: "20", y2: "12" } },
      { tag: "line", attrs: { x1: "4", y1: "6", x2: "20", y2: "6" } },
      { tag: "line", attrs: { x1: "4", y1: "18", x2: "20", y2: "18" } }
    ],
    close: [
      { tag: "line", attrs: { x1: "18", y1: "6", x2: "6", y2: "18" } },
      { tag: "line", attrs: { x1: "6", y1: "6", x2: "18", y2: "18" } }
    ],
    "password-visibility": [
      { tag: "path", attrs: { d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" } },
      { tag: "circle", attrs: { cx: "12", cy: "12", r: "3" } }
    ],
    "password-hidden": [
      { tag: "path", attrs: { d: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" } },
      { tag: "path", attrs: { d: "M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" } },
      { tag: "line", attrs: { x1: "1", y1: "1", x2: "23", y2: "23" } }
    ],
    search: [
      { tag: "circle", attrs: { cx: "11", cy: "11", r: "8" } },
      { tag: "line", attrs: { x1: "21", y1: "21", x2: "16.65", y2: "16.65" } }
    ],
    success: [
      { tag: "circle", attrs: { cx: "12", cy: "12", r: "10" } },
      { tag: "path", attrs: { d: "m9 12 2 2 4-4" } }
    ],
    warning: [
      { tag: "path", attrs: { d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" } },
      { tag: "line", attrs: { x1: "12", y1: "9", x2: "12", y2: "13" } },
      { tag: "line", attrs: { x1: "12", y1: "17", x2: "12.01", y2: "17" } }
    ],
    error: [
      { tag: "circle", attrs: { cx: "12", cy: "12", r: "10" } },
      { tag: "line", attrs: { x1: "15", y1: "9", x2: "9", y2: "15" } },
      { tag: "line", attrs: { x1: "9", y1: "9", x2: "15", y2: "15" } }
    ],
    info: [
      { tag: "circle", attrs: { cx: "12", cy: "12", r: "10" } },
      { tag: "line", attrs: { x1: "12", y1: "16", x2: "12", y2: "12" } },
      { tag: "line", attrs: { x1: "12", y1: "8", x2: "12.01", y2: "8" } }
    ],
    lock: [
      { tag: "rect", attrs: { width: "18", height: "11", x: "3", y: "11", rx: "2", ry: "2" } },
      { tag: "path", attrs: { d: "M7 11V7a5 5 0 0 1 10 0v4" } }
    ],
    "arrow-right": [
      { tag: "path", attrs: { d: "M5 12h14" } },
      { tag: "path", attrs: { d: "m12 5 7 7-7 7" } }
    ],
    "chevron-left": [
      { tag: "path", attrs: { d: "m15 18-6-6 6-6" } }
    ],
    "chevron-right": [
      { tag: "path", attrs: { d: "m9 18 6-6-6-6" } }
    ],
    "more-vertical": [
      { tag: "circle", attrs: { cx: "12", cy: "12", r: "1" } },
      { tag: "circle", attrs: { cx: "12", cy: "5", r: "1" } },
      { tag: "circle", attrs: { cx: "12", cy: "19", r: "1" } }
    ],
    "cloud-off": [
      { tag: "path", attrs: { d: "m2 2 20 20" } },
      { tag: "path", attrs: { d: "M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193" } },
      { tag: "path", attrs: { d: "M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07" } }
    ]
  });

  function resolveSize(size) {
    const num = Number(size);
    return ALLOWED_SIZES.has(num) ? num : 18;
  }

  function sanitizeClass(cls) {
    return String(cls || "")
      .replace(/[^a-zA-Z0-9_\-\s]/g, "")
      .trim();
  }

  function createSvg(name, options = {}) {
    if (typeof document === "undefined" || typeof document.createElementNS !== "function") {
      return null;
    }
    const shapes = ICON_PATHS[name];
    if (!shapes) return null;

    const size = resolveSize(options.size);
    const extraClass = sanitizeClass(options.className);
    const ns = "http://www.w3.org/2000/svg";

    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.75");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("class", extraClass ? `jse-lucide-icon ${extraClass}` : "jse-lucide-icon");

    if (options.ariaLabel) {
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", String(options.ariaLabel));
    } else {
      svg.setAttribute("aria-hidden", "true");
    }

    shapes.forEach((shape) => {
      const node = document.createElementNS(ns, shape.tag);
      Object.entries(shape.attrs).forEach(([k, v]) => {
        node.setAttribute(k, String(v));
      });
      svg.appendChild(node);
    });

    return svg;
  }

  function escapeAttr(val) {
    return String(val || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function getMarkup(name, options = {}) {
    const shapes = ICON_PATHS[name];
    if (!shapes) return "";
    const size = resolveSize(options.size);
    const extraClass = sanitizeClass(options.className);
    const cls = extraClass ? `jse-lucide-icon ${extraClass}` : "jse-lucide-icon";
    const ariaAttr = options.ariaLabel
      ? `role="img" aria-label="${escapeAttr(options.ariaLabel)}"`
      : `aria-hidden="true"`;

    const inner = shapes
      .map((shape) => {
        const attrs = Object.entries(shape.attrs)
          .map(([k, v]) => `${k}="${escapeAttr(v)}"`)
          .join(" ");
        return `<${shape.tag} ${attrs}/>`;
      })
      .join("");

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="${cls}" ${ariaAttr}>${inner}</svg>`;
  }

  function renderInto(containerEl, name, options = {}) {
    if (!containerEl) return null;
    const svg = createSvg(name, options);
    if (!svg) return null;
    containerEl.textContent = "";
    containerEl.appendChild(svg);
    return svg;
  }

  return {
    ALLOWED_SIZES: Array.from(ALLOWED_SIZES),
    ICON_NAMES: Object.keys(ICON_PATHS),
    createSvg,
    getMarkup,
    renderInto
  };
});
