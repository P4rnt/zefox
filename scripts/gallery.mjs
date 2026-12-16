/* Personal Life OS — renders all 152 screen blueprint previews to PNG.
   Usage: npm run gallery         (writes public/gallery/<SCREEN-ID>.png)
   The PNGs are committed so the gallery works even before the first CI run. */
import { chromium as pw } from 'playwright-core';
import chromium from '@sparticuz/chromium';
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, DIST } from './lib/html.mjs';

const modules = JSON.parse(readFileSync(resolve(ROOT, 'src/data/modules.json'), 'utf8'));
const OUT = resolve(ROOT, 'public/gallery');
mkdirSync(OUT, { recursive: true });

const only = process.argv[2]; // optional screen id filter
const all = [];
modules.forEach((m) => m.screens.forEach((s, i) => all.push({ m, s, i })));
const targets = only ? all.filter((x) => x.s.id === only) : all;

async function main() {
  let exe = null;
  try { exe = await chromium.executablePath(); } catch (e) { exe = process.env.CHROMIUM_PATH || null; }
  const browser = await pw.launch({
    executablePath: exe || undefined,
    args: [...chromium.args, '--font-render-hinting=none'],
    headless: true,
    env: { ...process.env, LD_LIBRARY_PATH: '/tmp/al2023libs/lib:' + (process.env.LD_LIBRARY_PATH || '') },
  });
  const page = await browser.newPage({ viewport: { width: 340, height: 470 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE:', m.text()); });
  const iconScript = readFileSync(resolve(DIST, 'assets/js/icons.js'), 'utf8');
  const sampleScript = readFileSync(resolve(DIST, 'assets/js/samples.js'), 'utf8');
  const renderScript = readFileSync(resolve(DIST, 'assets/js/screen-render.js'), 'utf8');
  const css = ['tokens.css', 'main.css', 'screen.css'].map((f) => readFileSync(resolve(DIST, 'assets/css', f), 'utf8')).join('\n');

  for (const { m, s, i } of targets) {
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      ${css}
      html,body{margin:0;background:#fdf9f0;}
      .frame{width:340px;height:470px;padding:10px;box-sizing:border-box;overflow:hidden;background:#fdf9f0;}
      .inner{border:2px solid #141414;border-radius:22px;height:100%;padding:10px 11px;box-sizing:border-box;overflow:hidden;background:#fdf9f0;}
      .ph-head{margin-bottom:6px}
    </style></head><body><div class="frame"><div class="inner" id="root"></div></div>
    <script>${iconScript}<\/script><script>${sampleScript}<\/script><script>${renderScript}<\/script>
    <script>(function(){
      var mod = ${JSON.stringify({ slug: m.slug, name: m.name, tint: m.tint, icon: m.icon, desc: m.desc })};
      var scr = ${JSON.stringify(s)};
      var data = window.LIFEOS_SAMPLES.moduleSample(mod, scr, ${i});
      document.getElementById('root').innerHTML = window.LIFEOS_RENDER.renderPhone(data);
    })();<\/script></body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(80);
    const buf = await page.screenshot({ type: 'png' });
    writeFileSync(resolve(OUT, `${s.id}.png`), buf);
    if (!only) process.stdout.write(`\r  rendered ${targets.indexOf(targets.find(t=>t.s.id===s.id))+1}/${targets.length} ${s.id}   `);
  }
  await browser.close();
  console.log(`\n✅ Gallery: ${targets.length} screen PNGs → ${OUT}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
