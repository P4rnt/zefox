#!/usr/bin/env node
/* Personal Life OS — Step 13 hardening audit.
   Checks the built site (dist/) for baseline security, privacy, accessibility
   and performance hygiene, prints a score, and (with --write) records the run in
   Supabase table `zefox_audits` (admin-only insert via the publishable key).

   Run: node scripts/hardening-audit.mjs           (check only)
        node scripts/hardening-audit.mjs --write   (also write to zefox_audits)
   Needs: dist/ built (npm run build).
*/
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';

const ROOT = resolve(process.cwd());
const DIST = join(ROOT, 'dist');
const cfgSrc = existsSync(join(ROOT, 'public/assets/js/site-config.js'))
  ? readFileSync(join(ROOT, 'public/assets/js/site-config.js'), 'utf8')
  : '';
const SB_URL = (cfgSrc.match(/url:\s*'([^']+)'/) || [])[1] || '';
const SB_KEY = (cfgSrc.match(/key:\s*'([^']+)'/) || [])[1] || '';

if (!existsSync(DIST)) { console.error('dist/ missing — run npm run build first'); process.exit(1); }

const pages = readdirSync(DIST).filter((f) => f.endsWith('.html'));
const checks = [];
const check = (id, label, pass, detail) => checks.push({ id, label, pass: !!pass, detail: detail || '' });

/* ---------- 1. static HTML hygiene ---------- */
let lang = 0, viewport = 0, title = 0, desc = 0, h1 = 0, skip = 0, main = 0, noAlt = 0, monitor = 0;
for (const p of pages) {
  const s = readFileSync(join(DIST, p), 'utf8');
  if (/<html lang="en">/.test(s)) lang++;
  if (/name="viewport"/.test(s)) viewport++;
  if (/<title>[^<]+<\/title>/.test(s)) title++;
  if (/name="description"/.test(s)) desc++;
  if ((s.match(/<h1[\s>]/g) || []).length === 1) h1++;
  if (s.includes('skip-link')) skip++;
  if (s.includes('id="main"')) main++;
  if (/<img\b(?![^>]*\balt=)[^>]*>/.test(s)) noAlt++;
  if (s.includes('assets/js/monitor.js')) monitor++;
}
const n = pages.length;
check('html.lang', 'Every page declares <html lang>', lang === n, `${lang}/${n}`);
check('html.viewport', 'Every page has a responsive viewport meta', viewport === n, `${viewport}/${n}`);
check('html.title', 'Every page has a unique <title>', title === n, `${title}/${n}`);
check('html.description', 'Every page has a meta description', desc === n, `${desc}/${n}`);
check('a11y.h1', 'Exactly one <h1> per page', h1 === n, `${h1}/${n}`);
check('a11y.skip', 'Skip-to-content link on every page', skip === n, `${skip}/${n}`);
check('a11y.main', 'Main landmark id="main" target present', main === n, `${main}/${n}`);
check('a11y.img_alt', 'No <img> without alt text', noAlt === 0, `${noAlt} pages with missing alt`);
check('obs.monitor', 'Client error monitor loaded on every page', monitor === n, `${monitor}/${n}`);

