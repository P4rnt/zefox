/* Personal Life OS — signed-in app pages (Step 2 + Step 3):
   today.html (tasks + today's blocks), timetable.html (weekly builder), tasks.html (all tasks).
   Session = Firebase (auth.js); data = Supabase REST with the Firebase ID token (RLS on auth.jwt()->>'sub'). */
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
  async function headers(user, extra) {
    const token = await user.getIdToken();
    return Object.assign({ apikey: CFG.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, extra || {});
  }
  async function rest(path, opts) {
    const res = await fetch(CFG.url + '/rest/v1/' + path, opts);
    if (!res.ok) throw new Error('api-' + res.status);
    return res;
  }
  async function loadProfile(user) {
    try {
      const h = await headers(user);
      const res = await fetch(CFG.url + '/rest/v1/zefox_profiles?id=eq.' + encodeURIComponent(user.uid) +
        '&select=full_name,course,exam_goal,life_areas,onboarding_completed_at', { headers: h });
      if (!res.ok) return null;
      const rows = await res.json();
      return rows && rows.length ? rows[0] : null;
    } catch (e) { return null; }
  }
  const loadDraft = (uid) => { try { return JSON.parse(localStorage.getItem('lifeos_profile_v1_' + uid) || 'null') || {}; } catch (e) { return {}; } };
  const initials = (name) => {
    const p = String(name || 'OS').trim().split(/\s+/).filter(Boolean);
    return ((p[0] || 'O')[0] + ((p[1] || '')[0] || '')).toUpperCase().slice(0, 2);
  };
  const pad = (n) => String(n).padStart(2, '0');
  const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const dayOfWeek = () => { const j = new Date().getDay(); return j === 0 ? 7 : j; }; // 1=Monday … 7=Sunday
  const DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const DOW_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const TINTS = ['sage', 'butter', 'blush', 'sky', 'peach', 'lavender'];
  const fmtTime = (t) => String(t || '').slice(0, 5);
  const fmt12 = (t) => {
    const [h, m] = fmtTime(t).split(':').map(Number);
    const ap = h >= 12 ? 'PM' : 'AM'; const hh = h % 12 || 12;
    return hh + ':' + pad(m || 0) + ' ' + ap;
  };

  function init() {
    const a = auth();
    const isAppPage = !!$('.app-wrap');
    if (!isAppPage) return; // only the signed-in pages
    if (!a) { const g = $('#today-guest'); if (g) g.hidden = false; return; }

    let currentUser = null;
    const toast = (text, tone) => {
      const el = $('#task-msg') || $('#tt-msg');
      if (!el) return;
      el.hidden = !text; el.textContent = text || '';
      el.dataset.tone = tone || 'info'; el.className = 'auth2-note ' + (tone || '');
      clearTimeout(el._t); if (text) el._t = setTimeout(() => { el.hidden = true; }, 4200);
    };

    /* ---------- tasks (shared by Today + Tasks pages) ---------- */
    const renderTaskList = (tasks, emptyEl, opts) => {
      const list = $('#task-list'); if (!list) return;
      const empty = $('#task-empty'); const count = $('#tasks-count');
      const doneN = tasks.filter((t) => t.done).length;
      if (count) count.textContent = tasks.length ? (doneN + ' of ' + tasks.length + ' done') : '';
      if (empty) empty.hidden = tasks.length > 0;
      const dueLabel = (d) => {
        if (!d) return '';
        const t = todayISO();
        if (d === t) return 'Today';
        if (d < t) return 'Overdue · ' + d.slice(8) + '/' + d.slice(5, 7);
        return d.slice(8) + '/' + d.slice(5, 7);
      };
      list.innerHTML = tasks.map((t) => `
        <li class="task-item ${t.done ? 'done' : ''}" data-id="${t.id}">
          <label><input type="checkbox" class="task-check" ${t.done ? 'checked' : ''} aria-label="Mark ${esc(t.title)} as done">
            <span class="task-body"><span class="task-text">${esc(t.title)}</span>${opts.due && t.due_date ? `<small class="task-due ${t.due_date < todayISO() && !t.done ? 'late' : ''}">${esc(dueLabel(t.due_date))}</small>` : ''}</span>
          </label>
          <button type="button" class="task-del" data-del="${t.id}" aria-label="Delete task">×</button>
        </li>`).join('');
    };

    async function loadTodayTasks(user) {
      const h = await headers(user);
      const open = await fetch(CFG.url + '/rest/v1/zefox_tasks?select=id,title,done,due_date&done=eq.false&or=(due_date.is.null,due_date.lte.' + todayISO() + ')&order=created_at.asc&limit=60', { headers: h }).then((r) => r.ok ? r.json() : []);
      const done = await fetch(CFG.url + '/rest/v1/zefox_tasks?select=id,title,done,due_date&done=eq.true&due_date=eq.' + todayISO() + '&order=created_at.asc&limit=40', { headers: h }).then((r) => r.ok ? r.json() : []);
      const all = (open || []).concat(done || []).filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i);
      renderTaskList(all, $('#task-empty'), { due: false });
    }
    async function loadAllTasks(user) {
      const h = await headers(user);
      const rows = await fetch(CFG.url + '/rest/v1/zefox_tasks?select=id,title,done,due_date&order=done.asc,due_date.asc.nullslast,created_at.desc&limit=150', { headers: h }).then((r) => r.ok ? r.json() : []);
      renderTaskList(rows || [], $('#task-empty'), { due: true });
    }
    const reloadTasks = (user) => $('#task-due') ? loadAllTasks(user) : loadTodayTasks(user);

    const taskForm = $('#task-form');
    if (taskForm) taskForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = $('#task-title'); const dueInput = $('#task-due');
      const title = (input.value || '').trim();
      if (!title || !currentUser) { input.focus(); return; }
      const due = dueInput ? (dueInput.value || null) : todayISO();
      try {
        const h = await headers(currentUser, { Prefer: 'return=minimal' });
        await rest('zefox_tasks', { method: 'POST', headers: h, body: JSON.stringify({ user_id: currentUser.uid, title: title.slice(0, 200), due_date: due, done: false }) });
        input.value = ''; if (dueInput) dueInput.value = '';
        await reloadTasks(currentUser); toast('Task added.', 'ok');
      } catch (err) { toast('Could not add the task — check your internet and try again.', 'err'); }
    });

    const taskList = $('#task-list');
    if (taskList) {
      taskList.addEventListener('change', async (e) => {
        const cb = e.target.closest('.task-check'); if (!cb || !currentUser) return;
        const id = cb.closest('.task-item').getAttribute('data-id'); const done = cb.checked;
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          await rest('zefox_tasks?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: h, body: JSON.stringify({ done, completed_at: done ? new Date().toISOString() : null }) });
          await reloadTasks(currentUser);
        } catch (err) { cb.checked = !done; toast('Could not update the task — try again.', 'err'); }
      });
      taskList.addEventListener('click', async (e) => {
        const del = e.target.closest('.task-del'); if (!del || !currentUser) return;
        const id = del.getAttribute('data-del');
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          await rest('zefox_tasks?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: h });
          await reloadTasks(currentUser); toast('Task deleted.', 'ok');
        } catch (err) { toast('Could not delete the task — try again.', 'err'); }
      });
    }

    /* ---------- Today page: today's blocks ---------- */
    async function loadTodayBlocks(user) {
      const list = $('#block-list'); if (!list) return;
      try {
        const h = await headers(user);
        const res = await fetch(CFG.url + '/rest/v1/zefox_timetable_blocks?select=id,title,subject,start_time,end_time,tint&day_of_week=eq.' + dayOfWeek() + '&order=start_time.asc&limit=30', { headers: h }).then((r) => r.ok ? r.json() : []);
        const blocks = res || [];
        const empty = $('#block-empty'); const count = $('#blocks-count');
        if (count) count.textContent = blocks.length ? blocks.length + ' block' + (blocks.length > 1 ? 's' : '') : '';
        if (empty) { empty.hidden = blocks.length > 0; empty.innerHTML = 'No classes or study blocks for today yet — <a href="timetable.html">add them in your weekly timetable</a>.'; }
        list.innerHTML = blocks.map((b) => `
          <li class="block-item tint-${esc(b.tint || 'sage')}">
            <span class="block-time">${esc(fmt12(b.start_time))}–${esc(fmt12(b.end_time))}</span>
            <span class="block-title">${esc(b.title)}${b.subject ? ' <small>' + esc(b.subject) + '</small>' : ''}</span>
          </li>`).join('');
      } catch (e) { /* offline */ }
    }

    /* ---------- Timetable page: weekly builder ---------- */
    const ttState = { blocks: [], editing: null, tint: 'sage' };
    function renderWeek() {
      const week = $('#tt-week'); if (!week) return;
      const count = $('#tt-count'); if (count) count.textContent = ttState.blocks.length ? ttState.blocks.length + ' block' + (ttState.blocks.length > 1 ? 's' : '') + ' this week' : '';
      let html = '';
      for (let d = 1; d <= 7; d++) {
        const list = ttState.blocks.filter((b) => Number(b.day_of_week) === d).sort((x, y) => fmtTime(x.start_time).localeCompare(fmtTime(y.start_time)));
        const isToday = d === dayOfWeek();
        html += `<section class="tt-day ${isToday ? 'is-today' : ''} ${list.length ? '' : 'is-rest'}">
          <header class="tt-day-head">
            <h3>${DAY_NAMES[d]}</h3>
            ${isToday ? '<span class="tt-today-tag">Today</span>' : ''}
            <button type="button" class="tt-add-day" data-add-day="${d}" aria-label="Add a block on ${DAY_NAMES[d]}">+ Add</button>
          </header>
          ${list.length ? `<ul class="tt-blocks">${list.map((b) => `
            <li class="tt-block tint-${esc(b.tint || 'sage')}" data-id="${b.id}">
              <button type="button" class="tt-block-main" data-edit="${b.id}">
                <span class="tt-time">${esc(fmt12(b.start_time))} – ${esc(fmt12(b.end_time))}</span>
                <span class="tt-name">${esc(b.title)}${b.subject ? `<small>${esc(b.subject)}</small>` : ''}</span>
              </button>
              <button type="button" class="tt-del" data-del-block="${b.id}" aria-label="Delete ${esc(b.title)}">×</button>
            </li>`).join('')}</ul>` : '<p class="tt-rest">Rest day — no classes<div class="tt-rest-note">Nothing planned. Tap “+ Add” if you want a study block.</div></p>'}
        </section>`;
      }
      week.innerHTML = html;
    }

    function setEditing(block) {
      const form = $('#tt-form'); if (!form) return;
      const title = $('#tt-form-title'); const save = $('#tt-save'); const cancel = $('#tt-cancel'); const id = $('#tt-id');
      if (block) {
        ttState.editing = block.id;
        id.value = block.id; $('#tt-day').value = String(block.day_of_week);
        $('#tt-start').value = fmtTime(block.start_time); $('#tt-end').value = fmtTime(block.end_time);
        $('#tt-title').value = block.title; $('#tt-subject').value = block.subject || '';
        ttState.tint = block.tint || 'sage';
        if (title) title.textContent = 'Edit block';
        if (save) save.textContent = 'Save changes';
        if (cancel) cancel.hidden = false;
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        ttState.editing = null;
        id.value = ''; if (title) title.textContent = 'Add a block';
        if (save) save.textContent = 'Add to week';
        if (cancel) cancel.hidden = true;
      }
      $$('#tt-tint button').forEach((b) => b.classList.toggle('on', b.dataset.tint === ttState.tint));
    }

    async function loadBlocks(user) {
      try {
        const h = await headers(user);
        const rows = await fetch(CFG.url + '/rest/v1/zefox_timetable_blocks?select=id,title,subject,start_time,end_time,tint,day_of_week&order=day_of_week.asc,start_time.asc&limit=200', { headers: h }).then((r) => r.ok ? r.json() : []);
        ttState.blocks = rows || [];
        renderWeek();
      } catch (e) { /* offline */ }
    }

    function initTimetable() {
      if (!$('#tt-form')) return;
      $$('#tt-tint button').forEach((b) => b.addEventListener('click', () => {
        ttState.tint = b.dataset.tint;
        $$('#tt-tint button').forEach((x) => x.classList.toggle('on', x === b));
      }));
      const week = $('#tt-week');
      if (week) week.addEventListener('click', (e) => {
        const add = e.target.closest('[data-add-day]');
        if (add) { setEditing(null); $('#tt-day').value = add.getAttribute('data-add-day'); $('#tt-title').focus(); return; }
        const edit = e.target.closest('[data-edit]');
        if (edit) { const b = ttState.blocks.find((x) => String(x.id) === String(edit.getAttribute('data-edit'))); if (b) setEditing(b); return; }
        const del = e.target.closest('[data-del-block]');
        if (del && currentUser) {
          const id = del.getAttribute('data-del-block');
          headers(currentUser, { Prefer: 'return=minimal' })
            .then((h) => rest('zefox_timetable_blocks?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: h }))
            .then(() => { if (String(ttState.editing) === String(id)) setEditing(null); return loadBlocks(currentUser); })
            .then(() => toast('Block removed.', 'ok'))
            .catch(() => toast('Could not delete the block — try again.', 'err'));
        }
      });
      const cancel = $('#tt-cancel');
      if (cancel) cancel.addEventListener('click', () => { $('#tt-form').reset(); $('#tt-start').value = '09:00'; $('#tt-end').value = '10:00'; ttState.tint = 'sage'; setEditing(null); });
      const form = $('#tt-form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!currentUser) return;
        const day = Number($('#tt-day').value); const start = $('#tt-start').value; const end = $('#tt-end').value;
        const titleV = ($('#tt-title').value || '').trim(); const subj = ($('#tt-subject').value || '').trim();
        if (!titleV) { toast('Give the block a name first.', 'err'); $('#tt-title').focus(); return; }
        if (!start || !end) { toast('Pick a start and end time.', 'err'); return; }
        if (end <= start) { toast('The end time has to be after the start time.', 'err'); return; }
        const body = { day_of_week: day, start_time: start, end_time: end, title: titleV.slice(0, 120), subject: subj ? subj.slice(0, 80) : null, tint: ttState.tint };
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          if (ttState.editing) {
            await rest('zefox_timetable_blocks?id=eq.' + encodeURIComponent(ttState.editing), { method: 'PATCH', headers: h, body: JSON.stringify(body) });
            toast('Block updated.', 'ok');
          } else {
            await rest('zefox_timetable_blocks', { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ user_id: currentUser.uid }, body)) });
            toast('Added to your week.', 'ok');
          }
          form.reset(); $('#tt-start').value = '09:00'; $('#tt-end').value = '10:00'; ttState.tint = 'sage'; setEditing(null);
          await loadBlocks(currentUser);
        } catch (err) { toast('Could not save the block — check your internet and try again.', 'err'); }
      });
    }

    /* ---------- shared sidebar + header, then per-page loads ---------- */
    a.onAuthStateChanged(async (user) => {
      if (!user) { window.location.replace('login.html?next=' + (location.pathname.split('/').pop() || 'today.html')); return; }
      currentUser = user;
      const prof = await loadProfile(user);
      const draft = loadDraft(user.uid);
      const name = (prof && prof.full_name) || user.displayName || draft.full_name || '';
      const first = name ? name.split(' ')[0] : '';
      const hello = $('#today-hello');
      if (hello) hello.textContent = first ? ('Hi, ' + first + '!') : 'Welcome back!';
      const tag = $('#today-tag'); if (tag) tag.textContent = 'Signed in';
      const sub = $('#today-sub');
      if (sub) sub.textContent = 'Here is your Personal Life OS space' + (((prof && prof.course) || draft.course) ? ' — ' + ((prof && prof.course) || draft.course) : '') + '.';
      const dateEl = $('#today-date');
      if (dateEl) { const d = new Date(); dateEl.textContent = DOW_SHORT[d.getDay()] + ', ' + d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); }
      const sn = $('#app-user-name'); const se = $('#app-user-email'); const sa = $('#app-avatar');
      if (sn) sn.textContent = name || 'You';
      if (se) se.textContent = user.email || '';
      if (sa) sa.textContent = initials(name || 'OS');

      // Today page specifics
      const set = (id, v) => { const el = $('#' + id); if (el && !el.textContent.trim()) el.textContent = v || '—'; };
      if ($('#today-name')) {
        set('today-name', (prof && prof.full_name) || name); set('today-email', user.email);
        set('today-course', (prof && prof.course) || draft.course); set('today-goal', (prof && prof.exam_goal) || draft.exam_goal);
        const areas = (prof && prof.life_areas) || draft.life_areas || [];
        const areaOut = $('#today-areas'); const areaBox = $('#card-areas');
        if (areaOut && areas.length) { areaOut.innerHTML = areas.map((x) => `<span class="chip-check on"><span>${esc(x)}</span></span>`).join(''); if (areaBox) areaBox.hidden = false; }
        const setupBar = $('#today-setup');
        if (setupBar) setupBar.hidden = !!(prof && prof.onboarding_completed_at) || !!draft.onboarding_completed_at;
        const studyCard = $('#card-study'); if (studyCard) studyCard.hidden = areas.length ? areas.indexOf('study') < 0 : false;
        const blocksCard = $('#card-blocks'); if (blocksCard) blocksCard.hidden = areas.length ? areas.indexOf('timetable') < 0 && areas.indexOf('exams') < 0 : false;
      }
      if ($('#tt-form')) {
        const goal = $('#tt-goal'); if (goal) goal.textContent = (prof && prof.exam_goal) || draft.exam_goal || 'No goal set yet — you can add one in Edit setup.';
        initTimetable();
        await loadBlocks(user);
      }
      await reloadTasks(user);
      if ($('#block-list')) await loadTodayBlocks(user);
    });

    $$('.app-nav a[data-soon]').forEach((lnk) => lnk.addEventListener('click', (e) => {
      e.preventDefault();
      toast((lnk.textContent || '').replace('soon', '').trim() + ' arrives in a coming step — Today, Timetable and Tasks are live now.', 'ok');
    }));
    const lo = $('#today-logout');
    if (lo) lo.addEventListener('click', async () => { try { await a.signOut(); } catch (e) {} window.location.href = 'index.html'; });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
