/* Personal Life OS — Step 24: the site map (HTML page + sitemap.xml from one registry).
   Source of truth: src/data/sitemap.json (+ the 21 modules from src/data/modules.json).
   Both the human-readable sitemap.html and the machine sitemap.xml are generated from
   buildSitemapData() so a page can never be in one and missing from the other. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, readModules, publicShell, esc } from '../../scripts/lib/html.mjs';

const TINT = (t) => (t === 'lav' ? 'lavender' : t);

export function buildSitemapData() {
  const raw = JSON.parse(readFileSync(resolve(ROOT, 'src/data/sitemap.json'), 'utf8'));
  const modules = readModules();
  const sections = raw.sections.map((sec) => {
    let items = (sec.items || []).slice();
    if (sec.dynamic === 'modules') {
      items = modules.map((m) => ({
        href: `module-${m.slug}.html`,
        label: m.name.replace(' / Today', ''),
        desc: m.desc,
        icon: m.icon,
        tint: m.tint,
        count: m.count,
        meta: `Module ${m.num}`,
      }));
    }
    return { ...sec, items };
  });
  const all = sections.flatMap((s) => s.items.map((it) => ({ ...it, section: s.id })));
  return { ...raw, sections, all, total: all.length, moduleCount: modules.length };
}

/* ---------- machine-readable sitemap.xml ---------- */
export function buildSitemapXml(model, lastmod) {
  const base = model.siteUrl.replace(/\/$/, '');
  const urls = [];
  for (const sec of model.sections) {
    if (sec.xml === false) continue;
    for (const it of sec.items) {
      if (it.noindex) continue;
      const priority = it.priority || sec.priority || '0.5';
      const url = it.href === 'index.html' ? `${base}/` : `${base}/${it.href}`;
      urls.push({ url, priority, changefreq: it.changefreq || sec.changefreq || 'monthly' });
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u.url}</loc><lastmod>${lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`;
}

/* ---------- human-readable sitemap.html ---------- */
const arrow = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;

function cardHtml(it, sec) {
  const label = it.label === 'Home' ? 'Home' : it.label;
  const badge = it.noindex
    ? '<span class="smap-tag is-muted">noindex</span>'
    : (sec.badge ? `<span class="smap-tag is-signed">${esc(sec.badge)}</span>` : '');
  const count = it.count ? `<span class="smap-count">${it.count} screens</span>` : '';
  const meta = it.meta ? `<span class="smap-meta">${esc(it.meta)}</span>` : '';
  const ico = it.icon
    ? `<span class="smap-ico" style="background:var(--${TINT(it.tint || sec.tint)})" data-smap-icon="${esc(it.icon)}" aria-hidden="true"></span>`
    : `<span class="smap-ico is-num" style="background:var(--${TINT(sec.tint)})" aria-hidden="true">${meta ? esc(it.meta.replace('Module ', '')) : ''}</span>`;
  return `<li class="smap-item" data-smap-item data-search="${esc((it.label + ' ' + it.desc + ' ' + it.href + ' ' + (it.meta || '')).toLowerCase())}">
      <a class="smap-card" href="${esc(it.href)}">
        ${ico}
        <span class="smap-body">
          <span class="smap-top"><b class="smap-label">${esc(label)}</b>${badge}${count}</span>
          <span class="smap-desc">${esc(it.desc)}</span>
          <span class="smap-path">${esc(it.href)}</span>
        </span>
        <span class="smap-go" aria-hidden="true">${arrow}</span>
      </a>
    </li>`;
}

export function buildSitemapPage(model) {
  const chips = model.sections.map((s) => `<a class="smap-chip" href="#smap-${esc(s.id)}"><i style="background:var(--${TINT(s.tint)})" aria-hidden="true"></i>${esc(s.label)}<span>${s.items.length}</span></a>`).join('');

  const sections = model.sections.map((s) => `
    <section class="smap-sec reveal" id="smap-${esc(s.id)}" data-smap-section>
      <div class="smap-sec-head">
        <div class="smap-sec-ico" style="background:var(--${TINT(s.tint)})" aria-hidden="true"></div>
        <div>
          <div class="psec-kicker">${esc(s.kicker)}</div>
          <h2 class="smap-h">${esc(s.label)}</h2>
          <p class="smap-sub">${esc(s.desc)}</p>
        </div>
      </div>
      <ul class="smap-grid">
    ${s.items.map((it) => cardHtml(it, s)).join('\n    ')}
      </ul>
    </section>`).join('');

  const main = `
  <main id="main">
    <section class="pinfo-hero smap-hero">
      <div class="kicker reveal">Site map</div>
      <h1 class="reveal" style="--d:60ms">Every page, <em>one map</em>.</h1>
      <p class="reveal" style="--d:120ms">The complete map of Personal Life OS — every public page, the signed-in planner and Second Brain Quest screens, all 21 module pages, the account and consent flow, and every legal page. Search it, or jump to a section. The same list powers <a href="sitemap.xml"><b>sitemap.xml</b></a> for search engines.</p>
      <div class="smap-stats reveal" style="--d:180ms">
        <div class="smap-stat"><b>${model.total}</b><span>pages mapped</span></div>
        <div class="smap-stat"><b>${model.sections.length}</b><span>sections</span></div>
        <div class="smap-stat"><b>${model.moduleCount}</b><span>module pages</span></div>
        <div class="smap-stat"><b>152</b><span>screen designs</span></div>
      </div>
    </section>
    <section class="pinfo-body smap-wrap">
      <div class="smap-tools reveal">
        <label class="smap-search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
          <input type="search" id="smap-filter" placeholder="Filter pages — try “habit”, “quest”, “privacy”…" aria-label="Filter pages in the site map" autocomplete="off">
          <span class="smap-found" id="smap-found" role="status" aria-live="polite"></span>
        </label>
        <nav class="smap-chips" aria-label="Site map sections">${chips}</nav>
      </div>
      <p class="smap-empty" id="smap-empty" hidden>No page matches that search. <button type="button" class="btn-link" id="smap-clear">Clear filter</button></p>
      ${sections}
      <section class="smap-sec smap-machine reveal" aria-label="Machine-readable sitemap">
        <h2 class="smap-h">For search engines</h2>
        <p class="smap-sub">The same registry generates the XML sitemap and the robots rules. Private pages (account admin tools, one-time token pages) are never listed.</p>
        <div class="smap-files">
          <a class="smap-file" href="sitemap.xml"><b>sitemap.xml</b><span>All indexable pages with priority and update frequency</span></a>
          <a class="smap-file" href="robots.txt"><b>robots.txt</b><span>Crawl rules + pointer to sitemap.xml</span></a>
        </div>
      </section>
      <div class="smap-foot reveal">
        <a class="btn primary pill-lg" href="index.html">Back to home ${arrow}</a>
        <a class="btn pill-lg" href="features.html">See what’s inside</a>
        <a class="btn pill-lg" href="download.html#android">Download the Android app</a>
      </div>
    </section>
  </main>`;

  return publicShell({
    title: 'Site map',
    description: 'Site map of Personal Life OS — every page on the site: features, download, planner, Second Brain Quest, 21 module pages, account, legal and docs.',
    page: 'sitemap',
    active: '',
    main,
    scripts: ['assets/js/sitemap.js'],
    extraHead: '<link rel="stylesheet" href="assets/css/sitemap.css">',
  });
}
