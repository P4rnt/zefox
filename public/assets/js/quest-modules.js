/* Personal Life OS — Second Brain Quest 2.0 page logic (Step 20).
   Pages: calendar, goals, vision board, meals, routines, journal, cleaning, selfcare, toolkit,
   reminders, customize, + Budget extras (money in, money calendar, donut, 6-month chart).
   Each page module no-ops when its root element is missing, so this file loads everywhere.
   Shared helpers live in quest2.js (window.ZefoxQ2). */
(function () {
  const Q = window.ZefoxQ2;
  if (!Q) return;
  const { $, $$, esc, pad, todayISO, addDays, dayOfWeek, fmt12, fmtDate, fmtDateLong, money, monthStart, daysAgo } = Q;
  const { get, post, patch, del, note, award, xpToast } = Q;
  const CORE = Q.CORE || {};

  /* idempotent upsert helper: POST with on_conflict */
  const upsert = (table, conflict, user, body, prefer) => Q.api('POST', table + '?on_conflict=' + conflict, user, body, prefer || 'resolution=merge-duplicates,return=representation');

  function bootPage(fn) {
    const start = () => {
      if (typeof window.LIFEOS_ON_AUTH === 'function') { window.LIFEOS_ON_AUTH(fn); return; }
      const a = Q.auth(); if (!a) return;
      let bootedUid = null;
      a.onAuthStateChanged((user) => {
        if (!user) { bootedUid = null; return; }
        if (bootedUid === user.uid) return;
        bootedUid = user.uid;
        fn(user);
      });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  }

  /* ====================================================================== */
  /* 1. CALENDAR                                                             */
  /* ====================================================================== */
  function calendarPage(user) {
    const root = $('#cal-grid'); if (!root) return;
    let data = null, mode = 'month', cursor = todayISO(), selected = todayISO();
    const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const monthTitle = (iso) => { const p = iso.split('-').map(Number); const d = new Date(Date.UTC(p[0], p[1] - 1, 1)); return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }); };
    const load = async () => {
      if (!data) {
        const mEl = $('#cal-month'); if (mEl && (!mEl.textContent.trim() || mEl.textContent.trim() === '—')) mEl.textContent = monthTitle(cursor);
        root.innerHTML = DOW.map((d) => `<span class="cal-dow">${d}</span>`).join('') + Q.skeleton(14, 'sk-cal');
      }
      let failed = 0;
      const safe = (p) => p.catch(() => { failed++; return []; });
      const [quests, reminders, blocks] = await Promise.all([
        safe(get('zefox_quests?select=id,title,due_date,status,plan_time,energy,minutes&order=due_date.asc&limit=600', user)),
        safe(get('zefox_reminders?select=id,title,due_date,kind,amount,done,recurrence&order=due_date.asc&limit=300', user)),
        safe(get('zefox_timetable_blocks?select=id,title,start_time,end_time,day_of_week&limit=200', user)),
      ]);
      data = { quests: quests || [], reminders: reminders || [], blocks: blocks || [] };
      renderGrid();
      if (failed === 3) Q.showLoadError(load, 'Calendar events load nahi hue — internet check karke Retry karo.');
      else Q.clearLoadError();
    };
    const eventsFor = (day) => {
      const out = [];
      data.quests.forEach((q) => { if ((q.due_date || '').slice(0, 10) === day) out.push({ kind: 'quest', label: q.title, time: q.plan_time, status: q.status, energy: q.energy, id: q.id }); });
      data.reminders.forEach((r) => {
        if (r.done) return;
        if ((r.due_date || '').slice(0, 10) === day) out.push({ kind: 'bill', label: r.title, time: null, amount: r.amount, kind2: r.kind, id: r.id });
      });
      const wd = dayOfWeek(day) || 7; /* 0=Sun..6=Sat → 1=Mon..7=Sun to match timetable_blocks */
      data.blocks.forEach((b) => {
        const bw = b.day_of_week == null ? null : (Number(b.day_of_week) === 0 ? 7 : Number(b.day_of_week));
        if (bw === wd) out.push({ kind: 'class', label: b.title, time: b.start_time, end: b.end_time, id: b.id });
      });
      return out.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
    };
    const renderGrid = () => {
      const grid = root; const monthEl = $('#cal-month');
      if (mode === 'month') {
        if (monthEl) monthEl.textContent = monthTitle(cursor);
        const p = cursor.split('-').map(Number); const first = new Date(Date.UTC(p[0], p[1] - 1, 1));
        const start = new Date(first); const dowMon = (first.getUTCDay() + 6) % 7; start.setUTCDate(first.getUTCDate() - dowMon);
        let html = DOW.map((d) => `<span class="cal-dow">${d}</span>`).join('');
        for (let i = 0; i < 42; i++) {
          const dt = new Date(start); dt.setUTCDate(start.getUTCDate() + i);
          const day = dt.toISOString().slice(0, 10);
          const inMonth = dt.getUTCMonth() === p[1] - 1;
          const evs = eventsFor(day);
          const pills = evs.slice(0, 3).map((e) => `<span class="cal-ev ${e.kind}">${esc(e.label)}</span>`).join('') + (evs.length > 3 ? `<span class="cal-ev more">+${evs.length - 3} more</span>` : '');
          html += `<button type="button" class="cal-cell${inMonth ? '' : ' out'}${day === todayISO() ? ' today' : ''}${day === selected ? ' on' : ''}" data-day="${day}"><span class="cal-num">${dt.getUTCDate()}</span>${pills}</button>`;
        }
        grid.className = 'cal-grid'; grid.innerHTML = html;
      } else if (mode === 'week') {
        const sel = cursor; const dt = new Date(sel + 'T00:00:00Z'); const dow = (dt.getUTCDay() + 6) % 7;
        const monday = new Date(dt); monday.setUTCDate(dt.getUTCDate() - dow);
        if (monthEl) monthEl.textContent = fmtDate(monday.toISOString().slice(0, 10)) + ' — ' + fmtDate(addDays(monday.toISOString().slice(0, 10), 6));
        let html = DOW.map((d) => `<span class="cal-dow">${d}</span>`).join('');
        for (let i = 0; i < 7; i++) {
          const day = addDays(monday.toISOString().slice(0, 10), i);
          const dnum = Number(day.slice(8));
          const evs = eventsFor(day);
          html += `<button type="button" class="cal-cell${day === todayISO() ? ' today' : ''}${day === selected ? ' on' : ''}" data-day="${day}" style="min-height:150px"><span class="cal-num">${dnum}</span>${evs.map((e) => `<span class="cal-ev ${e.kind}">${e.time ? esc(fmt12(e.time)) + ' ' : ''}${esc(e.label)}</span>`).join('')}</button>`;
        }
        grid.className = 'cal-grid'; grid.innerHTML = html;
      } else if (mode === 'day') {
        const day = selected;
        if (monthEl) monthEl.textContent = fmtDateLong(day);
        const dayEvs = eventsFor(day);
        const evs = [];
        for (let h = 6; h <= 23; h++) {
          const here = dayEvs.filter((e) => e.time && String(e.time).slice(0, 2) === pad(h));
          evs.push(`<div class="cal-hour"><span class="cal-hour-lab">${fmt12(pad(h) + ':00')}</span><div>${here.length ? here.map((e) => `<span class="cal-ev ${e.kind}" style="margin-right:4px">${esc(e.label)}</span>`).join('') : '<span class="m2-empty">—</span>'}</div></div>`);
        }
        const untimed = dayEvs.filter((e) => !e.time);
        grid.className = ''; grid.innerHTML = (untimed.length ? `<div class="m2-row" style="margin-bottom:8px;flex-wrap:wrap"><b>Anytime:</b> ${untimed.map((e) => `<span class="cal-ev ${e.kind}">${esc(e.label)}</span>`).join(' ')}</div>` : '') + evs.join('');
      } else { /* year */
        const y = Number(selected.slice(0, 4));
        if (monthEl) monthEl.textContent = String(y);
        let html = '';
        for (let m = 1; m <= 12; m++) {
          const first = `${y}-${pad(m)}-01`; const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
          let cells = '';
          for (let d = 1; d <= days; d++) {
            const day = `${y}-${pad(m)}-${pad(d)}`; const n = eventsFor(day).filter((e) => e.kind !== 'class').length;
            cells += `<span title="${day}" style="display:inline-grid;place-items:center;width:9px;height:9px;border-radius:50%;background:${n ? 'var(--c-accent)' : 'var(--paper-deep)'}"></span>`;
          }
          html += `<div class="m2-row" style="padding:8px 10px"><b style="width:74px;font-size:.78rem">${new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' })}</b><div style="display:flex;flex-wrap:wrap;gap:2px;flex:1">${cells}</div></div>`;
        }
        grid.className = ''; grid.innerHTML = html;
      }
      renderDay();
      const p = (selected || todayISO()).split('-').map(Number);
      const mk = (mth) => { let n = 0; data.quests.forEach((q) => { const d = String(q.due_date || ''); if (d.slice(0, 7) === mth) n++; }); return n; };
      const curM = (selected || todayISO()).slice(0, 7);
      const qDue = data.quests.filter((q) => String(q.due_date || '').slice(0, 7) === curM).length;
      const qDone = data.quests.filter((q) => String(q.due_date || '').slice(0, 7) === curM && q.status === 'done').length;
      const bills = data.reminders.filter((r) => !r.done && String(r.due_date || '').slice(0, 7) === curM).length;
      $('#cal-k-quests').textContent = qDue; $('#cal-k-done').textContent = qDone; $('#cal-k-bills').textContent = bills; $('#cal-k-classes').textContent = data.blocks.length;
    };
    const renderDay = () => {
      const evs = eventsFor(selected);
      const list = $('#cal-day-list'); const empty = $('#cal-day-empty'); const title = $('#cal-day-title'); const count = $('#cal-day-count');
      if (title) title.textContent = fmtDateLong(selected);
      if (count) count.textContent = evs.length ? evs.length + ' items' : '';
      if (empty) empty.hidden = evs.length > 0;
      if (!list) return;
      list.innerHTML = evs.map((e) => `<div class="m2-row"><span class="m2-chip${e.kind === 'bill' ? ' late' : e.kind === 'class' ? ' ok' : ''}">${e.kind === 'quest' ? 'Quest' : e.kind === 'bill' ? 'Bill' : 'Class'}</span><div class="m2-row-body"><span class="m2-row-title">${esc(e.label)}</span><span class="m2-row-sub">${e.time ? esc(fmt12(e.time)) + (e.end ? '–' + esc(fmt12(e.end)) : '') : 'All day'}${e.amount ? ' · ' + money(e.amount) : ''}</span></div>${e.kind === 'quest' && e.status === 'done' ? '<span class="m2-chip ok">Done</span>' : ''}</div>`).join('');
    };
    $$('.cal-modes [data-mode]', $('#cal-card')).forEach((b) => b.addEventListener('click', () => {
      mode = b.getAttribute('data-mode');
      $$('.cal-modes [data-mode]', $('#cal-card')).forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
      renderGrid();
    }));
    root.addEventListener('click', (ev) => { const c = ev.target.closest('[data-day]'); if (!c) return; selected = c.getAttribute('data-day'); cursor = selected; renderGrid(); });
    $('#cal-prev').addEventListener('click', () => {
      if (mode === 'month') { const p = cursor.split('-').map(Number); cursor = new Date(Date.UTC(p[0], p[1] - 2, 1)).toISOString().slice(0, 10); }
      else if (mode === 'week') cursor = addDays(cursor, -7);
      else if (mode === 'day') { selected = addDays(selected, -1); cursor = selected; }
      else { selected = (Number(selected.slice(0, 4)) - 1) + selected.slice(4); cursor = selected; }
      renderGrid();
    });
    $('#cal-next').addEventListener('click', () => {
      if (mode === 'month') { const p = cursor.split('-').map(Number); cursor = new Date(Date.UTC(p[0], p[1], 1)).toISOString().slice(0, 10); }
      else if (mode === 'week') cursor = addDays(cursor, 7);
      else if (mode === 'day') { selected = addDays(selected, 1); cursor = selected; }
      else { selected = (Number(selected.slice(0, 4)) + 1) + selected.slice(4); cursor = selected; }
      renderGrid();
    });
    $('#cal-today').addEventListener('click', () => { selected = todayISO(); cursor = selected; renderGrid(); });
    load();
  }

  /* ====================================================================== */
  /* 2. GOALS                                                                */
  /* ====================================================================== */
  function goalsPage(user) {
    const form = $('#go-form'); if (!form) return;
    /* delegated once — goal cards re-render, so listeners stay on the stable lists */
    let goals = [], steps = [];
    const load = async () => {
      [goals, steps] = await Promise.all([
        get('zefox_goals?select=*&order=created_at.desc&limit=100', user).catch(() => []),
        get('zefox_goal_steps?select=*&order=position.asc,id.asc&limit=800', user).catch(() => []),
      ]);
      goals = goals || []; steps = steps || [];
      renderAll();
    };
    const stepsFor = (id) => steps.filter((s) => Number(s.goal_id) === Number(id));
    const areas = ['study', 'health', 'money', 'mind', 'home', 'work', 'fun'];
    const areaLabel = { study: 'Study', health: 'Health', money: 'Money', mind: 'Mind', home: 'Home', work: 'Work', fun: 'Fun' };
    const daysLeft = (dl) => { if (!dl) return null; const a = new Date(dl + 'T00:00:00Z'), b = new Date(todayISO() + 'T00:00:00Z'); return Math.round((a - b) / 86400000); };

    const renderStats = () => {
      const active = goals.filter((g) => !g.reached_at);
      const reached = goals.filter((g) => g.reached_at);
      const doneSteps = steps.filter((s) => s.done_at).length;
      $('#go-active').textContent = active.length;
      $('#go-steps').textContent = doneSteps;
      $('#go-reached').textContent = reached.length;
      const next = active.filter((g) => g.deadline).sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
      $('#go-next').textContent = next ? fmtDate(next.deadline) : '—';
      $('#go-next-sub').textContent = next ? (daysLeft(next.deadline) >= 0 ? daysLeft(next.deadline) + ' days left · ' + next.title.slice(0, 28) : Math.abs(daysLeft(next.deadline)) + ' days past · ' + next.title.slice(0, 28)) : '';
    };
    const card = (g, isReached) => {
      const ss = stepsFor(g.id);
      const done = ss.filter((s) => s.done_at).length;
      const pct = ss.length ? Math.round((done / ss.length) * 100) : (g.reached_at ? 100 : 0);
      const dl = daysLeft(g.deadline);
      const dlChip = g.deadline ? `<span class="m2-chip${dl != null && dl < 0 && !g.reached_at ? ' late' : ''}">${dl == null ? '' : dl >= 0 ? dl + 'd left' : Math.abs(dl) + 'd past'}</span>` : '';
      return `<div class="goal-card goal-area-${esc(g.area || 'study')}" data-goal="${g.id}">
        <div class="goal-top">
          <div class="m2-ring" style="--p:${pct}"><span>${pct}%</span></div>
          <div style="flex:1;min-width:0">
            <div class="goal-title">${esc(g.title)}</div>
            ${g.why ? `<div class="goal-why">${esc(g.why)}</div>` : ''}
            <div class="goal-meta"><span class="m2-chip">${esc(areaLabel[g.area] || g.area || 'Study')}</span>${dlChip}${isReached ? '<span class="m2-chip ok">Reached 🎉</span>' : ''}</div>
          </div>
          <button type="button" class="m2-del" data-del-goal="${g.id}" aria-label="Delete goal ${esc(g.title)}">✕</button>
        </div>
        <div class="goal-bar"><i style="width:${pct}%"></i></div>
        <ul class="goal-steps">${ss.map((s) => `<li class="goal-step${s.done_at ? ' done' : ''}" data-step-toggle="${s.id}">
          <button type="button" class="m2-check${s.done_at ? ' on' : ''}" aria-pressed="${s.done_at ? 'true' : 'false'}" aria-label="${s.done_at ? 'Undo' : 'Done'}: ${esc(s.name)}">${s.done_at ? '✓' : ''}</button>
          <span style="flex:1;cursor:pointer">${esc(s.name)}</span>
          <button type="button" class="m2-del" data-del-step="${s.id}" aria-label="Delete step">✕</button></li>`).join('')}</ul>
        ${g.reached_at ? '' : `<form class="goal-add" data-add-step="${g.id}"><input class="auth2-input" name="step" maxlength="90" placeholder="Next small step…" aria-label="Next step"><button class="btn sm" type="submit">Add</button></form>`}
        <div class="m2-inline" style="margin-top:2px">
          ${!g.reached_at ? `<button type="button" class="btn sm" data-goal-quest="${g.id}">Send a step to Quests</button><button type="button" class="btn sm primary" data-goal-reach="${g.id}">Mark reached</button>` : ''}
        </div>
      </div>`;
    };
    const renderAll = () => {
      renderStats();
      const active = goals.filter((g) => !g.reached_at), reached = goals.filter((g) => g.reached_at);
      $('#go-list').innerHTML = active.map((g) => card(g, false)).join('');
      $('#go-empty').hidden = active.length > 0;
      $('#go-count').textContent = active.length ? active.length + ' goals' : '';
      $('#go-reached-list').innerHTML = reached.map((g) => card(g, true)).join('');
      $('#go-reached-empty').hidden = reached.length > 0;
      $('#go-reached-count').textContent = reached.length ? reached.length + ' done' : '';
    };

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const title = $('#go-title').value.trim(); if (!title) { note('#go-msg', 'Goal ka naam likho.', 'err'); return; }
      const body = { user_id: user.uid, title: title.slice(0, 90), why: $('#go-why').value.trim().slice(0, 160) || null, area: $('#go-area').value, deadline: $('#go-deadline').value || null };
      try {
        await post('zefox_goals', user, body, 'return=minimal');
        form.reset(); note('#go-msg', 'Goal add ho gaya. Ab ek chhota step add karo.', 'ok');
        load();
      } catch (e) { note('#go-msg', 'Save nahi hua — internet check karo.', 'err'); }
    });

    $('#go-list').addEventListener('click', (ev) => onGoalAction(ev));
    $('#go-reached-list').addEventListener('click', (ev) => onGoalAction(ev));
    async function onGoalAction(ev) {
      const t = ev.target;
      const tg = t.closest('[data-step-toggle]');
      if (tg) {
        const id = tg.getAttribute('data-step-toggle'); const s = steps.find((x) => String(x.id) === id); if (!s) return;
        const done = !s.done_at;
        try {
          await patch('zefox_goal_steps?id=eq.' + id, user, { done_at: done ? new Date().toISOString() : null });
          if (done) { await award(user, 'goal-step', 5, String(id)); xpToast(5, 'step done'); }
          s.done_at = done ? new Date().toISOString() : null; renderAll();
          /* auto-reach when every step is done */
          const g = goals.find((x) => Number(x.id) === Number(s.goal_id));
          if (done && g && !g.reached_at) {
            const ss = stepsFor(g.id); if (ss.length && ss.every((x) => x.done_at)) { await patch('zefox_goals?id=eq.' + g.id, user, { reached_at: new Date().toISOString() }); await award(user, 'goal', 20, String(g.id)); xpToast(20, 'goal reached 🎉'); load(); }
          }
        } catch (e) { note('#go-msg', 'Update nahi hua.', 'err'); }
        return;
      }
      const ds = t.closest('[data-del-step]');
      if (ds) { try { await del('zefox_goal_steps?id=eq.' + ds.getAttribute('data-del-step'), user); steps = steps.filter((x) => String(x.id) !== ds.getAttribute('data-del-step')); renderAll(); } catch (e) {} return; }
      const dg = t.closest('[data-del-goal]');
      if (dg) {
        const id = dg.getAttribute('data-del-goal'); if (!window.confirm('Is goal aur uske steps delete karein?')) return;
        try { await del('zefox_goal_steps?goal_id=eq.' + id, user); await del('zefox_goals?id=eq.' + id, user); load(); } catch (e) {}
        return;
      }
      const gr = t.closest('[data-goal-reach]');
      if (gr) {
        const id = gr.getAttribute('data-goal-reach');
        try { await patch('zefox_goals?id=eq.' + id, user, { reached_at: new Date().toISOString() }); await award(user, 'goal', 20, String(id)); xpToast(20, 'goal reached 🎉'); load(); } catch (e) {}
        return;
      }
      const gq = t.closest('[data-goal-quest]');
      if (gq) {
        const id = gq.getAttribute('data-goal-quest'); const g = goals.find((x) => String(x.id) === id); if (!g) return;
        const ss = stepsFor(id).filter((s) => !s.done_at);
        const next = ss[0];
        const title = (g.title + (next ? ' — ' + next.name : '')).slice(0, 120);
        try {
          await post('zefox_quests', user, { user_id: user.uid, title: title, first_step: next ? next.name.slice(0, 120) : null, energy: 'medium', minutes: 20, status: 'open', xp: 20, due_date: todayISO() }, 'return=minimal');
          note('#go-msg', 'Quest add ho gaya — Quests page par dekho.', 'ok');
        } catch (e) { note('#go-msg', 'Quest add nahi hua.', 'err'); }
      }
    }
    const addStep = async (ev) => {
      const f = ev.target.closest('[data-add-step]'); if (!f) return;
      ev.preventDefault();
      const goalId = f.getAttribute('data-add-step'); const inp = f.querySelector('input'); const name = (inp.value || '').trim(); if (!name) return;
      try { await post('zefox_goal_steps', user, { user_id: user.uid, goal_id: Number(goalId), name: name.slice(0, 90), position: stepsFor(goalId).length }, 'return=minimal'); inp.value = ''; load(); } catch (e) {}
    };
    $('#go-list').addEventListener('submit', addStep);
    $('#go-reached-list').addEventListener('submit', addStep);
    load();
  }

  /* ====================================================================== */
  /* 3. VISION BOARD                                                         */
  /* ====================================================================== */
  function visionPage(user) {
    const grid = $('#vb-grid'); if (!grid) return;
    let tiles = [], goalsArr = [], visionRow = null, kind = 'words', stickerPick = '✨';
    const STICKERS = ['✨', '🌱', '🔥', '🧘', '📚', '💪', '🎧', '🏆', '🌈', '❤️', '☀️', '🌙', '🎯', '🚀', '🍀', '💡', '🕊', '🧠'];
    const PICTURES = ['🌅', '🏔', '🌊', '🌿', '🌙', '☀️', '🎓', '💼', '🏡', '🚲', '🧘', '📚', '🎨', '🎸', '🍲', '✈️'];
    let picturePick = '🌅';
    const year = new Date().getFullYear() + 1;
    $('#vb-year').textContent = String(year);
    const load = async () => {
      const [t, g, v] = await Promise.all([
        get('zefox_vision_tiles?select=*&order=position.asc,id.asc&limit=200', user).catch(() => []),
        get('zefox_goals?select=id,title&reached_at=is.null&order=created_at.desc&limit=50', user).catch(() => []),
        get('zefox_vision?select=*&limit=1', user).catch(() => []),
      ]);
      tiles = t || []; goalsArr = g || []; visionRow = (v || [])[0] || null;
      if (visionRow) { $('#vb-word').textContent = visionRow.word || '—'; $('#vb-line').textContent = visionRow.line || 'Ek shabd jo is saal ka vibe set kare.'; $('#vb-word-in').value = visionRow.word || ''; $('#vb-line-in').value = visionRow.line || ''; }
      $('#vb-goal').innerHTML = goalsArr.length ? goalsArr.map((g) => `<option value="${g.id}">${esc(g.title)}</option>`).join('') : '<option value="">No active goals — add one on Goals</option>';
      $('#vb-sticker-row').innerHTML = STICKERS.map((s) => `<button type="button" class="jr-sticker${s === stickerPick ? ' on' : ''}" data-st="${s}" aria-pressed="${s === stickerPick}">${s}</button>`).join('');
      renderGrid();
    };
    const renderGrid = () => {
      const html = tiles.map((t) => {
        const isPic = t.kind === 'picture' || t.kind === 'photo';
        let body = '';
        if (t.image_url) body = `<img src="${esc(t.image_url)}" alt="${esc(t.caption || 'Vision tile')}" loading="lazy" onerror="this.style.display='none'"><span class="vb-fig" style="position:relative;z-index:1">${t.kind === 'picture' ? esc(t.sticker || '🖼') : '🖼'}</span>`;
        else if (t.kind === 'sticker') body = `<span class="vb-fig">${esc(t.sticker || '✨')}</span>`;
        else if (t.kind === 'goal') { const g = goalsArr.find((x) => Number(x.id) === Number(t.goal_id)); body = `<span class="vb-body">${esc(t.body || (g ? g.title : 'My goal'))}</span>`; }
        else body = `<span class="vb-body">${esc(t.body || '…')}</span>`;
        return `<div class="vb-tile t-${esc(t.kind)}">${body}${t.caption ? `<span class="vb-cap">${esc(t.caption)}</span>` : ''}<button type="button" class="vb-del" data-vb-del="${t.id}" aria-label="Remove tile">✕</button></div>`;
      }).join('');
      grid.innerHTML = html + `<button type="button" class="vb-add-tile" id="vb-add-jump" aria-label="Add a tile">＋</button>`;
      $('#vb-count').textContent = tiles.length ? tiles.length + ' tiles' : '';
    };
    $('#vb-word-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const word = $('#vb-word-in').value.trim().slice(0, 24), line = $('#vb-line-in').value.trim().slice(0, 90);
      try {
        await upsert('zefox_vision', 'user_id', user, { user_id: user.uid, year: year, word: word || null, line: line || null }, 'resolution=merge-duplicates,return=minimal');
        $('#vb-word').textContent = word || '—'; $('#vb-line').textContent = line || 'Ek shabd jo is saal ka vibe set kare.';
        note('#vb-msg', 'Word of the year save ho gaya.', 'ok');
      } catch (e) { note('#vb-msg', 'Save nahi hua.', 'err'); }
    });
    $$('#vb-kind [data-kind]').forEach((b) => b.addEventListener('click', () => {
      kind = b.getAttribute('data-kind');
      $$('#vb-kind [data-kind]').forEach((x) => x.classList.toggle('on', x === b));
      const show = (id, on) => { const el = $(id); if (el) el.hidden = !on; };
      show('#vb-body-lab', kind === 'words' || kind === 'goal'); show('#vb-goal-lab', kind === 'goal');
      show('#vb-img-lab', kind === 'photo' || kind === 'picture'); show('#vb-sticker-lab', kind === 'sticker' || kind === 'picture');
      if (kind === 'picture') { $('#vb-sticker-row').innerHTML = PICTURES.map((s) => `<button type="button" class="jr-sticker${s === picturePick ? ' on' : ''}" data-st="${s}">${s}</button>`).join(''); }
      else { $('#vb-sticker-row').innerHTML = STICKERS.map((s) => `<button type="button" class="jr-sticker${s === stickerPick ? ' on' : ''}" data-st="${s}">${s}</button>`).join(''); }
    }));
    $('#vb-sticker-row').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-st]'); if (!b) return;
      $$('#vb-sticker-row [data-st]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      if (kind === 'picture') picturePick = b.getAttribute('data-st'); else stickerPick = b.getAttribute('data-st');
    });
    $('#vb-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const body = { user_id: user.uid, kind: kind, position: tiles.length };
      if (kind === 'words') body.body = $('#vb-body').value.trim().slice(0, 120) || null;
      else if (kind === 'goal') { body.goal_id = Number($('#vb-goal').value) || null; body.body = $('#vb-body').value.trim().slice(0, 120) || null; if (!body.goal_id) { note('#vb-msg', 'Pehle goal chuno (ya Goals page se ek add karo).', 'err'); return; } }
      else if (kind === 'photo') { body.image_url = $('#vb-img').value.trim().slice(0, 500) || null; if (!body.image_url) { note('#vb-msg', 'Photo ka image link daalo.', 'err'); return; } }
      else if (kind === 'picture') { body.sticker = picturePick; body.image_url = $('#vb-img').value.trim().slice(0, 500) || null; }
      else if (kind === 'sticker') body.sticker = stickerPick;
      body.caption = $('#vb-cap').value.trim().slice(0, 60) || null;
      try {
        await post('zefox_vision_tiles', user, body, 'return=minimal');
        $('#vb-body').value = ''; $('#vb-img').value = ''; $('#vb-cap').value = '';
        note('#vb-msg', 'Tile add ho gaya.', 'ok'); load();
      } catch (e) { note('#vb-msg', 'Tile add nahi hua.', 'err'); }
    });
    grid.addEventListener('click', async (ev) => {
      if (ev.target.closest('#vb-add-jump')) { $('#vb-add-card').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      const d = ev.target.closest('[data-vb-del]'); if (!d) return;
      const id = d.getAttribute('data-vb-del');
      try { await del('zefox_vision_tiles?id=eq.' + id, user); tiles = tiles.filter((t) => String(t.id) !== id); renderGrid(); } catch (e) {}
    });
    load();
  }

  /* ====================================================================== */
  /* 4. MEALS                                                                */
  /* ====================================================================== */
  function mealsPage(user) {
    const grid = $('#ml-grid'); if (!grid) return;
    const SLOTS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['snack', 'Snack'], ['dinner', 'Dinner']];
    const AISLES = [['vegetables', 'Vegetables & fruits'], ['dairy', 'Dairy & eggs'], ['grains', 'Grains & pulses'], ['spices', 'Spices & oils'], ['snacks', 'Snacks & drinks'], ['home', 'Household']];
    const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    let meals = [], plan = [], groc = [], weekStart = (() => { const d = new Date(todayISO() + 'T00:00:00Z'); const dow = (d.getUTCDay() + 6) % 7; return addDays(todayISO(), -dow); })();
    let pickCell = null;
    const load = async () => {
      [meals, plan, groc] = await Promise.all([
        get('zefox_meals?select=*&order=created_at.asc&limit=200', user).catch(() => []),
        get('zefox_meal_plan?select=*&plan_date=gte.' + weekStart + '&plan_date=lte.' + addDays(weekStart, 6) + '&limit=100', user).catch(() => []),
        get('zefox_groceries?select=*&order=aisle.asc,name.asc&limit=300', user).catch(() => []),
      ]);
      meals = meals || []; plan = plan || []; groc = groc || [];
      renderWeek(); renderLibrary(); renderGroc();
    };
    const renderWeek = () => {
      $('#ml-week').textContent = fmtDate(weekStart) + ' — ' + fmtDate(addDays(weekStart, 6));
      let html = `<span></span>` + DOW.map((d, i) => `<span class="ml-dow" style="${addDays(weekStart, i) === todayISO() ? 'color:var(--c-accent)' : ''}">${d}<br>${Number(addDays(weekStart, i).slice(8))}</span>`).join('');
      SLOTS.forEach(([slot, label]) => {
        html += `<span class="ml-slot">${label}</span>`;
        DOW.forEach((_, i) => {
          const day = addDays(weekStart, i);
          const p = plan.find((x) => x.plan_date === day && x.slot === slot);
          const m = p ? meals.find((x) => Number(x.id) === Number(p.meal_id)) : null;
          html += `<button type="button" class="ml-cell${p ? ' has' : ''}${day === todayISO() ? ' today' : ''}" data-plan-day="${day}" data-plan-slot="${slot}" aria-label="${label} ${fmtDate(day)}${m ? ' — ' + esc(m.name) : ' — empty'}">${m ? esc(m.name) : p && p.note ? esc(p.note) : ''}</button>`;
        });
      });
      grid.innerHTML = html;
      const filled = plan.length;
      $('#ml-planned').textContent = filled + ' / 28';
      const full = SLOTS.every(([slot]) => DOW.every((_, i) => plan.some((p) => p.plan_date === addDays(weekStart, i) && p.slot === slot)));
      $('#ml-week-xp').textContent = full ? 'Week full — +15 XP ✓' : 'Fill all 28 for +15 XP';
      if (full) { award(user, 'meals-week', 15, weekStart).then(() => {}); }
    };
    const renderLibrary = () => {
      $('#ml-library').textContent = meals.length; $('#ml-fav').textContent = meals.filter((m) => m.fav).length;
      $('#ml-meals-count').textContent = meals.length ? meals.length + ' meals' : '';
      $('#ml-meals-empty').hidden = meals.length > 0;
      $('#ml-meals').innerHTML = meals.map((m) => `<li class="m2-row"><button type="button" class="m2-check${m.fav ? ' on' : ''}" data-fav="${m.id}" aria-pressed="${!!m.fav}" aria-label="Favourite ${esc(m.name)}" title="Favourite">${m.fav ? '★' : ''}</button><div class="m2-row-body"><span class="m2-row-title">${esc(m.name)}</span>${m.ingredients ? `<span class="m2-row-sub">${esc(m.ingredients)}</span>` : ''}</div><button type="button" class="m2-del" data-meal-del="${m.id}" aria-label="Delete meal">✕</button></li>`).join('');
    };
    const renderGroc = () => {
      const open = groc.filter((g) => !g.done).length;
      $('#ml-groc').textContent = open;
      $('#groc-count').textContent = open + ' to buy';
      const byAisle = {};
      groc.forEach((g) => { (byAisle[g.aisle || 'other'] = byAisle[g.aisle || 'other'] || []).push(g); });
      $('#groc-list').innerHTML = AISLES.map(([id, label]) => {
        const rows = byAisle[id] || []; if (!rows.length) return '';
        return `<div class="groc-group"><div class="groc-head">${label}</div><ul class="m2-list">${rows.map((g) => `<li class="m2-row${g.done ? ' done' : ''}"><button type="button" class="m2-check${g.done ? ' on' : ''}" data-groc-toggle="${g.id}" aria-pressed="${g.done}" aria-label="Ticked: ${esc(g.name)}">${g.done ? '✓' : ''}</button><div class="m2-row-body"><span class="m2-row-title">${esc(g.name)}</span></div><button type="button" class="m2-del" data-groc-del="${g.id}" aria-label="Delete item">✕</button></li>`).join('')}</ul></div>`;
      }).join('') || '<p class="m2-empty">List khali hai — koi item add karo ya "Add this week\'s ingredients".</p>';
    };
    $('#ml-prev').addEventListener('click', () => { weekStart = addDays(weekStart, -7); load(); });
    $('#ml-next').addEventListener('click', () => { weekStart = addDays(weekStart, 7); load(); });
    grid.addEventListener('click', (ev) => {
      const c = ev.target.closest('[data-plan-day]'); if (!c) return;
      pickCell = { day: c.getAttribute('data-plan-day'), slot: c.getAttribute('data-plan-slot') };
      $('#ml-pick-card').hidden = false;
      $('#ml-pick-title').textContent = 'Pick a meal — ' + fmtDate(pickCell.day) + ' · ' + pickCell.slot;
      $('#ml-pick-list').innerHTML = meals.length ? meals.slice().sort((a, b) => Number(b.fav) - Number(a.fav)).map((m) => `<li><button type="button" class="m2-row" style="width:100%;cursor:pointer;text-align:left" data-pick-meal="${m.id}"><div class="m2-row-body"><span class="m2-row-title">${esc(m.name)}${m.fav ? ' ★' : ''}</span><span class="m2-row-sub">${esc((m.ingredients || '').slice(0, 60))}</span></div></button></li>`).join('') : '<li class="m2-empty">Pehle library me ek meal add karo.</li>';
      $('#ml-pick-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    $('#ml-pick-close').addEventListener('click', () => { $('#ml-pick-card').hidden = true; });
    $('#ml-pick-list').addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-pick-meal]'); if (!b || !pickCell) return;
      try {
        await upsert('zefox_meal_plan', 'user_id,plan_date,slot', user, { user_id: user.uid, plan_date: pickCell.day, slot: pickCell.slot, meal_id: Number(b.getAttribute('data-pick-meal')) }, 'resolution=merge-duplicates,return=minimal');
        $('#ml-pick-card').hidden = true; await load();
      } catch (e) { note('#ml-msg', 'Plan save nahi hua.', 'err'); }
    });
    $('#ml-pick-clear').addEventListener('click', async () => {
      if (!pickCell) return;
      try { await del('zefox_meal_plan?plan_date=eq.' + pickCell.day + '&slot=eq.' + pickCell.slot, user); $('#ml-pick-card').hidden = true; load(); } catch (e) {}
    });
    $('#ml-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const name = $('#ml-name').value.trim(); if (!name) { note('#ml-msg', 'Meal ka naam likho.', 'err'); return; }
      try { await post('zefox_meals', user, { user_id: user.uid, name: name.slice(0, 60), ingredients: $('#ml-ing').value.trim().slice(0, 200) || null }, 'return=minimal'); $('#ml-name').value = ''; $('#ml-ing').value = ''; note('#ml-msg', 'Meal add ho gaya.', 'ok'); load(); } catch (e) { note('#ml-msg', 'Save nahi hua.', 'err'); }
    });
    $('#ml-meals').addEventListener('click', async (ev) => {
      const f = ev.target.closest('[data-fav]');
      if (f) { const m = meals.find((x) => String(x.id) === f.getAttribute('data-fav')); if (!m) return; try { await patch('zefox_meals?id=eq.' + m.id, user, { fav: !m.fav }); m.fav = !m.fav; renderLibrary(); } catch (e) {} return; }
      const d = ev.target.closest('[data-meal-del]');
      if (d) { const id = d.getAttribute('data-meal-del'); try { await del('zefox_meals?id=eq.' + id, user); meals = meals.filter((m) => String(m.id) !== id); renderLibrary(); renderWeek(); } catch (e) {} }
    });
    $('#groc-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const name = $('#groc-name').value.trim(); if (!name) return;
      try { await post('zefox_groceries', user, { user_id: user.uid, name: name.slice(0, 60), aisle: $('#groc-aisle').value, done: false }, 'return=minimal'); $('#groc-name').value = ''; load(); } catch (e) {}
    });
    $('#groc-list').addEventListener('click', async (ev) => {
      const t = ev.target.closest('[data-groc-toggle]');
      if (t) { const id = t.getAttribute('data-groc-toggle'); const g = groc.find((x) => String(x.id) === id); if (!g) return; try { await patch('zefox_groceries?id=eq.' + id, user, { done: !g.done }); g.done = !g.done; renderGroc(); } catch (e) {} return; }
      const d = ev.target.closest('[data-groc-del]');
      if (d) { const id = d.getAttribute('data-groc-del'); try { await del('zefox_groceries?id=eq.' + id, user); groc = groc.filter((g) => String(g.id) !== id); renderGroc(); } catch (e) {} }
    });
    $('#groc-from-week').addEventListener('click', async () => {
      const ids = new Set(plan.map((p) => Number(p.meal_id)));
      const ings = [];
      meals.forEach((m) => { if (ids.has(Number(m.id)) && m.ingredients) m.ingredients.split(',').forEach((s) => { const v = s.trim(); if (v) ings.push(v); }); });
      const have = new Set(groc.map((g) => (g.name || '').toLowerCase()));
      const fresh = ings.filter((s) => !have.has(s.toLowerCase()) && (have.add(s.toLowerCase()), true));
      if (!fresh.length) { note('#ml-msg', 'Is hafte ke meals me naye ingredients nahi mile.', ''); return; }
      try {
        for (const name of fresh.slice(0, 40)) await post('zefox_groceries', user, { user_id: user.uid, name: name.slice(0, 60), aisle: 'grains', done: false }, 'return=minimal');
        note('#ml-msg', fresh.length + ' ingredients grocery list me add hue.', 'ok'); load();
      } catch (e) { note('#ml-msg', 'Grocery add nahi hua.', 'err'); }
    });
    $('#groc-clear').addEventListener('click', async () => {
      try { await del('zefox_groceries?done=eq.true', user); groc = groc.filter((g) => !g.done); renderGroc(); } catch (e) {}
    });
    load();
  }

  /* ====================================================================== */
  /* 5. ROUTINES                                                             */
  /* ====================================================================== */
  function routinesPage(user) {
    const list = $('#rt-list'); if (!list) return;
    let routines = [], steps = [], logs = [];
    const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const load = async () => {
      [routines, steps, logs] = await Promise.all([
        get('zefox_routines?select=*&order=created_at.asc&limit=60', user).catch(() => []),
        get('zefox_routine_steps?select=*&order=position.asc,id.asc&limit=400', user).catch(() => []),
        get('zefox_routine_logs?select=step_id,log_date&log_date=gte.' + daysAgo(60) + '&limit=2000', user).catch(() => []),
      ]);
      routines = routines || []; steps = steps || []; logs = logs || [];
      render();
    };
    const todayDow = dayOfWeek(todayISO()) === 0 ? 7 : dayOfWeek(todayISO());
    const render = () => {
      const today = todayISO();
      const active = routines.filter((r) => Array.isArray(r.days) && r.days.length ? r.days.indexOf(todayDow) >= 0 : true);
      let totalToday = 0, doneToday = 0, minPlanned = 0;
      const html = routines.map((r) => {
        const ss = steps.filter((s) => Number(s.routine_id) === Number(r.id));
        const isToday = active.indexOf(r) >= 0;
        const doneCount = ss.filter((s) => logs.some((l) => String(l.step_id) === String(s.id) && l.log_date === today)).length;
        if (isToday) { totalToday += ss.length; doneToday += doneCount; ss.forEach((s) => { minPlanned += Number(s.minutes) || 0; }); }
        const mins = ss.reduce((n, s) => n + (Number(s.minutes) || 0), 0);
        const pct = ss.length ? Math.round((doneCount / ss.length) * 100) : 0;
        const days = Array.isArray(r.days) && r.days.length ? r.days : [1, 2, 3, 4, 5, 6, 7];
        return `<div class="lite-card" style="border:2px solid var(--ink);border-radius:16px;padding:12px;box-shadow:4px 4px 0 var(--line,#e3dcca)">
          <div class="m2-sect-head"><span class="m2-sect-ico i${(Number(r.id) % 8) + 1}">${esc(r.icon || '🔁')}</span><h3 style="flex:1">${esc(r.name)}</h3><span class="m2-chip">${esc(r.time_of_day || 'anytime')}</span><button type="button" class="m2-del" data-rt-del="${r.id}" aria-label="Delete routine">✕</button></div>
          <div class="rt-days" style="margin-bottom:6px">${DOW.map((d, i) => `<span class="rt-day${days.indexOf(i + 1) >= 0 ? ' on' : ''}">${d[0]}</span>`).join('')}<span class="app-count" style="margin-left:auto">${mins} min</span></div>
          <div class="m2-progress" style="margin-bottom:8px"><i style="width:${pct}%"></i></div>
          <div class="m2-list">${ss.map((s) => { const done = logs.some((l) => String(l.step_id) === String(s.id) && l.log_date === today); return `<div class="rt-step${done ? ' done' : ''}"><button type="button" class="m2-check${done ? ' on' : ''}" data-rt-toggle="${s.id}" aria-pressed="${done}" aria-label="${done ? 'Undo' : 'Done'}: ${esc(s.name)}">${done ? '✓' : ''}</button><b>${esc(s.name)}</b><small>${Number(s.minutes) || 0}m</small></div>`; }).join('')}</div>
        </div>`;
      }).join('');
      list.innerHTML = html;
      /* routine cards are full width, so unwrap the flex stack */
      list.className = 'm2-grid';
      $('#rt-empty').hidden = routines.length > 0;
      $('#rt-count').textContent = routines.length;
      $('#rt-today').textContent = totalToday;
      $('#rt-done').textContent = doneToday;
      $('#rt-min').textContent = minPlanned;
      $('#rt-today-count').textContent = active.length ? active.length + ' today' : '';
    };
    const builder = $('#rt-builder');
    const addStepRow = (nameVal, minVal) => {
      if (!builder) return;
      const row = document.createElement('div');
      row.className = 'rt-b-row';
      row.innerHTML = `<input class="auth2-input rt-b-name" maxlength="80" placeholder="Step name (e.g. Drink water)" aria-label="Step name"><input class="auth2-input rt-b-min" type="number" min="1" max="600" placeholder="min" aria-label="Minutes"><button type="button" class="m2-del rt-b-del" aria-label="Remove step">✕</button>`;
      if (nameVal) row.querySelector('.rt-b-name').value = nameVal;
      if (minVal) row.querySelector('.rt-b-min').value = String(minVal);
      builder.appendChild(row);
    };
    const resetBuilder = () => { if (!builder) return; builder.innerHTML = ''; addStepRow('', 5); addStepRow('', 5); };
    resetBuilder();
    if ($('#rt-add-step')) $('#rt-add-step').addEventListener('click', () => addStepRow('', 5));
    if (builder) builder.addEventListener('click', (ev) => {
      const d = ev.target.closest('.rt-b-del'); if (!d) return;
      if (builder.children.length > 1) d.closest('.rt-b-row').remove();
      else { d.closest('.rt-b-row').querySelector('.rt-b-name').value = ''; }
    });
    $$('#rt-days input[type="checkbox"]').forEach((cb) => cb.addEventListener('change', () => { const lab = cb.closest('.thm-opt'); if (lab) lab.classList.toggle('on', cb.checked); }));
    $('#rt-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const name = $('#rt-name').value.trim(); if (!name) { note('#rt-msg', 'Routine ka naam likho.', 'err'); return; }
      const days = $$('#rt-days input:checked').map((i) => Number(i.value));
      if (!days.length) { note('#rt-msg', 'Kam se kam ek din chuno.', 'err'); return; }
      const parsed = [];
      $$('#rt-builder .rt-b-row').forEach((r) => {
        const sn = r.querySelector('.rt-b-name').value.trim();
        if (!sn) return;
        const mn = Math.max(1, Math.min(600, Number(r.querySelector('.rt-b-min').value) || 5));
        parsed.push({ name: sn.slice(0, 80), minutes: mn });
      });
      const bulkEl = $('#rt-steps');
      if (bulkEl && bulkEl.value.trim()) {
        bulkEl.value.split('\n').map((l) => l.trim()).filter(Boolean).forEach((line) => {
          const m = line.match(/^(\d+)\s*\|\s*(.+)$/);
          parsed.push({ name: (m ? m[2] : line).slice(0, 80), minutes: m ? Math.max(1, Math.min(600, Number(m[1]))) : 5 });
        });
      }
      try {
        const res = await post('zefox_routines', user, { user_id: user.uid, name: name.slice(0, 60), time_of_day: $('#rt-time').value, days: days, icon: '🔁' });
        const rid = (res && res[0] && res[0].id) || null;
        if (rid) for (let i = 0; i < parsed.length; i++) {
          await post('zefox_routine_steps', user, { user_id: user.uid, routine_id: rid, name: parsed[i].name, minutes: parsed[i].minutes, position: i }, 'return=minimal');
        }
        $('#rt-form').reset(); resetBuilder(); if ($('#rt-bulk')) $('#rt-bulk').open = false;
        $$('#rt-days input').forEach((i) => { i.checked = true; }); $$('#rt-days .thm-opt').forEach((l) => l.classList.add('on'));
        note('#rt-msg', 'Routine save ho gayi.', 'ok'); load();
      } catch (e) { note('#rt-msg', 'Save nahi hua.', 'err'); }
    });
    list.addEventListener('click', async (ev) => {
      const t = ev.target.closest('[data-rt-toggle]');
      if (t) {
        const id = t.getAttribute('data-rt-toggle'); const today = todayISO();
        const done = logs.some((l) => String(l.step_id) === id && l.log_date === today);
        try {
          if (done) await del('zefox_routine_logs?step_id=eq.' + id + '&log_date=eq.' + today, user);
          else { await post('zefox_routine_logs', user, { user_id: user.uid, step_id: Number(id), log_date: today }, 'return=minimal'); await award(user, 'routine', 3, id + ':' + today); xpToast(3, 'routine step'); }
          logs = logs.filter((l) => !(String(l.step_id) === id && l.log_date === today)); if (!done) logs.push({ step_id: Number(id), log_date: today });
          render();
        } catch (e) {}
        return;
      }
      const d = ev.target.closest('[data-rt-del]');
      if (d) {
        const id = d.getAttribute('data-rt-del'); if (!window.confirm('Ye routine delete karein?')) return;
        try { await del('zefox_routine_steps?routine_id=eq.' + id, user); await del('zefox_routines?id=eq.' + id, user); load(); } catch (e) {}
      }
    });
    load();
  }

  /* ====================================================================== */
  /* 6. JOURNAL                                                              */
  /* ====================================================================== */
  function journalPage(user) {
    const save = $('#jr-save'); if (!save) return;
    const PROMPTS = [
      'Aaj kis cheez ne energy di?', 'Kya cheez 5 min pehle hi kar sakte the?', 'Kal ka ek chhota kaam kya hai?',
      'Aaj maine kis se baat ki jo acchi lagi?', 'Shukriya — kis cheez ke liye?', 'Kaunsi baat kal tak taal di thi?',
    ];
    let entries = [], cursor = todayISO(), mood = 0, energy = 0, mode = 'type', stickers = [], searchQ = '';
    $('#jr-prompts').innerHTML = PROMPTS.map((p) => `<li class="m2-row" style="padding:8px 10px"><span class="m2-row-title" style="font-weight:600;font-size:.82rem">${esc(p)}</span></li>`).join('');
    const load = async () => {
      entries = await get('zefox_journal?select=*&order=entry_date.desc&limit=120', user).catch(() => []) || [];
      renderStats(); renderHeat(); renderPast(); fillForm();
    };
    const entryFor = (day) => entries.find((e) => e.entry_date === day);
    const renderStats = () => {
      const days = new Set(entries.map((e) => e.entry_date));
      let streak = 0; let d = todayISO(); if (!days.has(d)) d = addDays(d, -1);
      while (days.has(d)) { streak++; d = addDays(d, -1); }
      $('#jr-streak').textContent = streak; $('#jr-entries').textContent = entries.length;
      const recent = entries.filter((e) => e.entry_date >= daysAgo(30) && e.mood);
      $('#jr-avg-mood').textContent = recent.length ? (recent.reduce((n, e) => n + Number(e.mood), 0) / recent.length).toFixed(1) : '—';
      $('#jr-today-state').textContent = entryFor(todayISO()) ? 'Saved ✓' : 'Not yet';
    };
    const renderHeat = () => {
      const days = new Set(entries.map((e) => e.entry_date));
      let html = '';
      for (let i = 13; i >= 0; i--) { const d = daysAgo(i); html += `<i class="${days.has(d) ? 'on' : ''}${d === todayISO() ? ' today' : ''}" title="${d}"></i>`; }
      $('#jr-heat').innerHTML = html;
    };
    const renderPast = () => {
      const q = searchQ.toLowerCase();
      const rows = entries.filter((e) => !q || [e.free_text, e.win, e.good1, e.good2, e.good3, e.good_q, e.drain_q].some((v) => String(v || '').toLowerCase().indexOf(q) >= 0));
      $('#jr-past-empty').hidden = rows.length > 0;
      $('#jr-past').innerHTML = rows.slice(0, 14).map((e) => `<button type="button" data-jr-day="${e.entry_date}"><b>${fmtDate(e.entry_date)}</b> ${e.mood ? '· mood ' + e.mood + '/5' : ''}<br><small>${esc((e.win || e.good1 || e.free_text || '—').slice(0, 60))}</small></button>`).join('');
    };
    const fillForm = () => {
      const e = entryFor(cursor) || {};
      $('#jr-date').textContent = fmtDateLong(cursor);
      mood = Number(e.mood) || 0; energy = Number(e.energy) || 0;
      $('#jr-good1').value = e.good1 || ''; $('#jr-good2').value = e.good2 || ''; $('#jr-good3').value = e.good3 || '';
      $('#jr-win').value = e.win || ''; $('#jr-good-q').value = e.good_q || ''; $('#jr-drain-q').value = e.drain_q || '';
      $('#jr-free').value = e.free_text || ''; $('#jr-hand-img').value = '';
      mode = e.handwriting ? 'hand' : 'type';
      applyMode();
      $$('#jr-mood [data-val]').forEach((b) => { const on = Number(b.getAttribute('data-val')) === mood; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
      $$('#jr-energy [data-val]').forEach((b) => { const on = Number(b.getAttribute('data-val')) === energy; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
      stickers = Array.isArray(e.stickers) ? e.stickers : [];
      $$('#jr-sticker-row [data-s]').forEach((b) => { const on = stickers.indexOf(b.getAttribute('data-s')) >= 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    };
    const applyMode = () => {
      $$('#jr-mode [data-mode]').forEach((x) => x.classList.toggle('on', x.getAttribute('data-mode') === mode));
      $('#jr-free').hidden = mode === 'hand';
      $('#jr-hand-lab').hidden = mode !== 'hand';
    };
    $$('#jr-mode [data-mode]').forEach((b) => b.addEventListener('click', () => { mode = b.getAttribute('data-mode'); applyMode(); }));
    const pickVal = (sel) => $(sel).addEventListener('click', (ev) => { const b = ev.target.closest('[data-val]'); if (!b) return; const v = Number(b.getAttribute('data-val')); const isMood = sel === '#jr-mood'; if (isMood) mood = mood === v ? 0 : v; else energy = energy === v ? 0 : v; $$(sel + ' [data-val]').forEach((x) => { const on = Number(x.getAttribute('data-val')) === (isMood ? mood : energy); x.classList.toggle('on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); }); });
    pickVal('#jr-mood'); pickVal('#jr-energy');
    $('#jr-sticker-row').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-s]'); if (!b) return;
      const s = b.getAttribute('data-s'); const i = stickers.indexOf(s);
      if (i >= 0) stickers.splice(i, 1); else { if (stickers.length >= 4) stickers.shift(); stickers.push(s); }
      $$('#jr-sticker-row [data-s]').forEach((x) => { const on = stickers.indexOf(x.getAttribute('data-s')) >= 0; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    });
    $('#jr-prev').addEventListener('click', () => { cursor = addDays(cursor, -1); fillForm(); });
    $('#jr-next').addEventListener('click', () => { if (cursor >= todayISO()) { note('#jr-msg', 'Future ke pages abhi nahi likh sakte.', ''); return; } cursor = addDays(cursor, 1); fillForm(); });
    $('#jr-today').addEventListener('click', () => { cursor = todayISO(); fillForm(); });
    $('#jr-search').addEventListener('input', (ev) => { searchQ = ev.target.value.trim(); renderPast(); });
    $('#jr-past').addEventListener('click', (ev) => { const b = ev.target.closest('[data-jr-day]'); if (!b) return; cursor = b.getAttribute('data-jr-day'); fillForm(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    save.addEventListener('click', async () => {
      const body = {
        user_id: user.uid, entry_date: cursor, mood: mood || null, energy: energy || null,
        good1: $('#jr-good1').value.trim().slice(0, 120) || null, good2: $('#jr-good2').value.trim().slice(0, 120) || null,
        good3: $('#jr-good3').value.trim().slice(0, 120) || null, win: $('#jr-win').value.trim().slice(0, 140) || null,
        good_q: $('#jr-good-q').value.trim().slice(0, 140) || null, drain_q: $('#jr-drain-q').value.trim().slice(0, 140) || null,
        free_text: ($('#jr-free').value.trim() || (mode === 'hand' && $('#jr-hand-img').value.trim() ? '[Handwriting photo] ' + $('#jr-hand-img').value.trim() : '')).slice(0, 4000) || null,
        stickers: stickers, handwriting: mode === 'hand',
      };
      const hasAny = body.good1 || body.good2 || body.good3 || body.win || body.free_text || body.mood || body.energy || stickers.length;
      if (!hasAny) { note('#jr-msg', 'Kuch likho ya mood chuno — phir save karo.', 'err'); return; }
      save.disabled = true;
      try {
        await upsert('zefox_journal', 'user_id,entry_date', user, body, 'resolution=merge-duplicates,return=minimal');
        entries = entries.filter((e) => e.entry_date !== cursor); entries.push(body); entries.sort((a, b) => b.entry_date.localeCompare(a.entry_date));
        await award(user, 'journal', 10, cursor); xpToast(10, 'journal page');
        note('#jr-msg', 'Page save ho gaya — private hai, sirf tumhari login se dikhta hai.', 'ok');
        renderStats(); renderHeat(); renderPast();
      } catch (e) { note('#jr-msg', 'Save nahi hua — internet check karo.', 'err'); }
      save.disabled = false;
    });
    load();
  }

  /* ====================================================================== */
  /* 7. CLEANING                                                             */
  /* ====================================================================== */
  function cleaningPage(user) {
    const zf = $('#cl-zone-form'); if (!zf) return;
    let zones = [], tasks = [], doneKeys = new Set(), timerId = null, timerLeft = 900;
    const KEY_DONE = 'zefox_q2_clean_done';
    try { doneKeys = new Set(JSON.parse(localStorage.getItem(KEY_DONE) || '[]')); } catch (e) {}
    const saveDone = () => { try { localStorage.setItem(KEY_DONE, JSON.stringify(Array.from(doneKeys).slice(-400))); } catch (e) {} };
    const load = async () => {
      [zones, tasks] = await Promise.all([
        get('zefox_cleaning_zones?select=*&order=created_at.asc&limit=60', user).catch(() => []),
        get('zefox_cleaning_tasks?select=*&order=created_at.asc&limit=300', user).catch(() => []),
      ]);
      zones = zones || []; tasks = tasks || [];
      render();
    };
    const intervalDays = (t) => (Number(t.every_n) || 7) * (t.every_unit === 'week' ? 7 : t.every_unit === 'month' ? 30 : 1);
    const nextDue = (t) => t.last_done ? addDays(t.last_done, intervalDays(t)) : null;
    const status = (t) => { const n = nextDue(t); if (!n) return 'due'; const today = todayISO(); if (n < today) return 'late'; if (n === today) return 'due'; return 'ok'; };
    const isDoneToday = (t) => t.last_done === todayISO() || doneKeys.has(String(t.id));
    const render = () => {
      const today = todayISO();
      const dueList = tasks.filter((t) => !isDoneToday(t)).map((t) => ({ t, n: nextDue(t) })).sort((a, b) => (a.n || '0000') < (b.n || '0000') ? -1 : 1).slice(0, 5);
      $('#cl-reset-list').innerHTML = dueList.map(({ t, n }) => `<li class="m2-row"><button type="button" class="m2-check" data-cl-done="${t.id}" aria-label="Done: ${esc(t.name)}"></button><div class="m2-row-body"><span class="m2-row-title">${esc(t.name)}</span><span class="m2-row-sub">${n ? (n < today ? 'Late since ' + fmtDate(n) : 'Due ' + fmtDate(n)) : 'Never done — start today'}</span></div></li>`).join('');
      $('#cl-reset-empty').hidden = dueList.length > 0;
      const dueCount = tasks.filter((t) => status(t) === 'late' || status(t) === 'due').length;
      const total = tasks.length; const ok = tasks.filter((t) => status(t) === 'ok' || isDoneToday(t)).length;
      $('#cl-zones').textContent = zones.length; $('#cl-due').textContent = dueCount;
      $('#cl-pct').textContent = total ? Math.round((ok / total) * 100) + '%' : '0%';
      const weekStart = addDays(today, -6);
      $('#cl-done-week').textContent = tasks.filter((t) => t.last_done && t.last_done >= weekStart).length;
      $('#cl-zone-count').textContent = zones.length ? zones.length + ' zones' : '';
      $('#cl-empty').hidden = zones.length > 0;
      $('#cl-zones-list').innerHTML = zones.map((z) => {
        const ts = tasks.filter((t) => Number(t.zone_id) === Number(z.id));
        return `<div class="cl-zone"><div class="cl-zone-head"><span style="font-size:1.3rem">${esc(z.icon || '🏠')}</span><h3>${esc(z.name)}</h3><button type="button" class="m2-del" data-cl-zone-del="${z.id}" aria-label="Delete zone">✕</button></div>
          ${ts.map((t) => { const st = status(t); const done = isDoneToday(t); return `<div class="cl-task${done ? '' : st === 'late' ? ' late' : st === 'due' ? ' due' : ''}" style="margin-bottom:5px"><button type="button" class="m2-check${done ? ' on' : ''}" data-cl-done="${t.id}" aria-pressed="${done}" aria-label="Done: ${esc(t.name)}">${done ? '✓' : ''}</button><b>${esc(t.name)}</b><small>${done ? 'done today' : t.last_done ? 'last ' + fmtDate(t.last_done) : 'never'}</small><button type="button" class="m2-del" data-cl-task-del="${t.id}" aria-label="Delete task">✕</button></div>`; }).join('')}
          <form class="m2-inline" data-cl-add-task="${z.id}" style="margin-top:6px"><input class="auth2-input" name="task" maxlength="90" placeholder="Task | every N days" aria-label="New task"><button class="btn sm" type="submit">Add</button></form>
        </div>`;
      }).join('');
    };
    $('#cl-zone-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const name = $('#cl-zone-name').value.trim(); if (!name) { note('#cl-msg', 'Zone ka naam likho.', 'err'); return; }
      try { await post('zefox_cleaning_zones', user, { user_id: user.uid, name: name.slice(0, 50), icon: $('#cl-zone-icon').value }, 'return=minimal'); $('#cl-zone-name').value = ''; note('#cl-msg', 'Zone add ho gaya.', 'ok'); load(); } catch (e) { note('#cl-msg', 'Save nahi hua.', 'err'); }
    });
    $('#cl-zones-list').addEventListener('submit', async (ev) => {
      const f = ev.target.closest('[data-cl-add-task]'); if (!f) return;
      ev.preventDefault();
      const zoneId = f.getAttribute('data-cl-add-task'); const raw = (f.querySelector('input').value || '').trim(); if (!raw) return;
      const parts = raw.split('|'); const name = parts[0].trim().slice(0, 90);
      let n = 7, unit = 'day';
      if (parts[1]) { const m = parts[1].trim().match(/(\d+)\s*([a-z]+)/i); if (m) { n = Math.max(1, Math.min(365, Number(m[1]))); const u = m[2].toLowerCase(); unit = u.indexOf('week') === 0 ? 'week' : u.indexOf('month') === 0 ? 'month' : 'day'; } }
      if (!name) return;
      try { await post('zefox_cleaning_tasks', user, { user_id: user.uid, zone_id: Number(zoneId), name: name, every_n: n, every_unit: unit, last_done: null }, 'return=minimal'); f.querySelector('input').value = ''; load(); } catch (e) {}
    });
    const onDone = async (id) => {
      const t = tasks.find((x) => String(x.id) === id); if (!t) return;
      const today = todayISO(); const wasDone = isDoneToday(t);
      try {
        await patch('zefox_cleaning_tasks?id=eq.' + id, user, { last_done: wasDone ? (t.last_done === today ? null : t.last_done) : today });
        if (wasDone) { doneKeys.delete(id); } else { doneKeys.add(id); await award(user, 'clean', 5, id + ':' + today); xpToast(5, 'cleaning task'); }
        saveDone();
        t.last_done = wasDone ? (wasDone && t.last_done === today ? null : t.last_done) : today;
        render();
      } catch (e) {}
    };
    const wireClicks = (root) => root.addEventListener('click', async (ev) => {
      const d = ev.target.closest('[data-cl-done]'); if (d) { onDone(d.getAttribute('data-cl-done')); return; }
      const dt = ev.target.closest('[data-cl-task-del]');
      if (dt) { const id = dt.getAttribute('data-cl-task-del'); try { await del('zefox_cleaning_tasks?id=eq.' + id, user); tasks = tasks.filter((t) => String(t.id) !== id); render(); } catch (e) {} return; }
      const dz = ev.target.closest('[data-cl-zone-del]');
      if (dz) { const id = dz.getAttribute('data-cl-zone-del'); if (!window.confirm('Is zone aur uske tasks delete karein?')) return; try { await del('zefox_cleaning_tasks?zone_id=eq.' + id, user); await del('zefox_cleaning_zones?id=eq.' + id, user); load(); } catch (e) {} }
    });
    wireClicks($('#cl-zones-list')); wireClicks($('#cl-reset-list'));
    const paintTimer = () => { const el = $('#cl-timer'); if (el) el.textContent = pad(Math.floor(timerLeft / 60)) + ':' + pad(timerLeft % 60); };
    $('#cl-timer-start').addEventListener('click', () => {
      if (timerId) return;
      timerLeft = 900; paintTimer(); $('#cl-timer-stop').hidden = false; $('#cl-timer-start').disabled = true;
      timerId = setInterval(async () => {
        timerLeft--; paintTimer();
        if (timerLeft <= 0) {
          clearInterval(timerId); timerId = null; $('#cl-timer-stop').hidden = true; $('#cl-timer-start').disabled = false;
          await award(user, 'reset-tool', 10, todayISO()); xpToast(10, '15-minute reset done'); paintTimer();
        }
      }, 1000);
    });
    $('#cl-timer-stop').addEventListener('click', () => { if (timerId) { clearInterval(timerId); timerId = null; } timerLeft = 900; paintTimer(); $('#cl-timer-stop').hidden = true; $('#cl-timer-start').disabled = false; });
    paintTimer(); load();
  }

  /* ====================================================================== */
  /* 8. SELF-CARE                                                            */
  /* ====================================================================== */
  function selfcarePage(user) {
    const wgrid = $('#sc-water-grid'); if (!wgrid) return;
    let water = [], moves = [], care = [], careLogs = [], cycle = [], cset = null;
    let goal = 8, todayGlasses = 0, flowPick = 'light';
    const load = async () => {
      const [w, m, c, cl, cy, cs] = await Promise.all([
        get('zefox_selfcare_water?select=*&day=gte.' + daysAgo(29) + '&order=day.asc&limit=40', user).catch(() => []),
        get('zefox_selfcare_movement?select=*&day=gte.' + daysAgo(60) + '&order=day.desc&limit=120', user).catch(() => []),
        get('zefox_selfcare_care?select=*&order=position.asc,id.asc&limit=40', user).catch(() => []),
        get('zefox_selfcare_care_logs?select=*&log_date=eq.' + todayISO() + '&limit=80', user).catch(() => []),
        get('zefox_cycle?select=*&day=gte.' + daysAgo(180) + '&order=day.asc&limit=400', user).catch(() => []),
        get('zefox_cycle_settings?select=*&limit=1', user).catch(() => []),
      ]);
      water = w || []; moves = m || []; care = c || []; careLogs = cl || []; cycle = cy || []; cset = (cs || [])[0] || null;
      const tw = water.find((x) => x.day === todayISO());
      todayGlasses = tw ? Number(tw.glasses) || 0 : 0; goal = tw && tw.goal ? Number(tw.goal) : (water.length ? Number(water[water.length - 1].goal) || 8 : 8);
      $('#sc-water-goal-in').value = goal;
      renderWater(); renderMove(); renderCare(); renderCycle();
    };
    const renderWater = () => {
      $('#sc-water-n').textContent = todayGlasses; $('#sc-water-goal').textContent = goal;
      const n = Math.max(goal, 8);
      const dropOn = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6C12 2.6 5.5 10 5.5 14.8a6.5 6.5 0 0013 0C18.5 10 12 2.6 12 2.6z"/></svg>';
      const dropOff = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2.6C12 2.6 5.5 10 5.5 14.8a6.5 6.5 0 0013 0C18.5 10 12 2.6 12 2.6z"/></svg>';
      let html = ''; for (let i = 0; i < Math.min(20, n); i++) html += `<button type="button" class="wt-glass${i < todayGlasses ? ' on' : ''}" data-glass="${i + 1}" aria-label="${i + 1} glass${i < todayGlasses ? ' (filled)' : ''}" aria-pressed="${i < todayGlasses}">${i < todayGlasses ? dropOn : dropOff}</button>`;
      wgrid.innerHTML = html;
      const last7 = []; for (let i = 6; i >= 0; i--) last7.push(daysAgo(i));
      $('#sc-water-week').innerHTML = last7.map((d) => { const row = water.find((x) => x.day === d); const g = row ? Number(row.glasses) || 0 : 0; const gl = row && row.goal ? Number(row.goal) : goal; const pct = Math.min(100, Math.round((g / Math.max(1, gl)) * 100)); return `<div title="${d} — ${g}/${gl}" style="display:flex;flex-direction:column;align-items:center;gap:2px"><span style="height:44px;width:100%;max-width:18px;border-radius:6px;border:1.5px solid var(--ink);background:var(--sky,#dce9fb);position:relative;overflow:hidden;display:block"><i style="position:absolute;bottom:0;left:0;right:0;height:${pct}%;background:var(--c-accent);display:block"></i></span><small style="font-size:.58rem;color:var(--ink-soft,#5b5b5b)">${d.slice(8)}</small></div>`; }).join('');
    };
    const setWater = async (next) => {
      todayGlasses = Math.max(0, Math.min(20, next));
      try {
        const res = await upsert('zefox_selfcare_water', 'user_id,day', user, { user_id: user.uid, day: todayISO(), glasses: todayGlasses, goal: goal });
        const row = (res && res[0]) || { day: todayISO(), glasses: todayGlasses, goal: goal };
        water = water.filter((x) => x.day !== todayISO()); water.push(row);
        if (todayGlasses >= goal) { await award(user, 'water', 5, todayISO()); xpToast(5, 'water goal met'); }
        renderWater();
      } catch (e) { note('#sc-move-msg', 'Water save nahi hua.', 'err'); }
    };
    wgrid.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-glass]'); if (!b) return;
      const v = Number(b.getAttribute('data-glass'));
      setWater(todayGlasses === v ? v - 1 : v);
    });
    if ($('#sc-water-dec')) $('#sc-water-dec').addEventListener('click', () => setWater(todayGlasses - 1));
    if ($('#sc-water-inc')) $('#sc-water-inc').addEventListener('click', () => setWater(todayGlasses + 1));
    $('#sc-water-save').addEventListener('click', async () => {
      goal = Math.max(1, Math.min(20, Number($('#sc-water-goal-in').value) || 8));
      try { const res = await upsert('zefox_selfcare_water', 'user_id,day', user, { user_id: user.uid, day: todayISO(), glasses: todayGlasses, goal: goal }); const row = (res && res[0]) || { day: todayISO(), glasses: todayGlasses, goal: goal }; water = water.filter((x) => x.day !== todayISO()); water.push(row); renderWater(); note('#sc-move-msg', 'Goal save ho gaya.', 'ok'); } catch (e) {}
    });
    const renderMove = () => {
      const today = todayISO();
      const todayMoves = moves.filter((m) => m.day === today);
      $('#sc-move-list').innerHTML = todayMoves.map((m) => `<li class="m2-row"><span class="m2-chip">${esc(m.kind || 'Move')}</span><div class="m2-row-body"><span class="m2-row-title">${Number(m.minutes) || 0} min</span></div><button type="button" class="m2-del" data-move-del="${m.id}" aria-label="Delete">✕</button></li>`).join('') || '<li class="m2-empty">Aaj koi movement nahi — koi bhi chhota chal chal ke log karo.</li>';
    };
    $$('#sc-move-chips [data-kind]').forEach((b) => b.addEventListener('click', () => { $$('#sc-move-chips [data-kind]').forEach((x) => x.classList.toggle('on', x === b)); $('#sc-move-kind').value = b.getAttribute('data-kind'); }));
    $('#sc-move-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const activeChip = $('#sc-move-chips .on');
      const kind = ($('#sc-move-kind').value.trim() || (activeChip && activeChip.getAttribute('data-kind')) || 'Walk').slice(0, 30);
      const minutes = Number($('#sc-move-min').value); if (!minutes || minutes < 1) { note('#sc-move-msg', 'Minutes likho.', 'err'); return; }
      try {
        const res = await post('zefox_selfcare_movement', user, { user_id: user.uid, day: todayISO(), kind: kind, minutes: Math.min(300, minutes) });
        const row = (res && res[0]) || { id: Date.now(), day: todayISO(), kind: kind, minutes: minutes };
        moves.unshift(row);
        const total = moves.filter((m) => m.day === todayISO()).reduce((n, m) => n + (Number(m.minutes) || 0), 0);
        if (total >= 30) { await award(user, 'move', 10, todayISO()); xpToast(10, 'movement done'); }
        $('#sc-move-min').value = ''; note('#sc-move-msg', 'Log ho gaya.', 'ok'); renderMove();
      } catch (e) { note('#sc-move-msg', 'Log nahi hua.', 'err'); }
    });
    $('#sc-move-list').addEventListener('click', async (ev) => { const d = ev.target.closest('[data-move-del]'); if (!d) return; const id = d.getAttribute('data-move-del'); try { await del('zefox_selfcare_movement?id=eq.' + id, user); moves = moves.filter((m) => String(m.id) !== id); renderMove(); } catch (e) {} });
    const renderCare = () => {
      const doneToday = new Set(careLogs.map((l) => String(l.care_id)));
      $('#sc-care-list').innerHTML = care.map((c) => `<li class="m2-row"><button type="button" class="m2-check${doneToday.has(String(c.id)) ? ' on' : ''}" data-care-toggle="${c.id}" aria-pressed="${doneToday.has(String(c.id))}" aria-label="${esc(c.item)}">${doneToday.has(String(c.id)) ? '✓' : ''}</button><div class="m2-row-body"><span class="m2-row-title">${esc(c.item)}</span></div></li>`).join('') || '<li class="m2-empty">Koi care item nahi — apna pehla add karo.</li>';
    };
    $('#sc-care-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const item = $('#sc-care-in').value.trim(); if (!item) return;
      try { await post('zefox_selfcare_care', user, { user_id: user.uid, item: item.slice(0, 50), position: care.length }, 'return=minimal'); $('#sc-care-in').value = ''; load(); } catch (e) {}
    });
    $('#sc-care-list').addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-care-toggle]'); if (!b) return;
      const id = b.getAttribute('data-care-toggle'); const today = todayISO();
      const on = careLogs.some((l) => String(l.care_id) === id);
      try {
        if (on) { await del('zefox_selfcare_care_logs?care_id=eq.' + id + '&log_date=eq.' + today, user); careLogs = careLogs.filter((l) => String(l.care_id) !== id); }
        else { await post('zefox_selfcare_care_logs', user, { user_id: user.uid, care_id: Number(id), log_date: today }, 'return=minimal'); careLogs.push({ care_id: Number(id), log_date: today }); }
        renderCare();
      } catch (e) {}
    });
    const renderCycle = () => {
      const cLen = cset ? Number(cset.cycle_length) || 28 : 28; const pLen = cset ? Number(cset.period_length) || 5 : 5; const last = cset ? cset.last_start : null;
      $('#cy-len').value = cLen; $('#cy-plen').value = pLen; $('#cy-last').value = last || '';
      const today = todayISO();
      const start = monthStart(today); const y = Number(start.slice(0, 4)), m = Number(start.slice(5, 7)); const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const isPred = (d) => { if (!last) return false; const diff = Math.round((new Date(d + 'T00:00:00Z') - new Date(last + 'T00:00:00Z')) / 86400000); if (diff < 0) return false; const mod = diff % cLen; return mod < pLen; };
      let html = '';
      for (let d = 1; d <= days; d++) {
        const day = `${y}-${pad(m)}-${pad(d)}`; const row = cycle.find((c) => c.day === day);
        html += `<button type="button" class="cy-cell${row ? ' period' : ''}${!row && isPred(day) ? ' pred' : ''}${day === today ? ' today' : ''}" data-cy-day="${day}" aria-label="${fmtDate(day)}${row ? ' marked' : ''}">${d}</button>`;
      }
      $('#cy-grid').innerHTML = html;
    };
    $('#cy-save').addEventListener('click', async () => {
      const body = { user_id: user.uid, cycle_length: Math.max(18, Math.min(60, Number($('#cy-len').value) || 28)), period_length: Math.max(1, Math.min(12, Number($('#cy-plen').value) || 5)), last_start: $('#cy-last').value || null };
      try { await upsert('zefox_cycle_settings', 'user_id', user, body, 'resolution=merge-duplicates,return=representation'); cset = body; renderCycle(); note('#sc-move-msg', 'Cycle settings save ho gayi.', 'ok'); } catch (e) {}
    });
    $$('#cy-flow [data-flow]').forEach((b) => b.addEventListener('click', () => { flowPick = b.getAttribute('data-flow'); $$('#cy-flow [data-flow]').forEach((x) => x.classList.toggle('on', x === b)); }));
    $('#cy-grid').addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-cy-day]'); if (!b) return;
      const day = b.getAttribute('data-cy-day'); const row = cycle.find((c) => c.day === day);
      try {
        if (row) { await del('zefox_cycle?day=eq.' + day, user); cycle = cycle.filter((c) => c.day !== day); }
        else { await upsert('zefox_cycle', 'user_id,day', user, { user_id: user.uid, day: day, flow: flowPick, symptoms: [], note: null }, 'resolution=merge-duplicates,return=minimal'); cycle.push({ day: day, flow: flowPick }); }
        renderCycle();
      } catch (e) {}
    });
    load();
  }

  /* ====================================================================== */
  /* 9. TOOLKIT                                                              */
  /* ====================================================================== */
  function toolkitPage(user) {
    const spin = $('#tk-spin'); if (!spin) return;
    const SLICES = ['Walk 5 min', 'Drink water', 'Deep breaths ×5', 'Stretch', 'Music 1 song', 'Call a friend', 'Tidy 3 things', 'Step outside'];
    const SLICE_COLORS = ['#e8896b', '#6f9ceb', '#9b86e8', '#4fb383', '#e7b23c', '#d9739a', '#4aa8b8', '#c98a4b'];
    const DEFAULTS = {
      starters: ['Drink a glass of water', 'Step outside for 2 min', '5 slow breaths', 'Stretch your arms', 'Splash water on your face'],
      mains: ['Walk around the block', 'Call or text a friend', 'Cook or eat something nice', 'Watch one short video', 'Tidy one small surface'],
      sides: ['Chew gum while studying', 'Music with no lyrics', 'Fidget or doodle', 'Stand and pace while recalling', 'Sit by a window'],
      desserts: ['One episode of a show', 'Scroll 10 min guilt-free', 'A sweet treat', 'Gaming 20 min', 'Nap 20 min'],
    };
    let boosts = [], rewards = [], coins = 0;
    const wheel = $('#tk-wheel');
    wheel.style.background = `conic-gradient(${SLICES.map((_, i) => `${SLICE_COLORS[i]} ${i * 45}deg ${(i + 1) * 45}deg`).join(', ')})`;
    const load = async () => {
      const [b, r, xp] = await Promise.all([
        get('zefox_toolkit_boosts?select=*&order=created_at.asc&limit=200', user).catch(() => []),
        get('zefox_toolkit_rewards?select=*&order=created_at.desc&limit=60', user).catch(() => []),
        get('zefox_xp_events?select=amount&limit=4000', user).catch(() => []),
      ]);
      boosts = b || []; rewards = r || [];
      const total = (xp || []).reduce((n, e) => n + (Number(e.amount) || 0), 0);
      coins = CORE.coinsFor ? CORE.coinsFor(total) : Math.round(total / 10);
      coins -= (rewards || []).filter((r) => r.claimed_at).reduce((n, r) => n + (Number(r.coins) || 0), 0);
      coins = Math.max(0, coins);
      renderBoosts(); renderRewards(); renderWins();
    };
    const renderBoosts = () => {
      ['starters', 'mains', 'sides', 'desserts'].forEach((kind) => {
        const box = $('#tk-m-' + kind); if (!box) return;
        const custom = boosts.filter((b) => b.kind === kind);
        const all = DEFAULTS[kind].map((t) => ({ id: null, body: t })).concat(custom.map((b) => ({ id: b.id, body: b.body })));
        box.innerHTML = all.map((b) => `<div class="tk-boost"><span>${esc(b.body)}</span>${b.id ? `<button type="button" class="m2-del" data-boost-del="${b.id}" aria-label="Remove">✕</button>` : ''}</div>`).join('');
      });
    };
    $$('[data-boost]').forEach((f) => f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const inp = f.querySelector('input'); const body = (inp.value || '').trim(); if (!body) return;
      const kind = f.getAttribute('data-boost');
      try { await post('zefox_toolkit_boosts', user, { user_id: user.uid, kind: kind, body: body.slice(0, 60) }, 'return=minimal'); inp.value = ''; load(); } catch (e) {}
    }));
    $('#tk-sheet-body').addEventListener('click', async (ev) => {
      const d = ev.target.closest('[data-boost-del]'); if (!d) return;
      const id = d.getAttribute('data-boost-del'); try { await del('zefox_toolkit_boosts?id=eq.' + id, user); boosts = boosts.filter((b) => String(b.id) !== id); renderBoosts(); } catch (e) {}
    });
    const renderRewards = () => {
      $('#tk-coins').textContent = coins + ' coins';
      $('#tk-rewards-empty').hidden = rewards.length > 0;
      $('#tk-rewards').innerHTML = rewards.map((r) => `<div class="tk-reward${r.claimed_at ? ' claimed' : ''}"><b>${esc(r.title)}</b><small>${Number(r.coins) || 0} coins${r.claimed_at ? ' · claimed ✓' : ''}</small>${r.claimed_at ? '' : `<button type="button" class="btn sm${coins >= Number(r.coins) ? ' primary' : ''}" data-claim="${r.id}"${coins < Number(r.coins) ? ' disabled' : ''}>Claim</button>`}<button type="button" class="m2-del" data-reward-del="${r.id}" aria-label="Delete reward">✕</button></div>`).join('');
    };
    $('#tk-reward-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const title = $('#tk-reward-title').value.trim(); const c = Number($('#tk-reward-coins').value);
      if (!title || !c || c < 1) { note('#tk-sheet-msg', 'Reward ka naam aur coins dono bharo.', 'err'); return; }
      try { await post('zefox_toolkit_rewards', user, { user_id: user.uid, title: title.slice(0, 50), coins: Math.min(9999, Math.round(c)) }, 'return=minimal'); $('#tk-reward-title').value = ''; $('#tk-reward-coins').value = ''; load(); } catch (e) {}
    });
    $('#tk-rewards').addEventListener('click', async (ev) => {
      const cl = ev.target.closest('[data-claim]');
      if (cl) {
        const id = cl.getAttribute('data-claim'); const r = rewards.find((x) => String(x.id) === id); if (!r) return;
        if (coins < Number(r.coins)) return;
        try { await patch('zefox_toolkit_rewards?id=eq.' + id, user, { claimed_at: new Date().toISOString() }); r.claimed_at = new Date().toISOString(); coins = Math.max(0, coins - Number(r.coins)); Q.toast('Claimed: ' + r.title + ' 🎉'); renderRewards(); } catch (e) {}
        return;
      }
      const d = ev.target.closest('[data-reward-del]');
      if (d) { const id = d.getAttribute('data-reward-del'); try { await del('zefox_toolkit_rewards?id=eq.' + id, user); rewards = rewards.filter((r) => String(r.id) !== id); renderRewards(); } catch (e) {} }
    });
    /* wheel */
    let angle = 0, spinning = false;
    spin.addEventListener('click', () => {
      if (spinning) return; spinning = true;
      const idx = Math.floor(Math.random() * SLICES.length);
      angle += 360 * 4 + (360 - idx * 45 - 22.5);
      wheel.style.transform = `rotate(${angle}deg)`;
      $('#tk-wheel-count').textContent = 'spinning…';
      setTimeout(() => {
        spinning = false;
        $('#tk-wheel-lab').textContent = '→ ' + SLICES[idx];
        $('#tk-wheel-count').textContent = SLICES.length + ' slices';
      }, 950);
    });
    /* sheets: reset / break / msg */
    const sheet = $('#tk-sheet'), sheetTitle = $('#tk-sheet-title'), sheetBody = $('#tk-sheet-body');
    const openSheet = (html, title) => { sheetTitle.textContent = title; sheetBody.innerHTML = html; sheet.hidden = false; sheet.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
    $('#tk-sheet-close').addEventListener('click', () => { sheet.hidden = true; });
    sheetBody.addEventListener('click', async (ev) => {
      const c = ev.target.closest('[data-copy-msg]'); if (!c) return;
      try { await navigator.clipboard.writeText(c.getAttribute('data-copy-msg')); note('#tk-sheet-msg', 'Script copy ho gayi — paste karo aur edit karo.', 'ok'); }
      catch (e) { note('#tk-sheet-msg', 'Copy nahi hua — text select karke copy karo.', ''); }
    });
    $$('.tk-tool[data-tool]').forEach((b) => b.addEventListener('click', () => {
      const tool = b.getAttribute('data-tool');
      if (tool === 'reset') {
        openSheet(`<ol style="margin:0 0 10px;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:.9rem">
          <li>Ruk jao — teen slow breaths lo.</li>
          <li>Paani peeyo ya 2 min bahar jao.</li>
          <li>Aaj ka sabse chhota kaam chuno (2 min wala).</li>
          <li>Baaki sab 5 min ke liye side me rakho.</li>
          <li>Wo ek kaam shuru karo — bas shuru.</li></ol>
          <button type="button" class="btn primary sm" id="tk-reset-done">Done — +10 XP</button>`, 'Calm reset');
        $('#tk-reset-done').addEventListener('click', async () => { await award(user, 'reset-tool', 10, todayISO()); xpToast(10, 'reset done'); note('#tk-sheet-msg', 'Bas — ek chhota step aur. Tum kar loge.', 'ok'); });
      } else if (tool === 'break') {
        openSheet(`<form id="tk-break-form" class="m2-form"><label class="tt-lab">Bada kaam <input class="auth2-input" id="tk-big" maxlength="120" placeholder="e.g. Physics chapter 4 revise karna"></label><button class="auth2-submit" type="submit">Break it down</button></form><div id="tk-break-out" style="margin-top:10px"></div>`, 'This task is too big');
        $('#tk-break-form').addEventListener('submit', (ev) => {
          ev.preventDefault();
          const big = $('#tk-big').value.trim(); if (!big) return;
          $('#tk-break-out').innerHTML = `<p class="q-sub">Chhote steps (2–10 min each):</p><ul class="m2-list">${['Sirf notes/kitab kholo aur topic ka naam padho', 'Ek page padho — bas ek', '3 key points likho apne shabdon me', 'Ek question khud se pucho aur jawab do', 'Ek formula ya diagram copy karo', '10 min baad — ek chhota break'].map((s) => `<li class="m2-row"><span class="m2-row-title" style="font-weight:600;font-size:.84rem">${s}</span></li>`).join('')}</ul><a class="btn sm" href="quests.html" style="margin-top:8px">Pehla step ko quest banao →</a>`;
        });
      } else {
        const scripts = [
          ['Teacher ko — assignment late', 'Sir, sorry for the delay with the assignment. I am working on it and will submit it by [date]. Thank you for understanding.'],
          ['Friend ko — plan cancel', 'Hey, I am really sorry — I need to cancel today. Can we do [day] instead? I feel bad but I am not in a good headspace today.'],
          ['Parent ko — fees/paisa', 'Papa/Mummy, I wanted to talk about [fees/amount]. I have made a plan for it and wanted to check with you before deciding.'],
          ['Group project — work pending', 'Hey all, checking in on the project. I have finished [my part]. Can you confirm your part by [date] so we can put it together?'],
        ];
        openSheet(scripts.map(([t, s]) => `<div class="m2-row" style="margin-bottom:6px;align-items:flex-start"><div class="m2-row-body"><span class="m2-row-title">${t}</span><span class="m2-row-sub">${esc(s)}</span></div><button type="button" class="btn sm" data-copy-msg="${esc(s)}">Copy</button></div>`).join(''), 'Avoiding a message?');
      }
    }));
    /* wins jar */
    const renderWins = async () => {
      const wins = await get('zefox_wins?select=*&order=created_at.desc&limit=60', user).catch(() => []) || [];
      $('#tk-wins-count').textContent = wins.length ? wins.length + ' wins' : '';
      $('#tk-wins-empty').hidden = wins.length > 0;
      $('#tk-wins').innerHTML = wins.map((w) => `<li class="m2-row"><div class="m2-row-body"><span class="m2-row-title">${esc(w.body || w.text || w.title || 'Win')}</span><span class="m2-row-sub">${esc(String(w.created_at || '').slice(0, 10))}</span></div></li>`).join('');
    };
    $('#tk-win-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const inp = $('#tk-win-in'); const text = inp.value.trim(); if (!text) return;
      try {
        await post('zefox_wins', user, { user_id: user.uid, body: text.slice(0, 120) }, 'return=minimal');
        await award(user, 'win', 5, 'win:' + todayISO()); inp.value = ''; Q.toast('Jar me daal diya 🫙'); renderWins();
      } catch (e) { note('#tk-sheet-msg', 'Win save nahi hua.', 'err'); }
    });
    load();
  }

  /* ====================================================================== */
  /* 10. REMINDERS                                                           */
  /* ====================================================================== */
  const shortDate = (d) => { const p = String(d).slice(0, 10).split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2])).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }); };
  function remindersPage(user) {
    const form = $('#rm-form'); if (!form) return;
    let rows = [], loaded = false;
    const load = async () => {
      const list = $('#rm-list');
      if (!loaded && list && !list.children.length) {
        const em = $('#rm-empty'); if (em) em.hidden = true;
        list.innerHTML = Q.skeleton(3, 'sk-row');
      }
      try {
        rows = await get('zefox_reminders?select=*&order=due_date.asc&limit=200', user) || [];
        loaded = true;
        Q.clearLoadError();
      } catch (e) {
        rows = [];
        Q.showLoadError(load, 'Reminders load nahi hue — internet check karke Retry karo.');
      }
      render();
    };
    const render = () => {
      const today = todayISO(); const week = addDays(today, 7);
      const open = rows.filter((r) => !r.done);
      $('#rm-week').textContent = open.filter((r) => r.due_date && r.due_date >= today && r.due_date <= week).length;
      $('#rm-overdue').textContent = open.filter((r) => r.due_date && r.due_date < today).length;
      $('#rm-open').textContent = open.length;
      const monthAmt = open.filter((r) => r.amount && r.due_date && r.due_date >= today && r.due_date <= addDays(today, 30)).reduce((n, r) => n + Number(r.amount), 0);
      $('#rm-month-amt').textContent = money(monthAmt);
      $('#rm-empty').hidden = rows.length > 0;
      $('#rm-list-count').textContent = open.length ? open.length + ' open' : '';
      $('#rm-list').innerHTML = rows.map((r) => `<div class="rm-row${r.done ? ' done' : ''}"><span class="rm-ico ${esc(r.kind || 'bill')}">${r.kind === 'appointment' ? '📅' : '💸'}</span><div class="rm-body"><b>${esc(r.title)}</b><small>${fmtDate(r.due_date)}${r.amount ? ' · ' + money(r.amount) : ''}${r.recurrence && r.recurrence !== 'none' ? ' · ' + esc(r.recurrence) : ''}${r.done ? ' · done ✓' : ''}</small></div><button type="button" class="m2-check${r.done ? ' on' : ''}" data-rm-done="${r.id}" aria-pressed="${r.done}" aria-label="Done: ${esc(r.title)}">${r.done ? '✓' : ''}</button><button type="button" class="m2-del" data-rm-del="${r.id}" aria-label="Delete reminder">✕</button></div>`).join('');
      /* 4-week money chart */
      const bills = rows.filter((r) => Number(r.amount) > 0);
      const weeks = [0, 1, 2, 3].map((i) => ({ start: addDays(today, i * 7), end: addDays(today, i * 7 + 6) }));
      const totals = weeks.map((w) => bills.filter((r) => r.due_date && r.due_date >= w.start && r.due_date <= w.end).reduce((n, r) => n + Number(r.amount), 0));
      const max = Math.max(1, ...totals);
      $('#rm-chart-empty').hidden = bills.length > 0;
      $('#rm-chart').innerHTML = weeks.map((w, i) => `<div class="rm-col"><span style="font-size:.64rem;font-weight:700">${totals[i] ? money(totals[i]) : ''}</span><i style="height:${totals[i] ? Math.max(8, Math.round((totals[i] / max) * 100)) : 2}%"></i><small>${shortDate(w.start)}</small></div>`).join('');
    };
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const title = $('#rm-title').value.trim(); const date = $('#rm-date').value;
      if (!title || !date) { note('#rm-msg', 'Naam aur date dono chahiye.', 'err'); return; }
      const amount = Number($('#rm-amount').value);
      try {
        await post('zefox_reminders', user, { user_id: user.uid, title: title.slice(0, 80), kind: $('#rm-kind').value, due_date: date, amount: amount > 0 ? amount : null, recurrence: $('#rm-rec').value, done: false }, 'return=minimal');
        form.reset(); note('#rm-msg', 'Reminder add ho gaya.', 'ok'); load();
      } catch (e) { note('#rm-msg', 'Save nahi hua.', 'err'); }
    });
    $('#rm-list').addEventListener('click', async (ev) => {
      const d = ev.target.closest('[data-rm-done]');
      if (d) {
        const id = d.getAttribute('data-rm-done'); const r = rows.find((x) => String(x.id) === id); if (!r) return;
        try {
          const done = !r.done;
          await patch('zefox_reminders?id=eq.' + id, user, { done: done });
          if (done) { await award(user, 'reminder', 2, id + ':' + todayISO()); xpToast(2, 'reminder done'); }
          r.done = done; render();
        } catch (e) {}
        return;
      }
      const x = ev.target.closest('[data-rm-del]');
      if (x) { const id = x.getAttribute('data-rm-del'); try { await del('zefox_reminders?id=eq.' + id, user); rows = rows.filter((r) => String(r.id) !== id); render(); } catch (e) {} }
    });
    load();
  }

  /* ====================================================================== */
  /* 11. CUSTOMIZE + SETTINGS                                                */
  /* ====================================================================== */
  function customizePage(user) {
    const grid = $('#thm-grid'); if (!grid) return;
    let profileName = '';
    const syncUI = () => {
      const s = Q.settings();
      $$('#thm-grid .thm-card').forEach((c) => c.classList.toggle('on', c.getAttribute('data-theme') === s.theme));
      $$('#thm-style .thm-opt').forEach((b) => b.classList.toggle('on', b.getAttribute('data-style') === s.style));
      $$('#thm-title-font .thm-opt').forEach((b) => b.classList.toggle('on', b.getAttribute('data-font') === s.title_font));
      $$('#thm-bg .thm-swatch').forEach((b) => b.classList.toggle('on', b.getAttribute('data-bg') === s.background));
      $$('#thm-banner .thm-banner-ico').forEach((b) => b.classList.toggle('on', b.getAttribute('data-icon') === s.banner_icon));
      $$('#thm-sections [data-section]').forEach((b) => { const on = s.sections[b.getAttribute('data-section')] !== false; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
      $('#set-name').value = s.name || profileName || (user && user.displayName) || '';
      $('#set-lang').value = s.language || 'hinglish';
      const snd = $('#set-sound'); snd.classList.toggle('on', s.sound !== false); snd.setAttribute('aria-checked', s.sound !== false ? 'true' : 'false');
      const nOn = Object.keys(s.sections).filter((k) => s.sections[k] !== false).length;
      $('#thm-section-count').textContent = nOn + ' / ' + Object.keys(s.sections).length + ' on';
    };
    get('zefox_profiles?select=full_name&id=eq.' + encodeURIComponent(user.uid) + '&limit=1', user).then((rows) => {
      if (rows && rows[0] && rows[0].full_name) { profileName = rows[0].full_name; if (!$('#set-name').value.trim()) syncUI(); }
    }).catch(() => {});
    const update = (patchObj, msg) => { Q.saveSettings(user, patchObj).then(() => { syncUI(); if (msg) note('#thm-msg', msg, 'ok'); }); };
    grid.addEventListener('click', (ev) => { const c = ev.target.closest('.thm-card'); if (!c) return; update({ theme: c.getAttribute('data-theme') }, 'Theme: ' + c.querySelector('.thm-name').textContent); });
    $('#thm-style').addEventListener('click', (ev) => { const b = ev.target.closest('.thm-opt'); if (b) update({ style: b.getAttribute('data-style') }, 'Style updated.'); });
    $('#thm-title-font').addEventListener('click', (ev) => { const b = ev.target.closest('.thm-opt'); if (b) update({ title_font: b.getAttribute('data-font') }, 'Title font updated.'); });
    $('#thm-bg').addEventListener('click', (ev) => { const b = ev.target.closest('.thm-swatch'); if (b) update({ background: b.getAttribute('data-bg') }, 'Background updated.'); });
    $('#thm-banner').addEventListener('click', async (ev) => {
      const b = ev.target.closest('.thm-banner-ico'); if (!b) return;
      const icon = b.getAttribute('data-icon');
      update({ banner_icon: icon }, 'Banner icon updated.');
      try { await upsert('zefox_home_banner', 'user_id', user, { user_id: user.uid, icon: icon }, 'resolution=merge-duplicates,return=minimal'); } catch (e) {}
    });
    $('#thm-sections').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-section]'); if (!b) return;
      const s = Q.settings();
      const key = b.getAttribute('data-section'); const on = s.sections[key] === false;
      const next = Object.assign({}, s.sections); next[key] = on;
      update({ sections: next }, '');
    });
    if ($('#thm-sec-all')) $('#thm-sec-all').addEventListener('click', () => {
      const next = Object.assign({}, Q.settings().sections);
      Object.keys(next).forEach((k) => { next[k] = true; });
      update({ sections: next }, 'All sections enabled.');
    });
    if ($('#thm-sec-min')) $('#thm-sec-min').addEventListener('click', () => {
      const next = Object.assign({}, Q.settings().sections);
      const off = { home_vision: 1, home_wins: 1, nav_vision: 1, nav_meals: 1, nav_cleaning: 1, nav_selfcare: 1, nav_notes: 1, nav_exams: 1, nav_projects: 1, nav_travel: 1 };
      Object.keys(next).forEach((k) => { next[k] = !off[k]; });
      update({ sections: next }, 'Minimal student layout enabled.');
    });
    $('#set-save').addEventListener('click', async () => {
      const name = $('#set-name').value.trim().slice(0, 40);
      const lang = $('#set-lang').value;
      Q.blip();
      await Q.saveSettings(user, { name: name, language: lang });
      const g = $('#thm-greeting');
      if (g && g.value.trim()) { try { await upsert('zefox_home_banner', 'user_id', user, { user_id: user.uid, greeting: g.value.trim().slice(0, 60), icon: Q.settings().banner_icon }, 'resolution=merge-duplicates,return=minimal'); } catch (e) {} }
      let profileOk = true;
      if (name) {
        try {
          await patch('zefox_profiles?id=eq.' + encodeURIComponent(user.uid), user, { full_name: name });
          profileName = name;
          const el = $('#app-user-name'); if (el) el.textContent = name;
          const av = $('#app-avatar'); if (av) av.textContent = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
        } catch (e) { profileOk = false; }
      }
      note('#set-msg', profileOk ? 'Settings save ho gayi.' : 'Theme saved, but profile name could not sync — try again.', profileOk ? 'ok' : 'err');
    });
    $('#set-sound').addEventListener('click', () => { const next = Q.settings().sound === false; update({ sound: next }, next ? 'Sound on.' : 'Sound off.'); if (next) Q.blip(); });
    /* backup */
    const bkMsg = (t, tone) => note('#bk-msg', t, tone);
    $('#bk-download').addEventListener('click', async () => {
      const btn = $('#bk-download'); const old = btn.textContent; btn.disabled = true; btn.textContent = 'Preparing…';
      try {
        const out = await Q.buildBackup(user);
        const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'zefox-backup-' + todayISO() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
        const total = Object.values(out.data).reduce((n, r) => n + (Array.isArray(r) ? r.length : 0), 0);
        bkMsg('Backup downloaded — ' + total + ' rows across ' + Object.keys(out.data).length + ' tables.', 'ok');
      } catch (e) { bkMsg('Backup nahi ban paya.', 'err'); }
      btn.disabled = false; btn.textContent = old;
    });
    $('#bk-copy').addEventListener('click', async () => {
      try { const out = await Q.buildBackup(user); await navigator.clipboard.writeText(JSON.stringify(out)); bkMsg('Backup JSON copied.', 'ok'); } catch (e) { bkMsg('Copy nahi hua.', 'err'); }
    });
    let fileBackup = null;
    const bkModal = $('#bk-modal');
    const openModal = (title, html) => { if (!bkModal) return; $('#bk-modal-title').textContent = title; $('#bk-modal-body').innerHTML = html; bkModal.hidden = false; };
    const closeModal = () => { if (bkModal) bkModal.hidden = true; };
    if (bkModal) bkModal.addEventListener('click', (ev) => { if (ev.target === bkModal) closeModal(); });
    $('#bk-file').addEventListener('change', async (ev) => {
      const f = ev.target.files && ev.target.files[0]; if (!f) { fileBackup = null; return; }
      try {
        fileBackup = JSON.parse(await f.text());
        if (!fileBackup || !fileBackup.data) throw new Error('no-data');
        openModal('Restore preview — ' + f.name, '<p class="q-sub">Ye backup me kya hai, ek nazar daalo. Restore sirf naye rows add karega — purana data overwrite nahi hoga.</p><div id="bk-preview-table"></div>');
        const tables = Object.keys(fileBackup.data).filter((t) => Array.isArray(fileBackup.data[t]) && fileBackup.data[t].length);
        $('#bk-preview-table').innerHTML = '<ul class="m2-list">' + tables.map((t) => `<li class="m2-row"><div class="m2-row-body"><span class="m2-row-title">${esc(t.replace(/^zefox_/, ''))}</span><span class="m2-row-sub">${fileBackup.data[t].length} rows</span></div></li>`).join('') + '</ul>';
      } catch (e) { fileBackup = null; bkMsg('Ye valid Zefox backup JSON nahi hai.', 'err'); ev.target.value = ''; }
    });
    $('#bk-confirm-restore').addEventListener('click', async () => {
      if (!fileBackup) { closeModal(); return; }
      const btn = $('#bk-confirm-restore'); btn.disabled = true; btn.textContent = 'Restoring…';
      try { const res = await Q.restoreBackup(user, fileBackup); closeModal(); bkMsg('Restore ho gaya — ' + res.added + ' rows added, ' + res.skipped + ' skipped (duplicate ya invalid).', 'ok'); }
      catch (e) { closeModal(); bkMsg('Restore fail hua.', 'err'); }
      btn.disabled = false; btn.textContent = 'Restore now'; $('#bk-file').value = ''; fileBackup = null;
    });
    /* cloud settings win over the local cache */
    get('zefox_theme_settings?select=*&user_id=eq.' + encodeURIComponent(user.uid) + '&limit=1', user).then((rows) => {
      const r = (rows || [])[0];
      const cur = Q.settings();
      if (r) {
        Object.assign(cur, { theme: r.theme || cur.theme, style: r.style || cur.style, title_font: r.title_font || cur.title_font, background: r.background || cur.background, banner_icon: r.banner_icon || cur.banner_icon, sections: Object.assign({}, cur.sections, r.sections || {}), language: r.language || cur.language, sound: r.sound !== false, name: r.name || cur.name });
        if (Q.applyTheme) Q.applyTheme();
      }
      syncUI();
      $('#app-chips') && Q.applyHeaderChips(user);
    }).catch(() => syncUI());
    syncUI();
    const cur0 = Q.settings();
    if (cur0.name || cur0.language || cur0.theme) $('#thm-greeting').placeholder = 'e.g. Ek kadam aur, chalte raho';
  }

  /* ====================================================================== */
  /* 12. BUDGET EXTRAS                                                       */
  /* ====================================================================== */
  function budgetExtras(user) {
    const stats = $('#bgx-stats'); if (!stats) return;
    let expenses = [], income = [], bills = [];
    let cursorMonth = todayISO().slice(0, 7), selDay = null;
    const load = async () => {
      const from = addDays(monthStart(todayISO()), -200);
      const [e, i, r] = await Promise.all([
        get('zefox_expenses?select=*&order=spend_date.desc&limit=1000', user).catch(() => []),
        get('zefox_budget_income?select=*&order=day.desc&limit=200', user).catch(() => []),
        get('zefox_reminders?select=id,title,due_date,amount,kind,done&amount=not.is.null&limit=200', user).catch(() => []),
      ]);
      expenses = e || []; income = i || []; bills = r || [];
      render();
    };
    const inMonth = (d) => String(d || '').slice(0, 7) === cursorMonth;
    const render = () => {
      const mExp = expenses.filter((x) => inMonth(x.spend_date));
      const mInc = income.filter((x) => inMonth(x.day));
      const mBills = bills.filter((b) => !b.done && inMonth(b.due_date));
      const spent = mExp.reduce((n, x) => n + Number(x.amount || 0), 0);
      const inc = mInc.reduce((n, x) => n + Number(x.amount || 0), 0);
      const billSum = mBills.reduce((n, x) => n + Number(x.amount || 0), 0);
      $('#bgx-in').textContent = money(inc); $('#bgx-bills').textContent = money(billSum);
      $('#bgx-spent').textContent = money(spent); $('#bgx-left').textContent = money(inc - spent - billSum);
      const monthLabel = new Date(cursorMonth + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
      $('#bgx-cal-month').textContent = monthLabel;
      renderCal(mExp, mBills);
      renderDonut(mExp);
      renderMonths();
    };
    const renderCal = (mExp, mBills) => {
      const y = Number(cursorMonth.slice(0, 4)), m = Number(cursorMonth.slice(5, 7));
      const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const firstDow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
      let html = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<span class="cal-dow">${d[0]}</span>`).join('');
      for (let i = 0; i < firstDow; i++) html += '<span></span>';
      for (let d = 1; d <= days; d++) {
        const day = `${cursorMonth}-${pad(d)}`;
        const sum = mExp.filter((x) => x.spend_date === day).reduce((n, x) => n + Number(x.amount || 0), 0);
        const bill = mBills.filter((b) => b.due_date === day);
        html += `<button type="button" class="bg-cal-cell${selDay === day ? ' on' : ''}${day === todayISO() ? ' today' : ''}" data-bgc="${day}" aria-label="${fmtDate(day)}${sum ? ', spent ' + money(sum) : ''}"><span class="bg-cal-num">${d}${bill.length ? ' <span class="bg-cal-dot" title="Bill due"></span>' : ''}</span>${sum ? `<span class="bg-cal-amt">${money(sum)}</span>` : ''}</button>`;
      }
      $('#bgx-cal').innerHTML = html;
      $('#bgx-cal-empty').hidden = mExp.length > 0;
      const cats = {};
      mExp.forEach((x) => { cats[x.category || 'other'] = (cats[x.category || 'other'] || 0) + Number(x.amount || 0); });
      $('#bgx-cal-legend').innerHTML = Object.keys(cats).sort((a, b) => cats[b] - cats[a]).slice(0, 5).map((c) => `<span><i style="background:${Q.catColors[c] || '#4aa8b8'}"></i>${c} ${money(cats[c])}</span>`).join('');
      if (selDay) {
        const dExp = expenses.filter((x) => x.spend_date === selDay);
        const dBill = bills.filter((b) => b.due_date === selDay);
        if (dExp.length || dBill.length) $('#bgx-cal-legend').insertAdjacentHTML('afterbegin', `<span style="width:100%;color:var(--ink)"><b>${fmtDate(selDay)}:</b> ${dExp.map((x) => esc((x.note || x.category) + ' ' + money(x.amount))).join(' · ')}${dBill.length ? ' · Bills: ' + dBill.map((b) => esc(b.title + ' ' + money(b.amount))).join(', ') : ''}</span>`);
      }
    };
    const renderDonut = (mExp) => {
      const cats = {};
      mExp.forEach((x) => { cats[x.category || 'other'] = (cats[x.category || 'other'] || 0) + Number(x.amount || 0); });
      const entries = Object.keys(cats).sort((a, b) => cats[b] - cats[a]);
      const total = entries.reduce((n, c) => n + cats[c], 0);
      let acc = 0;
      const stops = entries.map((c) => { const from = (acc / Math.max(1, total)) * 360; acc += cats[c]; const to = (acc / Math.max(1, total)) * 360; return `${Q.catColors[c] || '#4aa8b8'} ${from}deg ${to}deg`; });
      $('#bgx-donut').style.background = entries.length ? `conic-gradient(${stops.join(', ')})` : 'conic-gradient(var(--paper-deep, #f6efdf) 0deg 360deg)';
      $('#bgx-donut-total').textContent = money(total);
      $('#bgx-donut-count').textContent = mExp.length ? mExp.length + ' entries' : '';
      $('#bgx-donut-cats').innerHTML = entries.map((c) => `<div class="bg-cat-row"><i style="background:${Q.catColors[c] || '#4aa8b8'}"></i><span>${esc(c)}</span><b>${money(cats[c])} · ${Math.round((cats[c] / Math.max(1, total)) * 100)}%</b></div>`).join('');
      $('#bgx-donut-legend').innerHTML = entries.map((c) => `<span><i style="background:${Q.catColors[c] || '#4aa8b8'}"></i>${esc(c)}</span>`).join('');
    };
    const renderMonths = () => {
      const months = [];
      const base = new Date(cursorMonth + '-01T00:00:00Z');
      for (let i = 5; i >= 0; i--) { const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - i, 1)); months.push(d.toISOString().slice(0, 7)); }
      const totals = months.map((m) => expenses.filter((x) => String(x.spend_date || '').slice(0, 7) === m).reduce((n, x) => n + Number(x.amount || 0), 0));
      const max = Math.max(1, ...totals);
      $('#bgx-m6-empty').hidden = totals.some((t) => t > 0);
      $('#bgx-m6-count').textContent = totals.some((t) => t > 0) ? 'peak ' + money(max) : '';
      $('#bgx-months').innerHTML = months.map((m, i) => `<div class="rm-col"><span style="font-size:.64rem;font-weight:700">${totals[i] ? money(totals[i]) : ''}</span><i style="height:${totals[i] ? Math.max(8, Math.round((totals[i] / max) * 100)) : 2}%"></i><small>${new Date(m + '-01T00:00:00Z').toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' })}</small></div>`).join('');
    };
    $('#bgx-in-date').value = todayISO();
    $('#bgx-in-save').addEventListener('click', async () => {
      const amt = Number($('#bgx-in-amt').value); if (!amt || amt <= 0) { note('#bgx-msg', 'Amount daalo (₹).', 'err'); return; }
      try {
        await post('zefox_budget_income', user, { user_id: user.uid, day: $('#bgx-in-date').value || todayISO(), amount: Math.round(amt * 100) / 100, note: $('#bgx-in-note').value.trim().slice(0, 60) || null }, 'return=minimal');
        $('#bgx-in-amt').value = ''; $('#bgx-in-note').value = ''; note('#bgx-msg', 'Money in add ho gaya.', 'ok'); load();
      } catch (e) { note('#bgx-msg', 'Save nahi hua.', 'err'); }
    });
    $('#bgx-cal').addEventListener('click', (ev) => { const b = ev.target.closest('[data-bgc]'); if (!b) return; selDay = selDay === b.getAttribute('data-bgc') ? null : b.getAttribute('data-bgc'); render(); });
    load();
  }

  /* ---------- boot all page modules ---------- */
  bootPage((user) => {
    calendarPage(user);
    goalsPage(user);
    visionPage(user);
    mealsPage(user);
    routinesPage(user);
    journalPage(user);
    cleaningPage(user);
    selfcarePage(user);
    toolkitPage(user);
    remindersPage(user);
    customizePage(user);
    budgetExtras(user);
  });
})();
