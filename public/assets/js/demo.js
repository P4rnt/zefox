/* Personal Life OS — Step 15: "Try demo" page logic.
   Everything here is local sample data. Nothing is sent to Supabase / Firebase.
   Sample habits live in localStorage (zefox_demo_v1) so they survive a refresh — and the
   signup→onboarding flow offers to copy them into the real account. */
(function () {
  const $ = (s, r = document) => (r || document).querySelector(s);
  const $$ = (s, r = document) => Array.from((r || document).querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const KEY = 'zefox_demo_v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || null; } catch (e) { return null; } };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} };

  /* ---------- sample data ---------- */
  const SAMPLE_BLOCKS = {
    1: [['09:00', '09:45', 'Thermodynamics', 'ME-201 · Room 204', 'butter'], ['10:00', '10:45', 'Applied Maths II', 'MA-102 · Room 112', 'sky'], ['11:15', '12:45', 'Physics Lab', 'PH-104 · Lab 3', 'sage'], ['14:00', '14:45', 'Engineering Drawing', 'ME-111 · Hall B', 'blush']],
    2: [['09:00', '09:45', 'Thermodynamics', 'ME-201 · Room 204', 'butter'], ['11:00', '11:45', 'Communication Skills', 'HU-101 · Room 108', 'peach'], ['13:30', '15:00', 'Workshop Practice', 'ME-120 · Workshop', 'lavender']],
    3: [['08:30', '09:15', 'Applied Maths II', 'MA-102 · Room 112', 'sky'], ['10:00', '11:30', 'Thermodynamics', 'ME-201 · Room 204', 'butter'], ['14:00', '14:45', 'Sports / Library', 'Ground', 'sage']],
    4: [['09:00', '09:45', 'Physics', 'PH-101 · Room 205', 'blush'], ['10:00', '10:45', 'Thermodynamics', 'ME-201 · Room 204', 'butter'], ['12:00', '12:45', 'Mentoring', 'Room 301', 'peach']],
    5: [['09:00', '09:45', 'Applied Maths II', 'MA-102 · Room 112', 'sky'], ['10:15', '11:45', 'Physics Lab', 'PH-104 · Lab 3', 'sage'], ['15:00', '16:00', 'Club / Sports', 'Ground', 'lavender']],
    6: [['10:00', '11:30', 'Revision group', 'Library', 'butter']],
    7: [],
  };
  const SAMPLE_HABITS = [{ name: 'Read 20 pages', tint: 'blush' }, { name: 'Revise 1 topic', tint: 'butter' }, { name: 'Sleep by 11', tint: 'sky' }];
  const SAMPLE_TASKS = [
    { title: 'Physics lab record — finish graphs', done: false },
    { title: 'Maths problem set 4', done: false },
    { title: 'Thermo unit 3 notes revise', done: true },
  ];
  const SAMPLE_ATT = [
    { name: 'Thermodynamics', pct: 92, present: 23, total: 25 },
    { name: 'Applied Maths II', pct: 68, present: 17, total: 25 },
    { name: 'Physics Lab', pct: 88, present: 14, total: 16 },
  ];

  function initDemo() {
    if (!$('.demo-page')) return;
    let raw = load();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = null;
    const state = raw || {
      habits: SAMPLE_HABITS.map((h) => ({ ...h, done: false })),
      tasks: SAMPLE_TASKS.map((t) => ({ ...t })),
      picked: [],
    };
    if (!Array.isArray(state.habits)) state.habits = SAMPLE_HABITS.map((h) => ({ ...h, done: false }));
    if (!Array.isArray(state.tasks)) state.tasks = SAMPLE_TASKS.map((t) => ({ ...t }));
    if (!Array.isArray(state.picked)) state.picked = [];

    /* ---- today's sample timetable (real weekday, so it feels like your day) ---- */
    const blockList = $('#demo-blocks');
    const blockEmpty = $('#demo-blocks-empty');
    try {
      const dow = new Date().getDay(); // 0=Sun
      const dayIdx = dow === 0 ? 7 : dow;
      const dayEl = $('#demo-day');
      const names = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      if (dayEl) dayEl.textContent = names[dayIdx] + ' · sample';
      const blocks = SAMPLE_BLOCKS[dayIdx] || [];
      if (blockList) {
        const fmt = (t) => { const [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + ap; };
        blockList.innerHTML = blocks.length ? blocks.map((b) => `
          <li class="block-item tint-${b[4]}">
            <span class="block-time">${esc(fmt(b[0]))}–${esc(fmt(b[1]))}</span>
            <span class="block-title">${esc(b[2])} <small>${esc(b[3])}</small></span>
          </li>`).join('') : '<li class="block-item tint-paper"><span class="block-title">Aaj koi class nahi — Sunday sample.</span></li>';
        if (blockEmpty) blockEmpty.hidden = true;
      }
    } catch (err) {
      if (blockList) blockList.innerHTML = '';
      if (blockEmpty) blockEmpty.hidden = false;
    }

    /* ---- sample habit tracker ---- */
    const habitList = $('#demo-habits');
    const habitCount = $('#demo-hb-count');
    const renderHabits = () => {
      if (!habitList) return;
      habitList.innerHTML = state.habits.map((h, i) => `
        <li class="task-item ${state.picked.indexOf(h.name) >= 0 ? 'done' : ''}" data-i="${i}">
          <label><input type="checkbox" class="demo-habit-check" ${state.picked.indexOf(h.name) >= 0 ? 'checked' : ''} aria-label="Mark ${esc(h.name)} done for today">
            <span class="task-body"><span class="task-text">${esc(h.name)}</span></span>
          </label>
          <button type="button" class="task-del" data-demo-del-habit="${i}" aria-label="Remove ${esc(h.name)}">×</button>
        </li>`).join('') || '<li class="app-empty">Koi habit nahi — neeche se ek add karo.</li>';
      if (habitCount) habitCount.textContent = state.picked.length + ' of ' + state.habits.length + ' done';
    };
    renderHabits();

    if (habitList) {
      habitList.addEventListener('change', (e) => {
        const cb = e.target.closest('.demo-habit-check'); if (!cb) return;
        const li = cb.closest('.task-item'); const i = Number(li.dataset.i);
        const name = state.habits[i] && state.habits[i].name; if (!name) return;
        const at = state.picked.indexOf(name);
        if (cb.checked && at < 0) state.picked.push(name);
        if (!cb.checked && at >= 0) state.picked.splice(at, 1);
        save(state); renderHabits();
      });
      habitList.addEventListener('click', (e) => {
        const del = e.target.closest('[data-demo-del-habit]'); if (!del) return;
        const i = Number(del.getAttribute('data-demo-del-habit'));
        const removed = state.habits.splice(i, 1)[0];
        if (removed) state.picked = state.picked.filter((n) => n !== removed.name);
        save(state); renderHabits();
      });
    }
    const habitForm = $('#demo-habit-form');
    if (habitForm) habitForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = $('#demo-habit-name'); const name = (inp.value || '').trim();
      if (name.length < 1) { inp.focus(); return; }
      if (state.habits.some((h) => h.name.toLowerCase() === name.toLowerCase())) { inp.value = ''; return; }
      const tints = ['blush', 'butter', 'sage', 'sky', 'peach', 'lavender'];
      state.habits.push({ name: name.slice(0, 48), tint: tints[state.habits.length % tints.length] });
      inp.value = ''; save(state); renderHabits();
    });

    /* ---- sample tasks ---- */
    const taskList = $('#demo-tasks');
    const taskCount = $('#demo-tk-count');
    const renderTasks = () => {
      if (!taskList) return;
      taskList.innerHTML = state.tasks.map((t, i) => `
        <li class="task-item ${t.done ? 'done' : ''}" data-i="${i}">
          <label><input type="checkbox" class="demo-task-check" ${t.done ? 'checked' : ''} aria-label="Mark ${esc(t.title)} done">
            <span class="task-body"><span class="task-text">${esc(t.title)}</span></span>
          </label>
          <button type="button" class="task-del" data-demo-del-task="${i}" aria-label="Delete task">×</button>
        </li>`).join('') || '<li class="app-empty">Sab clear — naya assignment add karo account me.</li>';
      if (taskCount) taskCount.textContent = state.tasks.filter((t) => t.done).length + ' done';
    };
    renderTasks();
    if (taskList) {
      taskList.addEventListener('change', (e) => {
        const cb = e.target.closest('.demo-task-check'); if (!cb) return;
        const i = Number(cb.closest('.task-item').dataset.i);
        if (state.tasks[i]) state.tasks[i].done = cb.checked;
        save(state); renderTasks();
      });
      taskList.addEventListener('click', (e) => {
        const del = e.target.closest('[data-demo-del-task]'); if (!del) return;
        state.tasks.splice(Number(del.getAttribute('data-demo-del-task')), 1);
        save(state); renderTasks();
      });
    }

    /* ---- sample attendance ---- */
    const att = $('#demo-att');
    if (att) att.innerHTML = SAMPLE_ATT.map((s) => `
      <li class="demo-att-row ${s.pct < 75 ? 'warn' : ''}">
        <span class="demo-att-name">${esc(s.name)}</span>
        <span class="demo-att-bar"><i style="width:${s.pct}%"></i></span>
        <b>${s.pct}%</b>
        <small>${s.present}/${s.total}</small>
      </li>`).join('');

    /* ---- sample focus timer (visual only, nothing saved) ---- */
    const ring = $('#demo-ring');
    const timeEl = $('#demo-time');
    const stateEl = $('#demo-tm-state');
    const startBtn = $('#demo-start'); const pauseBtn = $('#demo-pause'); const resetBtn = $('#demo-reset');
    const C = 2 * Math.PI * 96;
    let preset = 25, running = false, paused = false, endAt = 0, totalMs = 25 * 60000, tick = null;

    const fmt = (ms) => { const sec = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); };
    const paint = () => {
      const ms = running ? Math.max(0, endAt - Date.now()) : totalMs;
      if (timeEl) timeEl.textContent = fmt(ms);
      if (ring) { ring.style.strokeDasharray = String(C); ring.style.strokeDashoffset = String(C * (1 - Math.max(0, Math.min(1, ms / totalMs)))); }
    };
    const stopTick = () => { if (tick) { clearInterval(tick); tick = null; } };
    const resetTimer = (mins) => {
      stopTick(); running = false; paused = false;
      preset = mins || preset; totalMs = preset * 60000; endAt = Date.now() + totalMs;
      if (startBtn) startBtn.hidden = false; if (pauseBtn) { pauseBtn.hidden = true; pauseBtn.textContent = 'Pause'; }
      if (resetBtn) resetBtn.hidden = true;
      if (stateEl) stateEl.textContent = 'Ready';
      paint();
    };
    resetTimer(25);

    $$('.demo-preset').forEach((b) => b.addEventListener('click', () => {
      if (running) return;
      $$('.demo-preset').forEach((x) => x.classList.toggle('on', x === b));
      resetTimer(Number(b.dataset.min) || 25);
    }));
    if (startBtn) startBtn.addEventListener('click', () => {
      running = true; paused = false; endAt = Date.now() + totalMs;
      startBtn.hidden = true; if (pauseBtn) pauseBtn.hidden = false; if (resetBtn) resetBtn.hidden = false;
      if (stateEl) stateEl.textContent = 'Focusing…';
      stopTick();
      tick = setInterval(() => {
        if (paused) return;
        const left = Math.max(0, endAt - Date.now());
        paint();
        if (left <= 0) {
          stopTick(); running = false;
          if (stateEl) stateEl.textContent = 'Session complete';
          if (startBtn) startBtn.hidden = false; if (pauseBtn) pauseBtn.hidden = true;
          if (timeEl) timeEl.textContent = '00:00';
        }
      }, 250);
      paint();
    });
    if (pauseBtn) pauseBtn.addEventListener('click', () => {
      if (!running) return;
      paused = !paused;
      if (paused) { pauseBtn.textContent = 'Resume'; if (stateEl) stateEl.textContent = 'Paused'; totalMs = Math.max(0, endAt - Date.now()); }
      else { endAt = Date.now() + totalMs; pauseBtn.textContent = 'Pause'; if (stateEl) stateEl.textContent = 'Focusing…'; }
    });
    if (resetBtn) resetBtn.addEventListener('click', () => resetTimer(preset));

    /* ---- Second Brain Quest sample (local only, xp never leaves the browser) ---- */
    const QUEST_SEED = [
      { title: 'Thermo unit 3 — 1 page notes', energy: 'medium', done: false, xp: 20 },
      { title: 'Physics lab record — finish graphs', energy: 'high', done: true, xp: 40 },
      { title: 'Sleep by 11 tonight', energy: 'low', done: false, xp: 10 },
    ];
    const questList = $('#demo-quests');
    const questXp = $('#demo-q-xp');
    const questMeta = $('#demo-q-meta');
    const winsUl = $('#demo-q-wins');
    const winsCount = $('#demo-q-wins-count');
    if (!Array.isArray(state.quests) || !state.quests.length) state.quests = QUEST_SEED.map((q) => ({ ...q }));
    if (!Array.isArray(state.wins)) state.wins = ['Finished Physics record graphs'];
    if (typeof state.xp !== 'number') state.xp = 60;

    const LEVEL = (xp) => { // same rule as quest-core: level n spans 100*n XP
      let level = 1, rest = xp;
      while (rest >= 100 * level) { rest -= 100 * level; level++; }
      return { level, into: rest, span: 100 * level };
    };
    const renderQuest = () => {
      if (!questList) return;
      questList.innerHTML = state.quests.map((q, i) => `
        <li class="task-item ${q.done ? 'done' : ''}" data-qi="${i}">
          <label><input type="checkbox" class="demo-q-check" ${q.done ? 'checked' : ''} aria-label="Mark ${esc(q.title)} done">
            <span class="task-body"><span class="task-text">${esc(q.title)}</span></span>
          </label>
          <span class="demo-chip" style="margin-left:auto">+${q.xp} XP</span>
          <span class="demo-chip">${q.energy === 'high' ? 'High' : q.energy === 'low' ? 'Low' : 'Med'}</span>
        </li>`).join('');
      const li = LEVEL(state.xp);
      if (questXp) questXp.textContent = 'Level ' + li.level + ' · ' + li.into + ' / ' + li.span + ' XP';
      const doneCount = state.quests.filter((q) => q.done).length;
      if (questMeta) questMeta.textContent = doneCount + ' of ' + state.quests.length + ' quests done today · total ' + state.xp + ' XP';
      if (winsUl) winsUl.innerHTML = state.wins.map((w, i) => `<li class="q-pill"><span>${esc(w)}</span><button type="button" class="task-del" data-demo-del-win="${i}" aria-label="Delete win">×</button></li>`).join('');
      if (winsCount) winsCount.textContent = state.wins.length + ' wins saved';
    };
    renderQuest();
    if (questList) questList.addEventListener('change', (e) => {
      const cb = e.target.closest('.demo-q-check'); if (!cb) return;
      const i = Number(cb.closest('.task-item').dataset.qi);
      const q = state.quests[i]; if (!q) return;
      if (cb.checked) { q.done = true; state.xp += q.xp; }
      else { q.done = false; state.xp = Math.max(0, state.xp - q.xp); }
      save(state); renderQuest();
    });
    const winIn = $('#demo-q-win-in'); const winAdd = $('#demo-q-win-add');
    if (winAdd && winIn) winAdd.addEventListener('click', () => {
      const txt = (winIn.value || '').trim(); if (!txt) { winIn.focus(); return; }
      state.wins.unshift(txt.slice(0, 80)); if (state.wins.length > 12) state.wins.pop();
      if (state.wins.length === 1) state.xp += 5;
      winIn.value = ''; save(state); renderQuest();
    });
    if (winsUl) winsUl.addEventListener('click', (e) => {
      const del = e.target.closest('[data-demo-del-win]'); if (!del) return;
      state.wins.splice(Number(del.getAttribute('data-demo-del-win')), 1);
      save(state); renderQuest();
    });

    /* ---- demo events for the beta funnel (anonymous, page-level only) ---- */
    try {
      const CFG = window.LIFEOS_SUPABASE || {};
      if (CFG.url && CFG.key) {
        fetch(CFG.url + '/rest/v1/zefox_funnel', {
          method: 'POST',
          headers: { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({ event: 'demo_view', page: 'demo.html' }),
          keepalive: true,
        }).catch(() => {});
      }
    } catch (e) {}
  }

  function safeBoot() {
    try { initDemo(); }
    catch (err) {
      try { localStorage.removeItem(KEY); initDemo(); }
      catch (e2) { const em = $('#demo-blocks-empty'); if (em) em.hidden = false; }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', safeBoot, { once: true }); else safeBoot();
})();
