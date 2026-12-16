/* Personal Life OS — build helpers (pure Node, no dependencies) */
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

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
<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
<link rel="preload" href="assets/fonts/archivo-black-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/css/tokens.css">
<link rel="stylesheet" href="assets/css/main.css">
<link rel="stylesheet" href="assets/css/components.css">
<link rel="stylesheet" href="assets/css/screen.css">
${extraHead}
</head>
<body data-page="${esc(page)}">
<div class="sidebar-scrim" id="sidebar-scrim"></div>
<div class="shell">
  <aside class="sidebar" id="sidebar" aria-label="Primary navigation"></aside>
  <div class="main-col">
    <header class="topbar">
      <button class="menu-toggle" id="menu-toggle" aria-label="Open navigation"></button>
      <nav class="crumbs" aria-label="Breadcrumb">${crumbs}</nav>
      <div class="spacer"></div>
      <label class="search-box">${inlineIcon('search')}<input type="search" id="site-search" placeholder="Search 152 screens…" aria-label="Search screens"></label>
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
</body>
</html>`;
}
