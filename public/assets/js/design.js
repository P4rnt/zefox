/* Personal Life OS — Automatic device-aware layout switch (Android/mobile vs Desktop/laptop).
   Loaded synchronously in <head> of every page so the right layout activates before first paint
   with zero user setup.

   Priority order:
     1. URL ?design=android | ?design=browser | ?design=auto  (auto clears saved override)
     2. Native Android WebView (Capacitor APK: window.androidBridge / Capacitor.getPlatform)
     3. Explicit manual override saved in localStorage ('zefox_design_v1')
     4. Automatic detection (OS + viewport):
        • Android phone / Android tablet (≤1100px)  → android
        • Installed Android standalone PWA          → android
        • Phone / mobile UA (≤900px, incl. iPhone)  → android
        • Narrow viewport (≤768px)                  → android
        • Laptop / desktop / iPad >768px            → browser (tablet 769–1100, desktop >1100)

   Sets on <html>:
     • data-design="android|browser" (+ class design-android / design-browser / android-native)
     • data-device="android|android-tablet|ios|ipad|mobile|tablet|desktop"
     • data-viewport="phone|tablet|desktop"  (≤768 / 769–1100 / >1100)
     • data-design-source="native|manual|auto"
   In auto mode, resizing the window live-updates the layout without reloading. */
