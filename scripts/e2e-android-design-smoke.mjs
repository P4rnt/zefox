/* E2E smoke for Step 23 — two designs + Android download (LOCAL, no Supabase/Firebase).
   Runs the local preview server, opens Chromium and checks:
     - browser design by default; ?design=android switches to the Android design
     - the Android design loads android.css, swaps the favicon, shows bottom nav,
       and the signed-in shell shows the bottom-sheet menu instead of the sidebar
     - the Android download card exists on the landing + download page with a real
       <a download> pointing at downloads/personal-life-os-android.apk
     - every Android icon file is 1:1 (PNG header) and the fixed-ratio contract exists
     - the APK "live/building" HEAD check works when a stub APK is present in dist
     - no page errors on any page in either design
   Run: node scripts/e2e-android-design-smoke.mjs  (playwright-core + chromium) */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const CHROMIUM = process.env.CHROMIUM_PATH || '/tmp/chromium';
if (!existsSync(join(DIST, 'download.html'))) { console.error('dist/ missing — run npm run build first'); process.exit(1); }

const PORT = 4900 + Math.floor(Math.random() * 400);
const TMP = mkdtempSync(join(tmpdir(), 'zefox-android-'));
const BASE = `http://127.0.0.1:${PORT}`;
const server = spawn(process.execPath, ['scripts/dev.mjs'], {
  cwd: ROOT, env: { ...process.env, PORT: String(PORT), COMMUNITY_STATE_PATH: join(TMP, 'community.json') }, stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
server.stdout.on('data', (d) => { log += d; });
server.stderr.on('data', (d) => { log += d; });
async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(BASE + '/api/community/ping')).ok) return true; } catch (e) {}
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok }); console.log((ok ? '  ok  ' : 'FAIL  ') + name + (detail ? ' — ' + detail : '')); };

if (!(await waitForServer())) { console.error('dev server did not start:\n' + log); server.kill(); process.exit(1); }

const { chromium } = await import('playwright-core');
const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const pageErrors = [];

async function open(path, viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(path + ': ' + ((e && e.message) || e)));
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    return route.abort();
  });
  await page.goto(BASE + '/' + path, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  return { ctx, page };
}

/* ---------- 1. browser design is the default ---------- */
{
  const { ctx, page } = await open('index.html');
  const d = await page.evaluate(() => document.documentElement.getAttribute('data-design'));
  check('default design on the web is the browser design', d === 'browser', d);
  const hasAndroidCss = await page.evaluate(() => !!document.getElementById('lifeos-android-css'));
  check('browser design does not load android.css', !hasAndroidCss);
  const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  check('browser landing has no horizontal overflow', noOverflow);
  const apkLinks = await page.evaluate(() => document.querySelectorAll('a[href="download.html#android"]').length);
  check('browser landing links to the Android download', apkLinks >= 2, apkLinks + ' links');
  const dl = await page.evaluate(() => {
    const a = document.querySelector('#and-dl-btn');
    return a ? { href: a.getAttribute('href'), download: a.getAttribute('download') } : null;
  });
  check('download card has a real <a download> to the APK', dl && dl.href === 'downloads/personal-life-os-android.apk' && dl.download === 'personal-life-os-android.apk', JSON.stringify(dl));
  await ctx.close();
}

