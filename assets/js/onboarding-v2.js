/* Personal Life OS — Step 15: first-run onboarding.
   goal (one) → mini-setup (one item) → success + ONE next step.
   Reuses the signed-in session from auth.js (Firebase) and writes to Supabase with the ID token. */
(function () {
  const CFG = window.LIFEOS_SUPABASE || {};
  const $ = (s, r = document) => (r || document).querySelector(s);
  const $$ = (s, r = document) => Array.from((r || document).querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function authApi() {
    try {
      if (typeof window.LIFEOS_GET_AUTH === 'function') {
        const shared = window.LIFEOS_GET_AUTH();
        if (shared) return shared;
      }
      if (!window.firebase || !(window.firebase.apps && window.firebase.apps.length)) return null;
      return window.firebase.auth();
    } catch (e) { return null; }
  }
  async function sbPost(path, user, body) {
    const token = await user.getIdToken();
    const res = await fetch(CFG.url + '/rest/v1/' + path, {
      method: 'POST',
      headers: { apikey: CFG.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error('api-' + res.status);
    return true;
  }
  async function sbUpsert(path, user, body) {
    const token = await user.getIdToken();
    const res = await fetch(CFG.url + '/rest/v1/' + path, {
      method: 'POST',
      headers: { apikey: CFG.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error('api-' + res.status);
    return true;
  }
  async function sbPatch(path, user, body) {
    const token = await user.getIdToken();
    const res = await fetch(CFG.url + '/rest/v1/' + path, {
      method: 'PATCH',
      headers: { apikey: CFG.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error('api-' + res.status);
    return true;
  }
  async function ensureClaim(user) {
    if (typeof window.LIFEOS_ENSURE_CLAIM === 'function') {
      try { await window.LIFEOS_ENSURE_CLAIM(user); } catch (e) {}
    }
  }
  function loadLocalDraft(uid) {
    try { return JSON.parse(localStorage.getItem('lifeos_profile_v1_' + uid) || 'null') || {}; } catch (e) { return {}; }
  }
  async function saveProfileProgress(user, patch) {
    if (!user || !(CFG.url && CFG.key)) return;
    await ensureClaim(user);
    if (typeof window.LIFEOS_SYNC_PROFILE === 'function') {
      try { await window.LIFEOS_SYNC_PROFILE(user); } catch (e) {}
    }
    try { await sbPatch('zefox_profiles?id=eq.' + encodeURIComponent(user.uid), user, patch); } catch (e) {}
  }
  const todayISO = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const dowISO = () => { const j = new Date().getDay(); return j === 0 ? 7 : j; };

  let isMinor = false;
  const GOAL_FORMS = { timetable: 'onb2-tt-form', study: 'onb2-st-form', habits: 'onb2-hb-form', tasks: 'onb2-tk-form' };
  const NEXT_ACTION = {
    timetable: { label: 'Ek aur class add karo', href: 'timetable.html', hint: 'Aapki class Today page par dikhne lagi.' },
    study: { label: 'Study timer kholo', href: 'study.html', hint: 'Timer ready hai — agla session yahin se.' },
    habits: { label: 'Habit calendar dekho', href: 'habits.html', hint: 'Aaj ka dot calendar me aa gaya.' },
    tasks: { label: 'Baaki tasks dekho', href: 'tasks.html', hint: 'Task aapki Today list me add ho gaya.' },
    explore: { label: 'Demo dekho', href: 'demo.html', hint: 'Sample space me sab try karo.' },
  };

  function init() {
    const card = $('.onb2-card'); if (!card) return;
    const a = authApi();
    const msg = (form, id, text, tone) => {
      const el = $('#' + id); if (!el) return;
      el.hidden = !text; el.textContent = text || '';
      el.className = 'auth2-note ' + (tone || ''); el.dataset.tone = tone || 'info';
    };
    const setStep = (n) => {
      $$('.onb2-step').forEach((el) => {
        const forGoal = el.dataset.for;
        const is2 = Number(el.dataset.step) === 2;
        const show = Number(el.dataset.step) === n && (!is2 || !forGoal || forGoal === goal);
        el.hidden = !show; el.classList.toggle('on', show);
      });
      $$('#onb-progress span').forEach((d, i) => d.classList.toggle('on', i < n));
      const tag = $('#onb2-tag'); if (tag) tag.textContent = n === 1 ? 'Pehla step' : (n === 2 ? 'Chhota setup' : 'Ho gaya');
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    let goal = 'timetable';

    /* ---------- goal cards ---------- */
    const goalCards = $$('.goal-card');
    const pickGoal = (g) => {
      goal = g;
      goalCards.forEach((c) => { const on = c.dataset.goal === g; c.classList.toggle('on', on); c.setAttribute('aria-checked', String(on)); });
      // quick presets
      if (g === 'timetable') { const inp = $('#onb2-tt-title'); if (inp) inp.value = 'Thermodynamics'; const room = $('#onb2-tt-room'); if (room) room.value = 'ME-201 · Room 204'; }
      if (g === 'habits') { const inp = $('#onb2-hb-name'); if (inp && !inp.value) inp.value = 'Read 20 pages'; }
      if (g === 'tasks') { const inp = $('#onb2-tk-title'); if (inp) inp.value = 'Maths problem set 4'; const due = $('#onb2-tk-due'); if (due && !due.value) due.value = todayISO(); }
    };
    goalCards.forEach((c) => c.addEventListener('click', () => pickGoal(c.dataset.goal)));
    pickGoal('timetable');

    const goBtn = $('#onb2-go');
    if (goBtn) goBtn.addEventListener('click', () => {
      const skip = goal === 'explore';
      setStep(2);
      // focus first input for speed
      const form = $(GOAL_FORMS[goal] ? '#' + GOAL_FORMS[goal] : '#onb2-explore-go');
      if (form) { const first = form.querySelector('input, select, textarea, button'); if (first && first.focus) setTimeout(() => first.focus(), 60); }
    });

    /* ---------- SKIP (every mini-setup) ---------- */
    $$('[data-skip]').forEach((b) => b.addEventListener('click', () => {
      finish('skip', NEXT_ACTION[goal] ? NEXT_ACTION[goal].hint : '');
    }));

    /* ---------- save helpers ---------- */
    const finish = async (kind, label) => {
      try { sessionStorage.setItem('zefox_onb2_force', '1'); } catch (e) {}
      // mark onboarding complete at the profile level (needs the signed-in user)
      const user = a && a.currentUser;
      if (user) {
        const patch = { onboarding_completed_at: new Date().toISOString() };
        if (goal) patch.life_areas = [goal === 'timetable' ? 'timetable' : goal];
        await saveProfileProgress(user, patch);
        try { localStorage.setItem('lifeos_profile_v1_' + user.uid + '_onb2', JSON.stringify({ goal, done_at: new Date().toISOString() })); } catch (e) {}
      }
      // Under-18 users: the ONE next action is the guardian consent step, not Today/calendar.
      try {
        const uid = user && user.uid;
        const draft = uid ? JSON.parse(localStorage.getItem('lifeos_profile_v1_' + uid) || 'null') : null;
        isMinor = isMinor || !!(draft && draft.age_band === 'minor_self');
      } catch (e) {}
      showDone({ kind, goal, label });
    };
    const showDone = ({ kind, goal: g, label }) => {
      const title = $('#onb2-done-title'); const sub = $('#onb2-done-sub'); const nxt = $('#onb2-next');
      if (kind === 'skip') {
        if (title) title.textContent = 'Koi baat nahi — baad me add kar lenge.';
        if (sub) sub.textContent = 'Aapka Today page khaali nahi hai: wahan se ek class, timer ya habit shuru kar sakte ho.';
      } else {
        const names = { timetable: 'pehli class save ho gayi', study: 'pehla study session save ho gaya', habits: 'pehli habit save ho gayi', tasks: 'pehla task save ho gaya' };
        if (title) title.textContent = 'Ho gaya — ' + (names[g] || 'pehla item save ho gaya') + '.';
        if (sub) sub.textContent = 'Zefox ab tumhara agla step dikhayega.';
      }
      const act = isMinor
        ? { label: 'Parent consent complete karo', href: 'parental-consent.html', hint: 'Under-18 accounts ke liye guardian consent zaroori hai (DPDP §9) — 1 minute ka step.' }
        : (kind === 'skip' ? { label: 'Today kholo', href: 'today.html', hint: 'Rasta yahan se shuru hota hai.' } : (NEXT_ACTION[g] || NEXT_ACTION.explore));
      if (nxt) nxt.innerHTML = `<a class="onb2-next-card" href="${act.href}"><b>${esc(act.label)}</b><span>${esc(act.hint)}</span></a>`;
      // step 3 should show regardless of goal
      $$('.onb2-step').forEach((el) => { const show = Number(el.dataset.step) === 3; el.hidden = !show; el.classList.toggle('on', show); });
      $$('#onb-progress span').forEach((d, i) => d.classList.toggle('on', true));
      const tag = $('#onb2-tag'); if (tag) tag.textContent = 'Ho gaya';
      const another = $('#onb2-another');
      if (another) another.onclick = () => { const g = goal; setStep(1); pickGoal(g); };
      window.scrollTo({ top: 0, behavior: 'auto' });
    };

    const needUser = (id) => { if (!a || !a.currentUser) { msg(null, id, 'Login session nahi mila — thodi der me try karo ya page refresh karo.', 'err'); return false; } return true; };

    /* ---------- 2A timetable ---------- */
    const ttForm = $('#onb2-tt-form');
    if (ttForm) ttForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = ($('#onb2-tt-title').value || '').trim();
      if (title.length < 2) { msg(ttForm, 'onb2-tt-msg', 'Subject ka naam likho (2+ letters).', 'err'); $('#onb2-tt-title').focus(); return; }
      if (!needUser('onb2-tt-msg')) return;
      const day = Number($('#onb2-tt-day').value) || dowISO();
      const start = ($('#onb2-tt-start').value || '09:00').slice(0, 5);
      const endH = String((Number(start.slice(0, 2)) + 1) % 24).padStart(2, '0') + ':' + start.slice(3, 5);
      const btn = $('#onb2-tt-save'); const old = btn.textContent; btn.disabled = true; btn.textContent = 'Saving…';
      try {
        // make sure a timetable write also creates the subject row (so Attendance has the subject)
        await sbPost('zefox_subjects', a.currentUser, { user_id: a.currentUser.uid, name: title.slice(0, 80) });
        await sbPost('zefox_timetable_blocks', a.currentUser, {
          user_id: a.currentUser.uid, day_of_week: day, start_time: start, end_time: endH,
          title: title.slice(0, 120), subject: ($('#onb2-tt-room').value || '').trim().slice(0, 80) || null, tint: 'butter',
        });
        btn.disabled = false; btn.textContent = old;
        finish('done', title);
      } catch (err) {
        btn.disabled = false; btn.textContent = old;
        msg(ttForm, 'onb2-tt-msg', 'Save nahi hua — internet check karke try karo.', 'err');
      }
    });

    /* ---------- 2B study timer ---------- */
    let preset = 25;
    $$('#onb2-st-presets button').forEach((b) => b.addEventListener('click', () => {
      $$('#onb2-st-presets button').forEach((x) => x.classList.toggle('on', x === b));
      preset = Number(b.dataset.preset) || 25;
    }));
    const stForm = $('#onb2-st-form');
    if (stForm) stForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!needUser('onb2-st-msg')) return;
      const btn = $('#onb2-st-save'); const old = btn.textContent; btn.disabled = true; btn.textContent = 'Starting…';
      const label = ($('#onb2-st-label').value || '').trim();
      try {
        // store the chosen length so the study page starts from the same number
        try { localStorage.setItem('zefox_study_prefs_v1', JSON.stringify({ preset, label, from_onboarding: true })); } catch (e2) {}
        try { await sbUpsert('zefox_settings?on_conflict=user_id', a.currentUser, { user_id: a.currentUser.uid, enabled_modules: ['study'], updated_at: new Date().toISOString() }); } catch (e2) {}
        btn.disabled = false; btn.textContent = old;
        finish('done', label || (preset + ' min'));
      } catch (err) {
        btn.disabled = false; btn.textContent = old; msg(stForm, 'onb2-st-msg', 'Save nahi hua — try again.', 'err');
      }
    });

    /* ---------- 2C habits ---------- */
    $$('.chip-pick').forEach((b) => b.addEventListener('click', () => { $('#onb2-hb-name').value = b.dataset.habit; $$('.chip-pick').forEach((x) => x.classList.toggle('on', x === b)); }));
    const hbForm = $('#onb2-hb-form');
    if (hbForm) hbForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = ($('#onb2-hb-name').value || '').trim();
      if (name.length < 2) { msg(hbForm, 'onb2-hb-msg', 'Habit ka naam likho ya upar se ek choose karo.', 'err'); $('#onb2-hb-name').focus(); return; }
      if (!needUser('onb2-hb-msg')) return;
      const btn = $('#onb2-hb-save'); const old = btn.textContent; btn.disabled = true; btn.textContent = 'Adding…';
      try {
        await sbPost('zefox_habits', a.currentUser, { user_id: a.currentUser.uid, name: name.slice(0, 60), tint: 'sage' });
        // also tick today so the user immediately sees a sticker dot on the calendar
        try {
          const token = await a.currentUser.getIdToken();
          const rows = await fetch(CFG.url + '/rest/v1/zefox_habits?select=id&user_id=eq.' + encodeURIComponent(a.currentUser.uid) + '&order=created_at.desc&limit=1', { headers: { apikey: CFG.key, Authorization: 'Bearer ' + token } }).then((r) => r.ok ? r.json() : []);
          if (rows && rows[0] && rows[0].id) await sbPost('zefox_habit_logs', a.currentUser, { user_id: a.currentUser.uid, habit_id: rows[0].id, log_date: todayISO() });
        } catch (e2) {}
        btn.disabled = false; btn.textContent = old;
        // migrate any demo-page habits too, if the user came from the demo
        try {
          const demo = JSON.parse(localStorage.getItem('zefox_demo_v1') || 'null');
          if (demo && Array.isArray(demo.habits)) {
            for (const h of demo.habits.slice(0, 5)) {
              if (h.name && h.name.toLowerCase() !== name.toLowerCase()) {
                try { await sbPost('zefox_habits', a.currentUser, { user_id: a.currentUser.uid, name: String(h.name).slice(0, 60), tint: h.tint || 'butter' }); } catch (e3) {}
              }
            }
          }
        } catch (e4) {}
        finish('done', name);
      } catch (err) {
        btn.disabled = false; btn.textContent = old; msg(hbForm, 'onb2-hb-msg', 'Habit add nahi hui — try again.', 'err');
      }
    });

    /* ---------- 2D tasks ---------- */
    const tkForm = $('#onb2-tk-form');
    if (tkForm) tkForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = ($('#onb2-tk-title').value || '').trim();
      if (title.length < 2) { msg(tkForm, 'onb2-tk-msg', 'Task ka naam likho (2+ letters).', 'err'); $('#onb2-tk-title').focus(); return; }
      if (!needUser('onb2-tk-msg')) return;
      const btn = $('#onb2-tk-save'); const old = btn.textContent; btn.disabled = true; btn.textContent = 'Saving…';
      const due = ($('#onb2-tk-due').value || todayISO());
      try {
        await sbPost('zefox_tasks', a.currentUser, { user_id: a.currentUser.uid, title: title.slice(0, 200), due_date: due, done: false });
        btn.disabled = false; btn.textContent = old;
        finish('done', title);
      } catch (err) {
        btn.disabled = false; btn.textContent = old; msg(tkForm, 'onb2-tk-msg', 'Task save nahi hua — try again.', 'err');
      }
    });

    /* ---------- 2E explore ---------- */
    const ex = $('#onb2-explore-go');
    if (ex) ex.addEventListener('click', async () => {
      ex.disabled = true;
      if (a && a.currentUser) {
        await saveProfileProgress(a.currentUser, { onboarding_completed_at: new Date().toISOString() });
      }
      window.location.href = 'today.html';
    });

    /* ---------- edit mode: ?edit=1 → full profile editor ---------- */
    if (new URLSearchParams(location.search).get('edit') === '1') {
      const eb = $('#onb-editback'); if (eb) eb.hidden = false;
      window.location.replace('onboarding-classic.html?edit=1'); return;
    }

    /* ---------- funnel event ---------- */
    try {
      if (CFG.url && CFG.key) {
        fetch(CFG.url + '/rest/v1/zefox_funnel', {
          method: 'POST', headers: { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({ event: 'onboarding_view', page: 'onboarding.html' }), keepalive: true,
        }).catch(() => {});
      }
    } catch (e) {}

    setStep(1);
    if (a) a.onAuthStateChanged((u) => {
      if (!u) { window.location.replace('login.html?next=onboarding.html'); return; }
      // if the profile is already onboarded and not editing → straight to Today
      (async () => {
        try {
          await ensureClaim(u);
          const token = await u.getIdToken();
          const res = await fetch(CFG.url + '/rest/v1/zefox_profiles?id=eq.' + encodeURIComponent(u.uid) + '&select=onboarding_completed_at,life_areas,age_band', { headers: { apikey: CFG.key, Authorization: 'Bearer ' + token } });
          const row = res.ok ? (await res.json())[0] : null;
          const draft = loadLocalDraft(u.uid);
          if (row && row.age_band === 'minor_self') isMinor = true;
          const isGoogle = Array.isArray(u.providerData) && u.providerData.some((p) => p && p.providerId === 'google.com');
          if (res.ok && ((isGoogle && !(row && row.age_band)) || (!row && !draft.age_band))) {
            window.location.replace('onboarding-classic.html?complete=1'); return;
          }
          if (row && row.onboarding_completed_at && !new URLSearchParams(location.search).get('redo') && !sessionStorage.getItem('zefox_onb2_force')) {
            // already onboarded (or come back from the success screen) → Today
            window.location.replace('today.html'); return;
          }
        } catch (e) {}
      })();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
