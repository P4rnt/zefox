/* Step 23 visual check — captures the browser design + Android design for the landing,
   download page, community page and the signed-in Today shell (local preview on :4199).
   Run: LD_LIBRARY_PATH=/tmp/al2023libs/lib node scripts/shoot-step23.mjs
        add --docs to write into docs/screenshots/step23 (committed reference shots). */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.argv.includes('--docs') ? resolve(ROOT, 'docs/screenshots/step23') : resolve(ROOT, '.local/step23-shots');
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE || 'http://127.0.0.1:4199';

const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'] });

async function shoot(name, url, { viewport = { width: 1280, height: 900 }, full = false } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 }).catch((e) => errs.push('goto: ' + e.message));
  await page.waitForTimeout(500);
  if (full) {
    // scroll to the bottom so IntersectionObserver reveal-on-scroll fires for every section
    await page.evaluate(async () => {
      const step = Math.max(300, Math.round(window.innerHeight * 0.8));
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 90));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(450);
  }
  await page.screenshot({ path: resolve(OUT, name + '.png'), fullPage: full });
  const design = await page.evaluate(() => document.documentElement.getAttribute('data-design'));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(name.padEnd(34), 'design=' + design, 'overflow=' + overflow, errs.length ? errs.join(' | ') : '');
  await ctx.close();
}

await shoot('browser-landing', BASE + '/index.html?design=browser');
await shoot('android-landing', BASE + '/index.html?design=android', { viewport: { width: 390, height: 844 } });
await shoot('android-section-browser', BASE + '/index.html?design=browser', { full: true });
await shoot('browser-today', BASE + '/today.html?design=browser');
await shoot('android-today', BASE + '/today.html?design=android', { viewport: { width: 390, height: 844 } });
await shoot('android-community', BASE + '/community.html?design=android', { viewport: { width: 390, height: 844 } });
await shoot('android-share', BASE + '/share.html?design=android', { viewport: { width: 390, height: 844 } });
await browser.close();
console.log('saved to', OUT);
