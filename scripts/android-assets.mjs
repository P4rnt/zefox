#!/usr/bin/env node
/* Personal Life OS — Step 23: Android asset + icon-ratio generator.
 *
 * One canonical source of truth for every Android icon, so the fox mark is never
 * squashed or re-cropped at a different density:
 *
 *   public/assets/img/logo-mark.svg   (64×64 viewBox — the browser favicon source)
 *          │  render at 4× (256px) in Chromium, no dependencies beyond playwright-core
 *          ▼
 *   public/assets/img/android/
 *     android-mark-1024.png        master, transparent, 1:1 square
 *     android-mark-512.png         manifest / web-side preview
 *     android-icon-192.png         <link rel="icon" … sizes="192x192"> for the android design
 *     android-maskable-512.png     maskable PWA icon (safe zone 80% = 409.6px)
 *
 *   android/app/src/main/res/
 *     mipmap-mdpi|hdpi|xhdpi|xxhdpi|xxxhdpi/
 *       ic_launcher.png            48 / 72 / 96 / 144 / 192   (legacy square, 1:1)
 *       ic_launcher_round.png      48 / 72 / 96 / 144 / 192   (legacy round, 1:1)
 *       ic_launcher_foreground.png 108 / 162 / 216 / 324 / 432 (adaptive foreground, 1:1, 66dp safe circle)
 *     drawable-port-{mdpi..xxxhdpi}/splash.png, drawable-land-{mdpi..xxxhdpi}/splash.png, drawable/splash.png
 *
 * Fixed Android ratio: every exported bitmap is 1:1 (square) and the fox mark is
 * drawn at the SAME relative size inside a fixed padded viewport. Ratios:
 *   adaptive foreground plate = 108dp, safe zone = 66dp (the mark fits in ~56dp)
 *   legacy launcher = 48dp, legacy round = 48dp
 *   maskable = 512px with 80% safe zone
 *
 * Run:  node scripts/android-assets.mjs            (writes all assets)
 *       node scripts/android-assets.mjs --check    (only verifies sizes, no writes)
 */
import { chromium as pw } from 'playwright-core';
import chromium from '@sparticuz/chromium';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT } from './lib/html.mjs';

const PUB_IMG = resolve(ROOT, 'public/assets/img');
const AND_IMG = resolve(PUB_IMG, 'android');
const RES = resolve(ROOT, 'android/app/src/main/res');
const CHECK_ONLY = process.argv.includes('--check');

const PAPER = '#fdf9f0';
const BUTTER = '#fbe9a6';
const INK = '#141414';

/* Android density buckets → legacy launcher size (dp 48) and adaptive foreground (dp 108). */
const BUCKETS = [
  ['mdpi', 48, 108],
  ['hdpi', 72, 162],
  ['xhdpi', 96, 216],
  ['xxhdpi', 144, 324],
  ['xxxhdpi', 192, 432],
];

/* Splash canvases per density (portrait + landscape), matching the Capacitor template sizes. */
const SPLASH = [
  ['drawable-port-mdpi', 320, 480], ['drawable-port-hdpi', 480, 800], ['drawable-port-xhdpi', 720, 1280],
  ['drawable-port-xxhdpi', 960, 1600], ['drawable-port-xxxhdpi', 1280, 1920],
  ['drawable-land-mdpi', 480, 320], ['drawable-land-hdpi', 800, 480], ['drawable-land-xhdpi', 1280, 720],
  ['drawable-land-xxhdpi', 1600, 960], ['drawable-land-xxxhdpi', 1920, 1280],
  ['drawable', 480, 320],
];

const LOGO_SVG = readFileSync(resolve(PUB_IMG, 'logo-mark.svg'), 'utf8');

/* Pull the inner art out of logo-mark.svg (everything except the butter <rect> plate). */
function foxInner() {
  const m = LOGO_SVG.match(/<rect[^>]*\/>([\s\S]*)<\/svg>/);
  return m ? m[1].trim() : '';
}
const FOX = foxInner();

/* Compose one square icon as inline SVG with an explicit viewBox — this is the ratio lock.
 * plate: 'adaptive'  → transparent 108dp canvas, fox centred in the 66dp safe circle (~56dp tall)
 *        'legacy'    → butter rounded plate (radius 22%) + ink outline, fox inset 10%
 *        'round'     → butter circle + ink outline, fox inset 16%
 *        'maskable'  → butter full-bleed square, fox inset to an 80% safe zone
 *        'mark'      → transparent square containing just the fox mark (inset 8% padding)
 */
