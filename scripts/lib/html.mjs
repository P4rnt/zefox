/* Personal Life OS — build helpers (pure Node, no dependencies) */
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import androidData from '../../src/data/android.json' with { type: 'json' };

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PUB = resolve(ROOT, 'public');
export const DIST = resolve(ROOT, 'dist');

export const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function readModules() {
  return JSON.parse(readFileSync(resolve(ROOT, 'src/data/modules.json'), 'utf8'));
}

export function write(relPath, content) {
  const p = resolve(DIST, relPath);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
  return p;
}

export function copyPublic() {
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });
  cpSync(PUB, DIST, { recursive: true });
}

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
};
export function inlineIcon(name, size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/* PWA/head block shared by both shells: manifest, icons, iOS meta, theme color.
   Paths are relative so the same build works on /zefox/ (GitHub Pages) and on a root domain (Vercel). */
const PWA_HEAD = `<link rel="manifest" href="manifest.json">
<meta name="theme-color" content="#fdf9f0">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Life OS">
<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png" sizes="180x180">
<link rel="icon" type="image/png" sizes="192x192" href="assets/img/pwa-192.png">
<link rel="icon" type="image/png" sizes="512x512" href="assets/img/pwa-512.png">`;

/* ---------- Step 23: Android app download + design switcher (shared markup) ----------
   The APK is built by .github/workflows/pages.yml and published to gh-pages at
   downloads/personal-life-os-android.apk. android.js (in pwa.js) verifies it with a
   HEAD request and flips the state pill from "building" to "live". The link is a real
   <a download> so it works even before the JS check runs. */
export const ANDROID = androidData;

export const ANDROID_ICON = 'assets/img/android/android-icon-192.png';

export function androidDownloadCard({ compact = false } = {}) {
  return `<div class="and-dl${compact ? ' compact' : ''}" id="and-dl">
    <div class="and-dl-icon"><img src="${ANDROID_ICON}" alt="Personal Life OS Android app icon" width="72" height="72" loading="lazy" decoding="async"></div>
    <div>
      <h3>Personal Life OS for Android <span class="and-dl-state is-building" id="and-dl-state"><i></i>building APK</span></h3>
      <p>Direct APK download — Android ${ANDROID.minAndroid}+ (minSdk ${ANDROID.minSdk}) · version ${ANDROID.versionName} · ${ANDROID.iconRatio} icons at every density. Install it from the browser, no Play Store needed.</p>
      <div class="and-dl-actions">
        <a class="btn primary sm" id="and-dl-btn" href="${ANDROID.apkPath}" download="${ANDROID.apkFile}" type="application/vnd.android.package-archive">Download APK <span aria-hidden="true">↓</span></a>
        <a class="btn sm ghost" href="download.html#android">Install steps</a>
      </div>
      <div class="and-dl-meta">
        <span>File: <code>${ANDROID.apkFile}</code></span>
        <span>Package: <code>${ANDROID.appId}</code></span>
        <span id="and-dl-size">Size: checking…</span>
        <span>Icons: fixed ${ANDROID.iconRatio}</span>
      </div>
    </div>
  </div>`;
}

/* 24×24 line glyphs (same geometry as public/assets/js/icons.js) for the Android bottom nav. */
const AND_IC = {
  sun: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  sparkles: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3l1.6 4.4L17 9l-4.4 1.6L11 15l-1.6-4.4L5 9l4.4-1.6L11 3z"/><path d="M18 14l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1 1-2.6z"/></svg>',
  timer: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>',
  heart: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-8-5.2-8-11a4.6 4.6 0 018-3 4.6 4.6 0 018 3c0 5.8-8 11-8 11z"/></svg>',
  arrow: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
};

export function androidBottomNav({ active = '' } = {}) {
  const items = [
    ['today.html', 'today', 'Today', 'sun'],
    ['quest.html', 'quest', 'Quest', 'sparkles'],
    ['study.html', 'study', 'Study', 'timer'],
    ['community.html', 'community', 'Community', 'heart'],
    ['share.html', 'share', 'Share', 'arrow'],
  ];
  return `<nav class="and-bottomnav" aria-label="Android navigation">
    <div class="and-bottomnav-in">
      ${items.map(([href, key, label, ic]) => `<a class="and-nav-item${active === key ? ' on' : ''}" href="${href}"${active === key ? ' aria-current="page"' : ''} data-and-item="${key}">${AND_IC[ic] || ''}<span>${label}</span></a>`).join('\n      ')}
    </div>
  </nav>
  <div class="design-switch" id="design-switch" role="group" aria-label="Design preview">
    <button type="button" data-design-set="browser">Browser</button>
    <button type="button" data-design-set="android">Android</button>
  </div>`;
}

/** Shared <head>, topbar, shell skeleton for generated pages. */
export function shell({ title, description, page = '', crumbs = '', main, scripts = [], extraHead = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Personal Life OS</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#fdf9f0">
${PWA_HEAD}
<script src="assets/js/design.js"></script>
<link rel="preload" href="assets/fonts/archivo-black-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/css/tokens.css">
<link rel="stylesheet" href="assets/css/main.css">
<link rel="stylesheet" href="assets/css/components.css">
<link rel="stylesheet" href="assets/css/screen.css">
<link rel="stylesheet" href="assets/css/public-android.css">
${extraHead}
</head>
<body data-page="${esc(page)}">
<a class="skip-link" href="#main">Skip to content</a>
<div class="sidebar-scrim" id="sidebar-scrim"></div>
<div class="shell">
  <aside class="sidebar" id="sidebar" aria-label="Primary navigation"></aside>
  <div class="main-col">
    <header class="topbar">
      <button class="menu-toggle" id="menu-toggle" aria-label="Open navigation"></button>
      <nav class="crumbs" aria-label="Breadcrumb">${crumbs}</nav>
      <div class="spacer"></div>
      <label class="search-box">${inlineIcon('search')}<input type="search" id="site-search" placeholder="Search screens…" aria-label="Search screens"></label>
      <a class="btn sm butter" href="gallery.html">${inlineIcon('grid')}Gallery</a>
    </header>
    ${main}
  </div>
</div>
<footer class="site-footer" id="site-footer"></footer>
<script src="assets/js/icons.js"></script>
<script src="assets/js/modules.js"></script>
<script src="assets/js/screens.js"></script>
<script src="assets/js/samples.js"></script>
<script src="assets/js/screen-render.js"></script>
<script src="assets/js/site.js"></script>
${scripts.map((s) => `<script src="${s}"></script>`).join('\n')}
${scripts.includes('assets/js/site-config.js') ? '' : '<script src="assets/js/site-config.js"></script>\n'}<script src="assets/js/pwa.js"></script>\n<script src="assets/js/monitor.js"></script>
${androidBottomNav({ active: '' })}
</body>
</html>`;
}

/** Public marketing shell: top navbar + footer, no sidebar. Used for landing,
 *  auth previews and legal pages so visitors see the public website first. */
export function publicShell({ title, description, page = '', bodyClass = '', main, scripts = [], extraHead = '', active = '' }) {
  const link = (href, label, key) => `<a class="pnav-link ${active === key ? 'is-active' : ''}" href="${href}" ${active === key ? 'aria-current="page"' : ''}>${label}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Personal Life OS</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#fdf9f0">
<meta property="og:title" content="${esc(title)} · Personal Life OS">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
${PWA_HEAD}
<script src="assets/js/design.js"></script>
<link rel="preload" href="assets/fonts/archivo-black-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/css/tokens.css">
<link rel="stylesheet" href="assets/css/main.css">
<link rel="stylesheet" href="assets/css/components.css">
<link rel="stylesheet" href="assets/css/screen.css">
<link rel="stylesheet" href="assets/css/public.css">
<link rel="stylesheet" href="assets/css/quest.css">
<link rel="stylesheet" href="assets/css/quest2.css">
<link rel="stylesheet" href="assets/css/public-android.css">
${extraHead}
</head>
<body class="public ${esc(bodyClass)}" data-page="${esc(page)}">
<a class="skip-link" href="#main">Skip to content</a>
<header class="pnav" id="pnav">
  <div class="pnav-in">
    <a class="brand" href="index.html" aria-label="Personal Life OS home">
      <span class="brand-mark"><img src="assets/img/logo-mark.svg" alt="" width="36" height="36" loading="eager" decoding="async"></span>
      <span class="brand-name">Personal Life OS<em>by Zefox</em></span>
    </a>
    <nav class="pnav-links" id="pnav-links" aria-label="Public navigation">
      ${link('index.html#features', 'Features', 'features')}
      ${link('index.html#modules', 'Modules', 'modules')}
      ${link('index.html#how', 'How it works', 'how')}
      ${link('template.html', 'Design', 'design')}
      ${link('gallery.html', 'Screens', 'screens')}
      ${link('community.html', 'Community', 'community')}
      ${link('share.html', 'Share', 'share')}
      ${link('index.html#faq', 'FAQ', 'faq')}
      <a class="pnav-link pnav-android-m" href="download.html#android">Download Android app</a>
    </nav>
    <div class="pnav-actions">
      <span class="pnav-auth" id="pnav-auth">
        <a class="btn sm butter pnav-android" href="download.html#android" title="Download the Android app (APK)"><img src="assets/img/android/android-icon-192.png" alt="" width="20" height="20" loading="eager" decoding="async">Android app <span aria-hidden="true">↓</span></a>
        <button class="btn sm ghost pnav-install" type="button" data-pwa-install>Install</button>
        <a class="btn sm ghost" href="login.html">Log in</a>
        <a class="btn sm primary" href="signup.html">Start free</a>
      </span>
      <span class="pnav-user" id="pnav-user" hidden>
        <a class="pnav-user-link" href="today.html" title="Your space">
          <span class="pnav-user-av" id="pnav-user-av" aria-hidden="true">OS</span>
          <span class="pnav-user-name" id="pnav-user-name">Today</span>
        </a>
        <a class="btn sm butter pnav-android" href="download.html#android" title="Download the Android app (APK)"><img src="assets/img/android/android-icon-192.png" alt="" width="20" height="20" loading="eager" decoding="async">Android app <span aria-hidden="true">↓</span></a>
        <button class="btn sm ghost pnav-install" type="button" data-pwa-install>Install</button>
        <button class="btn sm ghost pnav-logout" id="pnav-logout" type="button">Log out</button>
      </span>
      <button class="pnav-burger" id="pnav-burger" aria-label="Open menu" aria-expanded="false">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      </button>
    </div>
  </div>
</header>
${main}
<footer class="pfooter">
  <div class="pfooter-in">
    <div class="pfooter-brand">
      <a class="brand" href="index.html" style="border:0;padding:0;margin:0 0 10px">
        <span class="brand-mark"><img src="assets/img/logo-mark.svg" alt="" width="36" height="36" loading="eager" decoding="async"></span>
        <span class="brand-name">Personal Life OS<em>by Zefox</em></span>
      </a>
      <p class="muted" style="font-size:var(--fs-small);max-width:34ch">One calm place for your timetable, attendance, study timer, tasks, habits and budget — installable as a phone app, cloud-synced. Built for Indian students.</p>
      <div class="row" style="margin-top:12px">
        <span class="tag butter">Made in India</span>
        <span class="tag sage">DPDP-ready</span>
        <span class="tag sky">Free beta</span>
      </div>
    </div>
    <div><h4>Product</h4>
      <a href="index.html#features">Features</a>
      <a href="community.html">Study communities</a>
      <a href="share.html">Share the app</a>
      <a href="index.html#modules">What’s inside</a>
      <a href="template.html">Design system</a>
      <a href="gallery.html">Screen previews</a>
      <a href="template.html#approval">Template approval</a>
    </div>
    <div><h4>Account</h4>
      <a href="login.html">Log in</a>
      <a href="signup.html">Create account</a>
      <a href="signup.html#under18">Parental consent (under 18)</a>
      <a href="gallery.html">Screen previews</a>
      <a href="download.html">Download / install app</a>
      <a href="download.html#android">Android APK download</a>
      <a href="app.html">App design space</a>
    </div>
    <div><h4>Legal &amp; Trust</h4>
      <a href="privacy.html">Privacy Policy</a>
      <a href="terms.html">Terms of Service</a>
      <a href="children-privacy.html">Children’s Privacy</a>
      <a href="minors.html">Under-18 Declaration</a>
      <a href="cookies.html">Cookie &amp; Storage</a>
      <a href="grievance.html">Grievance Redressal</a>
      <a href="security.html">Security</a>
      <a href="disclaimer.html">Disclaimer</a>
    </div>
    <div><h4>Company</h4>
      <a href="about.html">About Zefox</a>
      <a href="pricing.html">Pricing</a>
      <a href="faq.html">FAQ</a>
      <a href="sitemap.html">Site map</a>
      <a href="contact.html">Contact</a>
      <a href="data-requests.html">Data requests</a>
    </div>
  </div>
  <div class="pfooter-base">
    <span>© 2026 Personal Life OS · Data Fiduciary: <b>Zefox</b> · Made in India</span>
    <span class="pfooter-legal">
      <a href="privacy.html">Privacy</a> · <a href="terms.html">Terms</a> · <a href="children-privacy.html">Children</a> · <a href="minors.html">Under-18</a> · <a href="grievance.html">Grievance</a> · <a href="sitemap.html">Site map</a>
    </span>
  </div>
</footer>
<script src="assets/js/icons.js"></script>
<script src="assets/js/modules.js"></script>
<script src="assets/js/samples.js"></script>
<script src="assets/js/screen-render.js"></script>
<script src="assets/js/public.js"></script>
${scripts.map((s) => `<script src="${s}"></script>`).join('\n')}
${scripts.includes('assets/js/site-config.js') ? '' : '<script src="assets/js/site-config.js"></script>\n'}<script src="assets/js/pwa.js"></script>\n<script src="assets/js/monitor.js"></script>
${androidBottomNav({ active: active || '' })}
</body>
</html>`;
}
