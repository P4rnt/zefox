/* Personal Life OS — line icon set (24px, stroke = currentColor) */
(function () {
  const P = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    repeat: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 014-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 01-4 4H4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    book: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z"/><path d="M4 19a2 2 0 012-2h13"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
    cap: '<path d="M2 9l10-5 10 5-10 5L2 9z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/>',
    clipboard: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2h6v2M9 11h6M9 15h6"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    pin: '<path d="M12 22s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
    heart: '<path d="M12 21s-8-5.2-8-11a4.6 4.6 0 018-3 4.6 4.6 0 018 3c0 5.8-8 11-8 11z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
    folder: '<path d="M3 7a2 2 0 012-2h4l2 3h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/>',
    note: '<path d="M5 3h11l3 3v15H5V3z"/><path d="M16 3v4h3M8 11h8M8 15h5"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/>',
    spark: '<path d="M12 2l2.2 6.3L21 10l-6.8 1.7L12 18l-2.2-6.3L3 10l6.8-1.7L12 2z"/>',
    sparkles: '<path d="M11 3l1.6 4.4L17 9l-4.4 1.6L11 15l-1.6-4.4L5 9l4.4-1.6L11 3z"/><path d="M18 14l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1 1-2.6z"/>',
    bell: '<path d="M6 17V11a6 6 0 1112 0v6l2 2H4l2-2z"/><path d="M10 21h4"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    sync: '<path d="M20 11a8 8 0 00-14.9-3M4 4v4h4M4 13a8 8 0 0014.9 3M20 20v-4h-4"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
    palette: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16" cy="10" r="1"/><circle cx="14" cy="15" r="1"/>',
  };
  /* ---------- Step 23: fixed Android icon ratio ----------
     Every icon, on both designs, is drawn inside ONE square viewBox (24×24, 1:1) and
     rendered at an explicit square size — never stretched, squashed or cropped.
     `LIFEOS_ICON_RATIO` is the documented contract (and what the download page cites):
       - viewBox: 0 0 24 24   (1:1)
       - render:  width === height, default 20px
       - Android adaptive foreground: 108dp plate, 66dp safe circle, fox mark 52dp
       - legacy launcher: 48dp square / 48dp round; maskable: 512px, 80% safe zone
     `icon(name, size)` emits the line glyph; `icon('app', 48, 'android')` emits the
     butter fox plate used for the Android home-screen icon (the same art as the APK). */
  window.LIFEOS_ICON_RATIO = {
    viewBox: [24, 24],
    ratio: '1:1',
    android: {
      adaptivePlateDp: 108,
      safeCircleDp: 66,
      markDp: 52,
      legacyLauncherDp: 48,
      legacyRoundDp: 48,
      maskablePx: 512,
      maskableSafeZonePct: 80,
      buckets: { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 },
    },
  };

  /* The fox plate (same geometry as public/assets/img/logo-mark.svg, 64×64 → 1:1). */
  const FOX_PLATE =
    '<rect x="4" y="4" width="56" height="56" rx="16" fill="#fbe9a6" stroke="#141414" stroke-width="4"/>' +
    '<path d="M15 31 L12.5 9 L30 20.5 Z" fill="#f39284" stroke="#141414" stroke-width="3.4" stroke-linejoin="round"/>' +
    '<path d="M49 31 L51.5 9 L34 20.5 Z" fill="#f39284" stroke="#141414" stroke-width="3.4" stroke-linejoin="round"/>' +
    '<path d="M13.6 13.6 L19.6 19.4 L14.8 22.6 Z" fill="#141414"/>' +
    '<path d="M50.4 13.6 L44.4 19.4 L49.2 22.6 Z" fill="#141414"/>' +
    '<path d="M11.6 30.5 Q16.5 23.5 32 23.5 Q47.5 23.5 52.4 30.5 L49.4 36.6 L51.4 39.6 Q44.5 48.6 32 56 Q19.5 48.6 12.6 39.6 L14.6 36.6 Z" fill="#fdf9f0" stroke="#141414" stroke-width="3.4" stroke-linejoin="round"/>' +
    '<path d="M21.4 34.6 q3.2 -3.2 6.4 0" fill="none" stroke="#141414" stroke-width="3.1" stroke-linecap="round"/>' +
    '<path d="M36.2 34.6 q3.2 -3.2 6.4 0" fill="none" stroke="#141414" stroke-width="3.1" stroke-linecap="round"/>' +
    '<path d="M28.7 43.2 q3.3 2.3 6.6 0 q-1.4 3.7 -3.3 5.2 q-1.9 -1.5 -3.3 -5.2 Z" fill="#141414"/>';

  window.icon = function (name, size, variant) {
    const s = size || 20;
    if (name === 'app' || name === 'android') {
      /* App-icon mark on a fixed 1:1 square. variant: 'plate' (default) | 'mark' (no plate) */
      const inner = variant === 'mark' ? FOX_PLATE.replace(/^<rect[^>]*\/>/, '') : FOX_PLATE;
      return '<svg class="ico ico-app" width="' + s + '" height="' + s + '" viewBox="0 0 64 64" fill="none" aria-hidden="true">' + inner + '</svg>';
    }
    const d = P[name] || P.spark;
    return '<svg class="ico" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  };
})();
