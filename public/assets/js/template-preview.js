/* Personal Life OS — adds a template phone mock for the approval modal and
   an inline preview on the template page. Loaded only on template.html. */
(function () {
  const S = window.LIFEOS_SAMPLES;
  const PHONE = () => `
    <div class="phone"><div class="phone-screen">
      <div class="ps-status"><span>9:41</span><span>Personal Life OS</span><span>100%</span></div>
      <div class="ps-body" id="tp-body"></div>
      <div class="ps-tabs">
        <span class="on">Today</span><span>Planner</span><span>Habits</span><span>Insights</span>
      </div>
    </div></div>`;
  const fill = (root) => {
    const body = root.querySelector('#tp-body');
    if (!body) return;
    const mod = (window.LIFEOS_MODULES || []).find((m) => m.slug === 'dashboard-today');
    const screen = mod.screens[0];
    const data = S.moduleSample(mod, screen, 0);
    body.innerHTML = window.LIFEOS_RENDER.renderPhone(data);
  };
  window.LIFEOS_TEMPLATE = {
    name: 'Yellow Beige Pastel Cute Weekly Planner',
    source: 'Canva free planner template · canva.com/planners/templates/cute',
  };
  document.addEventListener('DOMContentLoaded', () => {
    window.LIFEOS_TEMPLATE_PREVIEW_HTML = PHONE();
    const slot = document.getElementById('template-phone-slot');
    if (slot) { slot.innerHTML = PHONE(); fill(slot); }
  });
  // also fill phone when the modal is opened later
  document.addEventListener('click', (e) => {
    if (e.target.closest('#template-preview-btn')) {
      const t = window.LIFEOS_TEMPLATE_PREVIEW_HTML;
      if (!t) return;
      requestAnimationFrame(() => { const modal = document.querySelector('#template-modal .modal'); if (modal) fill(modal); });
    }
  }, true);
})();