function iconSvg(kind) {
  const P = 'viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"';
  if (kind === 'adaptive') {
    // 108dp plate → 100 units. Safe circle diameter 66dp = 61.1 units. Fox drawn at 52 units wide, centred.
    const size = 52;
    const off = (100 - size) / 2;
    return `<svg ${P}><g transform="translate(${off} ${off}) scale(${size / 64})">${FOX}</g></svg>`;
  }
  if (kind === 'mark') {
    const size = 86;
    const off = (100 - size) / 2;
    return `<svg ${P}><g transform="translate(${off} ${off}) scale(${size / 64})">${FOX}</g></svg>`;
  }
  if (kind === 'legacy' || kind === 'round' || kind === 'maskable') {
    const plate = kind === 'round'
      ? `<circle cx="50" cy="50" r="47" fill="${BUTTER}" stroke="${INK}" stroke-width="6"/>`
      : (kind === 'maskable'
        ? `<rect x="0" y="0" width="100" height="100" fill="${BUTTER}"/>`
        : `<rect x="4" y="4" width="92" height="92" rx="21" fill="${BUTTER}" stroke="${INK}" stroke-width="6"/>`);
    const size = kind === 'round' ? 56 : (kind === 'maskable' ? 62 : 68);
    const off = (100 - size) / 2;
    return `<svg ${P}>${plate}<g transform="translate(${off} ${off}) scale(${size / 64})">${FOX}</g></svg>`;
  }
  return `<svg ${P}><rect width="100" height="100" fill="${PAPER}"/></svg>`;
}

