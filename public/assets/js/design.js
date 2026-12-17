/* Personal Life OS — Step 23: design switch (browser design vs Android design).
   Loaded in <head> of every page so the right design is chosen before first paint.

   Two separate designs live in this repo:
     • browser design  → assets/css/public.css (+ quest/community/screen) — the website
     • Android design  → assets/css/android.css — applied when the page runs inside the
                         Capacitor Android app (window.androidBridge / Capacitor platform),
                         or when a visitor previews it with ?design=android on the web.

   How it decides:
     1. Native Android WebView: window.androidBridge exists (Capacitor injects it before
        any page script) or window.Capacitor.getPlatform() === 'android'   → android
     2. URL ?design=android | ?design=browser (any page, any device)            → that design
     3. localStorage zefox_design_v1 ('android' | 'browser') — set by the design switcher
     4. Installed PWA on an Android phone (standalone display + Android UA)     → android
     5. otherwise                                                              → browser

   Sets <html data-design="android|browser"> + class "design-android" (and
   "android-native" when inside the real app), then appends the Android stylesheet
   only for the Android design — the browser design never pays for it. */
(function () {
  var d = document.documentElement;
  var qs = {};
  try { qs = new URLSearchParams(location.search); } catch (e) {}
  var forced = qs.get('design');
  if (forced === 'android' || forced === 'browser') {
    try { localStorage.setItem('zefox_design_v1', forced); } catch (e) {}
  }

  function nativeAndroid() {
    if (window.androidBridge) return true;
    try {
      if (window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'android') return true;
      if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() && window.Capacitor.getPlatform() === 'android') return true;
    } catch (e) {}
    return false;
  }
  function androidPwa() {
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    return !!(standalone && /android/i.test(navigator.userAgent || ''));
  }
  function pick() {
    if (forced === 'android') return 'android';
    if (forced === 'browser') return 'browser';
    if (nativeAndroid()) return 'android';
    var saved = null;
    try { saved = localStorage.getItem('zefox_design_v1'); } catch (e) {}
    if (saved === 'android' || saved === 'browser') return saved;
    if (androidPwa()) return 'android';
    return 'browser';
  }

  var design = pick();
  var isNative = nativeAndroid();
  d.setAttribute('data-design', design);
  if (design === 'android') d.classList.add('design-android');
  if (isNative) d.classList.add('android-native');
  d.classList.toggle('design-browser', design === 'browser');

  /* Android design stylesheet — only for the Android design. */
  if (design === 'android') {
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.id = 'lifeos-android-css';
    css.href = 'assets/css/android.css';
    (document.head || d).appendChild(css);
    /* Android design icons come from the fixed-ratio Android set (assets/img/android/).
       Swap the existing 192px icon link so there is one favicon, not two. */
    var head = document.head || d;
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
  }

  /* ---------- Android design: bottom-sheet app menu (replaces the hidden sidebar) ----------
     The signed-in shell (.app-wrap) renders its nav in .app-side. On Android that sidebar is
     hidden and the bottom nav is only 5 items, so a "Menu" entry opens the full nav list
     as a bottom sheet: every page, the account links, and Log out. */
  function buildAndroidMenu() {
    if (design !== 'android') return;
    if (!document.querySelector('.app-wrap')) return;
    var side = document.querySelector('.app-side');
    if (!side) return;
    var nav = side.querySelector('.app-nav');
    var foot = side.querySelector('.app-side-foot');
    if (!nav) return;
    var sheet = document.createElement('div');
    sheet.className = 'and-sheet';
    sheet.id = 'and-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', 'All pages');
    sheet.hidden = true;
    var inner = document.createElement('div');
    inner.className = 'and-sheet-in';
    var head = document.createElement('div');
    head.className = 'and-sheet-head';
    var title = document.createElement('b');
    title.textContent = 'All pages';
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'and-sheet-x';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '×';
    head.appendChild(title);
    head.appendChild(close);
    inner.appendChild(head);
    inner.appendChild(nav.cloneNode(true));
    if (foot) {
      var f = foot.cloneNode(true);
      inner.appendChild(f);
    }
    sheet.appendChild(inner);
    document.body.appendChild(sheet);

    function open() { sheet.hidden = false; }
    function shut() { sheet.hidden = true; }
    close.addEventListener('click', shut);
    sheet.addEventListener('click', function (e) { if (e.target === sheet) shut(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) shut(); });

    /* The bottom nav is built in the HTML; add the Menu button as its 6th item. */
    var grid = document.querySelector('.and-bottomnav-in');
    if (grid) {
      grid.classList.add('has-menu');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'and-nav-item';
      btn.id = 'and-menu-btn';
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span>Menu</span>';
      btn.addEventListener('click', open);
      grid.appendChild(btn);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildAndroidMenu); else buildAndroidMenu();

  window.LIFEOS_DESIGN = {
    design: design,
    native: isNative,
    pick: pick,
    set: function (next) {
      try { localStorage.setItem('zefox_design_v1', next === 'android' ? 'android' : 'browser'); } catch (e) {}
      var url = new URL(location.href);
      url.searchParams.set('design', next === 'android' ? 'android' : 'browser');
      location.href = url.toString();
    },
  };
})();
