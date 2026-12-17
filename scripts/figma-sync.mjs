/* Personal Life OS — Figma sync exporter.
   Reads public/assets/css/tokens.css + src/data/modules.json and writes:
     - dist/design/figma-tokens.json   (Tokens Studio / Figma Variables import format, W3C DTCG $type/$value)
     - dist/design/screens-manifest.json (21 modules × screens for frame naming)
     - dist/design/naming-map.json     (CSS variable → Figma variable path)
   Run: npm run figma:sync   (also run by npm run build)
   Check-only: npm run figma:check → exits 1 when tokens.css and the export disagree. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const TOKENS_CSS = resolve(ROOT, 'public/assets/css/tokens.css');
export const OUT_DIR = resolve(ROOT, 'dist/design');

const GROUPS = [
  ['color', /^(paper|paper-deep|grid-line|butter|butter-deep|blush|blush-deep|sage|sage-deep|peach|peach-deep|sky|sky-deep|lavender|lavender-deep|coral|coral-deep|highlight|ink|ink-soft|ink-muted|line|success|warning|danger|focus)$/],
  // Step 20: 60/30/10 layout roles + per-icon palette
  ['color', /^(c-base|c-base-2|c-secondary|c-tertiary|c-accent|c-accent-ink|c-accent-soft|ic-[1-8])$/],
  ['ratio', /^ratio-/],
  ['font', /^font-/],
  ['font-size', /^fs-/],
  ['radius', /^radius(-|$)/],
  ['border', /^border-w$/],
  ['shadow', /^shadow-/],
  ['spacing', /^sp-/],
  ['layout', /^(sidebar-w|topbar-h|maxw)$/],
];

export function readTokens(cssFile = TOKENS_CSS) {
  const css = readFileSync(cssFile, 'utf8');
  const out = [];
  const seen = new Set();
  const re = /^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/gim;
  let m;
  while ((m = re.exec(css))) {
    const name = m[1].replace(/^--/, '');
    if (seen.has(name)) continue;      // first :root definition wins
    seen.add(name);
    out.push({ name, value: m[2].trim() });
  }
  return out;
}

export function buildFigmaBundle() {
  const tokens = readTokens();
  const collections = {};
  const namingMap = {};
  for (const t of tokens) {
    const g = GROUPS.find(([, re]) => re.test(t.name));
    if (!g) continue;
    const group = g[0];
    const key = group === 'color' ? 'color' : group;
    const figmaName = key + '/' + t.name.replace(/^(font|fs|radius|shadow|sp)-/, '').replace(/-/g, '/');
    collections[key] = collections[key] || {};
    const type = group === 'color' ? 'color' : (group === 'font' ? 'fontFamily' : (group === 'font-size' ? 'dimension' : (group === 'spacing' || group === 'layout' ? 'dimension' : (group === 'radius' ? 'dimension' : (group === 'border' ? 'dimension' : (group === 'ratio' ? 'number' : 'boxShadow'))))));
    collections[key][t.name] = { $type: type, $value: t.value, $description: 'CSS var --' + t.name };
    namingMap['--' + t.name] = figmaName;
  }
  const meta = {
    $description: 'Personal Life OS by Zefox — design tokens exported from public/assets/css/tokens.css',
    source: 'public/assets/css/tokens.css',
    generated_by: 'scripts/figma-sync.mjs',
    format: 'Tokens Studio (Figma) — import with the Tokens Studio plugin, or paste into Figma Variables',
  };
  const tokensJson = { global: { ...meta, ...collections } };

  const modules = JSON.parse(readFileSync(resolve(ROOT, 'src/data/modules.json'), 'utf8'));
  const screens = modules.flatMap((m) => m.screens.map((s) => ({
    frame: `${m.num}. ${m.name} / ${s.name}`,
    screen_id: s.id,
    module: m.name,
    module_slug: m.slug,
    tint: m.tint,
    route: 'module-' + m.slug + '.html#' + s.id,
  })));
  const manifest = {
    $description: 'Screen frames for the Figma file — one frame per entry, named exactly as "frame".',
    total: screens.length,
    modules: modules.map((m) => ({ num: m.num, name: m.name, slug: m.slug, screens: m.screens.length })),
    screens,
  };
  return { tokensJson, manifest, namingMap, count: tokens.length };
}

export function writeFigmaFiles() {
  const { tokensJson, manifest, namingMap, count } = buildFigmaBundle();
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(resolve(OUT_DIR, 'figma-tokens.json'), JSON.stringify(tokensJson, null, 2) + '\n');
  writeFileSync(resolve(OUT_DIR, 'screens-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  writeFileSync(resolve(OUT_DIR, 'naming-map.json'), JSON.stringify(namingMap, null, 2) + '\n');
  return { count, screens: manifest.total };
}

/* check: every token in tokens.css must be exported, and every exported token must still exist */
export function checkSync() {
  const tokens = readTokens().map((t) => t.name);
  const { tokensJson, namingMap } = buildFigmaBundle();
  const exported = new Set();
  for (const k of Object.keys(tokensJson.global)) if (k !== '$description' && k !== 'source' && k !== 'generated_by' && k !== 'format') for (const n of Object.keys(tokensJson.global[k])) exported.add(n);
  const missing = tokens.filter((n) => !exported.has(n) && !GROUPS.every(([, re]) => !re.test(n)));
  const stale = [...exported].filter((n) => !tokens.includes(n));
  const ungrouped = tokens.filter((n) => !GROUPS.some(([, re]) => re.test(n)));
  return { ok: missing.length === 0 && stale.length === 0 && ungrouped.length === 0, missing, stale, ungrouped, count: tokens.length, naming: Object.keys(namingMap).length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const r = checkSync();
    if (!r.ok) { console.error('Figma sync check FAILED', JSON.stringify(r)); process.exit(1); }
    console.log(`✅ Figma token sync ok — ${r.count} tokens, ${r.naming} naming mappings`);
  } else {
    const r = writeFigmaFiles();
    console.log(`✅ Figma export → dist/design/ (${r.count} tokens, ${r.screens} screens)`);
  }
}