/* Splash: paper background, fox plate in the middle (same 1:1 mark, never stretched). */
function splashSvg(w, h) {
  const side = Math.round(Math.min(w, h) * 0.32);
  const x = Math.round((w - side) / 2);
  const y = Math.round((h - side) / 2);
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${w}" height="${h}" fill="${PAPER}"/>
  <g transform="translate(${x} ${y})">
    <rect x="5" y="5" width="${side - 10}" height="${side - 10}" rx="${Math.round(side * 0.22)}" fill="${BUTTER}" stroke="${INK}" stroke-width="${Math.max(2, Math.round(side * 0.045))}"/>
    <g transform="translate(${Math.round(side * 0.16)} ${Math.round(side * 0.16)}) scale(${(side * 0.68) / 64})">${FOX}</g>
  </g>
</svg>`;
}

function expectedFiles() {
  const list = [];
  list.push([resolve(AND_IMG, 'android-mark-1024.png'), 1024, 1024]);
  list.push([resolve(AND_IMG, 'android-mark-512.png'), 512, 512]);
  list.push([resolve(AND_IMG, 'android-icon-192.png'), 192, 192]);
  list.push([resolve(AND_IMG, 'android-maskable-512.png'), 512, 512]);
  list.push([resolve(AND_IMG, 'android-maskable-192.png'), 192, 192]);
  for (const [bucket, legacy, adaptive] of BUCKETS) {
    list.push([resolve(RES, `mipmap-${bucket}/ic_launcher.png`), legacy, legacy]);
    list.push([resolve(RES, `mipmap-${bucket}/ic_launcher_round.png`), legacy, legacy]);
    list.push([resolve(RES, `mipmap-${bucket}/ic_launcher_foreground.png`), adaptive, adaptive]);
  }
  for (const [dir, w, h] of SPLASH) list.push([resolve(RES, `${dir}/splash.png`), w, h]);
  return list;
}

/* Capacitor config guard: `server.appStartPath` is appended to the local URL WITHOUT a slash by
   Capacitor 7 (Bridge.java: appUrl = localUrl; appUrl += appUrlPath), so a value like "index.html"
   produces "https://localhostindex.html/" and the app opens on "Web page not available".
   The WebView already serves index.html at "/", so appStartPath and server.url must stay unset. */
function checkCapConfig() {
  let bad = 0;
  const cfgFile = resolve(ROOT, 'capacitor.config.json');
  let cfg = null;
  try { cfg = JSON.parse(readFileSync(cfgFile, 'utf8')); } catch (e) { console.log('capacitor.config.json is not valid JSON'); return 1; }
  const server = cfg.server || {};
  if (server.appStartPath) { console.log('capacitor.config.json: server.appStartPath is set ("' + server.appStartPath + '") — Capacitor 7 concatenates it without a slash and the app opens on "Web page not available". Remove it.'); bad++; }
  if (server.url) { console.log('capacitor.config.json: server.url is set ("' + server.url + '") — the APK would load a remote page instead of the bundled dist/.'); bad++; }
  if (cfg.webDir !== 'dist') { console.log('capacitor.config.json: webDir should be "dist" (found "' + cfg.webDir + '")'); bad++; }
  if (cfg.appId !== 'io.zefox.lifeos') { console.log('capacitor.config.json: appId should be io.zefox.lifeos (found "' + cfg.appId + '")'); bad++; }
  return bad;
}

function check() {
  let bad = 0;
  bad += checkCapConfig();
  for (const [file, w, h] of expectedFiles()) {
    if (!existsSync(file)) { console.log('MISSING', file); bad++; continue; }
    const buf = readFileSync(file);
    // PNG IHDR: width at byte 16..20, height at 20..24 (big-endian)
    const pw = buf.readUInt32BE(16), ph = buf.readUInt32BE(20);
    if (pw !== w || ph !== h) { console.log(`WRONG SIZE ${file} → ${pw}×${ph} (expected ${w}×${h})`); bad++; }
  }
  console.log(bad ? `\n${bad} android check(s) failed — run: node scripts/android-assets.mjs` : `\nAll ${expectedFiles().length} android assets are on the fixed ratio ✓ (capacitor.config.json OK)`);
  process.exit(bad ? 1 : 0);
}

if (CHECK_ONLY) check();

async function main() {
  mkdirSync(AND_IMG, { recursive: true });
  let exe = null;
  try { exe = await chromium.executablePath(); } catch { exe = process.env.CHROMIUM_PATH || null; }
  const browser = await pw.launch({
    executablePath: exe || undefined,
    args: [...chromium.args, '--font-render-hinting=none', '--no-sandbox', '--disable-dev-shm-usage'],
    headless: true,
    env: { ...process.env, LD_LIBRARY_PATH: '/tmp/al2023libs/lib:' + (process.env.LD_LIBRARY_PATH || '') },
  });
  const page = await browser.newPage({ deviceScaleFactor: 1 });

  /* Render one square SVG into a PNG buffer at an exact pixel size. */
  async function renderSquare(kind, size) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;padding:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${iconSvg(kind)}</body></html>`);
    return await page.screenshot({ type: 'png', omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  }
  async function renderRect(svg, w, h) {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;padding:0;background:${PAPER}}svg{display:block}</style></head><body>${svg}</body></html>`);
    return await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: w, height: h } });
  }

  const writes = [];
  const put = (file, buf) => { mkdirSync(resolve(file, '..'), { recursive: true }); writeFileSync(file, buf); writes.push(file.replace(ROOT + '/', '')); };

  put(resolve(AND_IMG, 'android-mark-1024.png'), await renderSquare('mark', 1024));
  put(resolve(AND_IMG, 'android-mark-512.png'), await renderSquare('mark', 512));
  put(resolve(AND_IMG, 'android-icon-192.png'), await renderSquare('legacy', 192));
  put(resolve(AND_IMG, 'android-maskable-512.png'), await renderSquare('maskable', 512));
  put(resolve(AND_IMG, 'android-maskable-192.png'), await renderSquare('maskable', 192));

  for (const [bucket, legacy, adaptive] of BUCKETS) {
    put(resolve(RES, `mipmap-${bucket}/ic_launcher.png`), await renderSquare('legacy', legacy));
    put(resolve(RES, `mipmap-${bucket}/ic_launcher_round.png`), await renderSquare('round', legacy));
    put(resolve(RES, `mipmap-${bucket}/ic_launcher_foreground.png`), await renderSquare('adaptive', adaptive));
  }
  for (const [dir, w, h] of SPLASH) {
    put(resolve(RES, `${dir}/splash.png`), await renderRect(splashSvg(w, h), w, h));
  }
  await browser.close();
  console.log(`Wrote ${writes.length} android assets at the fixed 1:1 ratio:`);
  console.log(writes.slice(0, 12).map((f) => '  ' + f).join('\n'));
  console.log('  …');
  console.log('Icon ratio lock: every bitmap is 1:1; adaptive foreground = 108dp plate with a 66dp safe circle (fox 52dp); legacy = 48dp; maskable = 80% safe zone.');
}
main().catch((e) => { console.error(e); process.exit(1); });
