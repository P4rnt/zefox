/* Personal Life OS — PWA install helper (Step 14).
   - Registers sw.js (scope = site root; works on /zefox/ and on a root domain).
   - Captures beforeinstallprompt and wires every [data-pwa-install] button.
   - iOS Safari (no beforeinstallprompt): shows a small "Share → Add to Home Screen" sheet.
   - If the app is already installed / running standalone, hides the install buttons.
   - Offline/online banner via a tiny status pill. */
(function () {
  if (!('serviceWorker' in navigator)) return;
  var swUrl = 'sw.js';
  window.addEventListener('load', function () {
    navigator.serviceWorker.register(swUrl, { scope: './' }).catch(function () { /* e.g. file:// or insecure origin */ });
  });

  var deferred = null;
  var installed = false;
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    (window.navigator && window.navigator.standalone === true);

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function toast(msg) {
    var el = $('#pwa-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pwa-toast';
      el.className = 'pwa-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 4200);
  }

  /* iOS: browsers cannot trigger install, so show the manual steps. */
  function showIOSSheet() {
    var old = $('#pwa-ios-sheet');
    if (old) { old.remove(); return; }
    var sheet = document.createElement('div');
    sheet.id = 'pwa-ios-sheet';
    sheet.className = 'pwa-sheet';
    sheet.innerHTML =
      '<div class="pwa-sheet-in" role="dialog" aria-modal="true" aria-labelledby="pwa-sheet-title">' +
        '<button type="button" class="pwa-sheet-x" id="pwa-sheet-x" aria-label="Close">×</button>' +
        '<div class="sticker-burst" style="margin-bottom:10px">iPhone / iPad</div>' +
        '<h3 id="pwa-sheet-title">Install on your Home Screen</h3>' +
        '<ol class="pwa-steps">' +
          '<li>Tap the <b>Share</b> button in Safari’s toolbar <span class="pwa-ico" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M8 8l4-4 4 4"/><path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"/></svg></span></li>' +
          '<li>Scroll down and tap <b>Add to Home Screen</b></li>' +
          '<li>Tap <b>Add</b> — the OS icon appears on your home screen</li>' +
        '</ol>' +
        '<p class="muted" style="font-size:0.82rem;margin:10px 0 0">Works in Safari on iPhone and iPad. In Chrome on Android you get an automatic Install button.</p>' +
        '<div class="row" style="margin-top:14px"><button type="button" class="btn primary sm" id="pwa-sheet-ok">Got it</button></div>' +
      '</div>';
    document.body.appendChild(sheet);
    sheet.addEventListener('click', function (e) { if (e.target === sheet || e.target.id === 'pwa-sheet-x' || e.target.id === 'pwa-sheet-ok') sheet.remove(); });
  }

  function promptInstall() {
    if (installed || standalone) { toast('Personal Life OS is already installed'); return; }
    if (deferred) {
      deferred.prompt();
      deferred.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') { installed = true; syncButtons(); toast('Installed — look for the OS icon on your home screen'); }
        deferred = null;
      }).catch(function () {});
      return;
    }
    if (isIOS()) { showIOSSheet(); return; }
    toast('Open your browser menu and choose “Install app” or “Add to Home screen”');
  }

  function syncButtons() {
    $$('[data-pwa-install]').forEach(function (btn) {
      btn.hidden = installed || standalone;
      btn.addEventListener('click', function (e) { e.preventDefault(); promptInstall(); });
    });
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
  });
  window.addEventListener('appinstalled', function () { installed = true; syncButtons(); toast('Personal Life OS installed'); });

  /* Offline / online pill (only when the connection actually changes). */
  function netPill() {
    var pill = $('#pwa-net');
    if (!pill) {
      pill = document.createElement('div');
      pill.id = 'pwa-net';
      pill.className = 'pwa-net';
      pill.hidden = true;
      pill.setAttribute('role', 'status');
      pill.textContent = 'You are offline — cached pages can open, but saving changes needs internet.';
      document.body.appendChild(pill);
    }
    var update = function () { pill.hidden = navigator.onLine !== false; };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
  }

  function init() { syncButtons(); netPill(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.zefoxInstall = promptInstall;

  /* ---------- Step 23: Android APK download + design switcher ----------
     - #and-dl-state / #and-dl-size: checks downloads/personal-life-os-android.apk with a
       HEAD request so the pill says "live · 8.2 MB" only when the file really exists,
       otherwise it stays "building APK (first CI run)".
     - .design-switch: shown inside the demo/preview when the URL has ?design= or when the
       page is running inside the Android app, so the two designs can be compared. */
  function initAndroid() {
    var card = document.getElementById('and-dl');
    var state = document.getElementById('and-dl-state');
    var size = document.getElementById('and-dl-size');
    var btn = document.getElementById('and-dl-btn');
    var href = (btn && btn.getAttribute('href')) || 'downloads/personal-life-os-android.apk';
    function fmt(bytes) {
      if (!bytes) return '';
      var mb = bytes / (1024 * 1024);
      return mb >= 0.1 ? mb.toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
    }
    if (card || state) {
      fetch(href, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
        if (r.ok) {
          var len = Number(r.headers.get('content-length')) || 0;
          if (state) { state.className = 'and-dl-state is-live'; state.innerHTML = '<i></i>live · ready to install'; }
          if (size) size.textContent = len ? 'Size: ' + fmt(len) : 'Size: ready';
          return null;
        }
        return fetch('downloads/apk-status.json', { cache: 'no-store' }).then(function (sr) {
          return sr.ok ? sr.json() : null;
        }).catch(function () { return null; });
      }).then(function (st) {
        if (!st || st.status !== 'failed') return;
        if (state) { state.className = 'and-dl-state is-failed'; state.innerHTML = '<i></i>build failed · use web app'; }
        if (btn) { btn.setAttribute('aria-disabled', 'true'); btn.classList.add('is-disabled'); btn.addEventListener('click', function (ev) { ev.preventDefault(); }); }
        if (size) {
          size.textContent = 'Unavailable in latest build';
          if (typeof st.run_url === 'string' && /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/actions\/runs\/\d+$/.test(st.run_url)) {
            var a = document.createElement('a');
            a.href = st.run_url; a.target = '_blank'; a.rel = 'noopener noreferrer';
            a.textContent = ' · Build log';
            size.appendChild(a);
          }
        }
      }).catch(function () { /* keep the building state */ });
    }
    var sw = document.getElementById('design-switch');
    var qs = '';
    try { qs = new URLSearchParams(location.search).get('design') || ''; } catch (e) {}
    var api = window.LIFEOS_DESIGN || {};
    var design = api.design || 'browser';
    var source = api.source || 'auto';
    if (sw && (qs || api.native || source === 'manual')) {
      sw.classList.add('show');
    }
    if (sw) {
      sw.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('[data-design-set]') : null;
        if (!b || !window.LIFEOS_DESIGN) return;
        window.LIFEOS_DESIGN.set(b.getAttribute('data-design-set'));
      });
      var activeKey = source === 'auto' ? 'auto' : design;
      Array.prototype.forEach.call(sw.querySelectorAll('[data-design-set]'), function (b) {
        var on = b.getAttribute('data-design-set') === activeKey;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAndroid); else initAndroid();
})();
