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
      if (typeof window.LIFEOS_GET_AUTH === 'function') {
        const shared = window.LIFEOS_GET_AUTH();
        if (shared) return shared;
      }
      if (!window.firebase) return null;
      if (!(window.firebase.apps && window.firebase.apps.length)) {
        const FB = CFG.firebase || {};
        if (!(FB.apiKey && FB.projectId)) return null;
        window.firebase.initializeApp({
          apiKey: FB.apiKey, authDomain: FB.authDomain, projectId: FB.projectId,
          storageBucket: FB.storageBucket, messagingSenderId: FB.messagingSenderId, appId: FB.appId,
        });
      }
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
      if (!$('#task-list')) return;
      const h = await headers(user);
      const open = await fetch(CFG.url + '/rest/v1/zefox_tasks?select=id,title,done,due_date&done=eq.false&or=(due_date.is.null,due_date.lte.' + todayISO() + ')&order=created_at.asc&limit=60', { headers: h }).then((r) => r.ok ? r.json() : []).catch(() => []);
      const done = await fetch(CFG.url + '/rest/v1/zefox_tasks?select=id,title,done,due_date&done=eq.true&due_date=eq.' + todayISO() + '&order=created_at.asc&limit=40', { headers: h }).then((r) => r.ok ? r.json() : []).catch(() => []);
      const all = (open || []).concat(done || []).filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i);
      renderTaskList(all, $('#task-empty'), { due: false });
    }
    async function loadAllTasks(user) {
      if (!$('#task-list')) return;
      const h = await headers(user);
      const rows = await fetch(CFG.url + '/rest/v1/zefox_tasks?select=id,title,done,due_date&order=done.asc,due_date.asc.nullslast,created_at.desc&limit=150', { headers: h }).then((r) => r.ok ? r.json() : []).catch(() => []);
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
            </li>`).join('')}</ul>` : '<div class="tt-rest"><strong>Rest day — no classes</strong><p class="tt-rest-note">Nothing planned. Tap “+ Add” if you want a study block.</p></div>'}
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
      // Step 15: carry over the length/label the user picked in onboarding (if any)
      try {
        const prefs = JSON.parse(localStorage.getItem('zefox_study_prefs_v1') || 'null');
        if (prefs && prefs.preset) {
          preset = [15, 25, 45, 60].indexOf(Number(prefs.preset)) >= 0 ? Number(prefs.preset) : 25;
          presets.forEach((b) => b.classList.toggle('on', Number(b.dataset.preset) === preset));
          if (prefs.label && labelEl && !labelEl.value) labelEl.value = prefs.label;
          if (prefs.from_onboarding) { localStorage.removeItem('zefox_study_prefs_v1'); toast('Timer ready — tap start to focus.', 'ok'); }
        }
      } catch (e) {}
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
        /* Step 22: keep a tiny local copy of the session in this browser so the Study Community page can
           import today's minutes with no cloud (and the timer still records offline). Max 60 rows. */
        try {
          const log = JSON.parse(localStorage.getItem('zefox_study_log_v1') || '[]');
          log.push({
            id: 's' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
            date: new Date().toISOString().slice(0, 10),
            minutes: Math.max(1, Math.round(minutes)),
            subject: (t.subject || '').slice(0, 40) || null,
            label: (t.label || '').slice(0, 60) || null,
            completed: !!completed,
          });
          while (log.length > 60) log.shift();
          localStorage.setItem('zefox_study_log_v1', JSON.stringify(log));
        } catch (e) { /* storage full — community import just skips this one */ }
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


    /* ---------- HABITS (Step 5): journal calendar with sticker dots ---------- */
    const HB_KEY = 'zefox_habits_ui_v1';
    function initHabits() {
      if (!$('#hb-cal')) return;
      const TINTS_H = ['butter', 'blush', 'sage', 'sky', 'peach', 'lavender'];
      let habits = [], logs = []; // logs: [{habit_id, log_date}]
      let tint = 'butter';
      let view = new Date(); view.setDate(1);

      const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      const today = todayISO();
      const addDays = (dstr, n) => { const d = new Date(dstr + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); };

      const toastH = (text, tone) => { const el = $('#hb-msg'); if (!el) return; el.hidden = !text; el.textContent = text || ''; el.dataset.tone = tone || 'info'; el.className = 'auth2-note ' + (tone || ''); clearTimeout(el._t); if (text) el._t = setTimeout(() => { el.hidden = true; }, 3800); };

      const streakOf = (habitId) => {
        const set = new Set(logs.filter((l) => String(l.habit_id) === String(habitId)).map((l) => l.log_date));
        let n = 0; let d = today;
        if (!set.has(d)) d = addDays(d, -1);
        while (set.has(d)) { n++; d = addDays(d, -1); }
        return n;
      };

      const renderHabits = () => {
        const list = $('#hb-list'); const empty = $('#hb-empty'); const count = $('#hb-count');
        if (count) count.textContent = habits.length ? habits.length + ' habit' + (habits.length > 1 ? 's' : '') : '';
        if (empty) empty.hidden = habits.length > 0;
        if (list) list.innerHTML = habits.map((h) => {
          const st = streakOf(h.id);
          return `<li class="hb-item" data-id="${h.id}">
            <span class="hb-dot tint-${esc(h.tint || 'butter')}"></span>
            <span class="hb-nm">${esc(h.name)}</span>
            <span class="hb-streak">${st ? st + ' day streak' : 'no streak yet'}</span>
            <button type="button" class="task-del" data-del-habit="${h.id}" aria-label="Delete ${esc(h.name)}">×</button>
          </li>`;
        }).join('');
      };

      const renderToday = () => {
        const box = $('#hb-today'); const empty = $('#hb-today-empty'); const c = $('#hb-today-count');
        if (!box) return;
        const doneSet = new Set(logs.filter((l) => l.log_date === today).map((l) => String(l.habit_id)));
        if (c) c.textContent = habits.length ? (doneSet.size + ' of ' + habits.length + ' done') : '';
        if (empty) empty.hidden = habits.length > 0;
        box.innerHTML = habits.map((h) => {
          const on = doneSet.has(String(h.id));
          return `<li class="hb-today-item ${on ? 'on' : ''}" data-id="${h.id}">
            <button type="button" class="hb-tick tint-${esc(h.tint || 'butter')} ${on ? 'on' : ''}" data-tick="${h.id}" aria-pressed="${on}" aria-label="${on ? 'Unmark' : 'Mark'} ${esc(h.name)} done today">${on ? '✓' : ''}</button>
            <span>${esc(h.name)}</span>
          </li>`;
        }).join('');
      };

      const renderCalendar = () => {
        const cal = $('#hb-cal'); const monthEl = $('#hb-month');
        const y = view.getFullYear(), m = view.getMonth();
        if (monthEl) monthEl.textContent = view.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
        const first = new Date(y, m, 1);
        const startPad = (first.getDay() + 6) % 7; // Monday-first grid
        const daysInMonth = new Date(y, m + 1, 0).getDate();
        const byDate = {};
        logs.forEach((l) => { (byDate[l.log_date] = byDate[l.log_date] || new Set()).add(String(l.habit_id)); });
        let html = '';
        for (let i = 0; i < startPad; i++) html += '<span class="hb-cell pad"></span>';
        for (let d = 1; d <= daysInMonth; d++) {
          const key = y + '-' + pad(m + 1) + '-' + pad(d);
          const doneN = byDate[key] ? byDate[key].size : 0;
          const frac = habits.length ? doneN / habits.length : 0;
          const cls = frac >= 1 ? 'all' : (frac > 0 ? 'some' : '');
          const future = key > today;
          html += `<span class="hb-cell ${cls} ${key === today ? 'today' : ''} ${future ? 'future' : ''}" title="${key} — ${doneN}/${habits.length}">
            <span class="hb-num">${d}</span>
            <span class="hb-dots">${habits.slice(0, 6).map((h) => (byDate[key] && byDate[key].has(String(h.id)) ? `<i class="dot tint-${esc(h.tint || 'butter')}"></i>` : '')).join('')}</span>
          </span>`;
        }
        cal.innerHTML = html;
      };

      async function loadHabits(user) {
        try {
          const h = await headers(user);
          const [hs, ls] = await Promise.all([
            fetch(CFG.url + '/rest/v1/zefox_habits?select=id,name,tint&archived=eq.false&order=created_at.asc&limit=60', { headers: h }).then((r) => r.ok ? r.json() : []),
            fetch(CFG.url + '/rest/v1/zefox_habit_logs?select=habit_id,log_date&order=log_date.desc&limit=2000', { headers: h }).then((r) => r.ok ? r.json() : []),
          ]);
          habits = hs || []; logs = ls || [];
          renderHabits(); renderToday(); renderCalendar();
        } catch (e) { /* offline */ }
      }

      $$('#hb-tint button').forEach((b) => b.addEventListener('click', () => { tint = b.dataset.tint; $$('#hb-tint button').forEach((x) => x.classList.toggle('on', x === b)); }));

      const form = $('#hb-form');
      if (form) form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const inp = $('#hb-name'); const name = (inp.value || '').trim();
        if (name.length < 1 || !currentUser) { inp.focus(); return; }
        if (habits.some((h) => h.name.toLowerCase() === name.toLowerCase())) { toastH('That habit is already on your list.', 'err'); return; }
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          await rest('zefox_habits', { method: 'POST', headers: h, body: JSON.stringify({ user_id: currentUser.uid, name: name.slice(0, 60), tint }) });
          inp.value = ''; await loadHabits(currentUser); toastH('Habit added — tick it off today.', 'ok');
        } catch (err) { toastH('Could not add the habit — check your internet and try again.', 'err'); }
      });

      const list = $('#hb-list');
      if (list) list.addEventListener('click', async (e) => {
        const del = e.target.closest('[data-del-habit]'); if (!del || !currentUser) return;
        const id = del.getAttribute('data-del-habit');
        if (!window.confirm('Delete this habit and its history?')) return;
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          await rest('zefox_habits?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: h });
          await loadHabits(currentUser); toastH('Habit deleted.', 'ok');
        } catch (err) { toastH('Could not delete the habit — try again.', 'err'); }
      });

      const todayBox = $('#hb-today');
      if (todayBox) todayBox.addEventListener('click', async (e) => {
        const tick = e.target.closest('[data-tick]'); if (!tick || !currentUser) return;
        const id = tick.getAttribute('data-tick');
        const on = tick.classList.contains('on');
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          if (on) await rest('zefox_habit_logs?habit_id=eq.' + encodeURIComponent(id) + '&log_date=eq.' + today, { method: 'DELETE', headers: h });
          else await rest('zefox_habit_logs', { method: 'POST', headers: h, body: JSON.stringify({ user_id: currentUser.uid, habit_id: Number(id), log_date: today }) });
          await loadHabits(currentUser);
        } catch (err) { toastH('Could not save that — try again.', 'err'); }
      });

      const prev = $('#hb-prev'), next = $('#hb-next');
      if (prev) prev.addEventListener('click', () => { view.setMonth(view.getMonth() - 1); renderCalendar(); });
      if (next) next.addEventListener('click', () => { view.setMonth(view.getMonth() + 1); renderCalendar(); });

      // First load is triggered after auth in the shared handler.
      return loadHabits;
    }

    /* ---------- ATTENDANCE (Step 5) ---------- */
    function initAttendance() {
      if (!$('#at-list')) return;
      let subjects = []; // {id, name, target}
      let records = [];  // {subject, attend_date, status}
      let activeId = null, status = 'present';
      const toastA = (text, tone) => { const el = $('#at-msg'); if (!el) return; el.hidden = !text; el.textContent = text || ''; el.dataset.tone = tone || 'info'; el.className = 'auth2-note ' + (tone || ''); clearTimeout(el._t); if (text) el._t = setTimeout(() => { el.hidden = true; }, 3800); };
      const tkey = () => { try { return JSON.parse(localStorage.getItem('zefox_at_target_v1') || '{}'); } catch (e) { return {}; } };
      const tsave = (m) => { try { localStorage.setItem('zefox_at_target_v1', JSON.stringify(m)); } catch (e) {} };

      const statsFor = (name) => {
        const rows = records.filter((r) => r.subject === name && r.status !== 'cancelled');
        const present = rows.filter((r) => r.status === 'present').length;
        const total = rows.length;
        const pct = total ? Math.round((present * 100) / total) : null;
        const target = Number(tkey()[name.toLowerCase()] || 75);
        // how many upcoming classes you can skip and still stay at/above target
        const canMiss = total ? Math.max(0, Math.floor((present * 100) / target) - total) : null;
        return { present, total, pct, target, canMiss };
      };

      const render = () => {
        const list = $('#at-list'); const empty = $('#at-empty'); const count = $('#at-count');
        if (count) count.textContent = subjects.length ? subjects.length + ' subject' + (subjects.length > 1 ? 's' : '') : '';
        if (empty) empty.hidden = subjects.length > 0;
        if (list) list.innerHTML = subjects.map((s) => {
          const st = statsFor(s.name);
          const pctTxt = st.pct === null ? 'no classes yet' : (st.pct + '%');
          const warn = st.pct !== null && st.pct < st.target;
          return `<li class="at-item ${activeId === String(s.id) ? 'on' : ''}" data-id="${s.id}">
            <button type="button" class="at-main" data-pick="${s.id}">
              <span class="at-name">${esc(s.name)}</span>
              <span class="at-meta">${esc(pctTxt)}${st.total ? ' · ' + st.present + '/' + st.total + ' classes' : ''}${st.pct !== null && !warn && st.canMiss !== null ? ' · can miss ' + Math.max(0, st.canMiss) : ''}${warn ? ' · below ' + st.target + '%' : ''}</span>
            </button>
            <span class="at-bar"><i class="${warn ? 'warn' : ''}" style="width:${st.pct === null ? 0 : Math.min(100, st.pct)}%"></i></span>
            <button type="button" class="task-del" data-del-subject="${s.id}" aria-label="Delete ${esc(s.name)}">×</button>
          </li>`;
        }).join('');
        const markCard = $('#at-mark-card');
        if (markCard) {
          markCard.hidden = !activeId;
          if (activeId) {
            const s = subjects.find((x) => String(x.id) === String(activeId));
            const subEl = $('#at-mark-subject'); if (subEl) subEl.textContent = s ? s.name : '';
            const dateEl = $('#at-mark-date'); if (dateEl) dateEl.textContent = 'Today · ' + new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
            const existing = records.find((r) => r.subject === (s && s.name) && r.attend_date === todayISO());
            const st = existing ? existing.status : status;
            $$('#at-status button').forEach((b) => b.classList.toggle('on', b.dataset.status === st));
          }
        }
      };

      async function load(user) {
        try {
          const h = await headers(user);
          const [subs, recs] = await Promise.all([
            fetch(CFG.url + '/rest/v1/zefox_subjects?select=id,name&archived=eq.false&order=created_at.asc&limit=80', { headers: h }).then((r) => r.ok ? r.json() : []),
            fetch(CFG.url + '/rest/v1/zefox_attendance?select=subject,attend_date,status&order=attend_date.desc&limit=3000', { headers: h }).then((r) => r.ok ? r.json() : []),
          ]);
          subjects = subs || []; records = recs || [];
          render();
        } catch (e) { /* offline */ }
      }

      const form = $('#at-form');
      if (form) form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const inp = $('#at-subject'); const name = (inp.value || '').trim();
        const tgt = Math.min(100, Math.max(1, Number($('#at-target').value) || 75));
        if (!name || !currentUser) { inp.focus(); return; }
        if (subjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) { toastA('That subject is already listed.', 'err'); return; }
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          await rest('zefox_subjects', { method: 'POST', headers: h, body: JSON.stringify({ user_id: currentUser.uid, name: name.slice(0, 60) }) });
          const map = tkey(); map[name.toLowerCase()] = tgt; tsave(map);
          inp.value = ''; await load(currentUser); toastA('Subject added.', 'ok');
        } catch (err) { toastA('Could not add the subject — try again.', 'err'); }
      });

      const list = $('#at-list');
      if (list) list.addEventListener('click', async (e) => {
        const pick = e.target.closest('[data-pick]');
        if (pick) { activeId = pick.getAttribute('data-pick'); status = 'present'; render(); return; }
        const del = e.target.closest('[data-del-subject]');
        if (del && currentUser) {
          const id = del.getAttribute('data-del-subject');
          const s = subjects.find((x) => String(x.id) === String(id));
          if (!window.confirm('Delete this subject? Its attendance history stays in the logs.')) return;
          try {
            const h = await headers(currentUser, { Prefer: 'return=minimal' });
            await rest('zefox_subjects?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: h });
            if (String(activeId) === String(id)) activeId = null;
            await load(currentUser); toastA('Subject removed.', 'ok');
          } catch (err) { toastA('Could not delete the subject — try again.', 'err'); }
        }
      });

      $$('#at-status button').forEach((b) => b.addEventListener('click', () => { status = b.dataset.status; $$('#at-status button').forEach((x) => x.classList.toggle('on', x === b)); }));
      const save = $('#at-save');
      if (save) save.addEventListener('click', async () => {
        if (!currentUser || !activeId) return;
        const s = subjects.find((x) => String(x.id) === String(activeId)); if (!s) return;
        const chosen = status;
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          // upsert one row per subject per day
          await rest('zefox_attendance?on_conflict=user_id,subject,attend_date', {
            method: 'POST', headers: { ...h, Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify({ user_id: currentUser.uid, subject: s.name, attend_date: todayISO(), status: chosen }),
          });
          await load(currentUser); toastA('Saved — ' + chosen + ' for ' + s.name + ' today.', 'ok');
        } catch (err) { toastA('Could not save attendance — try again.', 'err'); }
      });

      return load;
    }


    /* ---------- BUDGET (Step 6): light monthly expense tracker ---------- */
    function initBudget() {
      if (!$('#bg-form')) return;
      const CATS = { food: 'Food', travel: 'Travel', stationery: 'Stationery', recharge: 'Recharge', fun: 'Fun', health: 'Health', other: 'Other' };
      const BUDGET_KEY = 'zefox_budget_v1';
      let rows = [];                 // expenses for the viewed month
      let view = new Date(); view.setDate(1);
      let cat = 'food';
      const monthKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1);
      const rupee = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
      const inr = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
      const toastB = (text, tone) => { const el = $('#bg-msg'); if (!el) return; el.hidden = !text; el.textContent = text || ''; el.className = 'auth2-note ' + (tone || ''); clearTimeout(el._t); if (text) el._t = setTimeout(() => { el.hidden = true; }, 3800); };
      const getBudget = () => { try { return JSON.parse(localStorage.getItem(BUDGET_KEY) || '{}'); } catch (e) { return {}; } };
      const setBudget = (m) => { try { localStorage.setItem(BUDGET_KEY, JSON.stringify(m)); } catch (e) {} };
      const monthLabel = (d) => d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      const todayStr = () => todayISO();

      const render = () => {
        const mk = monthKey(view);
        const spent = rows.reduce((a, r) => a + Number(r.amount || 0), 0);
        const $m = $('#bg-month'); if ($m) $m.textContent = monthLabel(view);
        $('#bg-spent').textContent = rupee(spent);
        const budget = Number(getBudget()[mk] || $('#bg-budget').value || 0);
        const nav = $('#bg-budget');
        if (nav && getBudget()[mk]) nav.value = getBudget()[mk];
        const fill = $('#bg-meter-fill'); const line = $('#bg-budget-line');
        if (fill) fill.style.width = budget ? Math.min(100, Math.round((spent * 100) / budget)) + '%' : '0%';
        if (fill) fill.className = budget && spent > budget ? 'over' : (budget && spent > budget * 0.85 ? 'near' : '');
        if (line) {
          if (!budget) line.textContent = 'Set a monthly budget to see how much is left.';
          else if (spent > budget) line.textContent = 'Over budget by ' + rupee(spent - budget) + ' — of ' + rupee(budget);
          else line.textContent = 'Left this month: ' + rupee(budget - spent) + ' of ' + rupee(budget);
        }
        const now = new Date();
        const isCur = mk === monthKey(now);
        const days = isCur ? now.getDate() : new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
        $('#bg-avg') && ($('#bg-avg').textContent = rupee(days ? spent / days : 0));
        $('#bg-count') && ($('#bg-count').textContent = rows.length);

        // category breakdown
        const byCat = {};
        rows.forEach((r) => { byCat[r.category] = (byCat[r.category] || 0) + Number(r.amount || 0); });
        const cats = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a]);
        const top = cats[0];
        $('#bg-top-cat') && ($('#bg-top-cat').textContent = top ? (CATS[top] || 'Other') : '—');
        const bars = $('#bg-bars');
        if (bars) bars.innerHTML = cats.map((c) => `<li class="bg-bar-row"><span class="dot tint-${esc(c)}"></span><span class="bg-bar-nm">${esc(CATS[c] || 'Other')}</span><span class="bg-bar-track"><i class="tint-${esc(c)}" style="width:${spent ? Math.round((byCat[c] * 100) / spent) : 0}%"></i></span><b>${rupee(byCat[c])}</b></li>`).join('');
        const be = $('#bg-bars-empty'); if (be) be.hidden = cats.length > 0;

        // list
        const list = $('#bg-list'); const empty = $('#bg-empty');
        if (empty) empty.hidden = rows.length > 0;
        if ($('#bg-list-count')) $('#bg-list-count').textContent = rows.length ? rows.length + ' entr' + (rows.length > 1 ? 'ies' : 'y') : '';
        if (list) list.innerHTML = rows.map((r) => `<li class="bg-item" data-id="${r.id}">
          <span class="dot tint-${esc(r.category)}"></span>
          <span class="bg-item-main"><b>${esc(r.note || (CATS[r.category] || 'Expense'))}</b><em>${esc((CATS[r.category] || 'Other'))} · ${esc(fmtShortDate(r.spend_date))}</em></span>
          <span class="bg-item-amt">${rupee(r.amount)}</span>
          <button type="button" class="task-del" data-del-exp="${r.id}" aria-label="Delete expense">×</button>
        </li>`).join('');
      };

      const fmtShortDate = (dstr) => {
        try { const d = new Date(dstr + 'T00:00:00'); return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); } catch (e) { return dstr || ''; }
      };

      async function load(user) {
        try {
          const h = await headers(user);
          const first = monthKey(view) + '-01';
          const nx = new Date(view.getFullYear(), view.getMonth() + 1, 1);
          const nextFirst = monthKey(nx) + '-01';
          const q = '/rest/v1/zefox_expenses?select=id,amount,category,note,spend_date&spend_date=gte.' + first + '&spend_date=lt.' + nextFirst + '&order=spend_date.desc,created_at.desc&limit=300';
          const res = await fetch(CFG.url + q, { headers: h });
          rows = res.ok ? (await res.json()) : [];
          render();
        } catch (e) { /* offline */ }
      }

      const dateEl = $('#bg-date'); if (dateEl) dateEl.value = todayStr();
      $$('#bg-cats button').forEach((b) => b.addEventListener('click', () => { cat = b.dataset.cat; $$('#bg-cats button').forEach((x) => x.classList.toggle('on', x === b)); }));

      const form = $('#bg-form');
      if (form) form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const amt = Number($('#bg-amt').value);
        if (!currentUser) return;
        if (!amt || amt <= 0) { $('#bg-amt').focus(); toastB('Enter an amount first.', 'err'); return; }
        const spend_date = ($('#bg-date') && $('#bg-date').value) || todayStr();
        const note = (($('#bg-note') && $('#bg-note').value) || '').trim().slice(0, 80) || null;
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          await rest('zefox_expenses', { method: 'POST', headers: h, body: JSON.stringify({ user_id: currentUser.uid, amount: Math.round(amt * 100) / 100, category: cat, note, spend_date }) });
          $('#bg-amt').value = ''; if ($('#bg-note')) $('#bg-note').value = '';
          // jump the view to the month of the added expense so the user sees it
          const d = new Date(spend_date + 'T00:00:00');
          if (!isNaN(d) && monthKey(d) !== monthKey(view)) { view = new Date(d.getFullYear(), d.getMonth(), 1); $('#bg-date').value = todayStr(); }
          await load(currentUser); toastB('Added ' + rupee(amt) + ' — ' + (CATS[cat] || 'Other') + '.', 'ok');
        } catch (err) { toastB('Could not add the expense — try again.', 'err'); }
      });

      const list = $('#bg-list');
      if (list) list.addEventListener('click', async (e) => {
        const del = e.target.closest('[data-del-exp]'); if (!del || !currentUser) return;
        const id = del.getAttribute('data-del-exp');
        try {
          const h = await headers(currentUser, { Prefer: 'return=minimal' });
          await rest('zefox_expenses?id=eq.' + encodeURIComponent(id), { method: 'DELETE', headers: h });
          await load(currentUser); toastB('Expense deleted.', 'ok');
        } catch (err) { toastB('Could not delete — try again.', 'err'); }
      });

      const bform = $('#bg-budget-form');
      if (bform) bform.addEventListener('submit', (e) => {
        e.preventDefault();
        const v = Math.max(0, Math.round(Number($('#bg-budget').value) || 0));
        const m = getBudget(); m[monthKey(view)] = v; setBudget(m); render();
        toastB(v ? 'Monthly budget saved: ' + rupee(v) : 'Budget cleared for this month.', 'ok');
      });

      const prev = $('#bg-prev'), next = $('#bg-next');
      if (prev) prev.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); const b = $('#bg-budget'); if (b) b.value = getBudget()[monthKey(view)] || ''; load(currentUser); });
      if (next) next.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); const b = $('#bg-budget'); if (b) b.value = getBudget()[monthKey(view)] || ''; load(currentUser); });

      return load;
    }


    /* ---------- INSIGHTS / DASHBOARD (Step 7) ---------- */
    function initInsights() {
      if (!$('#in-sums')) return;
      let weekStart = 1; // 1 = Monday, 0 = Sunday (from zefox_settings)
      let cache = null;
      const toastI = (text, tone) => { const el = $('#in-msg'); if (!el) return; el.hidden = !text; el.textContent = text || ''; el.className = 'auth2-note ' + (tone || ''); clearTimeout(el._t); if (text) el._t = setTimeout(() => { el.hidden = true; }, 3800); };
      const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      const startOfDay = (dstr) => new Date(dstr + 'T00:00:00');
      const rup = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');

      const weekRange = () => {
        const now = new Date();
        const dow = now.getDay(); // 0=Sun..6=Sat
        const back = weekStart === 1 ? ((dow + 6) % 7) : dow; // days since week start
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
        const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
        return { start, end };
      };
      const lastNDays = (n) => { const out = []; const now = new Date(); for (let i = n - 1; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i); out.push(ymd(d)); } return out; };

      const barChart = (el, days, values, opts) => {
        if (!el) return;
        const max = Math.max(1, ...values);
        const maxIdx = values.indexOf(Math.max(...values));
        el.innerHTML = days.map((d, i) => {
          const v = values[i] || 0;
          const h = Math.round((v / max) * 100);
          const dt = startOfDay(d);
          const lab = opts && opts.short ? dt.toLocaleDateString('en-IN', { weekday: 'narrow' }) : dt.toLocaleDateString('en-IN', { day: 'numeric' });
          return `<div class="in-bar-col" title="${esc(d)} — ${v}${(opts && opts.unit) || ''}">
            <span class="in-bar-val">${v ? v : ''}</span>
            <span class="in-bar-track"><i class="${v ? '' : 'zero'} ${i === maxIdx && v ? 'peak' : ''}" style="height:${v ? Math.max(6, h) : 2}%"></i></span>
            <span class="in-bar-lab">${esc(lab)}</span>
          </div>`;
        }).join('');
      };

      const render = () => {
        const d = cache; if (!d) return;
        const { start, end } = weekRange();
        const iso = (x) => x.toISOString();
        const inWeek = (ts) => { if (!ts) return false; const t = new Date(ts); return t >= start && t < end; };

        // --- tasks
        const doneWeek = d.tasks.filter((t) => t.done && inWeek(t.completed_at));
        const pending = d.tasks.filter((t) => !t.done);
        $('#in-sum-tasks') && ($('#in-sum-tasks').textContent = String(doneWeek.length));
        $('#in-sum-tasks-sub') && ($('#in-sum-tasks-sub').textContent = 'pending: ' + pending.length);
        const tdays = lastNDays(7);
        const tvals = tdays.map((k) => d.tasks.filter((t) => t.done && t.completed_at && ymd(new Date(t.completed_at)) === k).length);
        barChart($('#in-task-chart'), tdays, tvals, { unit: ' tasks' });
        $('#in-task-total') && ($('#in-task-total').textContent = tvals.reduce((a, b) => a + b, 0) ? tvals.reduce((a, b) => a + b, 0) + ' done' : '');
        $('#in-task-empty') && ($('#in-task-empty').hidden = tvals.some((v) => v > 0));

        // --- study (completed + incomplete both count as minus? count all minutes spent, completed sessions get full credit)
        const minsOf = (s) => Number(s.minutes || 0);
        const studyWeek = d.sessions.filter((s) => inWeek(s.started_at)).reduce((a, s) => a + minsOf(s), 0);
        const todayKey = ymd(new Date());
        const studyToday = d.sessions.filter((s) => ymd(new Date(s.started_at)) === todayKey).reduce((a, s) => a + minsOf(s), 0);
        $('#in-sum-study') && ($('#in-sum-study').textContent = studyWeek + ' min');
        $('#in-sum-study-sub') && ($('#in-sum-study-sub').textContent = 'today: ' + studyToday + ' min');
        const sdays = lastNDays(14);
        const svals = sdays.map((k) => d.sessions.filter((s) => ymd(new Date(s.started_at)) === k).reduce((a, s) => a + minsOf(s), 0));
        barChart($('#in-study-chart'), sdays, svals, { unit: ' min' });
        $('#in-study-total') && ($('#in-study-total').textContent = svals.reduce((a, b) => a + b, 0) ? svals.reduce((a, b) => a + b, 0) + ' min in 14 days' : '');
        $('#in-study-empty') && ($('#in-study-empty').hidden = svals.some((v) => v > 0));

        // --- habits
        const logSet = new Set(d.habitLogs.map((l) => l.habit_id + '|' + l.log_date));
        const dayKey = (offset) => ymd(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + offset));
        const streakOf = (hid) => { let n = 0; let off = 0; if (!logSet.has(hid + '|' + dayKey(0))) off = -1; while (logSet.has(hid + '|' + dayKey(off))) { n++; off--; } return n; };
        const doneWeekH = d.habits.reduce((a, h) => a + lastNDays(7).filter((k) => logSet.has(h.id + '|' + k)).length, 0);
        const best = d.habits.reduce((m, h) => Math.max(m, streakOf(h.id)), 0);
        $('#in-sum-habits') && ($('#in-sum-habits').textContent = doneWeekH + ' ticks');
        $('#in-sum-habits-sub') && ($('#in-sum-habits-sub').textContent = 'best streak: ' + best + ' day' + (best === 1 ? '' : 's'));
        const hl = $('#in-habit-list');
        $('#in-habit-empty') && ($('#in-habit-empty').hidden = d.habits.length > 0);
        $('#in-habit-count') && ($('#in-habit-count').textContent = d.habits.length ? d.habits.length + ' habit' + (d.habits.length > 1 ? 's' : '') : '');
        if (hl) hl.innerHTML = d.habits.map((h) => {
          const st = streakOf(h.id);
          const dots = lastNDays(7).map((k) => `<i class="in-hdot tint-${esc(h.tint || 'butter')} ${logSet.has(h.id + '|' + k) ? 'on' : ''}" title="${esc(k)}"></i>`).join('');
          return `<li class="in-habit"><span class="dot tint-${esc(h.tint || 'butter')}"></span><span class="in-habit-nm">${esc(h.name)}</span><span class="in-habit-dots">${dots}</span><b class="in-habit-st">${st}d</b></li>`;
        }).join('');

        // --- attendance (last 30 days)
        const cutoff = lastNDays(30)[0];
        const recentA = d.attendance.filter((r) => r.attend_date >= cutoff && r.status !== 'cancelled');
        const al = $('#in-att-list');
        $('#in-att-empty') && ($('#in-att-empty').hidden = recentA.length > 0);
        $('#in-att-count') && ($('#in-att-count').textContent = recentA.length ? recentA.length + ' classes' : '');
        if (al) al.innerHTML = (d.subjects || []).map((sub) => {
          const rows = recentA.filter((r) => r.subject === sub.name);
          const pres = rows.filter((r) => r.status === 'present').length;
          const tot = rows.length;
          const pct = tot ? Math.round((pres * 100) / tot) : null;
          const tgt = 75;
          const warn = pct !== null && pct < tgt;
          const canMiss = tot ? Math.max(0, Math.floor((pres * 100) / tgt) - tot) : null;
          return `<li class="in-att-row"><span class="in-att-nm">${esc(sub.name)}</span>
            <span class="at-bar"><i class="${warn ? 'warn' : ''}" style="width:${pct === null ? 0 : Math.min(100, pct)}%"></i></span>
            <b>${pct === null ? '—' : pct + '%'}</b>
            <em>${tot ? pres + '/' + tot + (canMiss !== null ? ' · miss ' + canMiss : '') : 'no classes'}</em></li>`;
        }).join('');
        const allPres = recentA.filter((r) => r.status === 'present').length;
        const allPct = recentA.length ? Math.round((allPres * 100) / recentA.length) : null;
        $('#in-sum-att') && ($('#in-sum-att').textContent = allPct === null ? '—' : allPct + '%');
        $('#in-sum-att-sub') && ($('#in-sum-att-sub').textContent = recentA.length ? allPres + '/' + recentA.length + ' classes (30 days)' : 'no classes marked yet');

        // --- budget
        const mk = ymd(new Date()).slice(0, 7);
        const monthSpend = d.expenses.filter((e) => (e.spend_date || '').slice(0, 7) === mk).reduce((a, e) => a + Number(e.amount || 0), 0);
        let budget = 0;
        try { budget = Number((JSON.parse(localStorage.getItem('zefox_budget_v1') || '{}')[mk]) || 0); } catch (e) {}
        $('#in-sum-spend') && ($('#in-sum-spend').textContent = rup(monthSpend));
        $('#in-sum-spend-sub') && ($('#in-sum-spend-sub').textContent = budget ? (monthSpend > budget ? 'over budget by ' + rup(monthSpend - budget) : 'left: ' + rup(budget - monthSpend) + ' of ' + rup(budget)) : 'no monthly budget set');
      };

      async function load(user) {
        try {
          const h = await headers(user);
          const j = (path, fallback) => fetch(CFG.url + path, { headers: h }).then((r) => r.ok ? r.json() : fallback).catch(() => fallback);
          const [settings, tasks, sessions, habits, habitLogs, subjects, attendance, expenses] = await Promise.all([
            j('/rest/v1/zefox_settings?select=week_start,enabled_modules&user_id=eq.' + encodeURIComponent(user.uid) + '&limit=1', []),
            j('/rest/v1/zefox_tasks?select=id,title,done,completed_at,due_date&limit=500', []),
            j('/rest/v1/zefox_study_sessions?select=minutes,started_at,completed&order=started_at.desc&limit=2000', []),
            j('/rest/v1/zefox_habits?select=id,name,tint&archived=eq.false&order=created_at.asc&limit=60', []),
            j('/rest/v1/zefox_habit_logs?select=habit_id,log_date&order=log_date.desc&limit=3000', []),
            j('/rest/v1/zefox_subjects?select=id,name&archived=eq.false&limit=80', []),
            j('/rest/v1/zefox_attendance?select=subject,attend_date,status&order=attend_date.desc&limit=3000', []),
            j('/rest/v1/zefox_expenses?select=amount,category,spend_date&order=spend_date.desc&limit=1000', []),
          ]);
          weekStart = Number((settings[0] && settings[0].week_start) != null ? settings[0].week_start : 1);
          const ws = $('#in-weekstart'); if (ws) ws.value = String(weekStart);
          if (settings[0] && Array.isArray(settings[0].enabled_modules)) {
            const on = new Set(settings[0].enabled_modules);
            $$('#in-mods input[type=checkbox]').forEach((x) => { x.checked = on.has(x.value); });
          }
          cache = { tasks: tasks || [], sessions: sessions || [], habits: habits || [], habitLogs: habitLogs || [], subjects: subjects || [], attendance: attendance || [], expenses: expenses || [] };
          render();
        } catch (e) { /* offline */ }
      }

      const form = $('#in-settings');
      if (form) form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!currentUser) return;
        const ws = Number($('#in-weekstart').value === '1' ? 1 : 0);
        const mods = $$('#in-mods input[type=checkbox]').filter((x) => x.checked).map((x) => x.value);
        try {
          const h = await headers(currentUser, { Prefer: 'resolution=merge-duplicates,return=minimal' });
          await rest('zefox_settings?on_conflict=user_id', { method: 'POST', headers: h, body: JSON.stringify({ user_id: currentUser.uid, week_start: ws, enabled_modules: mods, updated_at: new Date().toISOString() }) });
          weekStart = ws; render(); toastI('Preferences saved.', 'ok');
        } catch (err) { toastI('Could not save settings — try again.', 'err'); }
      });

      return load;
    }


    /* ---------- ACCOUNT & DATA (Step 8, DPDP): export JSON + delete account ---------- */
    function initAccount() {
      if (!$('#ac-export')) return;
      const toastAc = (id, text, tone) => { const el = $(id); if (!el) return; el.hidden = !text; el.textContent = text || ''; el.className = 'auth2-note ' + (tone || ''); clearTimeout(el._t); if (text) el._t = setTimeout(() => { el.hidden = true; }, 5000); };

      const TABLES = [
        ['zefox_profiles', 'id'],
        ['zefox_timetable_blocks', 'user_id'],
        ['zefox_tasks', 'user_id'],
        ['zefox_study_sessions', 'user_id'],
        ['zefox_habits', 'user_id'],
        ['zefox_habit_logs', 'user_id'],
        ['zefox_subjects', 'user_id'],
        ['zefox_attendance', 'user_id'],
        ['zefox_expenses', 'user_id'],
        ['zefox_quests', 'user_id'],
        ['zefox_checkins', 'user_id'],
        ['zefox_braindump', 'user_id'],
        ['zefox_focus_sessions', 'user_id'],
        ['zefox_focus_distractions', 'user_id'],
        ['zefox_wins', 'user_id'],
        ['zefox_reminders', 'user_id'],
        ['zefox_vision', 'user_id'],
        ['zefox_xp_events', 'user_id'],
        ['zefox_settings', 'user_id'],
        ['zefox_consents', 'user_id'],
        ['zefox_toolkit_boosts', 'user_id'],
        ['zefox_toolkit_rewards', 'user_id'],
        ['zefox_journal', 'user_id'],
        ['zefox_meals', 'user_id'],
        ['zefox_meal_plan', 'user_id'],
        ['zefox_groceries', 'user_id'],
        ['zefox_cleaning_zones', 'user_id'],
        ['zefox_cleaning_tasks', 'user_id'],
        ['zefox_routines', 'user_id'],
        ['zefox_routine_steps', 'user_id'],
        ['zefox_routine_logs', 'user_id'],
        ['zefox_goals', 'user_id'],
        ['zefox_goal_steps', 'user_id'],
        ['zefox_selfcare_water', 'user_id'],
        ['zefox_selfcare_movement', 'user_id'],
        ['zefox_selfcare_care', 'user_id'],
        ['zefox_selfcare_care_logs', 'user_id'],
        ['zefox_cycle', 'user_id'],
        ['zefox_cycle_settings', 'user_id'],
        ['zefox_vision_tiles', 'user_id'],
        ['zefox_budget_income', 'user_id'],
        ['zefox_theme_settings', 'user_id'],
        ['zefox_home_banner', 'user_id'],
        ['zefox_notes', 'user_id'],
        ['zefox_exams', 'user_id'],
        ['zefox_exam_topics', 'user_id'],
        ['zefox_projects', 'user_id'],
        ['zefox_project_steps', 'user_id'],
        ['zefox_trips', 'user_id'],
        ['zefox_trip_items', 'user_id'],
      ];

      const exportBtn = $('#ac-export');
      if (exportBtn) exportBtn.addEventListener('click', async () => {
        if (!currentUser) { toastAc('#ac-export-msg', 'Log in first to download your data.', 'err'); return; }
        exportBtn.disabled = true; const old = exportBtn.textContent; exportBtn.textContent = 'Preparing your file…';
        try {
          const h = await headers(currentUser);
          const out = {
            exported_at: new Date().toISOString(),
            app: 'Personal Life OS by Zefox',
            account: { uid: currentUser.uid, email: currentUser.email || null, display_name: currentUser.displayName || null },
            note: 'This file contains the personal data held for this account in the app database.',
            data: {},
          };
          for (const [table, col] of TABLES) {
            const res = await fetch(CFG.url + '/rest/v1/' + table + '?select=*&' + col + '=eq.' + encodeURIComponent(currentUser.uid) + '&limit=5000', { headers: h });
            out.data[table] = res.ok ? await res.json() : [];
          }
          const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const d = new Date();
          a.href = url;
          a.download = 'zefox-my-data-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.json';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          const total = Object.values(out.data).reduce((n, rows) => n + (Array.isArray(rows) ? rows.length : 0), 0);
          toastAc('#ac-export-msg', 'Downloaded — ' + total + ' rows across ' + Object.keys(out.data).length + ' tables.', 'ok');
        } catch (err) { toastAc('#ac-export-msg', 'Could not build the file — check your internet and try again.', 'err'); }
        exportBtn.disabled = false; exportBtn.textContent = old;
      });

      const confirm = $('#ac-confirm'), typeIn = $('#ac-type'), delBtn = $('#ac-delete');
      const syncDel = () => { if (delBtn) delBtn.disabled = !(confirm && confirm.checked && typeIn && (typeIn.value || '').trim().toUpperCase() === 'DELETE'); };
      if (confirm) confirm.addEventListener('change', syncDel);
      if (typeIn) { typeIn.addEventListener('input', syncDel); typeIn.addEventListener('blur', () => { if (typeIn.value) typeIn.value = typeIn.value.trim().toUpperCase(); syncDel(); }); }
      syncDel();

      if (delBtn) delBtn.addEventListener('click', async () => {
        if (!currentUser) return;
        if (!(confirm.checked && (typeIn.value || '').trim().toUpperCase() === 'DELETE')) return;
        if (!window.confirm('Last check — permanently delete your account and all your data? This cannot be undone.')) return;
        delBtn.disabled = true; const old = delBtn.textContent; delBtn.textContent = 'Deleting your account…';
        try {
          const token = await currentUser.getIdToken();
          const res = await fetch(CFG.url + '/functions/v1/account-delete', { method: 'POST', headers: { apikey: CFG.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: '{}' });
          let body = {}; try { body = await res.json(); } catch (e) {}
          if (!res.ok || !body.ok) throw new Error(body.error || ('http-' + res.status));
          // clear local leftovers on this device
          try { localStorage.removeItem('lifeos_profile_v1_' + currentUser.uid); localStorage.removeItem('zefox_budget_v1'); localStorage.removeItem('zefox_at_target_v1'); localStorage.removeItem('lifeos_onb_draft_v1'); } catch (e) {}
          try { sessionStorage.removeItem('lifeos_study_timer_v1'); } catch (e) {}
          try { localStorage.removeItem('zefox_demo_v1'); } catch (e) {}
          try { if (window.ZefoxOfflineDB) await window.ZefoxOfflineDB.clearAll(); } catch (e) {}
          try { if (window.firebase && firebase.auth) await firebase.auth().signOut(); } catch (e) {}
          const n = Object.values(body.deleted || {}).reduce((x, y) => x + (Number(y) || 0), 0);
          toastAc('#ac-del-msg', 'Account deleted — ' + n + ' rows removed. Signing you out…', 'ok');
          setTimeout(() => { window.location.href = 'index.html'; }, 1400);
          return;
        } catch (err) {
          toastAc('#ac-del-msg', 'Could not delete the account (' + String(err.message || err).slice(0, 40) + '). Try again or email us via the contact page.', 'err');
        }
        delBtn.disabled = false; delBtn.textContent = old;
      });
    }


    /* ---------- Step 16: announcement banner (public + app) ---------- */
    function initBanner() {
      if (!CFG.url || !CFG.key) return;
      const host = $('.app-main') || document.body;
      const key = 'zefox_banner_dismiss_v1';
      fetch(CFG.url + '/rest/v1/admin_public_config?select=key,value', { headers: { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key } })
        .then((r) => r.ok ? r.json() : [])
        .then((rows) => {
          if (!Array.isArray(rows) || !rows.length) return;
          let dismissed = '';
          try { dismissed = sessionStorage.getItem(key) || ''; } catch (e) {}
          const pick = (k) => { const r = rows.find((x) => x.key === k); return r ? r.value || {} : {}; };
          const show = (cfg, label, tone) => {
            if (!cfg.on || !cfg.text) return false;
            const sig = label + ':' + cfg.text;
            if (dismissed === sig) return true;
            const el = document.createElement('div');
            el.className = 'zbanner ' + (cfg.tone || tone || '');
            el.setAttribute('role', 'status');
            el.innerHTML = '<div><b>' + label + ':</b> <span></span></div><button type="button" class="zbanner-x" aria-label="Dismiss notice">×</button>';
            el.querySelector('span').textContent = cfg.text;
            el.querySelector('button').addEventListener('click', () => { try { sessionStorage.setItem(key, sig); } catch (e) {} el.remove(); });
            host.insertBefore(el, host.firstChild);
            return true;
          };
          const maint = pick('maintenance');
          if (show({ on: maint.on, text: maint.message, tone: 'sage' }, 'Maintenance', 'sage')) return;
          show(pick('announcement'), 'Update', 'butter');
        })
        .catch(() => {});
    }

    /* ---------- Step 16: suspended account screen (admin panel → zefox_user_flags) ---------- */
    async function checkSuspended(user) {
      try {
        const h = await headers(user);
        const res = await fetch(CFG.url + '/rest/v1/zefox_user_flags?select=suspended,suspended_reason&uid=eq.' + encodeURIComponent(user.uid) + '&limit=1', { headers: h });
        if (!res.ok) return false;
        const rows = await res.json();
        const f = rows && rows[0];
        if (!f || !f.suspended) return false;
        const wrap = $('.app-wrap');
        if (wrap) {
          wrap.innerHTML = '<main class="app-main" id="main" style="max-width:560px;margin:0 auto"><section class="lite-card"><span class="sticker-burst" style="margin-bottom:8px">Account paused</span><h3>Ye account temporarily paused hai.</h3><p class="muted" style="font-size:.88rem">Reason: ' + esc(f.suspended_reason || 'safety review') + '. Apna data export karna ho ya sawaal ho to <a href="contact.html">contact page</a> se likho — hum 7 din me jawab dete hain.</p><div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn primary sm" href="contact.html">Contact us</a><button type="button" class="btn sm ghost" id="susp-out">Log out</button></div></section></main>';
          const so = $('#susp-out'); if (so) so.addEventListener('click', async () => { try { if (window.ZefoxOfflineDB) await window.ZefoxOfflineDB.clearAll(); } catch (e) {} try { await a.signOut(); } catch (e) {} window.location.href = 'index.html'; });
        }
        return true;
      } catch (e) { return false; }
    }

    /* ---------- Step 15: Today empty state — never leave a blank page ---------- */
    function initTodayEmpty(user) {
      const host = $('.app-grid'); if (!host) return;
      const box = document.createElement('div');
      box.className = 'lite-card today-empty';
      box.id = 'today-empty';
      box.hidden = true;
      box.innerHTML = `
        <span class="sticker-burst" style="margin-bottom:8px">shuru karo</span>
        <h3>Yahan tumhari aaj ki classes aur priorities dikhengi.</h3>
        <p class="muted" style="font-size:.86rem;margin:4px 0 10px">Shuru karne ke liye ek class add karo ya 25-minute study timer chalao — baaki sab baad me.</p>
        <div class="today-empty-actions">
          <div class="today-empty-primary">
            <button type="button" class="btn primary sm" data-te-go="timetable">Add first class</button>
            <button type="button" class="btn butter sm" data-te-go="study">Start 25-min timer</button>
          </div>
          <div class="today-empty-secondary">
            <button type="button" class="today-empty-link" data-te-go="habits">+ Add a habit</button>
            <button type="button" class="today-empty-link" data-te-go="tasks">+ Write a task</button>
          </div>
        </div>`;
      host.parentNode.insertBefore(box, host);
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-te-go]'); if (!b) return;
        const go = b.getAttribute('data-te-go');
        if (go === 'timetable') window.location.href = 'timetable.html';
        else if (go === 'study') window.location.href = 'study.html';
        else if (go === 'habits') window.location.href = 'habits.html';
        else if (go === 'tasks') { const inp = $('#task-title'); if (inp) { inp.focus(); inp.scrollIntoView({ block: 'center' }); } }
      });
      // Show only when today has no blocks and no tasks
      const check = async () => {
        try {
          const h = await headers(user);
          const [blocks, tasks] = await Promise.all([
            fetch(CFG.url + '/rest/v1/zefox_timetable_blocks?select=id&day_of_week=eq.' + dayOfWeek() + '&limit=1', { headers: h }).then((r) => r.ok ? r.json() : []),
            fetch(CFG.url + '/rest/v1/zefox_tasks?select=id&done=eq.false&limit=1', { headers: h }).then((r) => r.ok ? r.json() : []),
          ]);
          const empty = !(blocks && blocks.length) && !(tasks && tasks.length);
          box.hidden = !empty;
          const grid = $('.app-grid'); if (grid) grid.hidden = false;
        } catch (e) { /* offline: keep hidden */ }
      };
      check();
      // re-check after the user adds something on this page
      const grid = $('.app-grid');
      if (grid) {
        const mo = new MutationObserver(() => { clearTimeout(box._t); box._t = setTimeout(check, 400); });
        mo.observe(grid, { childList: true, subtree: true, characterData: true });
      }
    }

    /* ---------- Step 15: beta feedback / report a problem (sidebar → sheet → zefox_beta_feedback) ---------- */
    function initBetaFeedback(currentUser) {
      const trigger = $('#side-feedback'); if (!trigger) return;
      const openSheet = () => {
        if ($('#bf-sheet')) return;
        const wrap = document.createElement('div');
        wrap.id = 'bf-sheet'; wrap.className = 'bf-sheet';
        wrap.innerHTML = `<div class="bf-sheet-in" role="dialog" aria-modal="true" aria-labelledby="bf-title">
          <button type="button" class="bf-x" id="bf-x" aria-label="Close">×</button>
          <div class="sticker-burst" style="margin-bottom:8px">2 minute</div>
          <h3 id="bf-title">Beta feedback</h3>
          <p class="muted" style="font-size:.84rem;margin:4px 0 10px">Review, idea ya problem — kuch bhi. Hum padhte hain. Email optional hai.</p>
          <form id="bf-form" novalidate>
            <div class="chip-grid" id="bf-kinds" role="radiogroup" aria-label="Feedback type">
              <button type="button" class="chip-pick on" data-kind="review" role="radio" aria-checked="true">Review</button>
              <button type="button" class="chip-pick" data-kind="problem" role="radio" aria-checked="false">Report a problem</button>
              <button type="button" class="chip-pick" data-kind="idea" role="radio" aria-checked="false">Idea</button>
              <button type="button" class="chip-pick" data-kind="waitlist" role="radio" aria-checked="false">Plus waitlist</button>
            </div>
            <label class="tt-lab" style="margin-top:10px">Message
              <textarea class="auth2-input" id="bf-msg" rows="3" maxlength="1500" placeholder="Kya accha laga? Kya toota? Kya improve karein?" aria-label="Feedback message"></textarea>
            </label>
            <label class="tt-lab">Email <small>(optional — reply ke liye)</small>
              <input class="auth2-input" id="bf-email" type="email" maxlength="160" placeholder="you@example.com" aria-label="Email (optional)" autocomplete="email">
            </label>
            <p class="auth2-note" id="bf-note" role="status" aria-live="polite" hidden></p>
            <div class="onb-actions">
              <button class="auth2-submit" type="submit" id="bf-send">Send feedback</button>
              <button class="btn" type="button" id="bf-cancel">Close</button>
            </div>
          </form>
        </div>`;
        document.body.appendChild(wrap);
        let kind = 'review';
        wrap.querySelectorAll('#bf-kinds .chip-pick').forEach((b) => b.addEventListener('click', () => {
          kind = b.dataset.kind;
          wrap.querySelectorAll('#bf-kinds .chip-pick').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
        }));
        const close = () => wrap.remove();
        wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.id === 'bf-x' || e.target.id === 'bf-cancel') close(); });
        const form = wrap.querySelector('#bf-form'); const note = wrap.querySelector('#bf-note');
        const say = (m, tone) => { note.hidden = !m; note.textContent = m || ''; note.className = 'auth2-note ' + (tone || ''); };
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const msg = (wrap.querySelector('#bf-msg').value || '').trim();
          const email = (wrap.querySelector('#bf-email').value || '').trim().toLowerCase();
          if (msg.length < 5) { say('Thoda detail me likho (5+ characters).', 'err'); wrap.querySelector('#bf-msg').focus(); return; }
          if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say('Email sahi nahi lag raha — ya khaali chhod do.', 'err'); return; }
          const btn = wrap.querySelector('#bf-send'); btn.disabled = true; btn.textContent = 'Sending…';
          try {
            const res = await fetch(CFG.url + '/rest/v1/zefox_beta_feedback', {
              method: 'POST',
              headers: { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
              body: JSON.stringify({ kind, message: msg.slice(0, 1500), email: email || null, page: location.pathname.split('/').pop() || 'app', user_agent: String(navigator.userAgent || '').slice(0, 300) }),
            });
            if (!res.ok) throw new Error('api-' + res.status);
            say('Thanks! Feedback save ho gaya — hum padhte hain.', 'ok');
            btn.disabled = false; btn.textContent = 'Send feedback';
            setTimeout(close, 1400);
          } catch (err) {
            btn.disabled = false; btn.textContent = 'Send feedback';
            say('Send nahi hua — internet check karke try karo.', 'err');
          }
        });
      };
      trigger.addEventListener('click', openSheet);
    }

    /* ---------- shared sidebar + header, then per-page loads ---------- */
    const wrapEl = $('.app-wrap');
    if (wrapEl) wrapEl.classList.add('is-loading');
    const curFile = (location.pathname.split('/').pop() || 'today.html');
    const bootTimer = setTimeout(() => {
      if (currentUser) return;
      if (wrapEl) wrapEl.classList.remove('is-loading');
      const host = $('.app-main'); if (!host || $('#app-boot-err')) return;
      const bar = document.createElement('div');
      bar.id = 'app-boot-err';
      bar.className = 'app-net-err';
      bar.setAttribute('role', 'alert');
      bar.innerHTML = `<span>Account load hone me time lag raha hai — internet check karke reload karo ya dubara login karo.</span><div class="row" style="gap:6px"><button type="button" class="btn sm" id="app-boot-reload">Reload</button><a class="btn sm primary" href="login.html?next=${encodeURIComponent(curFile)}">Log in</a></div>`;
      host.insertBefore(bar, host.firstChild);
      const rb = $('#app-boot-reload', bar); if (rb) rb.onclick = () => location.reload();
    }, 8000);

    let bootedUid = null;
    a.onAuthStateChanged(async (user) => {
      clearTimeout(bootTimer);
      const bootErr = $('#app-boot-err'); if (bootErr) bootErr.remove();
      if (!user) { window.location.replace('login.html?next=' + encodeURIComponent(curFile + (location.search || ''))); return; }
      if (bootedUid === user.uid) return;
      bootedUid = user.uid;
      currentUser = user;
      if (await checkSuspended(user)) { if (wrapEl) wrapEl.classList.remove('is-loading'); return; }
      initBanner();
      // Admin link in the sidebar: show only if this account is in zefox_admins (RLS lets you read your own row)
      (async () => {
        const side = $('#side-admin');
        if (!side || document.body.dataset.page === 'admin') return;
        try {
          const h = await headers(user);
          const res = await fetch(CFG.url + '/rest/v1/zefox_admins?select=user_id&user_id=eq.' + encodeURIComponent(user.uid) + '&limit=1', { headers: h });
          const rows = res.ok ? await res.json() : [];
          if (Array.isArray(rows) && rows.length) { side.textContent = 'Admin'; side.hidden = false; }
        } catch (e) { /* not an admin or offline */ }
      })();
      const prof = await loadProfile(user);
      const draft = loadDraft(user.uid);
      const name = (prof && prof.full_name) || user.displayName || draft.full_name || '';
      const first = name ? name.split(' ')[0] : '';
      const isTodayPage = !!(document.body.dataset.page === 'today' || $('#today-name'));
      const hello = $('#today-hello');
      if (hello && isTodayPage) hello.textContent = first ? ('Hi, ' + first + '!') : 'Welcome back!';
      const tag = $('#today-tag'); if (tag) tag.textContent = isTodayPage ? 'Signed in' : (tag.textContent === 'Loading…' ? 'Signed in' : tag.textContent);
      const sub = $('#today-sub');
      if (sub && isTodayPage) sub.textContent = 'Here is your Personal Life OS space' + (((prof && prof.course) || draft.course) ? ' — ' + ((prof && prof.course) || draft.course) : '') + '.';
      const dateEl = $('#today-date');
      if (dateEl) { const d = new Date(); dateEl.textContent = DOW_SHORT[d.getDay()] + ', ' + d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); }
      const sn = $('#app-user-name'); const se = $('#app-user-email'); const sa = $('#app-avatar');
      if (sn) sn.textContent = name || 'You';
      if (se) se.textContent = user.email || '';
      if (sa) sa.textContent = initials(name || 'OS');
      const aav = $('#and-appbar-av'); if (aav) aav.textContent = initials(name || 'OS');
      if (wrapEl) wrapEl.classList.remove('is-loading');

      // Today page specifics (HTML defaults to '—' placeholder, so overwrite it cleanly)
      const set = (id, v) => { const el = $('#' + id); if (el) el.textContent = (v && String(v).trim()) ? String(v).trim() : '—'; };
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
      const safeRun = async (fn) => { try { await fn(); } catch (_e) {} };
      if ($('#tt-form')) {
        const goal = $('#tt-goal'); if (goal) goal.textContent = (prof && prof.exam_goal) || draft.exam_goal || 'No goal set yet — you can add one in Edit setup.';
        initTimetable();
        await safeRun(() => loadBlocks(user));
      }
      if ($('#task-list')) await safeRun(() => reloadTasks(user));
      if ($('#block-list')) await safeRun(() => loadTodayBlocks(user));
      if (isTodayPage) await safeRun(() => initTodayEmpty(user));
      if ($('#st-ring-fg')) { initStudyTimer(); await safeRun(() => loadStudyDashboard(user)); }
      if ($('#today-study-total')) await safeRun(() => loadTodayStudy(user));
      if ($('#hb-cal')) { const loadH = initHabits(); if (loadH) await safeRun(() => loadH(user)); }
      if ($('#at-list')) { const loadA = initAttendance(); if (loadA) await safeRun(() => loadA(user)); }
      if ($('#bg-form')) { const loadB = initBudget(); if (loadB) await safeRun(() => loadB(user)); }
      if ($('#in-sums')) { const loadI = initInsights(); if (loadI) await safeRun(() => loadI(user)); }
      if ($('#ac-export')) initAccount();
      initBetaFeedback(user);
    });

    $$('.app-nav a[data-soon]').forEach((lnk) => lnk.addEventListener('click', (e) => {
      e.preventDefault();
      toast((lnk.textContent || '').replace('soon', '').trim() + ' arrives in a coming step — Today, Timetable and Tasks are live now.', 'ok');
    }));
    const lo = $('#today-logout');
    if (lo) lo.addEventListener('click', async () => { try { if (window.ZefoxOfflineDB) await window.ZefoxOfflineDB.clearAll(); } catch (e) {} try { await a.signOut(); } catch (e) {} window.location.href = 'index.html'; });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
})();