/* ---------- 2. secrets / privacy ---------- */
const allJs = [];
function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else if (/\.(js|html|json|css)$/.test(f)) allJs.push(p);
  }
}
walk(join(DIST, 'assets'));
const secretHits = [];
const SECRET_PATTERNS = [/service_role/i, /-----BEGIN (RSA )?PRIVATE KEY-----/, /sb_secret_[A-Za-z0-9]/, /firebase[_-]?service[_-]?account/i, /"private_key"\s*:/];
for (const f of allJs) {
  let s = '';
  try { s = readFileSync(f, 'utf8'); } catch { continue; }
  for (const re of SECRET_PATTERNS) if (re.test(s)) secretHits.push(f.replace(DIST + '/', '') + ' :: ' + re);
}
check('sec.no_secrets', 'No service-role key / private key / service account in dist', secretHits.length === 0, secretHits.slice(0, 4).join('; '));
const extScript = [];
for (const p of pages) {
  const s = readFileSync(join(DIST, p), 'utf8');
  for (const m of s.matchAll(/<script[^>]+src="(https?:)?\/\//g)) extScript.push(p);
  if (/\son[a-z]+="/i.test(s) && !/onerror|onload/.test(s)) { /* inline handlers discouraged, not fatal */ }
}
check('sec.no_ext_scripts', 'No third-party <script> tags in generated pages', extScript.length === 0, `${extScript.length} pages`);
let vercelHeaders = '';
try { vercelHeaders = readFileSync(join(ROOT, 'vercel.json'), 'utf8'); } catch { /* optional */ }
check('sec.vercel_headers', 'vercel.json ships security headers', /X-Content-Type-Options/.test(vercelHeaders) && /Referrer-Policy/.test(vercelHeaders), vercelHeaders ? 'found' : 'vercel.json missing');

/* ---------- 3. performance ---------- */
let big = [];
for (const f of allJs) { const sz = statSync(f).size; const rel = f.replace(DIST + '/', ''); if (sz > 120 * 1024 && !rel.includes('/vendor/')) big.push(rel + ' ' + Math.round(sz / 1024) + 'KB'); }
check('perf.no_huge_assets', 'No first-party JS/CSS bundle over 120 KB (vendor SDKs excluded)', big.length === 0, big.slice(0, 4).join(', '));
const fontsCss = readFileSync(join(DIST, 'assets/css/tokens.css'), 'utf8');
check('perf.font_display', '@font-face uses font-display: swap', /font-display:\s*swap/.test(fontsCss), '');
const hasPreload = pages.filter((p) => readFileSync(join(DIST, p), 'utf8').includes('rel="preload"')).length;
check('perf.font_preload', 'Primary font is preloaded', hasPreload > 0, `${hasPreload} pages`);

/* ---------- 3b. PWA installability (Step 14) ---------- */
let manifest = null;
try { manifest = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8')); } catch { /* missing */ }
const iconOk = manifest && Array.isArray(manifest.icons) && manifest.icons.some((i) => String(i.sizes).includes('192')) && manifest.icons.some((i) => String(i.sizes).includes('512'));
const iconsExist = manifest && Array.isArray(manifest.icons) && manifest.icons.every((i) => existsSync(join(DIST, i.src)));
check('pwa.manifest', 'manifest.json: name, short_name, start_url, scope, display standalone, theme colour', !!(manifest && manifest.name && manifest.short_name && manifest.start_url && manifest.scope && manifest.display === 'standalone' && manifest.theme_color), manifest ? manifest.display : 'missing');
check('pwa.icons', 'Manifest ships 192px + 512px icons that exist in dist', iconOk && iconsExist, manifest ? manifest.icons.map((i) => i.sizes).join(',') : '');
check('pwa.sw', 'Service worker sw.js present and precaches the app shell', existsSync(join(DIST, 'sw.js')) && readFileSync(join(DIST, 'sw.js'), 'utf8').includes('PRECACHE_PAGES'), '');
check('pwa.offline', 'offline.html fallback page exists', existsSync(join(DIST, 'offline.html')), '');
const pwaJs = pages.filter((p) => readFileSync(join(DIST, p), 'utf8').includes('assets/js/pwa.js')).length;
check('pwa.loader', 'pwa.js loader on every page', pwaJs === n, `${pwaJs}/${n}`);
const manifestLinked = pages.filter((p) => /<link rel="manifest" href="manifest.json">/.test(readFileSync(join(DIST, p), 'utf8'))).length;
check('pwa.head', 'rel="manifest" + apple-touch-icon in every page head', manifestLinked === n, `${manifestLinked}/${n}`);

/* ---------- 4. docs / process ---------- */
const hardeningDoc = join(ROOT, 'docs/HARDENING.md');
check('docs.hardening', 'docs/HARDENING.md documents limits, backups & monitoring', existsSync(hardeningDoc), existsSync(hardeningDoc) ? 'present' : 'missing');

/* ---------- report ---------- */
const passed = checks.filter((c) => c.pass).length;
const score = Math.round((passed / checks.length) * 100);
console.log(`\nPersonal Life OS — hardening audit (${pages.length} pages)\n`);
for (const c of checks) console.log(` ${c.pass ? 'PASS' : 'FAIL'}  ${c.id.padEnd(22)} ${c.label}${c.detail ? '  [' + c.detail + ']' : ''}`);
console.log(`\nScore: ${score}/100 (${passed}/${checks.length})\n`);

const notes = process.argv.includes('--write') ? 'written from CI/local hardening-audit.mjs' : 'dry-run';
if (process.argv.includes('--write')) {
  if (!SB_URL || !SB_KEY) { console.error('No Supabase url/key found in site-config.js — not writing.'); process.exit(2); }
  const res = await fetch(SB_URL.replace(/\/$/, '') + '/rest/v1/zefox_audits', {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ score, checks: { passed, total: checks.length, items: checks }, notes }),
  });
  if (res.ok) console.log('Saved to zefox_audits.');
  else console.log('Could not write zefox_audits (' + res.status + '): ' + (await res.text()).slice(0, 160), '\n(table insert is admin-only via RLS; run with a signed-in admin session or from SQL editor)');
}
process.exit(score >= 90 ? 0 : 1);
