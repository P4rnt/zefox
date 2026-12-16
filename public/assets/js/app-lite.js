/* Personal Life OS — signed-in Today page (Step 2): tasks + today's timetable blocks.
   Auth session comes from Firebase (auth.js); data goes to Supabase REST with the Firebase ID token. */
(function () {
  const CFG = window.LIFEOS_SUPABASE || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function auth() {
    try {
      if (!window.firebase || !(window.firebase.apps && window.firebase.apps.length)) return null;
      return window.firebase.auth();
    } catch (e) { return null; }
  }
  async function api(path, opts) {
    if (!(CFG.url && CFG.key)) throw new Error('no-config');
    const res = await fetch(CFG.url + '/rest/v1/' + path, opts);
    if (!res.ok) throw new Error('api-' + res.status);
    return res;
  }
  async function headers(user, extra) {
    const token = await user.getIdToken();
    return Object.assign({
      apikey: CFG.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json',
    }, extra || {});
  }
  async function loadProfile(user) {
    const h = await headers(user);
    const res = await fetch(CFG.url + '/rest/v1/zefox_profiles?id=eq.' + encodeURIComponent(user.uid) +
      '&select=full_name,course,exam_goal,life_areas,onboarding_completed_at', { headers: h });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }
  const loadDraft = (uid) => { try { return JSON.parse(localStorage.getItem('lifeos_profile_v1_' + uid) || 'null') || {}; } catch (e) { return {}; } };
  const initials = (name) => {
    const p = String(name || 'OS').trim().split(/\s+/).filter(Boolean);
    return ((p[0] || 'O')[0] + ((p[1] || '')[0] || '')).toUpperCase().slice(0, 2);
  };
  const todayISO = () => { const d = new Date(); const m = String(d.getMonth() + 1).padStart(2, '0'); const day = String(d.getDate()).padStart(2, '0'); return d.getFullYear() + '-' + m + '-' + day; };
  const DOW_MAP = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function initToday() {
    const hello = $('#today-hello'); if (!hello) return;
    const a = auth();
    if (!a) { const g = $('#today-guest'); if (g) g.hidden = false; return; }

    let currentUser = null;
    const msg = (text, tone) => {
      const el = $('#task-msg'); if (!el) return;
      el.hidden = !text; el.textContent = text || '';
      el.dataset.tone = tone || 'info';
      el.className = 'auth2-note ' + (tone || '');
      if (text) setTimeout(() => { el.hidden = true; }, 4000);
    };

    const renderTasks = (tasks) => {
      const list = $('#task-list'); const empty = $('#task-empty'); const count = $('#tasks-count');
      if (!list) return;
      if (count) count.textContent = tasks.length ? (tasks.filter((t) => t.done).length + ' of ' + tasks.length + ' done') : '';
      if (empty) empty.hidden = tasks.length > 0;
      list.innerHTML = tasks.map((t) => `
        <li class="task-item ${t.done ? 'done' : ''}" data-id="${t.id}">
          <label><input type="checkbox" class="task-check" ${t.done ? 'checked' : ''} aria-label="Mark ${esc(t.title)} as done"><span>${esc(t.title)}</span></label>
          <button type="button" class="task-del" data-del="${t.id}" aria-label="Delete task">×</button>
        </li>`).join('');
    };
    const renderBlocks = (blocks) => {
      const list = $('#block-list'); const empty = $('#block-empty'); const count = $('#blocks-count');
      if (!list) return;
      if (count) count.textContent = blocks.length ? blocks.length + ' block' + (blocks.length > 1 ? 's' : '') : '';
      if (empty) empty.hidden = blocks.length > 0;
      list.innerHTML = blocks.map((b) => `
        <li class="block-item tint-${esc(b.tint || 'sage')}">
          <span class="block-time">${esc(String(b.start_time).slice(0, 5))}–${esc(String(b.end_time).slice(0, 5))}</span>
          <span class="block-title">${esc(b.title)}${b.subject ? ' <small>' + esc(b.subject) + '</small>' : ''}</span>
        </li>`).join('');
    };

    async function loadTasks(user) {
      try {
        const h = await headers(user);
        const res = await fetch(CFG.url + '/rest/v1/zefox_tasks?select=id,title,done,due_date&done=eq.false&or=(due_date.is.null,due_date.lte.' + todayISO() + ')&order=created_at.asc&limit=60', { headers: h }).then(async (r) => r.ok ? r.json() : null);
        if (!res) return;
        // also show completed ones from today
        const doneRes = await fetch(CFG.url + '/rest/v1/zefox_tasks?select=id,title,done,due_date&done=eq.true&due_date=eq.' + todayISO() + '&order=created_at.asc&limit=40', { headers: h }).then((r) => r.ok ? r.json() : []);
        const all = res.concat(doneRes || []).filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i);
        renderTasks(all);
      } catch (e) { /* offline */ }
    }
    async function loadBlocks(user) {
      try {
        const h = await headers(user);
        const dow = Number(new Date().getDay()) + 1; // 1=Sun … 7=Sat
        const res = await fetch(CFG.url + '/rest/v1/zefox_timetable_blocks?select=id,title,subject,start_time,end_time,tint&day_of_week=eq.' + dow + '&order=start_time.asc&limit=30', { headers: h }).then((r) => r.ok ? r.json() : []);
        renderBlocks(res || []);
      } catch (e) { /* offline */ }
    }

    a.onAuthStateChanged(async (user) => {
      if (!user) { window.location.replace('login.html?next=today.html'); return; }
      currentUser = user;
      const prof = await loadProfile(user).catch(() => null);
      const draft = loadDraft(user.uid);
      const name = (prof && prof.full_name) || user.displayName || draft.full_name || '';
      const first = name ? name.split(' ')[0] : '';
      hello.textContent = first ? ('Hi, ' + first + '!') : 'Welcome back!';
      const tag = $('#today-tag'); const sub = $('#today-sub');
      if (tag) tag.textContent = 'Signed in';
      if (sub) sub.textContent = 'Here is your Personal Life OS space' + ((prof && prof.course) || draft.course ? ' — ' + ((prof && prof.course) || draft.course) : '') + '.';
      const dateEl = $('#today-date');
      if (dateEl) { const d = new Date(); dateEl.textContent = DOW_MAP[d.getDay()] + ', ' + d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); }
      const sideName = $('#app-user-name'); const sideEmail = $('#app-user-email'); const sideAv = $('#app-avatar');
      if (sideName) sideName.textContent = name || 'You';
      if (sideEmail) sideEmail.textContent = user.email || '';
      if (sideAv) sideAv.textContent = initials(name || 'OS');
      const set = (id, v) => { const el = $('#' + id); if (el) el.textContent = v || '—'; };
      set('today-name', (prof && prof.full_name) || name); set('today-email', user.email);
      set('today-course', (prof && prof.course) || draft.course); set('today-goal', (prof && prof.exam_goal) || draft.exam_goal);
      const areas = (prof && prof.life_areas) || draft.life_areas || [];
      const areaBox = $('#card-areas'); const areaOut = $('#today-areas');
      if (areaOut && areas.length) {
        areaOut.innerHTML = areas.map((x) => `<span class="chip-check on"><span>${esc(x)}</span></span>`).join('');
        if (areaBox) areaBox.hidden = false;
      }
      const setupBar = $('#today-setup');
      if (setupBar) setupBar.hidden = !!(prof && prof.onboarding_completed_at) || !!draft.onboarding_completed_at;
      // step-4 study timer card shows only if the user picked study
      const studyCard = $('#card-study'); if (studyCard) studyCard.hidden = areas.length ? areas.indexOf('study') < 0 : false;
      const blocksCard = $('#card-blocks'); if (blocksCard) blocksCard.hidden = areas.length ? areas.indexOf('timetable') < 0 && areas.indexOf('exams') < 0 : false;

      await Promise.all([loadTasks(user), loadBlocks(user)]);
    });

    // add task
    const taskForm = $('#task-form');
    if (taskForm) taskForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = $('#task-title'); const title = (input.value || '').trim();
      if (title.length < 1) { input.focus(); return; }
      if (!currentUser) return;
      try {
        const h = await headers(currentUser, { Prefer: 'return=representation' });
        const res = await api('zefox_tasks', { method: 'POST', headers: h, body: JSON.stringify({ user_id: currentUser.uid, title: title.slice(0, 200), due_date: todayISO(), done: false }) });
        const row = (await res.json())[0];
        input.value = '';
        const list = $('#task-list');
        // optimistic re-render from DOM state is avoided: reload from API
        await loadTasks(currentUser);
        if (row) msg('Task added.', 'ok');
      } catch (err) { msg('Could not add the task — check your internet and try again.', 'err'); }
    });

    // tick + delete (event delegation)
    const list = $('#task-list');
    if (list) {
      list.addEventListener('change', async (e) => {
        const cb = e.target.closest('.task-check'); if (!cb || !currentUser) return;
        const li = cb.closest('.task-item'); const id = li.getAttribute('data-id');
        const done = cb.checked;
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          await api('zefox_tasks?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: h, body: JSON.stringify({ done, completed_at: done ? new Date().toISOString() : null }) });
          await loadTasks(currentUser);
        } catch (err) { cb.checked = !done; msg('Could not update the task — try again.', 'err'); }
      });
      list.addEventListener('click', async (e) => {
        const del = e.target.closest('.task-del'); if (!del || !currentUser) return;
        const id = del.getAttribute('data-del');
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          await api('zefox_tasks?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: h });
          await loadTasks(currentUser);
        } catch (err) { msg('Could not delete the task — try again.', 'err'); }
      });
    }

    // "coming soon" sidebar links → toast-like message
    $$('.app-nav a[data-soon]').forEach((lnk) => lnk.addEventListener('click', (e) => {
      e.preventDefault();
      msg((lnk.textContent || '').replace('soon', '').trim() + ' arrives in a coming step — Today is live now.', 'ok');
    }));

    const lo = $('#today-logout');
    if (lo) lo.addEventListener('click', async () => { try { await a.signOut(); } catch (e) {} window.location.href = 'index.html'; });
  }

  document.addEventListener('DOMContentLoaded', initToday);
})();
