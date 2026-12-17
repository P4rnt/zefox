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

check('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 4).join(' | '));
await browser.close();
server.kill();
try { rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
const failed = results.filter((r) => !r.ok);
console.log(`\nStep 23 Android design smoke: ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
