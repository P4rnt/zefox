/* Personal Life OS — static site interactions:
   - hash-based screen deep-links (#/screen/CODE) on module pages
   - template lightbox
   - mobile sidebar
   - copy buttons */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- sidebar (mobile) ---------- */
  function initSidebar() {
    const sb = $('#sidebar'); if (!sb) return;
    const scrim = $('#sidebar-scrim');
    const btn = $('#menu-toggle');
    const open = (v) => { sb.classList.toggle('open', v); scrim && scrim.classList.toggle('show', v); };
    btn && btn.addEventListener('click', () => open(true));
    scrim && scrim.addEventListener('click', () => open(false));
    $$('#sidebar a').forEach((a) => a.addEventListener('click', () => open(false)));
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });
  }

  /* ---------- template lightbox ---------- */
  function initTemplate() {
    const btn = $('#template-preview-btn'); if (!btn) return;
    const backdrop = $('#template-modal'); if (!backdrop) return;
    const close = () => { backdrop.hidden = true; backdrop.innerHTML = ''; document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const openModal = () => {
      if (!window.LIFEOS_TEMPLATE) return;
      const T = window.LIFEOS_TEMPLATE;
      const modal = el(`
        <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(T.name)} template preview">
          <button class="close-x" aria-label="Close preview">✕</button>
          <div class="row between" style="align-items:flex-start; gap:20px; margin-bottom:14px">
            <div>
              <div class="kicker">Canva free template → website design system</div>
              <h3>${esc(T.name)}</h3>
              <div class="sub">${esc(T.source)} · used as the single visual authority for all 152 screens</div>
            </div>
            <span class="tag butter">Free template</span>
          </div>
          <div class="modal-body-split">
            <div>${window.LIFEOS_TEMPLATE_PREVIEW_HTML || ''}</div>
            <div class="stack">
              <div class="tag ink" style="align-self:flex-start">Taken from the template</div>
              <table class="spec-table">
                <thead><tr><th>Template element</th><th>Website token used</th></tr></thead>
                <tbody>
                  <tr><td>Cream paper + graph-paper grid</td><td class="mono">--paper #FDF9F0 · 32px grid</td></tr>
                  <tr><td>Butter · blush · sage · peach · sky · lavender blocks</td><td class="mono">--butter … --lavender</td></tr>
                  <tr><td>Hand-drawn marker headings</td><td class="mono">Archivo Black / Playfair italic</td></tr>
                  <tr><td>Doodle accents, starburst stickers</td><td class="mono">.sticker-burst · .sticker-burst</td></tr>
                  <tr><td>Black rules, dotted dividers, planner grids</td><td class="mono">--line · .rule.dash</td></tr>
                  <tr><td>\"well done!\" sticker energy</td><td class="mono">.sticker-burst (hand font)</td></tr>
                </tbody>
              </table>
              <div class="row">
                <a class="btn butter sm" data-close>Okay, use this template</a>
                <a class="btn sm" href="https://www.canva.com/planners/templates/cute/" target="_blank" rel="noopener">Open Canva template ↗</a>
              </div>
            </div>
          </div>
        </div>`);
      backdrop.innerHTML = '';
      backdrop.hidden = false;
      backdrop.appendChild(modal);
      modal.querySelector('.close-x').addEventListener('click', close);
      modal.querySelector('[data-close]').addEventListener('click', close);
      window.addEventListener('keydown', onKey);
      backdrop.onclick = (e) => { if (e.target === backdrop) close(); };
      document.body.style.overflow = 'hidden';
    };
    btn.addEventListener('click', openModal);
  }

  /* ---------- screen preview modal on module pages ---------- */
  function initScreenModal() {
    const backdrop = $('#screen-modal'); if (!backdrop) return;
    let activeTrigger = null;
    const close = () => {
      backdrop.hidden = true; backdrop.innerHTML = '';
      if (activeTrigger) activeTrigger.focus();
      if (location.hash.startsWith('#/screen/')) history.replaceState(null, '', location.pathname + location.search);
    };
    const openFor = (id, trigger) => {
      const raw = window.LIFEOS_SCREEN_DATA && window.LIFEOS_SCREEN_DATA[id];
      if (!raw || !window.LIFEOS_RENDER) return;
      const modMeta = raw.module, scr = raw.screen;
      const list = ((window.LIFEOS_MODULES || []).find((m) => m.slug === modMeta.slug) || {}).screens || [];
      const idx = Math.max(0, list.findIndex((s) => s.id === scr.id));
      const sample = window.LIFEOS_SAMPLES ? window.LIFEOS_SAMPLES.moduleSample(modMeta, scr, idx) : {};
      const data = Object.assign({}, raw, sample);
      activeTrigger = trigger || null;
      backdrop.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(data.screen.name)} screen blueprint">
            <button class="close-x" aria-label="Close screen preview">✕</button>
            <div class="row between" style="align-items:flex-start; gap:16px; margin-bottom:6px">
              <div>
                <div class="kicker">${esc(data.module.name)} · ${esc(data.screen.id)}</div>
                <h3>${esc(data.screen.name)}</h3>
                <div class="sub">Screen blueprint — fixed to the Canva template design system</div>
              </div>
              <span class="tag ${esc(data.module.tint)}">${esc(data.screen.id)}</span>
            </div>
            <div class="modal-body-split">
              <div class="phone"><div class="phone-screen">
                <div class="ps-status"><span>9:41</span><span>Personal Life OS</span><span>100%</span></div>
                <div class="ps-body">${window.LIFEOS_RENDER.renderPhone(data)}</div>
                <div class="ps-tabs">
                  <span class="${['dashboard-today','habit-management','analytics-insights'].includes(data.module.slug) ? 'on' : ''}">${window.icon('sun', 16)}Today</span>
                  <span class="${data.module.slug === 'calendar-time-management' || data.module.slug === 'task-management' ? 'on' : ''}">${window.icon('calendar', 16)}Planner</span>
                  <span class="${data.module.slug === 'habit-management' ? 'on' : ''}">${window.icon('repeat', 16)}Habits</span>
                  <span class="${data.module.slug === 'analytics-insights' || data.module.slug === 'finance' ? 'on' : ''}">${window.icon('chart', 16)}Insights</span>
                </div>
              </div></div>
              <div class="stack">
                <div class="spec-table-wrap"><table class="spec-table">
                  <thead><tr><th>Spec</th><th>Acceptance criteria for this screen</th></tr></thead>
                  <tbody>
                    <tr><td class="mono">${esc(data.screen.id)}</td><td>Screen ID maps 1:1 to the blueprint inventory (21 modules · 152 screens).</td></tr>
                    <tr><td>Layout</td><td>${esc(data.layoutLabel || 'Editorial planner layout — cream paper, pastel blocks, black rules.')}</td></tr>
                    <tr><td>Design tokens</td><td>Shared tokens only: <span class="mono">--paper, --${esc(data.module.tint)}, --ink, --line</span>.</td></tr>
                    <tr><td>States</td><td>Default, pressed, disabled, loading, empty, error, offline.</td></tr>
                    <tr><td>Data layer</td><td>Repository contract → local store first, then sync queue.</td></tr>
                    <tr><td>Sync</td><td>Offline-first write → outbox → server validation → canonical version.</td></tr>
                  </tbody>
                </table></div>
                <div class="row" style="margin-top:4px">
                  <a class="btn butter sm" href="gallery.html?screen=${encodeURIComponent(data.screen.id)}#${encodeURIComponent(data.screen.id)}">Open in the 152-screen gallery ↗</a>
                </div>
              </div>
            </div>
          </div>
        </div>`;
      backdrop.hidden = false;
      backdrop.querySelector('.close-x').addEventListener('click', close);
      backdrop.querySelector('.modal-backdrop').addEventListener('click', (e) => { if (e.target.classList.contains('modal-backdrop')) close(); });
      document.body.style.overflow = 'hidden';
      history.replaceState(null, '', '#/screen/' + data.screen.id);
    };
    const tryCloseOnEsc = (e) => {
      if (e.key === 'Escape' && !backdrop.hidden) { close(); document.body.style.overflow = ''; }
    };
    window.addEventListener('keydown', tryCloseOnEsc);

    const cards = $$('[data-screen-card]');
    cards.forEach((c) => c.addEventListener('click', () => openFor(c.dataset.screenCard, c)));
    const readHash = () => {
      const m = location.hash.match(/^#\/screen\/([A-Z]{2,4}-\d{2})$/);
      if (m && window.LIFEOS_SCREEN_DATA && window.LIFEOS_SCREEN_DATA[m[1]]) openFor(m[1]);
    };
    window.addEventListener('hashchange', readHash);
    readHash();
    // if page loaded via ?screen=CODE, open it
    const q = new URLSearchParams(location.search).get('screen');
    if (q && window.LIFEOS_SCREEN_DATA && window.LIFEOS_SCREEN_DATA[q]) openFor(q);
  }

  /* ---------- copy buttons ---------- */
  function initCopy() {
    $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
      const txt = document.querySelector(b.dataset.copy)?.innerText || '';
      try { await navigator.clipboard.writeText(txt); b.textContent = 'Copied ✓'; setTimeout(() => (b.textContent = 'Copy'), 1600); } catch (e) {}
    }));
  }

  document.addEventListener('DOMContentLoaded', () => {
    initSidebar(); initTemplate(); initScreenModal(); initCopy();
    if (window.LIFEOS_SAMPLES) window.LIFEOS_SAMPLES.tints = window.LIFEOS_SAMPLES.tints || {};
    // gallery hash deep-link
    if (location.hash && location.hash.length > 1) {
      const el2 = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el2) setTimeout(() => el2.scrollIntoView({ block: 'center', behavior: 'smooth' }), 100);
    }
  });
})();