(function () {
  var d = document.documentElement;
  var STORAGE_KEY = 'zefox_design_v1';
  var forced = '';
  try { forced = (new URLSearchParams(location.search).get('design') || '').toLowerCase(); } catch (e) {}
  if (forced === 'android' || forced === 'browser') {
    try { localStorage.setItem(STORAGE_KEY, forced); } catch (e) {}
  } else if (forced === 'auto') {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  }

  function nativeAndroid() {
    if (window.androidBridge) return true;
    try {
      if (window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'android') return true;
    } catch (e) {}
    return false;
  }

  function savedOverride() {
    try {
      var s = localStorage.getItem(STORAGE_KEY);
      return (s === 'android' || s === 'browser') ? s : '';
    } catch (e) { return ''; }
  }

  function width() {
    return window.innerWidth || d.clientWidth || 1024;
  }

  function detect() {
    var ua = navigator.userAgent || '';
    var uad = navigator.userAgentData || null;
    var w = width();
    var isAndroid = /android/i.test(ua) || !!(uad && /android/i.test(uad.platform || ''));
    var isIOS = /iphone|ipod|ipad/i.test(ua) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
    var isMobileUa = !!(uad && uad.mobile === true) || /iphone|ipod|android.*mobile|windows phone|blackberry|bb10|\bmobile\b/i.test(ua);
    var isTabletUa = /ipad|android(?!.*mobile)|tablet/i.test(ua) || (isIOS && !/iphone|ipod/i.test(ua));
    var standalone = !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true);

    var device = 'desktop';
    if (isAndroid) device = (isTabletUa && !isMobileUa && w > 768) ? 'android-tablet' : 'android';
    else if (isIOS) device = isTabletUa ? 'ipad' : 'ios';
    else if (isMobileUa) device = 'mobile';
    else if (isTabletUa) device = 'tablet';

    var viewport = w <= 768 ? 'phone' : (w <= 1100 ? 'tablet' : 'desktop');

    var auto = 'browser';
    if (standalone && isAndroid) auto = 'android';
    else if (device === 'android' && w <= 1024) auto = 'android';
    else if (device === 'android-tablet' && w <= 1100) auto = 'android';
    else if (isMobileUa && w <= 900) auto = 'android';
    else if (w <= 768) auto = 'android';

    return { device: device, viewport: viewport, auto: auto, w: w };
  }

  var isNative = nativeAndroid();

  function pick() {
    if (forced === 'android' || forced === 'browser') return { design: forced, source: 'manual' };
    if (isNative) return { design: 'android', source: 'native' };
    var saved = savedOverride();
    if (saved) return { design: saved, source: 'manual' };
    return { design: detect().auto, source: 'auto' };
  }

  function syncAssets(design) {
    var head = document.head || d;
    var css = document.getElementById('lifeos-android-css');
    if (design === 'android') {
      if (!css) {
        css = document.createElement('link');
        css.rel = 'stylesheet';
        css.id = 'lifeos-android-css';
        css.href = 'assets/css/android.css';
        head.appendChild(css);
      } else {
        css.disabled = false;
      }
      var ico = head.querySelector('link[rel="icon"][sizes="192x192"]');
      if (!ico) {
        ico = document.createElement('link');
        ico.rel = 'icon';
        ico.type = 'image/png';
        ico.sizes = '192x192';
        head.appendChild(ico);
      }
      ico.href = 'assets/img/android/android-icon-192.png';
      ico.setAttribute('data-design-icon', 'android');
    } else {
      if (css) css.disabled = true;
      var ico2 = head.querySelector('link[rel="icon"][sizes="192x192"][data-design-icon="android"]');
      if (ico2) {
        ico2.href = 'assets/img/pwa-192.png';
        ico2.removeAttribute('data-design-icon');
      }
    }
  }

  var current = pick();
  var info = detect();
  var design = current.design;
  var source = current.source;
  var closeAllMenus = null;

  function apply() {
    info = detect();
    current = pick();
    design = current.design;
    source = current.source;
    d.setAttribute('data-design', design);
    d.setAttribute('data-device', info.device);
    d.setAttribute('data-viewport', info.viewport);
    d.setAttribute('data-design-source', source);
    d.classList.toggle('design-android', design === 'android');
    d.classList.toggle('design-browser', design === 'browser');
    if (isNative) d.classList.add('android-native');
    syncAssets(design);
    if (window.LIFEOS_DESIGN) {
      window.LIFEOS_DESIGN.design = design;
      window.LIFEOS_DESIGN.device = info.device;
      window.LIFEOS_DESIGN.viewport = info.viewport;
      window.LIFEOS_DESIGN.source = source;
    }
    var sw = document.getElementById('design-switch');
    if (sw) {
      var activeKey = source === 'auto' ? 'auto' : design;
      Array.prototype.forEach.call(sw.querySelectorAll('[data-design-set]'), function (b) {
        var on = b.getAttribute('data-design-set') === activeKey;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    }
  }

  apply();

  /* Live resize / orientation handling (re-evaluates data-viewport always, and
     switches design automatically when in auto mode). */
  var resizeTimer = null;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var prevDesign = design;
      var prevVp = info.viewport;
      apply();
      if ((prevDesign !== design || (prevVp !== info.viewport && info.viewport === 'desktop')) && typeof closeAllMenus === 'function') {
        closeAllMenus();
      }
    }, 100);
  }
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onResize, { passive: true });

  /* ---------- Signed-in app shell navigation:
     • Android mode: bottom-sheet "All pages" menu (opened by bottom-nav Menu or top-bar Menu).
       Clones are rebuilt on open, ALL duplicate IDs are stripped into data-orig-id, and clicks
       on cloned buttons delegate to the real button inside .app-side (so #today-logout and
       #side-feedback always fire their real listeners, and #side-admin stays unique & synced).
     • Browser mode (≤900px tablet/phone): top-bar Menu opens .app-side itself as a slide-over
       drawer backed by #app-side-scrim, replacing the old stacked 23-chip wall. ---------- */
  function stripIds(node) {
    if (node.nodeType !== 1) return;
    if (node.id) {
      node.setAttribute('data-orig-id', node.id);
      node.removeAttribute('id');
    }
    var kids = node.querySelectorAll('[id]');
    for (var i = 0; i < kids.length; i++) {
      kids[i].setAttribute('data-orig-id', kids[i].id);
      kids[i].removeAttribute('id');
    }
  }

  function hideEmptyGroups(navEl) {
    var kids = navEl.children;
    for (var i = 0; i < kids.length; i++) {
      if (!kids[i].classList.contains('nav-group')) continue;
      var hasVisible = false;
      for (var j = i + 1; j < kids.length && !kids[j].classList.contains('nav-group'); j++) {
        if (!kids[j].hidden) { hasVisible = true; break; }
      }
      kids[i].hidden = !hasVisible;
    }
  }

  function initAppMenus() {
    var wrap = document.querySelector('.app-wrap');
    var side = wrap && wrap.querySelector('.app-side');
    if (!wrap || !side) return;
    var nav = side.querySelector('.app-nav');
    var foot = side.querySelector('.app-side-foot');
    var userCard = side.querySelector('.app-side-user');
    if (!nav) return;

    /* Sync app-bar avatar initials whenever #app-avatar updates */
    var sideAv = document.getElementById('app-avatar');
    var barAv = document.getElementById('and-appbar-av');
    function syncAvatar() {
      if (sideAv && barAv) barAv.textContent = (sideAv.textContent || 'OS').trim() || 'OS';
    }
    syncAvatar();
    if (sideAv && barAv && typeof MutationObserver !== 'undefined') {
      new MutationObserver(syncAvatar).observe(sideAv, { childList: true, characterData: true, subtree: true });
    }

    /* Build Android bottom sheet lazily on first open (or once here hidden) */
    var sheet = document.createElement('div');
    sheet.className = 'and-sheet';
    sheet.id = 'and-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', 'All pages');
    sheet.hidden = true;
    sheet.innerHTML =
      '<div class="and-sheet-in">' +
        '<div class="and-sheet-handle" aria-hidden="true"><span></span></div>' +
        '<div class="and-sheet-head"><b>All pages</b><button type="button" class="and-sheet-x" aria-label="Close menu">×</button></div>' +
        '<div class="and-sheet-body" id="and-sheet-body"></div>' +
      '</div>';
    document.body.appendChild(sheet);

    var sheetIn = sheet.querySelector('.and-sheet-in');
    var sheetBody = sheet.querySelector('#and-sheet-body');
    var sheetClose = sheet.querySelector('.and-sheet-x');
    var menuBtn = document.getElementById('and-menu-btn');
    var barMenuBtn = document.getElementById('and-appbar-menu');
    var scrim = document.getElementById('app-side-scrim');
    var lastTrigger = null;
    var prevOverflow = '';

    /* Add a close button inside .app-side for browser-mode slide-over drawer (hidden on desktop) */
    var drawerClose = side.querySelector('.app-side-close');
    if (!drawerClose) {
      drawerClose = document.createElement('button');
      drawerClose.type = 'button';
      drawerClose.className = 'app-side-close';
      drawerClose.setAttribute('aria-label', 'Close navigation');
      drawerClose.textContent = '×';
      side.insertBefore(drawerClose, side.firstChild);
    }

    function lockScroll(on) {
      if (on) {
        prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = prevOverflow;
      }
    }

    function syncSheet() {
      sheetBody.innerHTML = '';
      if (userCard) {
        var uc = userCard.cloneNode(true);
        stripIds(uc);
        sheetBody.appendChild(uc);
      }
      var nc = nav.cloneNode(true);
      stripIds(nc);
      hideEmptyGroups(nc);
      sheetBody.appendChild(nc);
      if (foot) {
        var fc = foot.cloneNode(true);
        stripIds(fc);
        sheetBody.appendChild(fc);
      }
    }

    function setExpanded(on) {
      if (menuBtn) menuBtn.setAttribute('aria-expanded', String(on));
      if (barMenuBtn) barMenuBtn.setAttribute('aria-expanded', String(on));
    }

    function openSheet(trigger) {
      closeDrawer(false);
      syncSheet();
      lastTrigger = trigger || lastTrigger;
      sheet.hidden = false;
      setExpanded(true);
      lockScroll(true);
      sheetIn.scrollTop = 0;
      if (sheetClose) sheetClose.focus();
    }

    function closeSheet(restoreFocus) {
      if (sheet.hidden) return;
      sheet.hidden = true;
      setExpanded(false);
      lockScroll(false);
      if (restoreFocus !== false && lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    }

    function openDrawer(trigger) {
      closeSheet(false);
      lastTrigger = trigger || lastTrigger;
      side.classList.add('is-open');
      if (scrim) scrim.hidden = false;
      setExpanded(true);
      lockScroll(true);
      drawerClose.focus();
    }

    function closeDrawer(restoreFocus) {
      if (!side.classList.contains('is-open')) return;
      side.classList.remove('is-open');
      if (scrim) scrim.hidden = true;
      setExpanded(false);
      lockScroll(false);
      if (restoreFocus !== false && lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    }

    closeAllMenus = function () {
      closeSheet(false);
      closeDrawer(false);
    };

    if (menuBtn) menuBtn.addEventListener('click', function () { openSheet(menuBtn); });
    if (barMenuBtn) {
      barMenuBtn.addEventListener('click', function () {
        if (design === 'android') openSheet(barMenuBtn);
        else openDrawer(barMenuBtn);
      });
    }
    sheetClose.addEventListener('click', function () { closeSheet(true); });
    sheet.addEventListener('click', function (e) {
      if (e.target === sheet) { closeSheet(true); return; }
      var btn = e.target.closest('button[data-orig-id]');
      if (btn) {
        var orig = document.getElementById(btn.getAttribute('data-orig-id'));
        closeSheet(false);
        if (orig) orig.click();
        return;
      }
      var link = e.target.closest('a[href]');
      if (link) closeSheet(false);
    });

    /* Swipe down on sheet handle/header to dismiss */
    var startY = 0;
    var tracking = false;
    sheetIn.addEventListener('touchstart', function (e) {
      if (sheetIn.scrollTop <= 0 && e.touches && e.touches.length === 1) {
        startY = e.touches[0].clientY;
        tracking = true;
      }
    }, { passive: true });
    sheetIn.addEventListener('touchend', function (e) {
      if (!tracking) return;
      tracking = false;
      var endY = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0].clientY : startY;
      if (endY - startY > 72) closeSheet(true);
    }, { passive: true });

    drawerClose.addEventListener('click', function () { closeDrawer(true); });
    if (scrim) scrim.addEventListener('click', function () { closeDrawer(true); });
    side.addEventListener('click', function (e) {
      if (side.classList.contains('is-open') && e.target.closest('a[href], button:not(.app-side-close)')) {
        closeDrawer(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!sheet.hidden) closeSheet(true);
      else if (side.classList.contains('is-open')) closeDrawer(true);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAppMenus, { once: true });
  else initAppMenus();

  window.LIFEOS_DESIGN = {
    design: design,
    device: info.device,
    viewport: info.viewport,
    source: source,
    native: isNative,
    detect: detect,
    pick: function () { return pick().design; },
    set: function (next) {
      var mode = (next === 'android' || next === 'browser') ? next : 'auto';
      try {
        if (mode === 'auto') localStorage.removeItem(STORAGE_KEY);
        else localStorage.setItem(STORAGE_KEY, mode);
      } catch (e) {}
      var url = new URL(location.href);
      if (mode === 'auto') url.searchParams.delete('design');
      else url.searchParams.set('design', mode);
      location.href = url.toString();
    },
  };
})();
