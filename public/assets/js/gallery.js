/* Personal Life OS — gallery: search filter + screen deep links */
(function () {
  const chips = Array.from(document.querySelectorAll('.chip[data-goto]'));
  const groups = Array.from(document.querySelectorAll('[data-group]'));
  const input = document.getElementById('site-search');
  const cards = Array.from(document.querySelectorAll('.screen-card[id]'));

  function applySearch(q) {
    const val = q.trim().toLowerCase();
    groups.forEach((g) => {
      let shown = 0;
      g.querySelectorAll('.screen-card').forEach((c) => {
        const txt = c.querySelector('.sname').textContent.toLowerCase() + ' ' + c.querySelector('.sid').textContent.toLowerCase() + ' ' + g.dataset.group;
        const ok = !val || txt.includes(val);
        c.style.display = ok ? '' : 'none';
        if (ok) shown++;
      });
      g.style.display = shown ? '' : 'none';
    });
  }
  if (input) {
    input.addEventListener('input', () => applySearch(input.value));
    const q = new URLSearchParams(location.search).get('q');
    if (q) { input.value = q; applySearch(q); }
  }
  chips.forEach((c) => c.addEventListener('click', (e) => {
    e.preventDefault();
    const el = document.getElementById('g-' + c.dataset.goto);
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); history.replaceState(null, '', '#' + el.id); }
  }));
})();
