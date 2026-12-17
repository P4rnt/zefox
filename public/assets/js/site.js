/* Personal Life OS — shared site boot: sidebar rendering + module navigation.
   Pages embed data through `data-*` attributes and a `window.PAGE` object. */
(function () {
  const MODULES = window.LIFEOS_MODULES || [];
  const navModule = () => {
    const p = location.pathname.split('/').pop() || 'index.html';
    const m = p.match(/^module-([a-z0-9-]+)\.html$/);
    return m ? m[1] : null;
  };
  const dot = (tint) => `<span class="dot" style="width:10px;height:10px;border-radius:50%;border:1.5px solid var(--ink);background:var(--${tint === 'lav' ? 'lavender' : tint});flex:0 0 10px"></span>`;

  function renderSidebar() {
    const host = document.getElementById('sidebar');
    if (!host) return;
    const active = navModule();
    const page = document.body.dataset.page || '';
    const link = (href, ico, label, isActive, extra) => `
      <a class="nav-link ${isActive ? 'is-active' : ''}" href="${href}" ${isActive ? 'aria-current="page"' : ''}>${window.icon(ico, 20)}<span>${label}</span>${extra || ''}</a>`;
    const modLinks = MODULES.map((m) => link(`module-${m.slug}.html`, m.icon, `<span style="display:flex;gap:8px;align-items:center">${dot(m.tint)}${m.name.replace(' / Today', '')}</span>`, active === m.slug, `<span class="count">${m.count}</span>`)).join('');
    host.innerHTML = `
      <a class="brand" href="index.html" aria-label="Personal Life OS home">
        <span class="brand-mark"><img src="assets/img/logo-mark.svg" alt="" width="36" height="36" loading="eager" decoding="async"></span>
        <span class="brand-name">Personal Life OS<em>by Zefox</em></span>
      </a>
      <div class="nav-label">Overview</div>
      ${link('index.html', 'sparkles', 'Home', page === 'home')}
      ${link('gallery.html', 'grid', '152-screen gallery', page === 'gallery')}
      ${link('template.html', 'palette', 'Template &amp; design system', page === 'template')}
      ${link('database.html', 'layers', 'Database blueprint', page === 'database')}
      ${link('docs.html', 'book', 'Docs &amp; setup', page === 'docs')}
      <div class="nav-label">Modules · 21</div>
      ${modLinks}
      <div class="sidebar-foot">v1.0 · GitHub Pages<br>Local-first · Offline-ready<br>Template: Canva “Yellow Beige Pastel Cute Weekly Planner”</div>`;
  }

  function renderFooter() {
    const host = document.getElementById('site-footer');
    if (!host) return;
    host.innerHTML = `
      <div class="fgrid">
        <div>
          <a class="brand" href="index.html" style="border:0;padding:0;margin-bottom:10px">
            <span class="brand-mark"><img src="assets/img/logo-mark.svg" alt="" width="36" height="36" loading="eager" decoding="async"></span>
            <span class="brand-name">Personal Life OS<em>by Zefox</em></span>
          </a>
          <p class="muted" style="font-size:var(--fs-small);max-width:36ch">One integrated system for academics, habits, study, travel, wellness, goals, projects, notes and finance — offline-first, cloud-synced.</p>
        </div>
        <div><h4>Product</h4>
          <a href="index.html#modules">Modules</a>
          <a href="gallery.html">152-screen gallery</a>
          <a href="template.html">Template &amp; design system</a>
          <a href="database.html">Database blueprint</a>
        </div>
        <div><h4>Explore</h4>
          <a href="module-dashboard-today.html">Today dashboard</a>
          <a href="module-habit-management.html">Habits</a>
          <a href="module-academic-management.html">Academics</a>
          <a href="module-ai-assistant.html">AI assistant</a>
        </div>
        <div><h4>This site</h4>
          <a href="docs.html">Docs &amp; setup</a>
          <a href="sitemap.html">Site map</a>
          <a href="docs.html#pages">GitHub Pages hosting</a>
          <a href="https://github.com/P4rnt/zefox" target="_blank" rel="noopener">GitHub repository ↗</a>
          <a href="README.md">README.md</a>
        </div>
      </div>
      <div class="fbase">
        <span>© 2026 Personal Life OS · MIT License · Hosted on GitHub Pages</span>
        <span>Built from the 24-page master blueprint · 21 modules · 152 screens</span>
      </div>`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderSidebar();
    renderFooter();
    // mobile menu button icon
    const mt = document.getElementById('menu-toggle');
    if (mt && !mt.innerHTML.trim()) mt.innerHTML = window.icon('menu', 20);
  });
})();
