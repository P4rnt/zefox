/* Personal Life OS — public website interactions
   - sticky navbar + mobile menu
   - reveal-on-scroll motion (IntersectionObserver, respects reduced motion)
   - count-up numbers
   - animated, touchable phone tour (hero + explorer): swipe, tap, tabs, autoplay
   - scrolling reviews slider + real feedback (saved in Supabase zefox_feedback)
   - auth previews: age gate, password eye, illustration slides
   - contact form: mailto (handled inline on contact.html) */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Friendly public names for each life area (instead of "module 01 – …") */
  const FRIENDLY = {
    'onboarding': 'Getting started',
    'authentication': 'Your account',
    'dashboard-today': 'Today',
    'habit-management': 'Habits',
    'academic-management': 'Academics',
    'study-management': 'Study timer',
    'college-management': 'College & attendance',
    'examination-revision': 'Exams & revision',
    'task-management': 'Tasks',
    'calendar-time-management': 'Planner',
    'travel-management': 'Travel',
    'health-wellness': 'Health & wellness',
    'goals-management': 'Goals',
    'project-management': 'Projects',
    'notes-knowledge': 'Notes',
    'finance': 'Money',
    'analytics-insights': 'Insights',
    'ai-assistant': 'AI assistant',
    'notifications': 'Reminders',
    'settings-personalization': 'Settings',
    'backup-synchronization': 'Backup & sync',
  };
  const labelFor = (m) => FRIENDLY[m.slug] || m.name.replace(' / Today', '');
  const metaFor = (m) => ({ slug: m.slug, name: m.name, tint: m.tint, icon: m.icon, desc: m.desc });

  function sampleFor(mod, screen, index) {
    try { return window.LIFEOS_SAMPLES.moduleSample(metaFor(mod), screen, index || 0); }
    catch (e) { return null; }
  }
  function renderInner(mod, screen, index) {
    const d = sampleFor(mod, screen, index);
    if (!d || !window.LIFEOS_RENDER) return '<div class="ph-note" style="padding:16px">Preview loading…</div>';
    try { return window.LIFEOS_RENDER.renderPhone(d); } catch (e) { return '<div class="ph-note" style="padding:16px">Preview loading…</div>'; }
  }

  /* ---------- navbar + mobile drawer (X button, backdrop, Escape, scroll lock) ---------- */
  function initNav() {
    const nav = $('#pnav'); const burger = $('#pnav-burger'); const links = $('#pnav-links');
    if (nav) {
      const onScroll = () => nav.classList.toggle('is-stuck', window.scrollY > 8);
      onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
    }
    if (burger && links) {
      let backdrop = $('#pnav-backdrop');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'pnav-backdrop';
        backdrop.className = 'pnav-backdrop';
        backdrop.hidden = true;
        document.body.appendChild(backdrop);
      }
      let head = links.querySelector('.pnav-drawer-head');
      if (!head) {
        head = document.createElement('div');
        head.className = 'pnav-drawer-head';
        head.innerHTML = '<b>Menu</b><button type="button" class="pnav-drawer-x" aria-label="Close menu">×</button>';
        links.insertBefore(head, links.firstChild);
      }
      const closeBtn = head.querySelector('.pnav-drawer-x');
      let prevOverflow = '';
      const setOpen = (open, restoreFocus) => {
        const wasOpen = links.classList.contains('open');
        if (open === wasOpen) return;
        links.classList.toggle('open', open);
        backdrop.hidden = !open;
        burger.setAttribute('aria-expanded', String(open));
        burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        if (open) {
          prevOverflow = document.body.style.overflow;
          document.body.style.overflow = 'hidden';
          if (closeBtn) closeBtn.focus();
        } else {
          document.body.style.overflow = prevOverflow;
          if (restoreFocus) burger.focus();
        }
      };
      burger.addEventListener('click', () => setOpen(!links.classList.contains('open'), false));
      if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false, true));
      backdrop.addEventListener('click', () => setOpen(false, true));
      links.addEventListener('click', (e) => { if (e.target.closest('a[href]')) setOpen(false, false); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && links.classList.contains('open')) setOpen(false, true); });
      window.addEventListener('resize', () => {
        if (links.classList.contains('open') && window.innerWidth > 1000 && document.documentElement.getAttribute('data-design') !== 'android') {
          setOpen(false, false);
        }
      }, { passive: true });
    }
  }

  /* ---------- reveal on scroll ---------- */
  function initReveal() {
    const els = $$('.reveal, .reveal-left, .reveal-right, .reveal-scale');
    if (!els.length) return;
    if (reduced || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });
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
        const p = Math.max(0, Math.min(1, (now - start) / dur)); const eased = 1 - Math.pow(1 - p, 3);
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

  /* ---------- shared: make a rendered phone interior touchable ---------- */
  function wirePhone(bodyEl, opts) {
    // single delegated listener per phone body
    bodyEl.addEventListener('click', (e) => {
      if (bodyEl.dataset.dragged === '1') { bodyEl.dataset.dragged = ''; return; }
      const t = e.target;
      // ripple wherever the user taps inside the phone
      const r = bodyEl.getBoundingClientRect();
      const rip = document.createElement('span');
      rip.className = 'tap-ripple';
      rip.style.left = (e.clientX - r.left) + 'px';
      rip.style.top = (e.clientY - r.top + bodyEl.scrollTop) + 'px';
      bodyEl.appendChild(rip);
      setTimeout(() => rip.remove(), 520);

      const habit = t.closest('.ph-habit');
      if (habit) {
        const done = habit.classList.toggle('done');
        const streak = habit.querySelector('.ph-streak');
        if (opts.onToast) opts.onToast(done ? 'Habit ticked for today ✓' : 'Habit unticked');
        return;
      }
      const pill = t.closest('.ph-pill');
      if (pill) { pill.classList.toggle('on'); return; }
      const cb = t.closest('.ph-cb');
      if (cb) {
        const on = cb.classList.toggle('on');
        cb.textContent = on ? '✓' : '';
        const row = cb.closest('.ph-task, .ph-check');
        const lbl = row && (row.querySelector('.ph-strike') || row.querySelector('span:not(.ph-cb)'));
        if (lbl) lbl.classList.toggle('ph-strike', on && row.classList.contains('ph-task'));
        if (opts.onToast) opts.onToast(on ? 'Task marked done ✓' : 'Task reopened');
        return;
      }
      const check = t.closest('.ph-check');
      if (check) { const box = check.querySelector('.ph-cb'); if (box) { const on = box.classList.toggle('on'); box.textContent = on ? '✓' : ''; } return; }
      const cta = t.closest('.ph-cta');
      if (cta) { if (opts.onToast) opts.onToast('“' + cta.textContent.trim() + '” — in the full app this opens the real screen'); return; }
      const inp = t.closest('.ph-input');
      if (inp) { if (opts.onToast) opts.onToast('Type here in the real app'); return; }
      const chat = t.closest('.ph-chat .ph-msg');
      if (chat) { if (opts.onToast) opts.onToast('AI answers only from your own records'); return; }
    });

    // swipe / drag left-right to move between screens
    let sx = 0, sy = 0, down = false;
    bodyEl.addEventListener('pointerdown', (e) => { down = true; sx = e.clientX; sy = e.clientY; bodyEl.dataset.dragged = ''; });
    bodyEl.addEventListener('pointerup', (e) => {
      if (!down) return; down = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        bodyEl.dataset.dragged = '1';
        setTimeout(() => { bodyEl.dataset.dragged = ''; }, 60);
        if (dx < 0 && opts.onNext) opts.onNext();
        if (dx > 0 && opts.onPrev) opts.onPrev();
      }
    });
    bodyEl.addEventListener('pointercancel', () => { down = false; });
  }

  function rippleAt(phoneEl, x, y) {
    const r = phoneEl.getBoundingClientRect();
    const rip = document.createElement('span');
    rip.className = 'tap-ripple';
    rip.style.left = (x - r.left) + 'px';
    rip.style.top = (y - r.top) + 'px';
    phoneEl.appendChild(rip);
    setTimeout(() => rip.remove(), 520);
  }

  /* ---------- A. HERO phone: touchable (tap tabs / swipe) ---------- */
  function initHeroPhone() {
    const body = $('#hero-phone-body'); if (!body || !window.LIFEOS_MODULES) return;
    const mods = window.LIFEOS_MODULES;
    // pick four friendly areas for the hero tabs
    const pick = ['dashboard-today', 'calendar-time-management', 'habit-management', 'analytics-insights']
      .map((slug) => mods.find((m) => m.slug === slug)).filter(Boolean);
    const tabsEl = $('#hero-phone-tabs');
    const spans = tabsEl ? $$('span', tabsEl) : [];
    if (tabsEl) pick.forEach((m, i) => { if (spans[i]) spans[i].textContent = labelFor(m); });
    let idx = 0, scr = 0, timer = null, userTouched = false;

    const paint = (animate) => {
      const m = pick[idx]; const screen = m.screens[scr % m.screens.length];
      body.innerHTML = renderInner(m, screen, 0);
      if (animate && !reduced) { body.classList.remove('pe-swap'); void body.offsetWidth; body.classList.add('pe-swap'); }
      if (tabsEl) spans.forEach((s, i) => s.classList.toggle('on', i === idx));
    };
    const setIdx = (i) => { idx = (i + pick.length) % pick.length; scr = 0; paint(true); };

    wirePhone(body, {
      onNext: () => { const m = pick[idx]; scr = (scr + 1) % m.screens.length; paint(true); markTouched(); },
      onPrev: () => { const m = pick[idx]; scr = (scr - 1 + m.screens.length) % m.screens.length; paint(true); markTouched(); },
      onToast: () => markTouched(),
    });
    if (tabsEl) spans.forEach((s, i) => { s.style.cursor = 'pointer'; s.addEventListener('click', () => { markTouched(); setIdx(i); }); });

    paint(false);

    function markTouched() { userTouched = true; if (timer) { clearInterval(timer); timer = null; } }
    // gentle autoplay until the visitor touches it (or reduced-motion)
    if (!reduced) {
      timer = setInterval(() => { if (!userTouched && !document.hidden) setIdx(idx + 1); }, 4200);
    }
  }

  /* ---------- B. Interactive phone explorer ---------- */
  function initModuleExplorer() {
    const host = $('#mod-explorer'); if (!host) return;
    const mods = window.LIFEOS_MODULES || []; if (!mods.length) return;
    const body = $('#exp-body'); const phone = $('#exp-phone'); const tabsHost = $('#mod-tabs');
    const panel = $('#mod-panel'); const dotsHost = $('#exp-dots');
    const capTitle = $('#exp-cap-title'); const capSub = $('#exp-cap-sub');
    const toastEl = $('#exp-toast'); const prevBtn = $('#exp-prev'); const nextBtn = $('#exp-next');
    const tabsEl = $('#exp-tabs');

    const startIdx = Math.max(0, mods.findIndex((m) => m.slug === 'dashboard-today'));
    let mIdx = startIdx, sIdx = 0;
    let autoTimer = null, toastTimer = null, touchedOnce = false;
    const toast = (msg) => {
      if (!toastEl) return;
      toastEl.textContent = msg; toastEl.classList.add('show');
      clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1900);
    };
    const mod = () => mods[mIdx];
    // map the bottom tab strip to real areas so tapping the tabs navigates
    const TAB_MAP = ['dashboard-today', 'calendar-time-management', 'habit-management', 'analytics-insights'];
    const tabSpans = tabsEl ? $$('span', tabsEl) : [];
    const setTabVisual = (slug) => tabSpans.forEach((sp, i) => sp.classList.toggle('on', TAB_MAP[i] === slug));

    const paintPhone = (animate) => {
      const m = mod(); const screen = m.screens[sIdx % m.screens.length];
      setTabVisual(m.slug);
      body.innerHTML = renderInner(m, screen, 0);
      if (animate && !reduced) { body.classList.remove('pe-swap'); void body.offsetWidth; body.classList.add('pe-swap'); }
      if (capTitle) capTitle.textContent = labelFor(m) + ' — ' + screen.name;
      if (capSub) capSub.textContent = 'Screen ' + (sIdx + 1) + ' of ' + m.screens.length + ' · swipe or tap the arrows';
      paintDots(m);
    };
    const paintDots = (m) => {
      if (!dotsHost) return;
      dotsHost.innerHTML = m.screens.map((s, i) => `<button type="button" class="${i === sIdx ? 'on' : ''}" data-i="${i}" aria-label="Screen ${i + 1}: ${esc(s.name)}"></button>`).join('');
    };

    const paintPanel = () => {
      const m = mod();
      panel.innerHTML = `
        <span class="tag ${m.tint}">Inside the app</span>
        <h3>${esc(labelFor(m))}</h3>
        <p>${esc(m.desc)}</p>
        <div class="pmod-screens">${m.screens.map((s, i) => `<button type="button" class="schip ${i === sIdx ? 'on' : ''}" data-si="${i}">${esc(s.name)}</button>`).join('')}</div>
        <div class="row">
          <button type="button" class="pexp-play" id="exp-play">▶ ${reduced ? 'Auto tour' : 'Auto tour: on'}</button>
          <a class="btn primary sm" href="module-${m.slug}.html">Open full page →</a>
          <a class="btn sm" href="gallery.html#g-${m.slug}">All ${m.count} screens</a>
        </div>`;
      const play = $('#exp-play', panel);
      if (play) play.addEventListener('click', () => {
        if (autoTimer) { stopAuto(); play.textContent = '▶ Auto tour'; toast('Auto tour paused'); }
        else { startAuto(); play.textContent = '■ Auto tour: on'; toast('Auto tour running — touch the phone anytime'); }
      });
      $$('.schip', panel).forEach((c) => c.addEventListener('click', () => {
        sIdx = Number(c.dataset.si); markTouched(); paintPhone(true); $$('.schip', panel).forEach((x) => x.classList.toggle('on', x === c));
      }));
    };

    const paintTabs = () => {
      tabsHost.innerHTML = mods.map((m, i) => `<button class="pmodtab ${i === mIdx ? 'is-active' : ''}" type="button" role="tab" aria-selected="${i === mIdx}" data-i="${i}">${esc(labelFor(m))}</button>`).join('');
    };

    const showModule = (i, animate) => {
      mIdx = i; sIdx = 0;
      paintTabs(); paintPanel(); paintPhone(animate !== false);
    };
    const next = () => { sIdx = (sIdx + 1) % mod().screens.length; paintPhone(true); syncChips(); };
    const prev = () => { sIdx = (sIdx - 1 + mod().screens.length) % mod().screens.length; paintPhone(true); syncChips(); };
    const syncChips = () => {
      $$('.schip', panel).forEach((c) => c.classList.toggle('on', Number(c.dataset.si) === sIdx));
      if (capTitle) { const m = mod(); capTitle.textContent = labelFor(m) + ' — ' + m.screens[sIdx % m.screens.length].name; }
    };

    const markTouched = () => { touchedOnce = true; if (autoTimer) { stopAuto(); const p = $('#exp-play', panel); if (p) p.textContent = '▶ Auto tour'; } };
    const stopAuto = () => { if (autoTimer) { clearInterval(autoTimer); autoTimer = null; } };
    const startAuto = () => {
      stopAuto(); if (reduced) return;
      autoTimer = setInterval(() => {
        if (document.hidden) return;
        // advance through screens of the current area; hop to the next area at the end
        if (sIdx + 1 < mod().screens.length) { next(); }
        else { showModule((mIdx + 1) % mods.length, true); }
      }, 3400);
    };

    tabsHost.addEventListener('click', (e) => {
      const b = e.target.closest('.pmodtab'); if (!b) return;
      markTouched(); showModule(Number(b.dataset.i), true);
    });
    if (prevBtn) prevBtn.addEventListener('click', () => { markTouched(); prev(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { markTouched(); next(); });
    if (dotsHost) dotsHost.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      sIdx = Number(b.dataset.i); markTouched(); paintPhone(true); syncChips();
    });
    if (tabsEl) {
      tabSpans.forEach((s, i) => s.addEventListener('click', () => {
        markTouched();
        const slug = TAB_MAP[i];
        const target = mods.findIndex((m) => m.slug === slug);
        if (target >= 0) showModule(target, true);
        toast(i === 0 ? 'Today — your whole day at a glance' : i === 1 ? 'Planner — your week, planned' : i === 2 ? 'Habits — small things, every day' : 'Insights — what actually changed');
      }));
    }
    // tapping the phone frame itself also stops autoplay and gives a nudge
    if (phone) phone.addEventListener('click', (e) => {
      if (!e.target.closest('.ps-body, .ps-tabs')) { markTouched(); toast('Tap a habit, a task or “+ Add” to try it'); }
    });

    wirePhone(body, { onNext: () => { markTouched(); next(); }, onPrev: () => { markTouched(); prev(); }, onToast: (m) => { markTouched(); toast(m); } });

    showModule(startIdx, false);
    // start the gentle auto tour when the explorer scrolls into view
    if (!reduced && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) { if (!touchedOnce && !autoTimer) startAuto(); }
          else stopAuto();
        });
      }, { threshold: 0.25 });
      io.observe(host);
    }
  }

  /* ---------- C. Reviews slider + real user feedback (stored in Supabase: public.zefox_feedback) ---------- */
  const SB = window.LIFEOS_SUPABASE || {};
  function initialsOf(name) {
    const p = String(name || 'You').trim().split(/\s+/).filter(Boolean);
    return ((p[0] || 'Y')[0] + ((p[1] || '')[0] || '')).toUpperCase();
  }
  const TINTS_SAFE = ['butter', 'blush', 'sage', 'sky', 'peach', 'paper'];

  async function fetchApprovedReviews() {
    if (!(SB.url && SB.key)) return [];
    try {
      const res = await fetch(SB.url + '/rest/v1/zefox_feedback?select=name,role,text,created_at&approved=eq.true&order=created_at.desc&limit=30', {
        headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key },
      });
      if (!res.ok) return [];
      const rows = await res.json();
      return Array.isArray(rows) ? rows : [];
    } catch (e) { return []; }
  }
  async function submitReview(payload) {
    if (!(SB.url && SB.key)) throw new Error('offline');
    const res = await fetch(SB.url + '/rest/v1/zefox_feedback', {
      method: 'POST',
      headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('submit-failed-' + res.status);
    return true;
  }

  function initReviews() {
    const track = $('#reviews-track'); if (!track) return;
    const prev = $('#reviews-prev'); const next = $('#reviews-next');
    const openBtn = $('#review-open'); const form = $('#review-form'); const cancelBtn = $('#review-cancel');
    const nameEl = $('#rv-name'); const roleEl = $('#rv-role'); const textEl = $('#rv-text'); const note = $('#review-note');
    const addWrap = $('#review-add');

    const cardHTML = (r, i) => {
      const tint = r.tint === 'paper' ? 'paper-deep' : (r.tint || TINTS_SAFE[i % TINTS_SAFE.length]);
      const bg = `var(--${tint})`;
      const rating = Number(r.rating) > 0 ? Number(r.rating) : 0;
      return `
        <article class="ptesti" style="background:${bg}">
          ${rating ? `<div class="stars" aria-label="${rating} out of 5 stars">${'★'.repeat(Math.min(5, rating))}${'☆'.repeat(Math.max(0, 5 - rating))}</div>` : ''}
          <p>“${esc(r.text)}”</p>
          <div class="who">
            <span class="av" style="background:var(--${TINTS_SAFE[(i + 2) % TINTS_SAFE.length]})">${esc(r.initials || initialsOf(r.name))}</span>
            <div><b>${esc(r.name)}</b><small>${esc(r.role || 'Personal Life OS user')}</small></div>
          </div>
        </article>`;
    };

    let realReviews = [];
    const emptyBox = $('#reviews-empty');
    const wrap = track.closest('.previews-wrap');
    const render = () => {
      const list = realReviews.map((r) => ({ name: r.name || 'Personal Life OS user', role: r.role, text: r.text, rating: r.rating, initials: initialsOf(r.name) }));
      track.innerHTML = list.map((r, i) => cardHTML(r, i)).join('');
      // Honest empty state: no invented testimonials — show "be the first" instead.
      if (!list.length) {
        track.hidden = true; if (wrap) wrap.hidden = true; if (emptyBox) emptyBox.hidden = false;
      } else {
        track.hidden = false; if (wrap) wrap.hidden = false; if (emptyBox) emptyBox.hidden = true;
      }
    };

    fetchApprovedReviews().then((rows) => { realReviews = rows; render(); });

    // arrows
    const stepBy = () => Math.max(260, Math.round(track.clientWidth * 0.7));
    if (prev) prev.addEventListener('click', () => track.scrollBy({ left: -stepBy(), behavior: 'smooth' }));
    if (next) next.addEventListener('click', () => track.scrollBy({ left: stepBy(), behavior: 'smooth' }));

    // mouse drag to scroll
    let dragging = false, startX = 0, startLeft = 0;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return; // native touch scrolling
      dragging = true; startX = e.clientX; startLeft = track.scrollLeft;
      track.classList.add('dragging');
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      track.scrollLeft = startLeft - (e.clientX - startX);
    });
    window.addEventListener('pointerup', () => { if (dragging) { dragging = false; track.classList.remove('dragging'); } });

    // gentle auto-advance while visible, pauses on hover / touch / reduced motion
    let hover = false;
    const tick = () => {
      if (hover || document.hidden) return;
      const max = track.scrollWidth - track.clientWidth - 4;
      if (max <= 10) return;
      const atEnd = track.scrollLeft >= max - 6;
      track.scrollTo({ left: atEnd ? 0 : Math.min(max, track.scrollLeft + stepBy()), behavior: 'smooth' });
    };
    if (!reduced) {
      setInterval(tick, 5200);
      track.addEventListener('mouseenter', () => { hover = true; });
      track.addEventListener('mouseleave', () => { hover = false; });
      track.addEventListener('touchstart', () => { hover = true; }, { passive: true });
      track.addEventListener('pointerdown', () => { hover = true; });
    }

    // open/close + save review
    if (openBtn && form) {
      openBtn.addEventListener('click', () => {
        form.hidden = false; if (addWrap) addWrap.hidden = true;
        if (nameEl) nameEl.focus();
        form.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      });
    }
    if (cancelBtn && form) cancelBtn.addEventListener('click', () => { form.hidden = true; if (addWrap) addWrap.hidden = false; if (note) note.hidden = true; });

    if (form) form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = (nameEl && nameEl.value || '').trim();
      const role = (roleEl && roleEl.value || '').trim();
      const text = (textEl && textEl.value || '').trim();
      const showNote = (m) => { if (note) { note.hidden = false; note.textContent = m; } };
      if (name.length < 2) { showNote('Please add your name first.'); nameEl && nameEl.focus(); return; }
      if (text.length < 10) { showNote('Tell us a little more — at least 10 characters.'); textEl && textEl.focus(); return; }
      if (text.length > 1200) { showNote('Please keep it under 1200 characters.'); textEl && textEl.focus(); return; }
      showNote('Sending…');
      try {
        await submitReview({ name: name.slice(0, 80), role: role ? role.slice(0, 80) : null, text, rating: null, approved: false });
        form.reset(); form.hidden = true; if (addWrap) addWrap.hidden = false;
        showNote('Thanks! Your feedback is saved. It appears on the site once a moderator approves it.');
        if (note) note.hidden = false;
      } catch (err) {
        showNote('Could not send your review right now — please check your internet and try again.');
      }
    });

    render();
  }

  /* ---------- D. Signup age gate (18+ / under-18 → parental consent notice) ---------- */
  function initAgeGate() {
    const dob = $('#dob'); if (!dob) return;
    const out = $('#age-result'); const consentBox = $('#parental-note'); const submit = $('#signup-submit');
    const calc = () => {
      if (!out) return;
      if (!dob.value) { out.className = 'age-result'; out.textContent = ''; out.hidden = true; if (consentBox) consentBox.hidden = true; return; }
      out.hidden = false;
      const d = new Date(dob.value); const today = new Date();
      let age = today.getFullYear() - d.getFullYear();
      const m = today.getMonth() - d.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
      if (isNaN(age) || age < 0 || age > 120) { out.className = 'age-result minor'; out.textContent = 'Please enter a valid date of birth.'; return; }
      if (age >= 18) {
        out.className = 'age-result adult';
        out.textContent = 'You are 18 or older — you can create your account directly.';
        if (consentBox) consentBox.hidden = true;
      } else {
        out.className = 'age-result minor';
        out.textContent = 'Under 18 detected (age ' + age + '). Under DPDP Act 2023 (Section 9) and DPDP Rules 2025 (Rule 10), verifiable consent from a parent or lawful guardian is required before we can process your data.';
        if (consentBox) consentBox.hidden = false;
      }
    };
    dob.addEventListener('change', calc); dob.addEventListener('input', calc); calc();
    if (submit) submit.addEventListener('click', (e) => {
      e.preventDefault();
      const msg = $('#signup-msg');
      if (msg) {
        const minor = out && out.classList.contains('minor');
        msg.hidden = false;
        msg.textContent = minor
          ? 'Design preview only — in the real app this would open the Parental Consent flow (DigiLocker / guardian verification) before the account is created. No data was sent.'
          : 'Design preview only — in the real app this would send a verification email. No data was sent.';
      }
    });
  }

  /* ---------- E. Auth preview helpers: password eye + illustration slides + toast ---------- */
  function initAuthUI() {
    // shared little toast inside the auth card
    const toastEl = $('#auth-toast');
    let toastTimer = null;
    const toast = (msg) => {
      if (!toastEl) return;
      toastEl.textContent = msg; toastEl.classList.add('show');
      clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
    };
    $$('.auth2-social button').forEach((b) => b.addEventListener('click', () => {
      toast(b.dataset.social + ' sign-in is coming with the live backend — email works today');
    }));

    $$('.auth2-eye').forEach((btn) => btn.addEventListener('click', () => {
      const input = btn.closest('.auth2-inputwrap') && btn.closest('.auth2-inputwrap').querySelector('input');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      btn.innerHTML = show
        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A9.6 9.6 0 0112 5c5 0 9 4.5 10 7-.4 1-1.3 2.4-2.6 3.7M6.6 6.9C4.6 8.2 3 10.4 2 12c1 2.5 5 7 10 7 1.3 0 2.5-.3 3.7-.7"/></svg>'
        : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
    }));

    // Right-side mini slides (auto-rotating + swipeable)
    const slidesHost = $('.auth2-right');
    if (slidesHost) {
      const slides = $$('.auth2-slide', slidesHost);
      const dots = $$('.auth2-dots button', slidesHost);
      if (slides.length > 1) {
        let cur = 0, timer = null;
        const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
        const go = (i) => {
          cur = (i + slides.length) % slides.length;
          slides.forEach((s, k) => s.classList.toggle('on', k === cur));
          dots.forEach((d, k) => d.classList.toggle('on', k === cur));
        };
        dots.forEach((d, i) => d.addEventListener('click', () => { go(i); stop(); }));
        // swipe left/right on the illustration panel (touch + mouse)
        let sx = 0, active = false;
        slidesHost.addEventListener('pointerdown', (e) => { active = true; sx = e.clientX; });
        slidesHost.addEventListener('pointerup', (e) => {
          if (!active) return; active = false;
          const dx = e.clientX - sx;
          if (Math.abs(dx) > 42) { go(cur + (dx < 0 ? 1 : -1)); stop(); }
        });
        slidesHost.addEventListener('pointercancel', () => { active = false; });
        go(0);
        if (!reduced) timer = setInterval(() => { if (!document.hidden) go(cur + 1); }, 5200);
      }
    }
  }

  /* ---------- Z. public announcement banner (admin panel → zefox_admin_config) ---------- */
  function initBanner() {
    const CFG = window.LIFEOS_SUPABASE || {};
    if (!CFG.url || !CFG.key) return;
    const host = document.querySelector('main') || document.body;
    const key = 'zefox_banner_dismiss_v1';
    fetch(CFG.url + '/rest/v1/admin_public_config?select=key,value', { headers: { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key } })
      .then((r) => r.ok ? r.json() : [])
      .then((rows) => {
        if (!Array.isArray(rows) || !rows.length) return;
        let dismissed = '';
        try { dismissed = sessionStorage.getItem(key) || ''; } catch (e) {}
        const pick = (k) => { const r = rows.find((x) => x.key === k); return r ? r.value || {} : {}; };
        const show = (cfg, label, toneKey) => {
          if (!cfg.on || !cfg.text) return false;
          const sig = label + ':' + cfg.text;
          if (dismissed === sig) return true;
          const el = document.createElement('div');
          el.className = 'zbanner ' + (cfg.tone || toneKey || '');
          el.setAttribute('role', 'status');
          el.innerHTML = '<div><b>' + label + ':</b> <span></span></div><button type="button" class="zbanner-x" aria-label="Dismiss notice">×</button>';
          el.querySelector('span').textContent = cfg.text;
          el.querySelector('button').addEventListener('click', () => { try { sessionStorage.setItem(key, sig); } catch (e) {} el.remove(); });
          host.insertBefore(el, host.firstChild);
          return true;
        };
        const maint = pick('maintenance');
        const ann = pick('announcement');
        if (show({ on: maint.on, text: maint.message, tone: 'sage' }, 'Maintenance', 'sage')) return;
        show(ann, 'Update', 'butter');
      })
      .catch(() => {});
  }

  /* ---------- F. generic auth preview mock forms ---------- */
  function initAuthMock() {
    $$('[data-auth-mock]').forEach((form) => form.addEventListener('submit', (e) => {
      e.preventDefault();
      const msg = form.querySelector('[data-auth-msg]');
      if (msg) { msg.hidden = false; msg.textContent = form.dataset.authMock; }
    }));
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.classList.add('js');
    initNav(); initReveal(); initCount(); initHeroPhone(); initModuleExplorer(); initReviews(); initBanner();
    // Auth pages with the real backend (auth.js) handle their own eye toggle, slides, age gate and forms.
    if (!window.LIFEOS_AUTH) { initAgeGate(); initAuthUI(); initAuthMock(); }
  });
})();
