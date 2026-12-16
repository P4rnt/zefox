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
      const el = $('#task-msg') || $('#tt-msg') || $('#st-msg');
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


    /* ---------- Today page: study minutes today + recent sessions ---------- */
    async function loadTodayStudy(user) {
      if (!$('#today-study-total')) return;
      try {
        const h = await headers(user);
        const rows = await fetch(CFG.url + '/rest/v1/zefox_study_sessions?select=minutes,label,subject,completed,started_at&order=started_at.desc&limit=200', { headers: h }).then((r) => r.ok ? r.json() : []);
        const t0 = new Date(); t0.setHours(0, 0, 0, 0);
        const todayRows = (rows || []).filter((r) => new Date(r.started_at) >= t0);
        const mins = todayRows.reduce((a, r) => a + (Number(r.minutes) || 0), 0);
        const total = $('#today-study-total'); if (total) total.textContent = mins ? (mins + ' min today') : 'No session yet';
        const empty = $('#today-study-empty'); if (empty) empty.hidden = todayRows.length > 0;
        const list = $('#today-study-list');
        if (list) list.innerHTML = todayRows.slice(0, 3).map((r) => `
          <li class="block-item tint-${r.completed ? 'sage' : 'blush'}">
            <span class="block-time">${esc(r.minutes)} min</span>
            <span class="block-title">${esc(r.label || r.subject || 'Study session')}${!r.completed ? ' <small>· incomplete</small>' : ''}</span>
          </li>`).join('');
      } catch (e) { /* offline */ }
    }

    /* ---------- Study timer page (Step 4): focus ring + strict lock ---------- */
    const ST_KEY = 'lifeos_study_timer_v1';
    function initStudyTimer() {
      const ring = $('#st-ring-fg'); if (!ring) return;
      const R = 96, C = 2 * Math.PI * R;
      ring.style.strokeDasharray = String(C);
      const timeEl = $('#st-time'), stateEl = $('#st-state'), lockEl = $('#st-lock');
      const setup = $('#st-setup'), running = $('#st-running');
      const presets = $$('#st-presets button'), customBox = $('#st-custom'), customMin = $('#st-custom-min');
      const labelEl = $('#st-label'), subjectEl = $('#st-subject'), strictEl = $('#st-strict');
      const startBtn = $('#st-start'), pauseBtn = $('#st-pause'), stopBtn = $('#st-stop'), giveUpBtn = $('#st-giveup'), add5 = $('#st-add5');
      const strictNote = $('#st-strict-note');
      let preset = 25, customMode = false;
      let t = { running: false, paused: false, endAt: 0, totalMs: 0, remaining: 0, strict: false, label: '', subject: '', startedAt: 0 };
      let tick = null;

      const fmt = (ms) => { const sec = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); };
      const paint = () => {
        const ms = t.running ? Math.max(0, t.endAt - Date.now()) : (t.remaining || (customMode ? Math.min(180, Math.max(5, Number(customMin.value) || 30)) : preset) * 60000);
        if (timeEl) timeEl.textContent = fmt(ms);
        const frac = t.totalMs ? Math.max(0, Math.min(1, ms / t.totalMs)) : 0;
        ring.style.strokeDashoffset = String(C * (1 - frac));
        if (lockEl) lockEl.classList.toggle('on', !!t.running && t.strict && !t.paused);
      };
      const setState = (txt) => { if (stateEl) stateEl.textContent = txt; };
      const store = () => { try { sessionStorage.setItem(ST_KEY, JSON.stringify({ ...t, tab: Date.now() })); } catch (e) {} };
      const clearStore = () => { try { sessionStorage.removeItem(ST_KEY); } catch (e) {} };

      presets.forEach((b) => b.addEventListener('click', () => {
        if (t.running) return;
        presets.forEach((x) => x.classList.toggle('on', x === b));
        customMode = b.dataset.preset === 'custom';
        if (customBox) customBox.hidden = !customMode;
        if (!customMode) preset = Number(b.dataset.preset) || 25;
        paint();
      }));

      const saveSession = async (minutes, completed, strict) => {
        if (!currentUser) return;
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          await rest('zefox_study_sessions', { method: 'POST', headers: h, body: JSON.stringify({
            user_id: currentUser.uid, subject: (t.subject || '').slice(0, 40) || null, label: (t.label || '').slice(0, 60) || null,
            minutes: Math.max(1, Math.round(minutes)), started_at: new Date(t.startedAt || Date.now()).toISOString(),
            ended_at: new Date().toISOString(), completed: !!completed, strict_mode: !!strict,
          }) });
        } catch (e) { toast('Session finished, but saving failed — check your internet.', 'err'); }
      };

      const finish = async (completed) => {
        clearInterval(tick); tick = null;
        const spentMin = Math.max(1, Math.round((t.totalMs - Math.max(0, t.endAt - Date.now())) / 60000));
        const wasStrict = t.strict; const label = t.label;
        t.running = false; t.paused = false; t.endAt = 0; t.totalMs = 0; t.remaining = 0;
        clearStore();
        if (running) running.hidden = true; if (setup) setup.hidden = false;
        if (lockEl) lockEl.classList.remove('on');
        if (strictNote) strictNote.hidden = true; if (giveUpBtn) giveUpBtn.hidden = true; if (stopBtn) stopBtn.hidden = true; if (pauseBtn) pauseBtn.hidden = false;
        setState(completed ? 'Session complete' : 'Ready to focus');
        paint();
        await saveSession(spentMin, completed, wasStrict);
        toast(completed ? ('Nice — ' + spentMin + ' focused minutes saved' + (label ? ' for ' + label : '') + '.') : ('Session ended early — ' + spentMin + ' minutes saved as incomplete.'), completed ? 'ok' : 'err');
        await loadStudyDashboard(currentUser);
        if ($('#today-study-total')) loadTodayStudy(currentUser);
      };

      const onVisibility = () => {
        if (!t.running || document.visibilityState === 'visible') return;
        if (t.strict) { finish(false); pushPerm('Session ended — leaving the tab broke the lock'); }
      };
      const pushPerm = (msg) => { try { toast(msg, 'err'); } catch (e) {} };

      const begin = () => {
        const mins = customMode ? Math.min(180, Math.max(5, Number(customMin.value) || 30)) : preset;
        t = { running: true, paused: false, endAt: Date.now() + mins * 60000, totalMs: mins * 60000, remaining: 0, strict: !!strictEl.checked, label: (labelEl.value || '').trim(), subject: (subjectEl.value || '').trim(), startedAt: Date.now() };
        if (setup) setup.hidden = true; if (running) running.hidden = false;
        if (strictNote) strictNote.hidden = !t.strict;
        if (giveUpBtn) giveUpBtn.hidden = t.strict; if (pauseBtn) pauseBtn.hidden = t.strict; if (stopBtn) stopBtn.hidden = t.strict;
        setState(t.strict ? 'Locked in — focus' : 'Focusing…');
        store(); paint();
        document.addEventListener('visibilitychange', onVisibility);
        tick = setInterval(() => {
          if (t.paused) return;
          t.remaining = Math.max(0, t.endAt - Date.now());
          paint();
          if (t.remaining <= 0) finish(true);
        }, 250);
      };

      if (startBtn) startBtn.addEventListener('click', async () => {
        if (!document.fullscreenEnabled) { begin(); return; }
        try {
          if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
        } catch (e) {}
        begin();
      });
      if (pauseBtn) pauseBtn.addEventListener('click', () => {
        if (!t.running || t.strict) return;
        t.paused = !t.paused;
        if (t.paused) { t.remaining = Math.max(0, t.endAt - Date.now()); pauseBtn.textContent = 'Resume'; setState('Paused'); }
        else { t.endAt = Date.now() + t.remaining; pauseBtn.textContent = 'Pause'; setState('Focusing…'); }
        paint(); store();
      });
      if (stopBtn) stopBtn.addEventListener('click', () => { if (t.running && !t.strict) finish(false); });
      if (giveUpBtn) giveUpBtn.addEventListener('click', () => { if (!t.running || !t.strict) return; if (window.confirm('End this strict session early? It will be saved as incomplete.')) finish(false); });
      if (add5) add5.addEventListener('click', () => {
        if (!t.running) return;
        const add = 5 * 60000; t.endAt += add; t.totalMs += add; store(); paint();
        toast('5 minutes added.', 'ok');
      });

      // restore a running session after an accidental refresh, or mark it incomplete
      try {
        const saved = JSON.parse(sessionStorage.getItem(ST_KEY) || 'null');
        if (saved && saved.running) {
          if (Date.now() - (saved.tab || 0) > 20000 || saved.endAt <= Date.now()) {
            clearStore();
            const mins = Math.max(1, Math.round((saved.totalMs || 60000) / 60000));
            t = { ...saved, running: false, label: saved.label || '', subject: saved.subject || '', startedAt: saved.startedAt || Date.now() };
            saveSession(mins, false, saved.strict).then(() => loadStudyDashboard(currentUser));
            toast('Your last session was interrupted — saved as incomplete.', 'err');
          } else {
            t = saved; t.paused = false;
            if (setup) setup.hidden = true; if (running) running.hidden = false;
            if (strictNote) strictNote.hidden = !t.strict; if (giveUpBtn) giveUpBtn.hidden = t.strict; if (pauseBtn) pauseBtn.hidden = t.strict; if (stopBtn) stopBtn.hidden = t.strict;
            setState(t.strict ? 'Locked in — focus' : 'Focusing…');
            paint();
            document.addEventListener('visibilitychange', onVisibility);
            tick = setInterval(() => {
              if (t.paused) return;
              t.remaining = Math.max(0, t.endAt - Date.now()); paint();
              if (t.remaining <= 0) finish(true);
            }, 250);
          }
        }
      } catch (e) {}
      paint();
    }

    async function loadStudyDashboard(user) {
      if (!$('#st-week-chart')) return;
      try {
        const h = await headers(user);
        const rows = await fetch(CFG.url + '/rest/v1/zefox_study_sessions?select=minutes,label,subject,completed,strict_mode,started_at&order=started_at.desc&limit=200', { headers: h }).then((r) => r.ok ? r.json() : []);
        const list = rows || [];
        // week: Monday..Sunday of the current week
        const now = new Date(); const dow = (now.getDay() + 6) % 7; // 0=Mon
        const mon = new Date(now); mon.setHours(0, 0, 0, 0); mon.setDate(now.getDate() - dow);
        const dayKeys = []; for (let i = 0; i < 7; i++) { const d = new Date(mon); d.setDate(mon.getDate() + i); dayKeys.push(d); }
        const perDay = dayKeys.map((d) => {
          const next = new Date(d); next.setDate(d.getDate() + 1);
          return list.filter((r) => { const t = new Date(r.started_at); return t >= d && t < next; }).reduce((a, r) => a + (Number(r.minutes) || 0), 0);
        });
        const total = perDay.reduce((a, b) => a + b, 0);
        const totalEl = $('#st-week-total'); if (totalEl) totalEl.textContent = total ? (total + ' min' + (total >= 60 ? ' · ' + (total / 60).toFixed(1) + ' h' : '')) : '';
        const chart = $('#st-week-chart'); const empty = $('#st-week-empty');
        if (chart) {
          const max = Math.max(30, ...perDay);
          const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
          chart.innerHTML = perDay.map((m, i) => `<div class="st-bar-col"><div class="st-bar ${m ? '' : 'zero'} ${i === dow ? 'today' : ''}" style="height:${m ? Math.max(8, Math.round(100 * m / max)) : 3}%"></div><span class="st-bar-lab">${labels[i][0]}</span></div>`).join('');
          if (empty) empty.hidden = total > 0;
        }
        const sc = $('#st-session-count'); if (sc) sc.textContent = list.length ? list.length + ' total' : '';
        const ul = $('#st-sessions'); const se = $('#st-sessions-empty');
        if (se) se.hidden = list.length > 0;
        if (ul) ul.innerHTML = list.slice(0, 8).map((r) => {
          const d = new Date(r.started_at);
          const when = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
          return `<li class="block-item tint-${r.completed ? 'sage' : 'blush'}">
            <span class="block-time">${esc(r.minutes)} min</span>
            <span class="block-title">${esc(r.label || r.subject || 'Study session')}<small style="display:block;font-weight:500">${esc(when)}${r.strict_mode ? ' · locked' : ''}${r.completed ? '' : ' · incomplete'}</small></span>
          </li>`;
        }).join('');
      } catch (e) { /* offline */ }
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
      if ($('#st-ring-fg')) { initStudyTimer(); await loadStudyDashboard(user); }
      if ($('#today-study-total')) await loadTodayStudy(user);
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