/* ---------- 1b. Capacitor config: no server.appStartPath / server.url (breaks the APK) ---------- */
{
  const cfg = JSON.parse(readFileSync(join(ROOT, 'capacitor.config.json'), 'utf8'));
  const baked = JSON.parse(readFileSync(join(ROOT, 'android/app/src/main/assets/capacitor.config.json'), 'utf8'));
  check('capacitor.config.json has no server.appStartPath (Capacitor 7 appends it without a slash)', !(cfg.server && cfg.server.appStartPath), JSON.stringify(cfg.server || {}));
  check('capacitor.config.json has no server.url (APK must load the bundled dist/)', !(cfg.server && cfg.server.url));
  check('baked android/app/src/main/assets/capacitor.config.json matches (no appStartPath)', !(baked.server && baked.server.appStartPath));
  check('baked android/assets/public/index.html is the built site', existsSync(join(ROOT, 'android/app/src/main/assets/public/index.html')));
  const site = readFileSync(join(DIST, 'assets/js/site-config.js'), 'utf8');
  check('siteConfig sends localhost/app links to the public site', /hostname === 'localhost'/.test(site) && /p4rnt\.github\.io\/zefox\//.test(site));
}

/* ---------- 2. ?design=android switches to the Android design ---------- */
{
  const { ctx, page } = await open('index.html?design=android', { width: 390, height: 844 });
  const info = await page.evaluate(() => ({
    d: document.documentElement.getAttribute('data-design'),
    css: !!document.getElementById('lifeos-android-css'),
    icon: (document.querySelector('link[rel="icon"][sizes="192x192"]') || {}).href || '',
    bottom: getComputedStyle(document.querySelector('.and-bottomnav')).display,
    navItems: [...document.querySelectorAll('.and-nav-item')].map((a) => a.textContent.trim()),
    bg: getComputedStyle(document.body).backgroundImage,
  }));
  check('?design=android switches data-design to android', info.d === 'android', info.d);
  check('Android design loads android.css', info.css);
  check('Android design swaps to the 192px Android icon', /android-icon-192\.png$/.test(info.icon), info.icon.split('/').pop());
  check('Android design shows the bottom navigation bar', info.bottom === 'block', info.bottom);
  check('bottom nav has 5 entries (Today, Quest, Study, Community, Share)', info.navItems.length === 5 && /Today/.test(info.navItems[0]) && /Community/.test(info.navItems[3]), info.navItems.join(' · '));
  check('Android design flattens the paper grid background', /none/.test(info.bg), info.bg.slice(0, 30));
  const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  check('Android landing has no horizontal overflow at 390px', noOverflow);
  await ctx.close();
}

/* ---------- 3. download page (browser design) shows the APK card + ratio info ---------- */
{
  const { ctx, page } = await open('download.html?design=browser');
  const info = await page.evaluate(() => ({
    state: (document.getElementById('and-dl-state') || {}).textContent || '',
    icons: [...document.querySelectorAll('.and-iconrow img')].map((i) => ({ w: i.naturalWidth, h: i.naturalHeight, src: i.getAttribute('src') })),
    anchor: !!document.querySelector('#android'),
    sha: !!document.querySelector('a[href="downloads/personal-life-os-android.apk.sha256"]'),
  }));
  check('download page has the #android section', info.anchor);
  check('APK card starts in the building state (no APK in local dist yet)', /building/i.test(info.state), info.state.trim());
  check('fixed-ratio icon row renders 4 square icons', info.icons.length === 4 && info.icons.every((i) => i.w === i.h && i.w > 0), JSON.stringify(info.icons.map((i) => i.w + 'x' + i.h)));
  check('download page links the APK checksum file', info.sha);
  await ctx.close();
}

/* ---------- 4. Android icon files are all 1:1 ---------- */
{
  const files = [
    'assets/img/android/android-mark-1024.png', 'assets/img/android/android-mark-512.png',
    'assets/img/android/android-icon-192.png', 'assets/img/android/android-maskable-512.png', 'assets/img/android/android-maskable-192.png',
  ];
  const sizes = files.map((f) => { const b = readFileSync(join(DIST, f)); return { f, w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; });
  check('web-side Android icons are all square (1:1)', sizes.every((s) => s.w === s.h), sizes.map((s) => s.w + 'x' + s.h).join(','));
  const resDir = join(ROOT, 'android/app/src/main/res');
  const buckets = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  const ok = Object.entries(buckets).every(([b, px]) => {
    const f = join(resDir, `mipmap-${b}/ic_launcher.png`);
    if (!existsSync(f)) return false;
    const buf = readFileSync(f);
    return buf.readUInt32BE(16) === px && buf.readUInt32BE(20) === px;
  });
  check('native mipmap launcher icons match every density (48→192, 1:1)', ok);
}

/* ---------- 5. design switcher + HEAD check when an APK exists ---------- */
{
  const dlDir = join(DIST, 'downloads');
  const stub = join(dlDir, 'personal-life-os-android.apk');
  const hadDir = existsSync(dlDir);
  const hadFile = existsSync(stub);
  if (!hadFile) { mkdirSync(dlDir, { recursive: true }); writeFileSync(stub, Buffer.alloc(4096 * 512, 7)); }
  const { ctx, page } = await open('download.html?design=browser');
  await page.waitForTimeout(500);
  const info = await page.evaluate(() => ({
    state: (document.getElementById('and-dl-state') || {}).className + '|' + (document.getElementById('and-dl-state') || {}).textContent,
    size: (document.getElementById('and-dl-size') || {}).textContent || '',
    sw: (document.getElementById('design-switch') || {}).className || '',
  }));
  check('APK pill turns live when the APK file exists', /is-live/.test(info.state) && /live/.test(info.state), info.state.trim());
  check('APK size is read from the file headers', /Size: 2\.0 MB|Size: \d/.test(info.size), info.size);
  check('design switcher is visible when ?design= is present', /show/.test(info.sw), info.sw);
  await ctx.close();
  if (!hadFile) { rmSync(stub, { force: true }); if (!hadDir) rmSync(dlDir, { recursive: true, force: true }); }
}

/* ---------- 6. signed-in shell on Android: sidebar hidden, bottom sheet menu ---------- */
{
  const { ctx, page } = await open('community.html?design=android', { width: 390, height: 844 });
  const info = await page.evaluate(() => ({
    d: document.documentElement.getAttribute('data-design'),
    page: document.querySelector('.cm-hero h1') ? document.querySelector('.cm-hero h1').textContent.trim() : '',
    nav: !!document.querySelector('.and-bottomnav'),
  }));
  check('community page renders in the Android design', info.d === 'android' && /Study/.test(info.page), info.page);
  check('community page keeps the Android bottom nav', info.nav);
  await ctx.close();
}

/* ---------- 6b. site map (Step 24): every page mapped, links resolve, filter works ---------- */
{
  const { readdirSync, statSync } = await import('node:fs');
  const pages = readdirSync(DIST).filter((f) => f.endsWith('.html'));
  const xml = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const mapHtml = readFileSync(join(DIST, 'sitemap.html'), 'utf8');
  const mapped = [...mapHtml.matchAll(/class="smap-path">([^<]+)</g)].map((m) => m[1]);
  const missing = pages.filter((p) => p !== 'admin.html' && !mapped.includes(p));
  check('sitemap.html maps every built page except the private admin page', missing.length === 0, missing.slice(0, 4).join(', ') || `${mapped.length} mapped / ${pages.length} built`);
  check('site map has no duplicate links', new Set(mapped).size === mapped.length, `${mapped.length} links`);
  const broken = mapped.filter((h) => !existsSync(join(DIST, h)));
  check('every site map link points at a real file in dist', broken.length === 0, broken.slice(0, 4).join(', '));
  check('sitemap.xml has one <url> per indexable page and no admin.html', /<urlset/.test(xml) && !/admin\.html/.test(xml) && (xml.match(/<url>/g) || []).length >= 60, `${(xml.match(/<url>/g) || []).length} urls`);
  check('robots.txt points at sitemap.xml and disallows admin.html + auth-done.html', /Disallow: \/admin\.html/.test(readFileSync(join(DIST, 'robots.txt'), 'utf8')) && /Sitemap: https:\/\/p4rnt\.github\.io\/zefox\/sitemap\.xml/.test(readFileSync(join(DIST, 'robots.txt'), 'utf8')));
  // Public pages carry the footer link in the HTML; the internal design-space shell renders its footer from site.js (also links the site map).
  const footerOk = pages.filter((p) => { const s = readFileSync(join(DIST, p), 'utf8'); return s.includes('href="sitemap.html"') || s.includes('src="assets/js/site.js"'); }).length;
  const siteJsHasMap = readFileSync(join(DIST, 'assets/js/site.js'), 'utf8').includes('href="sitemap.html"');
  check('site map is linked from the footer of every page (HTML footer or the site.js footer)', footerOk === pages.length && siteJsHasMap, `${footerOk}/${pages.length}`);
  const { ctx, page } = await open('sitemap.html');
  const info = await page.evaluate(() => ({
    total: document.querySelectorAll('[data-smap-item]').length,
    sections: document.querySelectorAll('[data-smap-section]').length,
    chips: document.querySelectorAll('.smap-chip').length,
    icons: document.querySelectorAll('[data-smap-icon] svg').length,
    h1: document.querySelectorAll('h1').length,
    found: (document.getElementById('smap-found') || {}).textContent || '',
  }));
  const expectedMapped = pages.length - 1;
  check(`site map renders all ${expectedMapped} cards in 9 sections`, info.total === expectedMapped && info.sections === 9 && info.chips === 9, `${info.total} cards / ${info.sections} sections`);
  check('site map module icons are drawn and there is one h1', info.icons === 21 && info.h1 === 1, `${info.icons} icons`);
  await page.fill('#smap-filter', 'quest');
  await page.waitForTimeout(250);
  const filtered = await page.evaluate(() => ({
    shown: [...document.querySelectorAll('[data-smap-item]')].filter((li) => !li.hidden).length,
    secs: [...document.querySelectorAll('[data-smap-section]')].filter((s) => !s.hidden).length,
    found: (document.getElementById('smap-found') || {}).textContent || '',
  }));
  check('site map filter narrows cards + sections and reports the count', filtered.shown > 0 && filtered.shown < expectedMapped && filtered.secs >= 1 && new RegExp(`\\d+ of ${expectedMapped}`).test(filtered.found), `${filtered.shown} shown · ${filtered.found}`);
  await page.fill('#smap-filter', 'zzzz-no-such-page');
  await page.waitForTimeout(250);
  const none = await page.evaluate(() => ({
    shown: [...document.querySelectorAll('[data-smap-item]')].filter((li) => !li.hidden).length,
    empty: !document.getElementById('smap-empty').hidden,
  }));
  check('site map shows the empty state when nothing matches', none.shown === 0 && none.empty);
  await page.click('#smap-clear');
  await page.waitForTimeout(250);
  const back = await page.evaluate(() => [...document.querySelectorAll('[data-smap-item]')].filter((li) => !li.hidden).length);
  check('Clear filter restores every card', back === expectedMapped, back + ' cards');
  const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  check('site map has no horizontal overflow (browser design)', noOverflow);
  await ctx.close();
  const shell = await open('app.html');
  const shellFooter = await shell.page.evaluate(() => !!(document.querySelector('#site-footer a[href="sitemap.html"]')));
  check('internal shell footer (site.js) renders the Site map link', shellFooter);
  await shell.ctx.close();
  const and = await open('sitemap.html?design=android', { width: 390, height: 844 });
  const andInfo = await and.page.evaluate(() => ({
    d: document.documentElement.getAttribute('data-design'),
    nav: !!document.querySelector('.and-bottomnav'),
    overflow: document.documentElement.scrollWidth <= window.innerWidth,
    cols: getComputedStyle(document.querySelector('.smap-grid')).gridTemplateColumns.split(' ').length,
  }));
  check('site map renders in the Android design (one-column list, bottom nav, no overflow)', andInfo.d === 'android' && andInfo.nav && andInfo.overflow && andInfo.cols === 1, JSON.stringify(andInfo));
  await and.ctx.close();
}

/* ---------- 7. every page parses in both designs ---------- */
{
  for (const design of ['browser', 'android']) {
    const pages = ['index.html', 'download.html', 'community.html', 'share.html', 'features.html', 'faq.html', 'about.html', 'pricing.html', 'today.html', 'quest.html'];
    const ctx = await browser.newContext({ viewport: design === 'android' ? { width: 390, height: 844 } : { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => pageErrors.push(design + ': ' + ((e && e.message) || e)));
    await page.route('**/*', (route) => { const u = route.request().url(); if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue(); return route.abort(); });
    for (const p of pages) {
      await page.goto(`${BASE}/${p}?design=${design}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(180);
      const ok = await page.evaluate((want) => document.documentElement.getAttribute('data-design') === want && document.documentElement.scrollWidth <= window.innerWidth, design);
      if (!ok) check(`no overflow + correct design on ${p} (${design})`, false);
    }
    check(`all ${pages.length} pages render clean in the ${design} design`, true);
    await ctx.close();
  }
}

/* ---------- 8. Step 2: automatic device detection, live resize, 5-tab app shell, delegated #and-sheet, drawers ---------- */
{
  // 8a. Auto-detect on laptop (1280x900) vs Android phone (412x915 Android UA) vs narrow mobile (390x844) vs tablet (900x1180)
  const laptop = await open('index.html', { width: 1280, height: 900 });
  const lInfo = await laptop.page.evaluate(() => ({
    d: document.documentElement.getAttribute('data-design'),
    vp: document.documentElement.getAttribute('data-viewport'),
    src: document.documentElement.getAttribute('data-design-source'),
    sw: document.getElementById('design-switch').classList.contains('show'),
  }));
  check('auto-detect laptop (1280px): browser design, desktop viewport, hidden switcher', lInfo.d === 'browser' && lInfo.vp === 'desktop' && lInfo.src === 'auto' && !lInfo.sw, JSON.stringify(lInfo));

  // Live resize 1280 -> 390 -> 1280 without reload
  await laptop.page.setViewportSize({ width: 390, height: 844 });
  await laptop.page.waitForTimeout(260);
  const shrunk = await laptop.page.evaluate(() => document.documentElement.getAttribute('data-design') + '|' + document.documentElement.getAttribute('data-viewport'));
  await laptop.page.setViewportSize({ width: 1280, height: 900 });
  await laptop.page.waitForTimeout(260);
  const grown = await laptop.page.evaluate(() => document.documentElement.getAttribute('data-design') + '|' + document.documentElement.getAttribute('data-viewport'));
  check('auto-detect live resize switches browser -> android -> browser', shrunk === 'android|phone' && grown === 'browser|desktop', `${shrunk} -> ${grown}`);
  await laptop.ctx.close();

  // Android phone UA (no ?design= param)
  const andCtx = await browser.newContext({
    viewport: { width: 412, height: 915 },
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  });
  const andPage = await andCtx.newPage();
  andPage.on('pageerror', (e) => pageErrors.push('android-ua: ' + ((e && e.message) || e)));
  await andPage.route('**/*', (r) => (r.request().url().startsWith(BASE) || r.request().url().startsWith('data:') ? r.continue() : r.abort()));
  await andPage.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await andPage.waitForTimeout(300);
  const aInfo = await andPage.evaluate(() => ({
    d: document.documentElement.getAttribute('data-design'),
    dev: document.documentElement.getAttribute('data-device'),
    vp: document.documentElement.getAttribute('data-viewport'),
    src: document.documentElement.getAttribute('data-design-source'),
    css: !!document.getElementById('lifeos-android-css') && !document.getElementById('lifeos-android-css').disabled,
    sw: document.getElementById('design-switch').classList.contains('show'),
    ov: document.documentElement.scrollWidth <= window.innerWidth,
  }));
  check('auto-detect Android phone UA (no query param): android design, zero setup', aInfo.d === 'android' && aInfo.dev === 'android' && aInfo.vp === 'phone' && aInfo.src === 'auto' && aInfo.css && !aInfo.sw && aInfo.ov, JSON.stringify(aInfo));

  // Public mobile drawer: open, backdrop + X present, Escape & backdrop close
  await andPage.click('#pnav-burger');
  await andPage.waitForTimeout(120);
  const dOpen = await andPage.evaluate(() => ({
    open: document.getElementById('pnav-links').classList.contains('open'),
    bg: !document.getElementById('pnav-backdrop').hidden,
    x: !!document.querySelector('.pnav-drawer-x'),
  }));
  await andPage.keyboard.press('Escape');
  await andPage.waitForTimeout(100);
  const dClosed = await andPage.evaluate(() => !document.getElementById('pnav-links').classList.contains('open') && document.getElementById('pnav-backdrop').hidden);
  check('public mobile drawer opens with X + backdrop and closes on Escape', dOpen.open && dOpen.bg && dOpen.x && dClosed, JSON.stringify({ dOpen, dClosed }));
  await andCtx.close();

  // Tablet viewport (900px, desktop UA) -> browser design + tablet viewport
  const tab = await open('index.html', { width: 900, height: 1180 });
  const tInfo = await tab.page.evaluate(() => ({
    d: document.documentElement.getAttribute('data-design'),
    vp: document.documentElement.getAttribute('data-viewport'),
    ov: document.documentElement.scrollWidth <= window.innerWidth,
  }));
  check('auto-detect tablet (900px): browser design, tablet viewport, no overflow', tInfo.d === 'browser' && tInfo.vp === 'tablet' && tInfo.ov, JSON.stringify(tInfo));
  await tab.ctx.close();

  // ?design=auto clears manual override
  const ov = await open('index.html?design=android', { width: 1280, height: 900 });
  await ov.page.goto(BASE + '/index.html?design=auto', { waitUntil: 'domcontentloaded' });
  await ov.page.waitForTimeout(200);
  const resetInfo = await ov.page.evaluate(() => ({
    d: document.documentElement.getAttribute('data-design'),
    src: document.documentElement.getAttribute('data-design-source'),
    ls: localStorage.getItem('zefox_design_v1'),
  }));
  check('?design=auto clears saved manual override', resetInfo.d === 'browser' && resetInfo.src === 'auto' && resetInfo.ls === null, JSON.stringify(resetInfo));
  await ov.ctx.close();
}

{
  // 8b. Signed-in app shell on Android (360px): 5 tabs (Menu), active forwarding, visible app-head + appbar, delegated #and-sheet, zero dup IDs
  const STUB = `(function(){
    var apps=[];
    var u={uid:'u1',email:'u@example.com',displayName:'Aarav',emailVerified:true,getIdToken:function(){return Promise.resolve('t');},getIdTokenResult:function(){return Promise.resolve({claims:{role:'authenticated'}});}};
    var ai={currentUser:u,onAuthStateChanged:function(cb){setTimeout(function(){cb(u);},0);return function(){};},signOut:function(){return Promise.resolve();}};
    function auth(){if(!apps.length)throw new Error('no app');return ai;}
    auth.EmailAuthProvider={};auth.GoogleAuthProvider={};
    window.firebase={initializeApp:function(c){if(!apps.length)apps.push(c||{});return apps[0];},apps:apps,auth:auth};
  })();`;
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push('app-android: ' + ((e && e.message) || e)));
  await page.route('**/*', (r) => {
    const u = r.request().url();
    // Fulfill Supabase REST calls with [] so app-lite/auth never bounces/stalls on aborted requests
    if (u.includes('supabase.co/rest/v1/')) return r.fulfill({ contentType: 'application/json', body: '[]' });
    if (/firebase-.*-compat\.js/.test(u)) return r.fulfill({ contentType: 'application/javascript', body: STUB });
    if (u.startsWith(BASE) || u.startsWith('data:')) return r.continue();
    return r.abort();
  });

  await page.goto(BASE + '/today.html', { waitUntil: 'load' });
  await page.waitForTimeout(400);
  const sInfo = await page.evaluate(() => {
    const items = [...document.querySelectorAll('.and-nav-item')];
    const bar = document.getElementById('and-appbar');
    const head = document.querySelector('.app-head');
    return {
      d: document.documentElement.getAttribute('data-design'),
      count: items.length,
      labels: items.map((i) => i.textContent.trim()),
      todayOn: items[0] && items[0].classList.contains('on'),
      barVis: bar ? getComputedStyle(bar).display : 'none',
      headVis: head ? getComputedStyle(head).display : 'none',
      ov360: document.documentElement.scrollWidth <= window.innerWidth,
      dupAdmin: document.querySelectorAll('#side-admin').length,
      dupLogout: document.querySelectorAll('#today-logout').length,
      offlineTxt: (document.getElementById('pwa-net') || {}).textContent || '',
    };
  });
  check('signed-in Android today.html: 5 tabs ending in Menu, Today active', sInfo.d === 'android' && sInfo.count === 5 && sInfo.labels[4] === 'Menu' && sInfo.todayOn, JSON.stringify(sInfo.labels));
  check('signed-in Android today.html: top appbar & page header both visible', sInfo.barVis === 'flex' && sInfo.headVis === 'flex', `bar=${sInfo.barVis} head=${sInfo.headVis}`);
  check('signed-in Android today.html: zero overflow at 360px & unique IDs', sInfo.ov360 && sInfo.dupAdmin === 1 && sInfo.dupLogout === 1, JSON.stringify({ ov360: sInfo.ov360, dupAdmin: sInfo.dupAdmin, dupLogout: sInfo.dupLogout }));
  check('offline banner exists & ZefoxOfflineDB active on signed-in shell', await page.evaluate(() => !!document.getElementById('pwa-net') && !!window.ZefoxOfflineDB && window.ZefoxOfflineDB.getState().active));

  // Unhide #side-admin, spy on real #today-logout (capture to keep page on today.html), open #and-sheet, verify zero dup IDs + delegation
  await page.evaluate(() => {
    const sa = document.getElementById('side-admin');
    sa.textContent = 'Admin'; sa.hidden = false;
    window.__logoutClicks = 0;
    document.getElementById('today-logout').addEventListener('click', (e) => {
      e.preventDefault(); e.stopImmediatePropagation(); window.__logoutClicks++;
    }, { capture: true });
    // Also stub signOut as a fallback in case listener order fires first
    const lo = document.getElementById('today-logout');
    lo.onclick = null;
  });
  await page.click('#and-menu-btn');
  await page.waitForTimeout(150);
  const sheetOpen = await page.evaluate(() => ({
    vis: !document.getElementById('and-sheet').hidden,
    dupAdmin: document.querySelectorAll('#side-admin').length,
    dupLogout: document.querySelectorAll('#today-logout').length,
    adminShownInSheet: !document.querySelector('#and-sheet [data-orig-id="side-admin"]').hidden,
  }));
  // Escape closes the sheet
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  const sheetEscClosed = await page.evaluate(() => document.getElementById('and-sheet').hidden);
  // Re-open via top appbar menu button and click cloned Log out
  await page.click('#and-appbar-menu');
  await page.waitForTimeout(120);
  await page.click('#and-sheet button[data-orig-id="today-logout"]');
  await page.waitForTimeout(120);
  const afterLogout = await page.evaluate(() => ({
    clicks: window.__logoutClicks,
    closed: document.getElementById('and-sheet').hidden,
  }));
  check('bottom sheet syncs #side-admin, has zero duplicate IDs, closes on Escape, and delegates #today-logout', sheetOpen.vis && sheetOpen.dupAdmin === 1 && sheetOpen.dupLogout === 1 && sheetOpen.adminShownInSheet && sheetEscClosed && afterLogout.clicks === 1 && afterLogout.closed, JSON.stringify({ sheetOpen, sheetEscClosed, afterLogout }));

  // Secondary page forwards active -> Menu tab is highlighted, 0 overflow at 360px
  await page.goto(BASE + '/timetable.html', { waitUntil: 'load' });
  await page.waitForTimeout(300);
  const ttInfo = await page.evaluate(() => ({
    url: location.href,
    menuOn: !!(document.getElementById('and-menu-btn') && document.getElementById('and-menu-btn').classList.contains('on')),
    title: (document.getElementById('and-appbar-title') || {}).textContent || '',
    ov360: document.documentElement.scrollWidth <= window.innerWidth,
  }));
  check('timetable.html on Android: Menu tab active, topbar title set, no overflow at 360px', ttInfo.menuOn && /timetable/i.test(ttInfo.title) && ttInfo.ov360, JSON.stringify(ttInfo));

  // Browser-mode tablet (820px): slide-over sidebar drawer opens & closes on Escape
  await page.setViewportSize({ width: 820, height: 1100 });
  await page.goto(BASE + '/today.html?design=browser', { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.click('#and-appbar-menu');
  await page.waitForTimeout(150);
  const drOpen = await page.evaluate(() => document.querySelector('.app-side').classList.contains('is-open') && !document.getElementById('app-side-scrim').hidden);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(120);
  const drClosed = await page.evaluate(() => !document.querySelector('.app-side').classList.contains('is-open') && document.getElementById('app-side-scrim').hidden);
  check('tablet browser mode (820px): sidebar slide-over drawer opens and closes on Escape', drOpen && drClosed, `${drOpen} -> ${drClosed}`);
  await ctx.close();
}

/* ---------- Step 4: Public Web, Hero, Login & Footer polish ---------- */
{
  const idxHtml = readFileSync(join(DIST, 'index.html'), 'utf8');
  check('step4: landing removes Planned AI assistant card and 21-modules stat', !/Planned\s*[—-]\s*AI assistant/i.test(idxHtml) && !/>\s*21\s*<\/b>\s*<span>modules/i.test(idxHtml));
  check('step4: landing Android section drops developer jargon (mdpi/xxxhdpi/48dp/108dp)', !/mdpi|xxxhdpi|48dp|108dp|66dp|minSdk/i.test(idxHtml));
  check('step4: reviews carousel hidden initially and empty state shown (no blank arrow flash)', /<div class="previews-wrap reveal" hidden>/.test(idxHtml) && /<div class="beta-empty reveal" id="reviews-empty">/.test(idxHtml));
  check('step4: footer simplified to 15 column links in 3 groups (no duplicate Screen previews)', (() => {
    const m = idxHtml.match(/<div class="pfooter-in">([\s\S]*?)<\/div>\s*<div class="pfooter-base">/);
    if (!m) return false;
    const cols = (m[1].match(/<h4>/g) || []).length;
    const links = (m[1].match(/<a href=/g) || []).length;
    const dupScreen = (m[1].match(/Screen previews/g) || []).length;
    return cols === 3 && links === 15 && dupScreen === 0;
  })());
  const { ctx, page } = await open('index.html', { width: 1280, height: 900 });
  const navInfo = await page.evaluate(() => ({
    links: [...document.querySelectorAll('#pnav-links .pnav-link:not(.pnav-android-m)')].map((a) => a.textContent.trim()),
    heroBtns: document.querySelectorAll('.phero-cta a.btn').length,
    bentoCards: document.querySelectorAll('.pbento .pbento-card').length,
    numCols: document.querySelectorAll('.pnumbers-in .pnum').length,
  }));
  check('step4: desktop nav has 5 clean links, hero has 2 CTAs, bento 8 balanced cards, 4 numbers', navInfo.links.length === 5 && navInfo.heroBtns === 2 && navInfo.bentoCards === 8 && navInfo.numCols === 4, JSON.stringify(navInfo));
  await ctx.close();

  const { ctx: lctx, page: lp } = await open('login.html', { width: 1280, height: 900 });
  const loginInfo = await lp.evaluate(() => {
    const main = document.querySelector('.auth-page');
    const card = document.querySelector('.auth2-card').getBoundingClientRect();
    const deadSocial = document.querySelectorAll('.social-soon-btn').length;
    return { align: getComputedStyle(main).alignItems, top: Math.round(card.top), deadSocial };
  });
  check('step4: login page vertically centers card on desktop and has no dead social button', loginInfo.align === 'center' && loginInfo.top > 90 && loginInfo.deadSocial === 0, JSON.stringify(loginInfo));
  await lctx.close();

  const { ctx: sctx, page: sp } = await open('signup.html', { width: 390, height: 844 });
  const suInfo = await sp.evaluate(() => ({
    deadSocial: document.querySelectorAll('.social-soon-btn').length,
    ov: document.documentElement.scrollWidth <= window.innerWidth,
  }));
  check('step4: signup removes dead social button and has zero overflow at 390px', suInfo.deadSocial === 0 && suInfo.ov, JSON.stringify(suInfo));
  await sctx.close();
}

/* ---------- Step 5: Separate CI APK job/status + Beta metadata (ZF-010) ---------- */
{
  const wf = readFileSync(join(ROOT, '.github/workflows/pages.yml'), 'utf8');
  const apkJob = (wf.match(/^\s{2}build-android-beta-apk:([\s\S]*?)^\s{2}publish:/m) || [])[1] || '';
  check('step5: CI splits build-web, build-android-beta-apk, and publish jobs', /^\s{2}build-web:/m.test(wf) && apkJob.length > 100 && /^\s{2}publish:/m.test(wf));
  check('step5: build-android-beta-apk has NO continue-on-error (failures stay visible)', !/continue-on-error/i.test(apkJob));
  check('step5: publish runs whenever build-web succeeds even if APK fails, and writes apk-status.json', /needs\.build-web\.result == 'success'/.test(wf) && /apk-status\.json/.test(wf));
  const andMeta = JSON.parse(readFileSync(join(ROOT, 'src/data/android.json'), 'utf8'));
  check('step5: android.json marks channel=beta and statusPath=downloads/apk-status.json', andMeta.channel === 'beta' && andMeta.statusPath === 'downloads/apk-status.json');

  // Verify download.html honestly reflects apk-status.json { status: "failed" } when APK is missing
  const dlDir = join(DIST, 'downloads');
  const statusFile = join(dlDir, 'apk-status.json');
  const hadDir = existsSync(dlDir);
  mkdirSync(dlDir, { recursive: true });
  writeFileSync(statusFile, JSON.stringify({ status: 'failed', channel: 'beta', run_url: 'https://github.com/P4rnt/zefox/actions/runs/12345' }));
  const { ctx, page } = await open('download.html?design=browser');
  await page.waitForTimeout(450);
  const fInfo = await page.evaluate(() => ({
    cls: (document.getElementById('and-dl-state') || {}).className || '',
    txt: (document.getElementById('and-dl-state') || {}).textContent || '',
    dis: (document.getElementById('and-dl-btn') || {}).getAttribute('aria-disabled'),
    logHref: (document.querySelector('#and-dl-size a') || {}).href || '',
  }));
  check('step5: download page flips pill to is-failed when apk-status.json reports failed', /is-failed/.test(fInfo.cls) && /failed/i.test(fInfo.txt) && fInfo.dis === 'true' && /actions\/runs\/12345/.test(fInfo.logHref), JSON.stringify(fInfo));
  await ctx.close();
  rmSync(statusFile, { force: true });
  if (!hadDir) rmSync(dlDir, { recursive: true, force: true });
}

/* ---------- Step 6 (Phase A1): Google Sign-In + release signing & AAB CI ---------- */
{
  const gradle = readFileSync(join(ROOT, 'android/app/build.gradle'), 'utf8');
  check('step6: build.gradle uses env-driven signingConfigs (no hardcoded keystore)', /ANDROID_KEYSTORE_PATH/.test(gradle) && /signingConfigs/.test(gradle) && /enableV1Signing true/.test(gradle) && /enableV2Signing true/.test(gradle) && !/storePassword\s+["'][^$]/.test(gradle));
  const wf = readFileSync(join(ROOT, '.github/workflows/pages.yml'), 'utf8');
  check('step6: CI builds signed release APK + AAB when secrets exist and cleans up keystore', /assembleRelease bundleRelease/.test(wf) && /personal-life-os-android-release-aab/.test(wf) && /rm -f "\$\{RUNNER_TEMP\}\/zefox-release\.jks"/.test(wf));

  // download.html upgrades card to Release when APK + live release manifest exist
  const dlDir = join(DIST, 'downloads');
  const stub = join(dlDir, 'personal-life-os-android.apk');
  const statusFile = join(dlDir, 'apk-status.json');
  const hadDir = existsSync(dlDir);
  mkdirSync(dlDir, { recursive: true });
  writeFileSync(stub, Buffer.alloc(1024 * 256, 3));
  writeFileSync(statusFile, JSON.stringify({ status: 'live', channel: 'release', signing: 'release', has_aab: true, version: '2.3.0', size_bytes: 262144 }));
  const { ctx: rctx, page: rp } = await open('download.html?design=browser');
  await rp.waitForTimeout(450);
  const rInfo = await rp.evaluate(() => ({
    badge: (document.getElementById('and-dl-badge') || {}).textContent || '',
    state: (document.getElementById('and-dl-state') || {}).textContent || '',
    btn: (document.getElementById('and-dl-btn') || {}).textContent || '',
    ver: (document.getElementById('and-dl-ver') || {}).textContent || '',
  }));
  check('step6: download page upgrades badge/state to Release on live release apk-status.json', rInfo.badge.trim() === 'Release' && /signed release/i.test(rInfo.state) && !/Beta/i.test(rInfo.btn) && /Release/.test(rInfo.ver), JSON.stringify(rInfo));
  await rctx.close();
  rmSync(stub, { force: true });
  rmSync(statusFile, { force: true });
  if (!hadDir) rmSync(dlDir, { recursive: true, force: true });

  // Helper context with stubbed Firebase GoogleAuthProvider + Supabase profile response
  async function runGoogleFlow({ profileRow, popupErr, nativeCap, pagePath = 'login.html', btnSel = '#login-google' }) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => pageErrors.push(`step6(${pagePath}): ${e.message}`));
    await page.addInitScript(({ nativeCap: isCap }) => {
      if (isCap) window.Capacitor = { isNativePlatform: () => true };
      window.__popupCalls = 0;
    }, { nativeCap: !!nativeCap });
    await page.route('**/assets/vendor/firebase-*.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
    await page.addInitScript(({ popupErr: pErr }) => {
      const user = {
        uid: 'g-uid-1', displayName: 'Aarav Sharma', email: 'aarav@example.com', emailVerified: true,
        providerData: [{ providerId: 'google.com' }],
        getIdToken: async () => 'fake-token',
        getIdTokenResult: async () => ({ claims: { role: 'authenticated' } }),
      };
      const signed = () => { try { return sessionStorage.getItem('__stub_g_signed') === '1'; } catch (e) { return false; } };
      const authInst = {
        currentUser: signed() ? user : null,
        onAuthStateChanged: (cb) => { setTimeout(() => cb(signed() ? user : null), 5); return () => {}; },
        getRedirectResult: async () => ({ user: null }),
        signInWithPopup: async () => {
          window.__popupCalls++;
          if (pErr) { const e = new Error(pErr); e.code = pErr; throw e; }
          try { sessionStorage.setItem('__stub_g_signed', '1'); } catch (e) {}
          authInst.currentUser = user;
          return { user };
        },
        signInWithRedirect: async () => {},
      };
      function authFn() { return authInst; }
      authFn.GoogleAuthProvider = function () { this.setCustomParameters = () => {}; };
      window.firebase = { apps: [], initializeApp: () => { window.firebase.apps.push({}); }, auth: authFn };
    }, { popupErr: popupErr || '' });
    await page.route('https://gbrmeyndliitmxhhqydj.supabase.co/**', (route) => {
      const url = route.request().url();
      if (url.includes('/rest/v1/zefox_profiles')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(profileRow ? [profileRow] : []) });
      }
      if (url.includes('/rest/v1/')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });
    await page.goto(BASE + '/' + pagePath, { waitUntil: 'load' });
    await page.waitForTimeout(200);
    await page.click(btnSel);
    await page.waitForTimeout(650);
    const out = await page.evaluate(() => ({
      url: location.href,
      msg: ((document.getElementById('login-msg') || document.getElementById('signup-msg')) || {}).textContent || '',
      hasSvg: !!document.querySelector('[data-google-auth] svg'),
      popupCalls: window.__popupCalls,
    }));
    await ctx.close();
    return out;
  }

  const gNew = await runGoogleFlow({ profileRow: null });
  check('step6: new Google user without profile routes to onboarding-classic.html?complete=1 (DPDP DOB check)', /onboarding-classic\.html\?complete=1/.test(gNew.url), gNew.url);
  const gExist = await runGoogleFlow({ profileRow: { onboarding_completed_at: '2026-12-01T00:00:00Z', age_band: 'adult', consent_status: 'self' } });
  check('step6: existing adult Google user routes straight to today.html', new URL(gExist.url).pathname.endsWith('/today.html'), gExist.url);
  const gErr = await runGoogleFlow({ profileRow: null, popupErr: 'auth/operation-not-allowed' });
  check('step6: Google operation-not-allowed shows clear guidance and keeps inline SVG icon', /Firebase Console/i.test(gErr.msg) && gErr.hasSvg, JSON.stringify(gErr));
  const gCap = await runGoogleFlow({ profileRow: null, nativeCap: true, pagePath: 'signup.html', btnSel: '#signup-google' });
  check('step6: Capacitor native WebView blocks Google popup and shows honest email fallback', gCap.popupCalls === 0 && /Chrome|browser/i.test(gCap.msg) && /email/i.test(gCap.msg), JSON.stringify(gCap));

  // onboarding-classic.html?complete=1 shows and enforces Terms checkbox on Step 2
  const { ctx: octx, page: op } = await open('onboarding-classic.html?complete=1', { width: 1280, height: 900 });
  await op.fill('#onb-name', 'Aarav Sharma');
  await op.click('#onb-next');
  await op.waitForTimeout(100);
  await op.fill('#onb-dob', '2004-05-10');
  await op.click('#onb-next');
  await op.waitForTimeout(100);
  const oInfo = await op.evaluate(() => ({
    termsVisible: !document.getElementById('onb-terms-row').hidden,
    msg: (document.getElementById('onb-msg') || {}).textContent || '',
    stepNum: (document.getElementById('onb-stepnum') || {}).textContent || '',
  }));
  check('step6: onboarding-classic?complete=1 shows & requires Terms checkbox on Step 2', oInfo.termsVisible && /Terms/i.test(oInfo.msg) && oInfo.stepNum === '2', JSON.stringify(oInfo));
  await octx.close();
}

/* ---------- Step 7 (Phase A2): Read-only Study Assistant (assistant.html) ---------- */
{
  const fnSrc = readFileSync(join(ROOT, 'supabase/functions/ai-assistant/index.ts'), 'utf8');
  check('step7: ai-assistant Edge Function verifies Firebase JWKS, checks AI_API_KEY, and rate limits', /verifyFirebaseIdToken/.test(fnSrc) && /ai-not-configured/.test(fnSrc) && /zefox_rate_events/.test(fnSrc));

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(`step7(assistant): ${e.message}`));
  await page.route('**/assets/vendor/firebase-*.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  await page.addInitScript(() => {
    const user = {
      uid: 'as-uid-1', displayName: 'Aarav Sharma', email: 'aarav@example.com', emailVerified: true,
      providerData: [{ providerId: 'password' }],
      getIdToken: async () => 'fake-token',
      getIdTokenResult: async () => ({ claims: { role: 'authenticated' } }),
    };
    const authInst = { currentUser: user, onAuthStateChanged: (cb) => { setTimeout(() => cb(user), 5); return () => {}; } };
    window.firebase = { apps: [], initializeApp: () => { window.firebase.apps.push({}); }, auth: () => authInst };
  });
  let aiCalls = 0;
  await page.route('https://gbrmeyndliitmxhhqydj.supabase.co/**', (route) => {
    const url = route.request().url();
    if (url.includes('/functions/v1/ai-assistant')) {
      aiCalls += 1;
      return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'ai-not-configured' }) });
    }
    if (url.includes('/rest/v1/zefox_profiles')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ full_name: 'Aarav Sharma', age_band: 'adult', consent_status: 'self', onboarding_completed_at: '2026-12-01T00:00:00Z' }]) });
    }
    if (url.includes('/rest/v1/zefox_attendance')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([
        { subject: 'Physics', attend_date: '2026-12-01', status: 'present' },
        { subject: 'Physics', attend_date: '2026-12-02', status: 'absent' },
        { subject: 'Physics', attend_date: '2026-12-03', status: 'absent' },
        { subject: 'Physics', attend_date: '2026-12-04', status: 'present' },
      ]) });
    }
    if (url.includes('/rest/v1/zefox_expenses')) {
      const iso = new Date().toISOString().slice(0, 10);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ amount: 1450, category: 'Books', spend_date: iso }]) });
    }
    if (url.includes('/rest/v1/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await page.goto(BASE + '/assistant.html', { waitUntil: 'load' });
  await page.waitForTimeout(450);
  // Click attendance starter chip (should answer locally with 0 AI calls)
  await page.click('[data-ask="Kya attendance 75% se kam hai?"]');
  await page.waitForTimeout(200);
  const attInfo = await page.evaluate(() => ({
    count: (document.getElementById('as-count-badge') || {}).textContent || '',
    feed: (document.getElementById('as-feed') || {}).textContent || '',
    src: !!document.querySelector('#as-feed a[href="attendance.html"]'),
    ov: document.documentElement.scrollWidth <= window.innerWidth,
  }));
  check('step7: assistant answers attendance locally with exact math & source link (0 AI calls, 0 overflow at 390px)', aiCalls === 0 && /5 records loaded/.test(attInfo.count) && /Physics.*50%.*4 classes/.test(attInfo.feed) && attInfo.src && attInfo.ov, JSON.stringify({ aiCalls, count: attInfo.count, src: attInfo.src, ov: attInfo.ov }));

  // Ask a write command -> read-only refusal
  await page.fill('#as-input', 'Delete all my tasks');
  await page.click('#as-send');
  await page.waitForTimeout(150);
  const refText = await page.evaluate(() => (document.getElementById('as-feed') || {}).textContent || '');
  check('step7: assistant refuses write/delete requests as read-only', /Read-only assistant/i.test(refText) && aiCalls === 0);

  // Ask an open-ended question -> calls Edge Function once -> gets 503 -> flips badge & shows local fallback
  await page.fill('#as-input', 'Plan a 3-day revision schedule for me');
  await page.click('#as-send');
  await page.waitForTimeout(350);
  const aiInfo = await page.evaluate(() => ({
    badge: (document.getElementById('as-mode-badge') || {}).textContent || '',
    status: (document.getElementById('as-status') || {}).textContent || '',
    feed: (document.getElementById('as-feed') || {}).textContent || '',
  }));
  check('step7: open-ended query falls back cleanly to local mode when AI_API_KEY is missing (503)', aiCalls === 1 && /no AI key/i.test(aiInfo.badge) && /₹1,450/.test(aiInfo.feed), JSON.stringify({ aiCalls, badge: aiInfo.badge, status: aiInfo.status }));
  await ctx.close();
}

/* ---------- 9. Step 8 (Offline IndexedDB cache + queue + 4xx failed state + wipe) ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push('step8: ' + e.message));
  let online = true;
  let force400 = false;
  const postLog = [];
  await page.route('**/assets/vendor/firebase-*.js', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  await page.addInitScript(() => {
    const user = { uid: 's8-uid-1', displayName: 'Aarav', email: 'aarav@example.com', emailVerified: true, providerData: [{ providerId: 'password' }], getIdToken: async () => 'fake-token', getIdTokenResult: async () => ({ claims: { role: 'authenticated' } }) };
    const authInst = { currentUser: user, onAuthStateChanged: (cb) => { setTimeout(() => cb(user), 5); return () => {}; } };
    window.firebase = { apps: [], initializeApp: () => { window.firebase.apps.push({}); }, auth: () => authInst };
  });
  await page.route('https://gbrmeyndliitmxhhqydj.supabase.co/rest/v1/**', async (r) => {
    if (!online) return r.abort('internetdisconnected');
    const url = r.request().url();
    const method = r.request().method();
    if (method === 'POST') {
      if (force400) return r.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"check_violation"}' });
      postLog.push({ url, body: r.request().postData() });
      return r.fulfill({ status: 201, contentType: 'application/json', body: '[{"id":99}]' });
    }
    if (url.includes('zefox_profiles')) {
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[{"full_name":"Aarav","age_band":"adult","consent_status":"self","onboarding_completed_at":"2026-12-01T00:00:00Z"}]' });
    }
    if (url.includes('zefox_tasks')) {
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[{"id":1,"title":"Cached task"}]' });
    }
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.goto(`${BASE}/today.html`, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  const s8 = await page.evaluate(async () => {
    const base = window.LIFEOS_SUPABASE.url;
    const hdr = { apikey: window.LIFEOS_SUPABASE.key, Authorization: 'Bearer fake-token', 'Content-Type': 'application/json' };
    await window.ZefoxOfflineDB.clearAll();
    const r1 = await fetch(base + '/rest/v1/zefox_tasks?select=*', { headers: hdr });
    const d1 = await r1.json();
    await new Promise((r) => setTimeout(r, 120));
    return { len1: d1.length };
  });
  online = false;
  await ctx.setOffline(true);
  await page.waitForTimeout(100);
  const s8Off = await page.evaluate(async () => {
    const base = window.LIFEOS_SUPABASE.url;
    const hdr = { apikey: window.LIFEOS_SUPABASE.key, Authorization: 'Bearer fake-token', 'Content-Type': 'application/json', Prefer: 'return=representation' };
    const r2 = await fetch(base + '/rest/v1/zefox_tasks?select=*', { headers: hdr });
    const fromCache = r2.headers.get('X-Zefox-Offline') === 'cache';
    const d2 = await r2.json();
    const w = await fetch(base + '/rest/v1/zefox_tasks', { method: 'POST', headers: hdr, body: JSON.stringify({ title: 'Offline task' }) });
    const queued = w.headers.get('X-Zefox-Offline') === 'queued';
    const pill = (document.getElementById('pwa-net') || {}).textContent || '';
    return { fromCache, title: d2[0] && d2[0].title, queued, pill };
  });
  check('step8: offline GET hits IDB cache & offline POST queues cleanly', s8.len1 === 1 && s8Off.fromCache && s8Off.title === 'Cached task' && s8Off.queued && /1 change queued/.test(s8Off.pill), JSON.stringify(s8Off));

  // Reconnect -> replays queued POST
  online = true;
  await ctx.setOffline(false);
  await page.waitForTimeout(450);
  const s8On = await page.evaluate(() => window.ZefoxOfflineDB.getState());
  check('step8: reconnect replays queued write and drains pending to 0', postLog.length === 1 && /Offline task/.test(postLog[0].body) && s8On.pending === 0, JSON.stringify({ posts: postLog.length, s8On }));

  // Permanent 400 -> failed state with Retry/Discard -> Discard & clearAll
  online = false; force400 = true;
  await ctx.setOffline(true);
  await page.evaluate(async () => {
    const base = window.LIFEOS_SUPABASE.url;
    const hdr = { apikey: window.LIFEOS_SUPABASE.key, Authorization: 'Bearer fake-token', 'Content-Type': 'application/json' };
    await fetch(base + '/rest/v1/zefox_tasks', { method: 'POST', headers: hdr, body: JSON.stringify({ title: 'Bad row' }) });
  });
  online = true;
  await ctx.setOffline(false);
  await page.waitForTimeout(450);
  const failInfo = await page.evaluate(() => ({
    st: window.ZefoxOfflineDB.getState(),
    hasRetry: !!document.getElementById('pwa-net-retry'),
    hasDiscard: !!document.getElementById('pwa-net-discard'),
  }));
  await page.click('#pwa-net-discard');
  await page.waitForTimeout(150);
  await page.evaluate(() => window.ZefoxOfflineDB.clearAll());
  const afterClear = await page.evaluate(() => window.ZefoxOfflineDB.getState());
  check('step8: 4xx marks item failed (Retry/Discard) without loop; clearAll wipes cleanly', failInfo.st.failed === 1 && failInfo.hasRetry && failInfo.hasDiscard && afterClear.failed === 0 && afterClear.pending === 0, JSON.stringify({ failInfo, afterClear }));
  await ctx.close();
}

/* ---------- 10. Step 9 (Notes, Exams, Projects, Travel live CRUD + 360px overflow) ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push('step9: ' + e.message));
  let seq = 1;
  const store = { zefox_notes: [], zefox_exams: [], zefox_exam_topics: [], zefox_projects: [], zefox_project_steps: [], zefox_trips: [], zefox_trip_items: [] };
  await page.route('**/assets/vendor/firebase-*.js', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  await page.addInitScript(() => {
    const user = { uid: 's9-uid-1', displayName: 'Aarav', email: 'aarav@example.com', emailVerified: true, providerData: [{ providerId: 'password' }], getIdToken: async () => 'fake-token', getIdTokenResult: async () => ({ claims: { role: 'authenticated' } }) };
    const authInst = { currentUser: user, onAuthStateChanged: (cb) => { setTimeout(() => cb(user), 5); return () => {}; } };
    window.firebase = { apps: [], initializeApp: () => { window.firebase.apps.push({}); }, auth: () => authInst };
  });
  await page.route('https://gbrmeyndliitmxhhqydj.supabase.co/rest/v1/**', async (r) => {
    const u = new URL(r.request().url());
    const tbl = u.pathname.split('/').pop();
    const m = r.request().method();
    if (tbl === 'zefox_profiles') return r.fulfill({ status: 200, contentType: 'application/json', body: '[{"full_name":"Aarav","age_band":"adult","consent_status":"self","onboarding_completed_at":"2026-12-01T00:00:00Z"}]' });
    if (!store[tbl]) return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    if (m === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(store[tbl]) });
    if (m === 'POST') {
      const row = Object.assign({ id: seq++, created_at: '2026-12-17T08:00:00Z', updated_at: '2026-12-17T08:00:00Z' }, JSON.parse(r.request().postData() || '{}'));
      store[tbl].push(row);
      return r.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify([row]) });
    }
    if (m === 'PATCH') {
      const id = (u.searchParams.get('id') || '').replace(/^eq\./, '');
      const patch = JSON.parse(r.request().postData() || '{}');
      store[tbl].forEach((x) => { if (String(x.id) === id) Object.assign(x, patch); });
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }
    if (m === 'DELETE') {
      const id = (u.searchParams.get('id') || '').replace(/^eq\./, '');
      store[tbl] = store[tbl].filter((x) => String(x.id) !== id);
      return r.fulfill({ status: 204, body: '' });
    }
    return r.fulfill({ status: 200, body: '[]' });
  });

  // Notes
  await page.goto(`${BASE}/notes.html`, { waitUntil: 'load' });
  await page.click('#nt-new-btn');
  await page.fill('#nt-title', 'Thermodynamics Law 1');
  await page.fill('#nt-subject', 'Physics');
  await page.fill('#nt-body', 'dU = dQ - dW');
  await page.check('#nt-pinned');
  await page.click('#nt-save');
  await page.waitForTimeout(250);
  const ntOk = await page.evaluate(() => ({ txt: document.getElementById('nt-list').textContent, ov: document.documentElement.scrollWidth <= window.innerWidth }));
  check('step9: notes.html create + pin + 0 overflow at 360px', /Thermodynamics Law 1/.test(ntOk.txt) && /Pinned/.test(ntOk.txt) && ntOk.ov, JSON.stringify(ntOk));

  // Exams
  await page.goto(`${BASE}/exams.html`, { waitUntil: 'load' });
  await page.fill('#ex-subject', 'DBMS');
  await page.fill('#ex-title', 'End-sem');
  await page.fill('#ex-date', '2026-12-28');
  await page.click('#ex-save');
  await page.waitForTimeout(250);
  await page.fill('[data-et-form] input', 'Normalization 3NF');
  await page.click('[data-et-form] button');
  await page.waitForTimeout(250);
  await page.click('[data-et-rev]');
  await page.waitForTimeout(150);
  const exOk = await page.evaluate(() => ({ txt: document.getElementById('ex-list').textContent, ov: document.documentElement.scrollWidth <= window.innerWidth }));
  check('step9: exams.html create + topic + revision counter + 0 overflow at 360px', /DBMS/.test(exOk.txt) && /Normalization 3NF/.test(exOk.txt) && /Rev ×1/.test(exOk.txt) && exOk.ov, JSON.stringify(exOk));

  // Projects
  await page.goto(`${BASE}/projects.html`, { waitUntil: 'load' });
  await page.fill('#pr-title', 'Zefox Android');
  await page.fill('#pr-area', 'Personal');
  await page.click('#pr-save');
  await page.waitForTimeout(250);
  await page.fill('[data-ps-form] input', 'Ship release AAB');
  await page.click('[data-ps-form] button');
  await page.waitForTimeout(250);
  await page.check('[data-ps-toggle]');
  await page.waitForTimeout(150);
  const prOk = await page.evaluate(() => ({ txt: document.getElementById('pr-list').textContent, ov: document.documentElement.scrollWidth <= window.innerWidth }));
  check('step9: projects.html create + milestone toggle + 0 overflow at 360px', /Zefox Android/.test(prOk.txt) && /1\/1 steps/.test(prOk.txt) && prOk.ov, JSON.stringify(prOk));

  // Travel
  await page.goto(`${BASE}/travel.html`, { waitUntil: 'load' });
  await page.fill('#tr-title', 'Winter break');
  await page.fill('#tr-dest', 'Patna');
  await page.fill('#tr-start', '2026-12-30');
  await page.fill('#tr-budget', '2500');
  await page.click('#tr-save');
  await page.waitForTimeout(250);
  await page.fill('[data-ti-form] input', 'Aadhaar card');
  await page.click('[data-ti-form] button');
  await page.waitForTimeout(250);
  await page.check('[data-ti-toggle]');
  await page.waitForTimeout(150);
  const trOk = await page.evaluate(() => ({ txt: document.getElementById('tr-list').textContent, ov: document.documentElement.scrollWidth <= window.innerWidth }));
  check('step9: travel.html create + packing item + 0 overflow at 360px', /Winter break/.test(trOk.txt) && /₹2,500/.test(trOk.txt) && /1\/1 packed/.test(trOk.txt) && trOk.ov, JSON.stringify(trOk));
  await ctx.close();
}

check('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 4).join(' | '));
await browser.close();
server.kill();
try { rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
const failed = results.filter((r) => !r.ok);
console.log(`\nStep 23 Android design smoke: ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
