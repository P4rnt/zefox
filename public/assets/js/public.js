/* Personal Life OS — public website interactions:
   - sticky navbar state + mobile menu
   - reveal-on-scroll motion (IntersectionObserver, respects reduced motion)
   - count-up numbers
   - interactive module explorer on the landing page
   - age gate on the signup preview (18+ / under-18 → parental consent notice)
   - auth preview form (no backend — shows simulated success state) */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- navbar ---------- */
  function initNav() {
    const nav = $('#pnav'); const burger = $('#pnav-burger'); const links = $('#pnav-links');
    if (nav) {
      const onScroll = () => nav.classList.toggle('is-stuck', window.scrollY > 8);
      onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
    }
    if (burger && links) {
      burger.addEventListener('click', () => {
        const open = links.classList.toggle('open');
        burger.setAttribute('aria-expanded', String(open));
      });
      links.addEventListener('click', (e) => { if (e.target.tagName === 'A') { links.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } });
    }
  }

  /* ---------- reveal on scroll ---------- */
  function initReveal() {
    const els = $$('.reveal, .reveal-left, .reveal-right, .reveal-scale');
    if (!els.length) return;
    if (reduced || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => io.observe(e));
  }

  /* ---------- count-up ---------- */
  function initCount() {
    const els = $$('[data-count]');
    if (!els.length) return;
    const run = (el) => {
      const to = parseFloat(el.dataset.count); const dur = 900; const start = performance.now();
      const suffix = el.dataset.suffix || '';
      if (reduced) { el.textContent = to + suffix; return; }
      const tick = (now) => {
        const p = Math.min(1, (now - start) / dur); const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(to * eased) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    if (!('IntersectionObserver' in window)) { els.forEach(run); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { run(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.4 });
    els.forEach((e) => io.observe(e));
  }

  /* ---------- landing: interactive module explorer ---------- */
  function initModuleExplorer() {
    const host = $('#mod-explorer'); if (!host) return;
    const mods = window.LIFEOS_MODULES || []; if (!mods.length) return;
    const tabs = $('#mod-tabs'); const panel = $('#mod-panel');
    const render = (mod) => {
      const first = mod.screens[0];
      // build the phone preview from the design-system renderer
      let phoneInner = '';
      try {
        const data = window.LIFEOS_SAMPLES.moduleSample({ slug: mod.slug, name: mod.name, tint: mod.tint, icon: mod.icon, desc: mod.desc }, first, 0);
        phoneInner = window.LIFEOS_RENDER.renderPhone(data);
      } catch (e) { phoneInner = '<div class="ph-note">Preview loading…</div>'; }
      panel.innerHTML = `
        <div>
          <span class="tag ${mod.tint}">Module ${mod.num}</span>
          <h3>${mod.name.replace(' / Today', '')}</h3>
          <p>${mod.desc}</p>
          <div class="pmod-screens">${mod.screens.slice(0, 6).map((s) => `<span>${s.id} · ${s.name}</span>`).join('')}${mod.count > 6 ? `<span>+${mod.count - 6} more</span>` : ''}</div>
          <div class="row">
            <a class="btn primary sm" href="module-${mod.slug}.html">Open module page →</a>
            <a class="btn sm" href="gallery.html#g-${mod.slug}">See ${mod.count} screens</a>
          </div>
        </div>
        <div class="pmodphone">
          <div class="phone"><div class="phone-screen">
            <div class="ps-status"><span>9:41</span><span>Personal Life OS</span><span>100%</span></div>
            <div class="ps-body">${phoneInner}</div>
            <div class="ps-tabs"><span class="on">Today</span><span>Planner</span><span>Habits</span><span>Insights</span></div>
          </div></div>
        </div>`;
    };
    tabs.innerHTML = mods.map((m, i) => `<button class="pmodtab ${i === 0 ? 'is-active' : ''}" type="button" data-slug="${m.slug}">${m.num} ${m.name.replace(' / Today', '')}</button>`).join('');
    const setActive = (slug) => {
      $$('.pmodtab', tabs).forEach((b) => b.classList.toggle('is-active', b.dataset.slug === slug));
      render(mods.find((m) => m.slug === slug));
    };
    tabs.addEventListener('click', (e) => { const b = e.target.closest('.pmodtab'); if (b) setActive(b.dataset.slug); });
    setActive(mods[0].slug);
  }

  /* ---------- signup age gate (18+ / under-18 → parental consent notice) ---------- */
  function initAgeGate() {
    const dob = $('#dob'); if (!dob) return;
    const out = $('#age-result'); const gate = $('#age-gate'); const submit = $('#signup-submit'); const consentBox = $('#parental-note');
    const calc = () => {
      if (!dob.value) { out.className = 'age-result'; out.textContent = ''; if (consentBox) consentBox.hidden = true; return; }
      const d = new Date(dob.value); const today = new Date();
      let age = today.getFullYear() - d.getFullYear();
      const m = today.getMonth() - d.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
      if (isNaN(age) || age < 0 || age > 120) { out.className = 'age-result show minor'; out.textContent = 'Please enter a valid date of birth.'; return; }
      if (age >= 18) {
        out.className = 'age-result show adult';
        out.textContent = '✓ You are 18 or older — you can create your account directly.';
        if (consentBox) consentBox.hidden = true;
      } else {
        out.className = 'age-result show minor';
        out.textContent = '⚠ Under 18 detected (age ' + age + '). Under DPDP Act 2023 (Section 9) and DPDP Rules 2025 (Rule 10), verifiable consent from a parent or lawful guardian is required before we can process your data.';
        if (consentBox) consentBox.hidden = false;
      }
    };
    dob.addEventListener('change', calc); dob.addEventListener('input', calc); calc();
    if (submit) {
      submit.addEventListener('click', (e) => {
        e.preventDefault();
        const msg = $('#signup-msg');
        if (msg) {
          const minor = out.classList.contains('minor');
          msg.hidden = false;
          msg.textContent = minor
            ? 'Design preview only — in the real app this would open the Parental Consent flow (DigiLocker / guardian verification) before the account is created.'
            : 'Design preview only — in the real app this would send a verification email. No data was sent.';
        }
      });
    }
  }

  /* ---------- auth preview forms: simulated states ---------- */
  function initAuthMock() {
    const forms = $$('[data-auth-mock]');
    forms.forEach((form) => form.addEventListener('submit', (e) => {
      e.preventDefault();
      const msg = form.querySelector('[data-auth-msg]');
      if (msg) { msg.hidden = false; msg.textContent = form.dataset.authMock; }
    }));
  }

  /* ---------- hero phone preview (uses the design-system renderer) ---------- */
  function initHeroPhone() {
    const body = $('#hero-phone-body'); if (!body || !window.LIFEOS_MODULES || !window.LIFEOS_SAMPLES || !window.LIFEOS_RENDER) return;
    const mod = window.LIFEOS_MODULES.find((m) => m.slug === 'dashboard-today') || window.LIFEOS_MODULES[0];
    try {
      const data = window.LIFEOS_SAMPLES.moduleSample({ slug: mod.slug, name: mod.name, tint: mod.tint, icon: mod.icon, desc: mod.desc }, mod.screens[0], 0);
      body.innerHTML = window.LIFEOS_RENDER.renderPhone(data);
    } catch (e) { /* leave placeholder */ }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.classList.add('js');
    initNav(); initReveal(); initCount(); initHeroPhone(); initModuleExplorer(); initAgeGate(); initAuthMock();
  });
})();
