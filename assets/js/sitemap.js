/* Personal Life OS — Step 24: site map interactions (sitemap.html only).
   - draws the module line icons from the shared icons.js set (window.icon)
   - live filter across every card (name, description, URL, module number)
   - counts per section, "no results" state, Clear filter
   - deep link: sitemap.html?q=quest prefills the filter */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function drawIcons() {
    if (typeof window.icon !== 'function') return;
    $$('[data-smap-icon]').forEach(function (el) {
      var name = el.getAttribute('data-smap-icon');
      if (!name || el.firstChild) return;
      el.innerHTML = window.icon(name, 20);
    });
  }

  function initFilter() {
    var input = $('#smap-filter');
    if (!input) return;
    var items = $$('[data-smap-item]');
    var sections = $$('[data-smap-section]');
    var found = $('#smap-found');
    var empty = $('#smap-empty');
    var clear = $('#smap-clear');
    var total = items.length;

    function apply(q) {
      var term = String(q || '').trim().toLowerCase();
      var words = term ? term.split(/\s+/) : [];
      var shown = 0;
      items.forEach(function (li) {
        var hay = li.getAttribute('data-search') || '';
        var ok = words.every(function (w) { return hay.indexOf(w) !== -1; });
        li.hidden = !ok;
        if (ok) shown++;
      });
      sections.forEach(function (sec) {
        var any = $$('[data-smap-item]', sec).some(function (li) { return !li.hidden; });
        sec.hidden = !any;
      });
      if (found) found.textContent = term ? (shown + ' of ' + total) : '';
      if (empty) empty.hidden = shown !== 0;
      /* keep the URL shareable without adding history entries */
      try {
        var url = new URL(location.href);
        if (term) url.searchParams.set('q', term); else url.searchParams.delete('q');
        history.replaceState(null, '', url.toString());
      } catch (e) {}
    }

    var timer = null;
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { apply(input.value); }, 70);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { input.value = ''; apply(''); }
    });
    if (clear) clear.addEventListener('click', function () { input.value = ''; apply(''); input.focus(); });

    /* section chips scroll to the section inside the page (native anchor) */
    var q = '';
    try { q = new URLSearchParams(location.search).get('q') || ''; } catch (e) {}
    if (q) { input.value = q; }
    apply(q);
  }

  function boot() { drawIcons(); initFilter(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
