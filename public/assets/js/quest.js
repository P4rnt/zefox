/* Personal Life OS — Second Brain Quest (signed-in).
   Pages: quest.html (Quest home), quests.html (Quests), focus.html (Focus timer), progress.html (Progress).
   Also feeds the mini strip on today.html and the 14-day / weekly / mood / month cards on habits.html.
   Data: Supabase REST with the Firebase ID token (owner RLS on every table). XP/coins/badges are
   motivational only — no money value, no sharing. */
(function () {
  const CFG = window.LIFEOS_SUPABASE || {};
  const CORE = window.ZefoxQuestCore || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const todayISO = () => iso(new Date());
  const addDays = (dstr, n) => { const p = dstr.split('-').map(Number); const d = new Date(Date.UTC(p[0], p[1] - 1, p[2])); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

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
  async function api(method, path, user, body, prefer) {
    const h = await headers(user, prefer ? { Prefer: prefer } : undefined);
    const res = await fetch(CFG.url + '/rest/v1/' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!res.ok) { let t = ''; try { t = await res.text(); } catch (e) {} throw new Error('api-' + res.status + ':' + t.slice(0, 120)); }
    const txt = await res.text();
    if (!txt) return null;
    try { return JSON.parse(txt); } catch (e) { return null; }
  }
  const get = (path, user) => api('GET', path, user);

  function note(id, text, tone) {
    const el = $(id); if (!el) return;
    el.hidden = !text; el.textContent = text || ''; el.className = 'auth2-note ' + (tone || '');
    clearTimeout(el._t); if (text) el._t = setTimeout(() => { el.hidden = true; }, 4500);
  }
  const fmtTime = (t) => String(t || '').slice(0, 5);
  const fmt12 = (t) => { const [h, m] = fmtTime(t).split(':').map(Number); if (isNaN(h)) return ''; const ap = h >= 12 ? 'PM' : 'AM'; return (h % 12 || 12) + ':' + pad(m || 0) + ' ' + ap; };

  /* ---------- the shared data bundle for a signed-in user ---------- */
  async function loadAll(user) {
    let failed = 0;
    const safe = (p) => p.catch(() => { failed++; return []; });
    const [quests, checkins, xp, brain, wins, focus, park, reminders, vision, habits, hlogs, blocks] = await Promise.all([
      safe(get('zefox_quests?select=*&order=created_at.desc&limit=400', user)),
      safe(get('zefox_checkins?select=*&order=checkin_date.desc&limit=120', user)),
      safe(get('zefox_xp_events?select=amount,reason,ref_id,day,created_at&order=created_at.desc&limit=3000', user)),
      safe(get('zefox_braindump?select=*&order=created_at.desc&limit=200', user)),
      safe(get('zefox_wins?select=*&order=created_at.desc&limit=200', user)),
      safe(get('zefox_focus_sessions?select=*&order=started_at.desc&limit=400', user)),
      safe(get('zefox_focus_distractions?select=*&order=created_at.desc&limit=200', user)),
      safe(get('zefox_reminders?select=*&order=due_date.asc&limit=120', user)),
      safe(get('zefox_vision?select=*&limit=1', user)),
      safe(get('zefox_habits?select=id,name,tint&archived=eq.false&order=created_at.asc&limit=60', user)),
      safe(get('zefox_habit_logs?select=habit_id,log_date&order=log_date.desc&limit=3000', user)),
      safe(get('zefox_timetable_blocks?select=id,title,start_time,end_time,tint,day_of_week&order=start_time.asc&limit=200', user)),
    ]);
    return {
      quests: quests || [], checkins: checkins || [], xp: xp || [], brain: brain || [], wins: wins || [],
      focus: focus || [], park: park || [], reminders: reminders || [], vision: (vision || [])[0] || null,
      habits: habits || [], hlogs: hlogs || [], blocks: blocks || [],
      _failed: failed, _allFailed: failed === 12,
    };
  }
  function reportLoadState(data, retryFn) {
    const Q2 = window.ZefoxQ2;
    if (!Q2) return;
    if (data && data._allFailed) Q2.showLoadError(retryFn, 'Data load nahi hua — internet check karke dubara try karo.');
    else Q2.clearLoadError();
  }

  /* ---------- XP ledger writes (idempotent via the unique index) ---------- */
  async function award(user, reason, amount, refId, day) {
    if (!user || amount == null) return;
    try {
      await api('POST', 'zefox_xp_events?on_conflict=user_id,reason,ref_id', user,
        { user_id: user.uid, amount: Math.round(amount), reason, ref_id: refId == null ? null : String(refId).slice(0, 80), day: day || todayISO() },
        'resolution=ignore-duplicates,return=minimal');
    } catch (e) { /* never block the user's action on the ledger */ }
  }
  function totalXp(events) { return (events || []).reduce((n, e) => n + (Number(e.amount) || 0), 0); }
  function xpByDay(events, days) {
    const map = {};
    (events || []).forEach((e) => { const d = String(e.day || (e.created_at || '').slice(0, 10)); map[d] = (map[d] || 0) + (Number(e.amount) || 0); });
    return days.map((d) => map[d.day] || 0);
  }

  /* mission snapshot for today */
  function todayCounts(data) {
    const today = todayISO();
    const doneToday = data.quests.filter((q) => q.status === 'done' && String(q.completed_at || '').slice(0, 10) === today);
    return {
      checkin: data.checkins.some((c) => c.checkin_date === today),
      top3Done: data.quests.filter((q) => q.is_top3 && (q.top3_date === today) && q.status === 'done').length,
      focusSessions: data.focus.filter((f) => String(f.started_at || '').slice(0, 10) === today && f.completed).length,
      habitTicks: data.hlogs.filter((l) => l.log_date === today).length,
      wins: data.wins.filter((w) => String(w.created_at || '').slice(0, 10) === today).length,
      questsDone: doneToday.length,
    };
  }
  async function settleMissions(user, data) {
    const m = CORE.missionsFor(todayCounts(data));
    if (CORE.missionsAllDone(m)) await award(user, 'missions', CORE.BONUS_XP, todayISO());
  }

  /* simple bar chart (7 or 14 days) */
  function bars(el, days, values, opts) {
    if (!el) return;
    const max = Math.max(1, ...values);
    el.innerHTML = days.map((d, i) => {
      const v = values[i] || 0;
      const pct = Math.round((v / max) * 100);
      return `<div class="q-bar-col" title="${esc(d.day)} — ${v}${(opts && opts.unit) || ''}">
        <span class="q-bar-val">${v ? v : ''}</span>
        <span class="q-bar-track"><i class="${v ? '' : 'zero'}" style="height:${v ? Math.max(8, pct) : 2}%"></i></span>
        <span class="q-bar-lab">${esc(d.label)}</span>
      </div>`;
    }).join('');
  }

  /* ====================================================================== */
  /* QUEST HOME (quest.html)                                                */
  /* ====================================================================== */
  function questHome(user) {
    const root = $('#q-hero'); if (!root) return;
    let data = null;
    let brainKind = 'note';
    let checkin = { energy: 0, sleep: 0, mood: 0 };
    let checkinAwardTried = false;
    let visionImageUrls = [];

    const levelsWords = { energy: ['Drained', 'Low', 'Okay', 'Good', 'Charged'], sleep: ['Rough', 'Light', 'Okay', 'Good', 'Deep'], mood: ['Rough', 'Meh', 'Okay', 'Good', 'Great'] };

    const renderHero = () => {
      const xp = totalXp(data.xp);
      const li = CORE.levelInfo(xp);
      const days = CORE.lastNDays(7, todayISO());
      const streak = CORE.streakFromDays(data.xp.map((e) => e.day), todayISO());
      const c = todayCounts(data);
      $('#q-level-num').textContent = li.level;
      $('#q-level-title').textContent = li.title;
      $('#q-streak').textContent = streak;
      $('#q-coins').textContent = CORE.coinsFor(xp);
      $('#q-today-n').textContent = c.questsDone;
      const fill = $('#q-xp-fill'); if (fill) fill.style.width = li.pct + '%';
      const bar = $('#q-xp-bar'); if (bar) bar.setAttribute('aria-valuenow', String(li.pct));
      $('#q-xp-line').textContent = li.into + ' / ' + li.span + ' XP · ' + li.toNext + ' XP to level ' + (li.level + 1);
      return { xp, li, days, c };
    };

    const renderMissions = (c) => {
      const list = CORE.missionsFor(c);
      const done = list.filter((m) => m.done).length;
      const ul = $('#q-missions'); if (!ul) return;
      $('#q-missions-count').textContent = done + ' / ' + list.length;
      ul.innerHTML = list.map((m) => `<li class="q-mission ${m.done ? 'on' : ''}">
        <span class="q-mission-check" aria-hidden="true">${m.done ? '✓' : ''}</span>
        <span class="q-mission-body"><b>${esc(m.label)}</b><small>${esc(m.hint)}</small></span>
      </li>`).join('');
    };

    const renderCheckin = () => {
      const today = todayISO();
      const row = data.checkins.find((c) => c.checkin_date === today) || null;
      checkin = row ? { energy: row.energy || 0, sleep: row.sleep || 0, mood: row.mood || 0 } : { energy: 0, sleep: 0, mood: 0 };
      ['energy', 'sleep', 'mood'].forEach((k) => {
        const v = checkin[k] || 0;
        $$('.q-scale[data-scale="' + k + '"] .q-scale-btn').forEach((b) => {
          const on = Number(b.dataset.val) === v;
          b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on));
        });
        const w = $('#q-' + k + '-word'); if (w) w.textContent = v ? levelsWords[k][v - 1] : '—';
      });
      const st = $('#q-checkin-state');
      if (st) st.textContent = row ? 'Saved today · +10 XP' : 'Not done yet';
      const btn = $('#q-checkin-save'); if (btn) btn.textContent = row ? 'Update check-in' : 'Save check-in (+10 XP)';
      if (row && !checkinAwardTried && !data.xp.some((e) => e.reason === 'checkin' && e.ref_id === today)) {
        checkinAwardTried = true;
        award(user, 'checkin', 10, today).then(() => refresh());
      }
    };

    const renderTop3 = () => {
      const today = todayISO();
      const top = data.quests.filter((q) => q.is_top3 && q.top3_date === today && q.status !== 'done')
        .concat(data.quests.filter((q) => q.is_top3 && q.top3_date === today && q.status === 'done'));
      const ul = $('#q-top3'); const empty = $('#q-top3-empty');
      if (empty) empty.hidden = top.length > 0;
      if (ul) ul.innerHTML = top.map((q) => {
        const done = q.status === 'done';
        return `<li class="q-top3 ${done ? 'done' : ''}" data-id="${q.id}">
          <button type="button" class="q-check ${done ? 'on' : ''}" data-done="${q.id}" aria-pressed="${done}" aria-label="${done ? 'Reopen' : 'Mark done'} ${esc(q.title)}">${done ? '✓' : ''}</button>
          <div class="q-top3-body">
            <b class="q-title">${esc(q.title)}</b>
            ${q.first_step ? `<small class="q-step">First step: ${esc(q.first_step)}</small>` : ''}
            <div class="q-tags">
              <span class="q-tag e-${esc(q.energy)}">${esc(q.energy)} energy</span>
              ${q.plan_time ? `<span class="q-tag">${esc(fmt12(q.plan_time))}</span>` : ''}
              <span class="q-tag">${esc(q.minutes)} min</span>
              ${q.due_date ? `<span class="q-tag ${q.due_date < today && !done ? 'late' : ''}">${esc(CORE.dueLabel(q.due_date, today))}</span>` : ''}
              ${q.status === 'doing' ? '<span class="q-tag doing">In progress</span>' : ''}
              <span class="q-tag xp">+${esc(q.xp)} XP</span>
            </div>
          </div>
          <div class="q-row-actions">
            <button type="button" class="task-del" data-del-top3="${q.id}" aria-label="Remove from Top 3">×</button>
          </div>
        </li>`;
      }).join('');
    };

    const renderBrain = () => {
      const ul = $('#q-brain-list'); const empty = $('#q-brain-empty');
      const rows = data.brain.slice(0, 24);
      if (empty) empty.hidden = rows.length > 0;
      if (ul) ul.innerHTML = rows.map((b) => `<li class="q-pill kind-${esc(b.kind)}">
        ${b.kind !== 'note' ? `<span class="q-kind">${esc(b.kind)}</span>` : ''}<span>${esc(b.body)}</span>
        <button type="button" class="task-del" data-del-brain="${b.id}" aria-label="Delete note">×</button></li>`).join('');
      const c = $('#q-brain-count'); if (c) c.textContent = data.brain.length ? data.brain.length + ' saved' : '';
    };

    const renderWins = () => {
      const ul = $('#q-wins-list'); const q = $('#q-win-quote');
      const row = data.wins[0];
      if (q) q.textContent = row ? '“' + row.body + '”' : 'Abhi koi win nahi — pehli jeet aaj likho.';
      if (ul) ul.innerHTML = data.wins.slice(0, 24).map((w) => `<li class="q-pill"><span>${esc(w.body)}</span><button type="button" class="task-del" data-del-win="${w.id}" aria-label="Delete win">×</button></li>`).join('');
      const c = $('#q-wins-count'); if (c) c.textContent = data.wins.length ? data.wins.length + ' wins saved' : '';
    };

    const renderPlan = () => {
      const today = todayISO(); const dow = (new Date().getDay() + 6) % 7 + 1; // 1=Mon..7=Sun
      const items = [];
      data.blocks.filter((b) => Number(b.day_of_week) === dow).forEach((b) => items.push({ time: fmtTime(b.start_time), title: b.title, meta: 'Timetable · ' + fmt12(b.start_time) + '–' + fmt12(b.end_time), tint: b.tint || 'sage' }));
      data.quests.filter((q) => q.status !== 'done' && (q.top3_date === today || (q.plan_time && (!q.due_date || q.due_date === today)))).forEach((q) => items.push({ time: fmtTime(q.plan_time) || '23:59', title: q.title, meta: 'Quest' + (q.minutes ? ' · ' + q.minutes + ' min' : ''), tint: q.energy === 'high' ? 'blush' : (q.energy === 'low' ? 'sky' : 'butter') }));
      items.sort((a, b) => String(a.time).localeCompare(String(b.time)));
      const ul = $('#q-plan-list'); const empty = $('#q-plan-empty');
      if (empty) empty.hidden = items.length > 0;
      if (ul) ul.innerHTML = items.map((it) => `<li class="q-plan-item tint-${esc(it.tint)}"><span class="q-plan-time">${esc(it.time === '23:59' ? 'Anytime' : fmt12(it.time))}</span><span class="q-plan-body"><b>${esc(it.title)}</b><small>${esc(it.meta)}</small></span></li>`).join('');
      const c = $('#q-plan-count'); if (c) c.textContent = items.length ? items.length + ' things planned' : '';
    };

    const renderWeek = (days, xp, events) => {
      const vals = xpByDay(events, days);
      const sum = vals.reduce((a, b) => a + b, 0);
      const t = $('#q-week-total'); if (t) t.textContent = sum + ' XP in 7 days';
      bars($('#q-week-bars'), days, vals, { unit: ' XP' });
    };

    const renderVision = () => {
      const v = data.vision || {};
      const year = v.year || 2027;
      const yEl = $('#q-vision-year'); if (yEl) yEl.textContent = year;
      const w = $('#q-vision-word'); if (w) w.textContent = v.word || '—';
      const l = $('#q-vision-line'); if (l) l.textContent = v.line || 'Ek line likho — yaad dilane ke liye.';
      const wi = $('#q-vision-word-in'); if (wi && document.activeElement !== wi) wi.value = v.word || '';
      const li = $('#q-vision-line-in'); if (li && document.activeElement !== li) li.value = v.line || '';
      visionImageUrls = Array.isArray(v.image_urls) ? v.image_urls.filter((u) => /^https:\/\//i.test(u)) : [];
      const ul = $('#q-vision-imgs');
      if (ul) ul.innerHTML = visionImageUrls.map((u, i) => `<li><img src="${esc(u)}" alt="Vision image ${i + 1}" loading="lazy" referrerpolicy="no-referrer"><button type="button" class="task-del" data-del-vimg="${i}" aria-label="Remove image">×</button></li>`).join('');
      const st = $('#q-vision-state'); if (st) st.textContent = (v.word || v.line) ? 'Saved' : '';
    };

    const renderReminders = () => {
      const today = todayISO();
      const rows = data.reminders.filter((r) => !r.done).slice(0, 12);
      const ul = $('#q-remind-list'); const empty = $('#q-remind-empty');
      if (empty) empty.hidden = rows.length > 0;
      const c = $('#q-remind-count'); if (c) c.textContent = rows.length ? rows.length + ' upcoming' : '';
      if (ul) ul.innerHTML = rows.map((r) => `<li class="q-remind ${r.due_date < today ? 'late' : ''}" data-id="${r.id}">
        <div class="q-remind-body">
          <b>${esc(r.title)}</b>
          <small>${esc(CORE.monthLabel(r.due_date))}${r.amount != null ? ' · ₹' + Number(r.amount).toLocaleString('en-IN') : ''}${r.recurrence && r.recurrence !== 'none' ? ' · ' + esc(r.recurrence) : ''}</small>
          <em>${esc(CORE.dueLabel(r.due_date, today))}</em>
        </div>
        <div class="q-row-actions">
          <button type="button" class="btn sm" data-done-remind="${r.id}">Done</button>
          <button type="button" class="task-del" data-del-remind="${r.id}" aria-label="Delete reminder">×</button>
        </div>
      </li>`).join('');
    };

    const renderAll = () => {
      const { xp, days, c } = renderHero();
      renderMissions(c);
      renderCheckin();
      renderTop3();
      renderBrain();
      renderWins();
      renderPlan();
      renderWeek(days, xp, data.xp);
      renderVision();
      renderReminders();
      if (data.xp.some((e) => e.reason === 'reset')) { /* Calm Captain badge is derived on Progress */ }
    };

    let loading = false;
    const refresh = async () => {
      if (loading) return; loading = true;
      try { data = await loadAll(user); renderAll(); reportLoadState(data, refresh); }
      catch (e) {
        const line = $('#q-xp-line'); if (line) line.textContent = '0 / 100 XP · Load nahi hua';
        note('#q-checkin-msg', 'Offline? Data load nahi hua — internet check karke dubara try karo.', 'err');
        if (window.ZefoxQ2) window.ZefoxQ2.showLoadError(refresh);
      }
      loading = false;
    };

    /* --- events --- */
    $$('.q-scale').forEach((sc) => sc.addEventListener('click', (e) => {
      const b = e.target.closest('.q-scale-btn'); if (!b) return;
      const key = sc.dataset.scale; checkin[key] = Number(b.dataset.val);
      $$('.q-scale-btn', sc).forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
      const w = $('#q-' + key + '-word'); if (w) w.textContent = levelsWords[key][checkin[key] - 1];
    }));

    const cForm = $('#q-checkin-form');
    if (cForm) cForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!checkin.energy && !checkin.sleep && !checkin.mood) { note('#q-checkin-msg', 'Kam se kam ek cheez choose karo (energy, sleep ya mood).', 'err'); return; }
      try {
        const today = todayISO();
        await api('POST', 'zefox_checkins?on_conflict=user_id,checkin_date', user,
          { user_id: user.uid, checkin_date: today, energy: checkin.energy || null, sleep: checkin.sleep || null, mood: checkin.mood || null, updated_at: new Date().toISOString() },
          'resolution=merge-duplicates,return=minimal');
        await award(user, 'checkin', 10, today);
        note('#q-checkin-msg', 'Check-in saved — +10 XP.', 'ok');
        await refresh(); await settleMissions(user, data); renderHero();
      } catch (err) { note('#q-checkin-msg', 'Save nahi hua — try again.', 'err'); }
    });

    const topForm = $('#q-top3-form');
    if (topForm) topForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = ($('#q-top3-title').value || '').trim();
      if (!title) { $('#q-top3-title').focus(); return; }
      const today = todayISO();
      const already = data.quests.filter((q) => q.is_top3 && q.top3_date === today && q.status !== 'done').length;
      if (already >= 3) { note('#q-top3-msg', 'Top 3 me 3 kaam already hain — pehle ek finish karo, phir naya add karo.', 'err'); return; }
      const energy = $('#q-top3-energy').value || 'medium';
      try {
        await api('POST', 'zefox_quests', user, {
          user_id: user.uid, title: title.slice(0, 120), first_step: (($('#q-top3-step').value || '').trim() || null),
          energy, plan_time: ($('#q-top3-time').value || null), minutes: Math.min(240, Math.max(5, Number($('#q-top3-min').value) || 15)),
          due_date: today, is_top3: true, top3_date: today, status: 'open', xp: CORE.xpForEnergy(energy),
        }, 'return=minimal');
        topForm.reset(); $('#q-top3-min').value = '15'; $('#q-top3-energy').value = 'medium';
        note('#q-top3-msg', 'Top 3 me add ho gaya.', 'ok');
        await refresh();
      } catch (err) { note('#q-top3-msg', 'Add nahi hua — try again.', 'err'); }
    });

    const topUl = $('#q-top3');
    if (topUl) topUl.addEventListener('click', async (e) => {
      const done = e.target.closest('[data-done]');
      if (done) {
        const id = done.getAttribute('data-done');
        const q = data.quests.find((x) => String(x.id) === String(id)); if (!q) return;
        const isDone = q.status === 'done';
        try {
          await api('PATCH', 'zefox_quests?id=eq.' + encodeURIComponent(id), user, { status: isDone ? 'open' : 'done', completed_at: isDone ? null : new Date().toISOString() }, 'return=minimal');
          if (!isDone) {
            await award(user, 'quest', q.xp || CORE.xpForEnergy(q.energy), id, todayISO());
            note('#q-top3-msg', 'Quest complete — +' + (q.xp || 0) + ' XP.', 'ok');
          }
          await refresh();
          if (!isDone) { await settleMissions(user, data); await refresh(); }
        } catch (err) { note('#q-top3-msg', 'Update nahi hua — try again.', 'err'); }
        return;
      }
    });

    if (topUl) topUl.addEventListener('click', async (e) => {
      const del = e.target.closest('[data-del-top3]'); if (!del) return;
      const id = del.getAttribute('data-del-top3');
      try { await api('DELETE', 'zefox_quests?id=eq.' + encodeURIComponent(id), user, undefined, 'return=minimal'); await refresh(); }
      catch (err) { note('#q-top3-msg', 'Remove nahi hua — try again.', 'err'); }
    });

    const kindBox = $('#q-brain-kind');
    if (kindBox) kindBox.addEventListener('click', (e) => {
      const b = e.target.closest('.chip-pick'); if (!b) return;
      brainKind = b.dataset.kind;
      $$('.chip-pick', kindBox).forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
    });
    const bForm = $('#q-brain-form');
    if (bForm) bForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = $('#q-brain-input'); const body = (inp.value || '').trim();
      if (!body) { inp.focus(); return; }
      try {
        await api('POST', 'zefox_braindump', user, { user_id: user.uid, body: body.slice(0, 240), kind: brainKind }, 'return=minimal');
        inp.value = ''; await refresh();
      } catch (err) { note('#q-checkin-msg', 'Note save nahi hua — try again.', 'err'); }
    });
    const brainUl = $('#q-brain-list');
    if (brainUl) brainUl.addEventListener('click', async (e) => {
      const del = e.target.closest('[data-del-brain]'); if (!del) return;
      try { await api('DELETE', 'zefox_braindump?id=eq.' + encodeURIComponent(del.getAttribute('data-del-brain')), user, undefined, 'return=minimal'); await refresh(); } catch (err) {}
    });

    const wForm = $('#q-wins-form');
    if (wForm) wForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = $('#q-win-input'); const body = (inp.value || '').trim();
      if (!body) { inp.focus(); return; }
      try {
        const day = todayISO();
        const before = data.wins.filter((w) => String(w.created_at || '').slice(0, 10) === day).length;
        await api('POST', 'zefox_wins', user, { user_id: user.uid, body: body.slice(0, 160) }, 'return=minimal');
        if (before === 0) await award(user, 'win', 5, day); // +5 XP for the first win of the day
        inp.value = ''; await refresh(); await settleMissions(user, data); await refresh();
      } catch (err) { note('#q-checkin-msg', 'Win save nahi hua — try again.', 'err'); }
    });
    const winsUl = $('#q-wins-list');
    if (winsUl) winsUl.addEventListener('click', async (e) => {
      const del = e.target.closest('[data-del-win]'); if (!del) return;
      try { await api('DELETE', 'zefox_wins?id=eq.' + encodeURIComponent(del.getAttribute('data-del-win')), user, undefined, 'return=minimal'); await refresh(); } catch (err) {}
    });

    const vForm = $('#q-vision-form');
    if (vForm) vForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api('POST', 'zefox_vision?on_conflict=user_id', user, {
          user_id: user.uid, year: 2027, word: (($('#q-vision-word-in').value || '').trim() || null).slice(0, 24),
          line: (($('#q-vision-line-in').value || '').trim() || null).slice(0, 120), image_urls: visionImageUrls, updated_at: new Date().toISOString(),
        }, 'resolution=merge-duplicates,return=minimal');
        note('#q-vision-msg', 'Vision saved.', 'ok'); await refresh();
      } catch (err) { note('#q-vision-msg', 'Save nahi hua — try again.', 'err'); }
    });
    const vImgForm = $('#q-vision-img-form');
    if (vImgForm) vImgForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = $('#q-vision-img-in'); const url = (inp.value || '').trim();
      if (!/^https:\/\/[^\s]+$/i.test(url) || url.length > 500) { note('#q-vision-msg', 'Sirf https:// image link chalega.', 'err'); return; }
      if (visionImageUrls.length >= 6) { note('#q-vision-msg', '6 images tak — ek remove karo pehle.', 'err'); return; }
      visionImageUrls = visionImageUrls.concat(url);
      try {
        await api('POST', 'zefox_vision?on_conflict=user_id', user, { user_id: user.uid, year: 2027, word: (($('#q-vision-word-in').value || '').trim() || null), line: (($('#q-vision-line-in').value || '').trim() || null), image_urls: visionImageUrls, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal');
        inp.value = ''; note('#q-vision-msg', 'Image link add ho gaya.', 'ok'); await refresh();
      } catch (err) { note('#q-vision-msg', 'Image add nahi hua — try again.', 'err'); }
    });
    const vImgs = $('#q-vision-imgs');
    if (vImgs) vImgs.addEventListener('click', async (e) => {
      const del = e.target.closest('[data-del-vimg]'); if (!del) return;
      visionImageUrls = visionImageUrls.filter((_, i) => i !== Number(del.getAttribute('data-del-vimg')));
      try { await api('POST', 'zefox_vision?on_conflict=user_id', user, { user_id: user.uid, year: 2027, word: (($('#q-vision-word-in').value || '').trim() || null), line: (($('#q-vision-line-in').value || '').trim() || null), image_urls: visionImageUrls, updated_at: new Date().toISOString() }, 'resolution=merge-duplicates,return=minimal'); await refresh(); } catch (err) {}
    });

    const rForm = $('#q-remind-form');
    if (rForm) rForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = ($('#q-remind-title').value || '').trim();
      const due = $('#q-remind-date').value;
      if (!title || !due) { note('#q-remind-msg', 'Naam aur date dono chahiye.', 'err'); return; }
      const amount = $('#q-remind-amount').value;
      try {
        await api('POST', 'zefox_reminders', user, {
          user_id: user.uid, title: title.slice(0, 80), kind: $('#q-remind-kind').value, due_date: due,
          amount: amount === '' ? null : Math.max(0, Number(amount) || 0), recurrence: $('#q-remind-rec').value,
        }, 'return=minimal');
        rForm.reset(); note('#q-remind-msg', 'Reminder add ho gaya.', 'ok'); await refresh();
      } catch (err) { note('#q-remind-msg', 'Add nahi hua — try again.', 'err'); }
    });
    const rUl = $('#q-remind-list');
    if (rUl) rUl.addEventListener('click', async (e) => {
      const done = e.target.closest('[data-done-remind]');
      if (done) {
        const id = done.getAttribute('data-done-remind');
        const r = data.reminders.find((x) => String(x.id) === String(id)); if (!r) return;
        try {
          await api('PATCH', 'zefox_reminders?id=eq.' + encodeURIComponent(id), user, { done: true }, 'return=minimal');
          if (r.recurrence && r.recurrence !== 'none') {
            let next = r.due_date;
            if (r.recurrence === 'weekly') next = addDays(r.due_date, 7);
            else if (r.recurrence === 'monthly') { const p = r.due_date.split('-').map(Number); const d = new Date(Date.UTC(p[0], p[1], Math.min(p[2], 28))); next = d.toISOString().slice(0, 10); }
            else if (r.recurrence === 'yearly') { const p = r.due_date.split('-').map(Number); next = (p[0] + 1) + '-' + pad(p[1]) + '-' + pad(p[2]); }
            await api('POST', 'zefox_reminders', user, { user_id: user.uid, title: r.title, kind: r.kind, due_date: next, amount: r.amount, recurrence: r.recurrence }, 'return=minimal');
          }
          await refresh();
        } catch (err) { note('#q-remind-msg', 'Update nahi hua — try again.', 'err'); }
        return;
      }
      const del = e.target.closest('[data-del-remind]');
      if (del) {
        try { await api('DELETE', 'zefox_reminders?id=eq.' + encodeURIComponent(del.getAttribute('data-del-remind')), user, undefined, 'return=minimal'); await refresh(); } catch (err) {}
      }
    });

    /* Emergency reset — a short breathing pause + start fresh with one tiny step */
    const resetBtn = $('#q-reset');
    if (resetBtn) resetBtn.addEventListener('click', () => {
      if ($('#q-reset-sheet')) return;
      const wrap = document.createElement('div');
      wrap.id = 'q-reset-sheet'; wrap.className = 'bf-sheet';
      wrap.innerHTML = `<div class="bf-sheet-in" role="dialog" aria-modal="true" aria-labelledby="qr-title">
        <button type="button" class="bf-x" id="qr-x" aria-label="Close">×</button>
        <span class="sticker-burst" style="margin-bottom:8px">pause</span>
        <h3 id="qr-title">Calm pause</h3>
        <p class="muted" style="font-size:.86rem;margin:4px 0 10px">Sab kuch ruk jaye 30 second ke liye. Breathe in 4, hold 4, out 6 — phir ek chhota kaam choose karo. Baaki sab baad me.</p>
        <ol class="q-breath" aria-label="Breathing steps"><li>Breathe in … 4</li><li>Hold … 4</li><li>Breathe out … 6</li></ol>
        <p class="muted" id="qr-count" style="font-size:.82rem">Ready when you are.</p>
        <div class="onb-actions" style="margin-top:12px">
          <button type="button" class="auth2-submit" id="qr-breathe">Start 30-second pause</button>
          <button type="button" class="btn" id="qr-close">Done</button>
        </div>
        <p class="q-tiny">Yeh sirf ek pause hai — koi data delete nahi hota. Badge: Calm Captain.</p>
      </div>`;
      document.body.appendChild(wrap);
      const close = () => wrap.remove();
      wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.id === 'qr-x' || e.target.id === 'qr-close') close(); });
      const btn = $('#qr-breathe'); const cnt = $('#qr-count');
      btn.addEventListener('click', async () => {
        btn.disabled = true; let left = 30;
        cnt.textContent = '30 seconds …';
        await award(user, 'reset', 0, String(Date.now()));
        const t = setInterval(() => { left--; cnt.textContent = left > 0 ? left + ' seconds — keep breathing' : 'Done — ab ek chhota step choose karo.'; if (left <= 0) { clearInterval(t); btn.disabled = false; } }, 1000);
      });
    });

    refresh();
  }

  /* ====================================================================== */
  /* QUESTS PAGE (quests.html)                                              */
  /* ====================================================================== */
  function questsPage(user) {
    const root = $('#qs-form'); if (!root) return;
    let data = null; let filter = 'open';

    const renderTimeline = () => {
      const today = todayISO();
      const items = data.quests.filter((q) => q.status !== 'done' && (q.plan_time || q.top3_date === today));
      const box = $('#qs-timeline'); const empty = $('#qs-tl-empty');
      const START = 6, END = 24, H = END - START;
      if (empty) empty.hidden = items.length > 0;
      const mins = items.reduce((n, q) => n + (Number(q.minutes) || 0), 0);
      const c = $('#qs-tl-count'); if (c) c.textContent = items.length ? items.length + ' scheduled · ' + CORE.fmtMinutes(mins) + ' planned' : '';
      if (!box) return;
      const totalH = H * 36;
      let html = '<div class="q-tl-axis" aria-hidden="true">';
      for (let h = START; h <= END; h += 3) html += `<span style="top:${((h - START) / H) * totalH}px">${h === 24 ? '00' : pad(h)}:00</span>`;
      html += '</div><div class="q-tl-track" style="height:' + totalH + 'px">';
      items.forEach((q) => {
        const [hh, mm] = (fmtTime(q.plan_time) || '23:00').split(':').map(Number);
        const fromStart = Math.max(0, (hh - START) * 60 + (mm || 0));
        const top = Math.min(totalH - 22, (fromStart / (H * 60)) * totalH);
        const dur = Math.max(20, ((Number(q.minutes) || 15) / (H * 60)) * totalH);
        html += `<button type="button" class="q-tl-bar e-${esc(q.energy)}" data-tl-done="${q.id}" style="top:${top}px;height:${Math.min(dur, totalH - top)}px" title="${esc(q.title)} — tap to complete">
          <span>${esc(q.title)}</span><small>${esc(fmt12(q.plan_time) || '')}${q.minutes ? ' · ' + q.minutes + 'm' : ''}</small></button>`;
      });
      html += '</div>';
      box.innerHTML = html;
    };

    const renderEnergy = () => {
      const open = data.quests.filter((q) => q.status !== 'done');
      const box = $('#qs-energy-split'); const c = $('#qs-open-count');
      if (c) c.textContent = open.length + ' open';
      if (box) box.innerHTML = ['low', 'medium', 'high'].map((e) => {
        const n = open.filter((q) => q.energy === e).length;
        return `<div class="q-energy-cell e-${e}"><b>${n}</b><span>${e[0].toUpperCase() + e.slice(1)}</span></div>`;
      }).join('');
    };

    const renderList = () => {
      const today = todayISO();
      let rows = data.quests.slice();
      if (filter === 'open') rows = rows.filter((q) => q.status !== 'done');
      else if (filter === 'today') rows = rows.filter((q) => q.due_date === today || q.top3_date === today);
      else if (filter === 'overdue') rows = rows.filter((q) => q.status !== 'done' && q.due_date && q.due_date < today);
      else if (filter === 'done') rows = rows.filter((q) => q.status === 'done');
      rows.sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')));
      const ul = $('#qs-list'); const empty = $('#qs-empty');
      if (empty) empty.hidden = rows.length > 0;
      const c = $('#qs-list-count'); if (c) c.textContent = rows.length ? rows.length + ' quests' : '';
      if (ul) ul.innerHTML = rows.map((q) => {
        const done = q.status === 'done';
        const late = !done && q.due_date && q.due_date < today;
        return `<li class="q-quest ${done ? 'done' : ''}" data-id="${q.id}">
          <button type="button" class="q-check ${done ? 'on' : ''}" data-q-done="${q.id}" aria-pressed="${done}" aria-label="${done ? 'Reopen' : 'Complete'} ${esc(q.title)}">${done ? '✓' : ''}</button>
          <div class="q-quest-body">
            <b class="q-title">${esc(q.title)}</b>
            ${q.first_step ? `<small class="q-step">First step: ${esc(q.first_step)}</small>` : ''}
            <div class="q-tags">
              <span class="q-tag e-${esc(q.energy)}">${esc(q.energy)} energy</span>
              ${q.plan_time ? `<span class="q-tag">${esc(fmt12(q.plan_time))}</span>` : ''}
              <span class="q-tag">${esc(q.minutes)} min</span>
              ${q.due_date ? `<span class="q-tag ${late ? 'late' : ''}">${esc(CORE.monthLabel(q.due_date))}${late ? ' · overdue' : ''}</span>` : ''}
              ${q.status === 'doing' ? '<span class="q-tag doing">In progress</span>' : ''}
              <span class="q-tag xp">+${esc(q.xp)} XP</span>
            </div>
          </div>
          <div class="q-row-actions">
            ${!done ? `<button type="button" class="btn sm" data-q-top3="${q.id}">${q.is_top3 && q.top3_date === today ? 'Top 3 ✓' : 'Top 3'}</button>` : ''}
            <button type="button" class="task-del" data-q-del="${q.id}" aria-label="Delete quest">×</button>
          </div>
        </li>`;
      }).join('');
    };

    const renderAll = () => { renderTimeline(); renderEnergy(); renderList(); };

    const refresh = async () => {
      try { data = await loadAll(user); renderAll(); } catch (e) { note('#qs-msg', 'Load nahi hua — internet check karo.', 'err'); }
    };

    $$('#qs-filter .chip-pick').forEach((b) => b.addEventListener('click', () => {
      filter = b.dataset.filter; $$('#qs-filter .chip-pick').forEach((x) => x.classList.toggle('on', x === b)); renderList();
    }));

    root.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = ($('#qs-title').value || '').trim();
      if (!title) { $('#qs-title').focus(); return; }
      const energy = $('#qs-energy').value || 'medium';
      const top3 = $('#qs-top3').checked;
      const today = todayISO();
      if (top3 && data.quests.filter((q) => q.is_top3 && q.top3_date === today && q.status !== 'done').length >= 3) {
        note('#qs-msg', 'Top 3 me 3 kaam already hain — pehle ek finish karo.', 'err'); return;
      }
      try {
        await api('POST', 'zefox_quests', user, {
          user_id: user.uid, title: title.slice(0, 120), first_step: (($('#qs-step').value || '').trim() || null), energy,
          plan_time: ($('#qs-time').value || null), minutes: Math.min(240, Math.max(5, Number($('#qs-min').value) || 15)),
          due_date: ($('#qs-due').value || null), is_top3: top3, top3_date: top3 ? today : null, status: 'open', xp: CORE.xpForEnergy(energy),
        }, 'return=minimal');
        root.reset(); $('#qs-min').value = '15'; $('#qs-energy').value = 'medium';
        note('#qs-msg', 'Quest add ho gaya.', 'ok'); await refresh();
      } catch (err) { note('#qs-msg', 'Add nahi hua — try again.', 'err'); }
    });

    const tl = $('#qs-timeline');
    if (tl) tl.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-tl-done]'); if (!b) return;
      const id = b.getAttribute('data-tl-done');
      const q = data.quests.find((x) => String(x.id) === String(id)); if (!q) return;
      try {
        await api('PATCH', 'zefox_quests?id=eq.' + encodeURIComponent(id), user, { status: 'done', completed_at: new Date().toISOString() }, 'return=minimal');
        await award(user, 'quest', q.xp || CORE.xpForEnergy(q.energy), id, todayISO());
        note('#qs-msg', 'Quest complete — +' + (q.xp || 0) + ' XP.', 'ok');
        await refresh(); await settleMissions(user, data); await refresh();
      } catch (err) { note('#qs-msg', 'Update nahi hua — try again.', 'err'); }
    });

    const list = $('#qs-list');
    if (list) list.addEventListener('click', async (e) => {
      const doneBtn = e.target.closest('[data-q-done]');
      if (doneBtn) {
        const id = doneBtn.getAttribute('data-q-done');
        const q = data.quests.find((x) => String(x.id) === String(id)); if (!q) return;
        const isDone = q.status === 'done';
        try {
          await api('PATCH', 'zefox_quests?id=eq.' + encodeURIComponent(id), user, { status: isDone ? 'open' : 'done', completed_at: isDone ? null : new Date().toISOString() }, 'return=minimal');
          if (!isDone) { await award(user, 'quest', q.xp || CORE.xpForEnergy(q.energy), id, todayISO()); note('#qs-msg', 'Quest complete — +' + (q.xp || 0) + ' XP.', 'ok'); }
          await refresh(); if (!isDone) { await settleMissions(user, data); await refresh(); }
        } catch (err) { note('#qs-msg', 'Update nahi hua — try again.', 'err'); }
        return;
      }
      const top3 = e.target.closest('[data-q-top3]');
      if (top3) {
        const today = todayISO();
        const id = top3.getAttribute('data-q-top3');
        const q = data.quests.find((x) => String(x.id) === String(id)); if (!q) return;
        const already = data.quests.filter((x) => x.is_top3 && x.top3_date === today && x.status !== 'done' && String(x.id) !== String(id)).length;
        if (already >= 3) { note('#qs-msg', 'Top 3 me 3 kaam already hain — pehle ek finish karo.', 'err'); return; }
        try {
          await api('PATCH', 'zefox_quests?id=eq.' + encodeURIComponent(id), user, { is_top3: true, top3_date: today, due_date: today }, 'return=minimal');
          await refresh();
        } catch (err) { note('#qs-msg', 'Top 3 me add nahi hua — try again.', 'err'); }
        return;
      }
      const del = e.target.closest('[data-q-del]');
      if (del) {
        try { await api('DELETE', 'zefox_quests?id=eq.' + encodeURIComponent(del.getAttribute('data-q-del')), user, undefined, 'return=minimal'); await refresh(); }
        catch (err) { note('#qs-msg', 'Delete nahi hua — try again.', 'err'); }
      }
    });

    refresh();
  }

  /* ====================================================================== */
  /* FOCUS PAGE (focus.html)                                                */
  /* ====================================================================== */
  function focusPage(user) {
    const ring = $('#fc-ring-fg'); if (!ring) return;
    const R = 96, C = 2 * Math.PI * R;
    ring.style.strokeDasharray = String(C);
    let data = null;
    let preset = 25, running = false, paused = false, endAt = 0, totalMs = 25 * 60000, tick = null, startedAt = 0, questId = '';
    const timeEl = $('#fc-time'), stateEl = $('#fc-state'), lineEl = $('#fc-quest-line');
    const startBtn = $('#fc-start'), pauseBtn = $('#fc-pause'), stopBtn = $('#fc-stop');

    const fmt = (ms) => { const sec = Math.max(0, Math.ceil(ms / 1000)); return pad(Math.floor(sec / 60)) + ':' + pad(sec % 60); };
    const paint = () => {
      const ms = running ? Math.max(0, endAt - Date.now()) : totalMs;
      if (timeEl) timeEl.textContent = fmt(ms);
      ring.style.strokeDashoffset = String(C * (1 - Math.max(0, Math.min(1, ms / totalMs))));
    };
    const questLine = () => {
      if (!lineEl) return;
      const q = (data && data.quests || []).find((x) => String(x.id) === String(questId));
      lineEl.textContent = q ? ('Focusing on ' + q.title + (q.first_step ? ' — ' + q.first_step : '')) : 'No quest selected — just focus.';
    };
    const fillQuests = () => {
      const sel = $('#fc-quest'); if (!sel) return;
      const open = (data && data.quests || []).filter((q) => q.status !== 'done');
      const cur = sel.value;
      sel.innerHTML = '<option value="">No quest — just focus</option>' + open.map((q) => `<option value="${q.id}">${esc(q.title)}</option>`).join('');
      if (cur && open.some((q) => String(q.id) === cur)) sel.value = cur;
      questId = sel.value;
      questLine();
    };
    const renderPark = () => {
      const ul = $('#fc-park-list'); const empty = $('#fc-park-empty');
      const rows = (data && data.park || []).filter((p) => !p.done);
      if (empty) empty.hidden = rows.length > 0;
      const c = $('#fc-park-count'); if (c) c.textContent = rows.length ? rows.length + ' parked' : '';
      if (ul) ul.innerHTML = rows.map((p) => `<li class="q-pill"><span>${esc(p.body)}</span><span class="q-row-actions"><button type="button" class="btn sm" data-park-done="${p.id}">Done</button><button type="button" class="task-del" data-park-del="${p.id}" aria-label="Delete parked item">×</button></span></li>`).join('');
    };
    const renderWeek = () => {
      const days = CORE.lastNDays(7, todayISO());
      const map = {};
      (data && data.focus || []).forEach((f) => { const d = String(f.started_at || '').slice(0, 10); map[d] = (map[d] || 0) + (Number(f.minutes) || 0); });
      const vals = days.map((d) => map[d.day] || 0);
      const sum = vals.reduce((a, b) => a + b, 0);
      const sessions = (data && data.focus || []).filter((f) => String(f.started_at || '').slice(0, 10) >= days[0].day).length;
      const t = $('#fc-week-total'); if (t) t.textContent = sum + ' min this week · ' + sessions + ' session' + (sessions === 1 ? '' : 's');
      bars($('#fc-week-bars'), days, vals, { unit: ' min' });
    };
    const refresh = async () => {
      try { data = await loadAll(user); fillQuests(); renderPark(); renderWeek(); } catch (e) { note('#fc-msg', 'Load nahi hua — internet check karo.', 'err'); }
    };

    const stopTick = () => { if (tick) { clearInterval(tick); tick = null; } };
    const resetTimer = (mins) => {
      stopTick(); running = false; paused = false; preset = mins || preset; totalMs = preset * 60000; endAt = 0;
      if (startBtn) startBtn.hidden = false; if (pauseBtn) { pauseBtn.hidden = true; pauseBtn.textContent = 'Pause'; } if (stopBtn) stopBtn.hidden = true;
      if (stateEl) stateEl.textContent = 'Ready to focus';
      paint();
    };
    const finish = async (completed) => {
      stopTick();
      const spent = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
      const qid = questId;
      running = false; paused = false; endAt = 0;
      if (startBtn) startBtn.hidden = false; if (pauseBtn) pauseBtn.hidden = true; if (stopBtn) stopBtn.hidden = true;
      if (stateEl) stateEl.textContent = completed ? 'Session complete' : 'Stopped';
      totalMs = preset * 60000; paint();
      const minutes = completed ? preset : Math.min(preset, spent);
      try {
        await api('POST', 'zefox_focus_sessions', user, {
          user_id: user.uid, quest_id: qid ? Number(qid) : null, label: null, minutes,
          completed: !!completed, started_at: new Date(startedAt).toISOString(), ended_at: new Date().toISOString(),
        }, 'return=minimal');
        await award(user, 'focus', minutes, new Date(startedAt).toISOString(), todayISO());
        note('#fc-msg', (completed ? 'Session complete — ' : 'Session saved — ') + minutes + ' min, +' + minutes + ' XP.', completed ? 'ok' : '');
        if (qid && completed) {
          try { await api('PATCH', 'zefox_quests?id=eq.' + encodeURIComponent(qid) + '&status=eq.open', user, { status: 'doing' }, 'return=minimal'); } catch (e) {}
        }
        await refresh(); await settleMissions(user, data); await refresh();
      } catch (err) { note('#fc-msg', 'Session save nahi hua — internet check karo.', 'err'); }
    };

    $$('#fc-presets button').forEach((b) => b.addEventListener('click', () => {
      if (running) return;
      $$('#fc-presets button').forEach((x) => x.classList.toggle('on', x === b));
      resetTimer(Number(b.dataset.min) || 25);
    }));
    const sel = $('#fc-quest'); if (sel) sel.addEventListener('change', () => { questId = sel.value; questLine(); });
    if (startBtn) startBtn.addEventListener('click', () => {
      running = true; paused = false; startedAt = Date.now(); endAt = Date.now() + totalMs;
      if (startBtn) startBtn.hidden = true; if (pauseBtn) pauseBtn.hidden = false; if (stopBtn) stopBtn.hidden = false;
      if (stateEl) stateEl.textContent = 'Focusing…';
      paint();
      stopTick();
      tick = setInterval(() => {
        if (paused) return;
        const left = Math.max(0, endAt - Date.now());
        paint();
        if (left <= 0) finish(true);
      }, 250);
    });
    if (pauseBtn) pauseBtn.addEventListener('click', () => {
      if (!running) return;
      paused = !paused;
      if (paused) { totalMs = Math.max(0, endAt - Date.now()); pauseBtn.textContent = 'Resume'; if (stateEl) stateEl.textContent = 'Paused'; }
      else { endAt = Date.now() + totalMs; pauseBtn.textContent = 'Pause'; if (stateEl) stateEl.textContent = 'Focusing…'; }
      paint();
    });
    if (stopBtn) stopBtn.addEventListener('click', () => { if (running) finish(false); });

    const parkForm = $('#fc-park-form');
    if (parkForm) parkForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = $('#fc-park-input'); const body = (inp.value || '').trim();
      if (!body) { inp.focus(); return; }
      try { await api('POST', 'zefox_focus_distractions', user, { user_id: user.uid, body: body.slice(0, 160) }, 'return=minimal'); inp.value = ''; await refresh(); }
      catch (err) { note('#fc-msg', 'Park nahi hua — try again.', 'err'); }
    });
    const parkUl = $('#fc-park-list');
    if (parkUl) parkUl.addEventListener('click', async (e) => {
      const done = e.target.closest('[data-park-done]');
      if (done) { try { await api('PATCH', 'zefox_focus_distractions?id=eq.' + encodeURIComponent(done.getAttribute('data-park-done')), user, { done: true }, 'return=minimal'); await refresh(); } catch (err) {} return; }
      const del = e.target.closest('[data-park-del]');
      if (del) { try { await api('DELETE', 'zefox_focus_distractions?id=eq.' + encodeURIComponent(del.getAttribute('data-park-del')), user, undefined, 'return=minimal'); await refresh(); } catch (err) {} }
    });

    resetTimer(25);
    refresh();
  }

  /* ====================================================================== */
  /* PROGRESS PAGE (progress.html)                                          */
  /* ====================================================================== */
  function progressPage(user) {
    if (!$('#pg-cards')) return;
    const refresh = async () => {
      let data;
      try { data = await loadAll(user); reportLoadState(data, refresh); }
      catch (e) { if (window.ZefoxQ2) window.ZefoxQ2.showLoadError(refresh); return; }
      const today = todayISO();
      const xp = totalXp(data.xp);
      const li = CORE.levelInfo(xp);
      const days14 = CORE.lastNDays(14, today);
      const streak = CORE.streakFromDays(data.xp.map((e) => e.day), today);
      const questsDone = data.quests.filter((q) => q.status === 'done');
      const focusMin = data.focus.reduce((n, f) => n + (Number(f.minutes) || 0), 0);
      const hw = CORE.habitsWeek(data.habits.length, data.hlogs, today);

      $('#pg-level').textContent = li.level;
      $('#pg-level-title').textContent = li.title;
      $('#pg-xp').textContent = xp.toLocaleString('en-IN');
      $('#pg-xp-sub').textContent = 'level ' + li.level + ' · ' + li.toNext + ' to next';
      $('#pg-quests').textContent = questsDone.length;
      $('#pg-quests-sub').textContent = data.quests.filter((q) => q.status !== 'done').length + ' open';
      $('#pg-focus').textContent = CORE.fmtMinutes(focusMin);
      $('#pg-focus-sub').textContent = data.focus.length + ' sessions';
      $('#pg-habits').textContent = hw.pct + '%';
      $('#pg-habits-sub').textContent = hw.ticks + ' of ' + (data.habits.length * 7) + ' ticks';
      $('#pg-streak').textContent = streak;
      $('#pg-streak-sub').textContent = streak >= 7 ? 'week warrior' : (streak >= 3 ? 'on fire' : 'keep going');

      bars($('#pg-xp-bars'), days14, xpByDay(data.xp, days14), { unit: ' XP' });
      const qMap = {};
      questsDone.forEach((q) => { const d = String(q.completed_at || '').slice(0, 10); if (d) qMap[d] = (qMap[d] || 0) + 1; });
      bars($('#pg-quest-bars'), days14, days14.map((d) => qMap[d.day] || 0), { unit: ' quests' });

      $('#pg-habits-count').textContent = hw.ticks + ' of ' + (data.habits.length * 7);
      const fill = $('#pg-habits-fill'); if (fill) fill.style.width = hw.pct + '%';
      $('#pg-habits-line').textContent = data.habits.length ? hw.pct + '% — ' + hw.ticks + ' of ' + (data.habits.length * 7) + ' ticks this week.' : 'No habits yet — add one on the Habits page.';

      const byEnergy = ['low', 'medium', 'high'].map((e) => ({ key: e, n: questsDone.filter((q) => q.energy === e).length }));
      const maxE = Math.max(1, ...byEnergy.map((x) => x.n));
      $('#pg-energy-count').textContent = questsDone.length + ' quests';
      $('#pg-energy-bars').innerHTML = byEnergy.map((x) => `<li class="q-hbar"><span class="q-hbar-lab">${x.key[0].toUpperCase() + x.key.slice(1)}</span><span class="q-hbar-track"><i class="e-${x.key}" style="width:${Math.round((x.n / maxE) * 100)}%"></i></span><b>${x.n}</b></li>`).join('');

      const moodWords = ['Rough', 'Meh', 'Okay', 'Good', 'Great'];
      const moods = [1, 2, 3, 4, 5].map((v) => ({ v, n: data.checkins.filter((c) => c.mood === v).length }));
      const maxM = Math.max(1, ...moods.map((x) => x.n));
      $('#pg-mood-count').textContent = data.checkins.length + ' check-ins';
      $('#pg-mood-bars').innerHTML = moods.map((x) => `<li class="q-hbar"><span class="q-hbar-lab">${moodWords[x.v - 1]}</span><span class="q-hbar-track"><i class="m${x.v}" style="width:${Math.round((x.n / maxM) * 100)}%"></i></span><b>${x.n}</b></li>`).join('');

      const stats = {
        questsDone: questsDone.length, streak, focusMinutes: focusMin, habitTicks: data.hlogs.length,
        brainDumps: data.brain.length, wins: data.wins.length, usedReset: data.xp.some((e) => e.reason === 'reset'),
        checkins: data.checkins.length, level: li.level,
      };
      const bs = CORE.badgesFor(stats);
      const unlocked = bs.filter((b) => b.unlocked).length;
      $('#pg-badge-count').textContent = unlocked + ' of ' + bs.length + ' unlocked';
      $('#pg-badges').innerHTML = bs.map((b) => `<li class="q-badge ${b.unlocked ? 'on' : ''}">
        <span class="q-badge-mark" aria-hidden="true">${b.unlocked ? '★' : '☆'}</span>
        <span><b>${esc(b.name)}</b><small>${esc(b.desc)}</small></span>
      </li>`).join('');
    };
    refresh();
  }

  /* ====================================================================== */
  /* HABITS PAGE extras (habits.html): 14-day grid, weekly results, mood, month */
  /* ====================================================================== */
  function habitsExtras(user) {
    if (!$('#hb14-grid')) return;
    let data = null;
    let viewMonth = new Date(); viewMonth.setDate(1);

    const renderGrid = () => {
      const today = todayISO();
      const days = CORE.lastNDays(14, today);
      const set = {};
      data.hlogs.forEach((l) => { (set[String(l.habit_id)] = set[String(l.habit_id)] || {})[l.log_date] = true; });
      const box = $('#hb14-grid'); const empty = $('#hb14-empty');
      if (empty) empty.hidden = data.habits.length > 0;
      const c = $('#hb14-count'); if (c) c.textContent = data.habits.length ? days[0].day.slice(5) + ' → today' : '';
      if (!box) return;
      if (!data.habits.length) { box.innerHTML = ''; return; }
      let html = '<div class="q-h14-row q-h14-head"><span class="q-h14-name"></span>' + days.map((d) => `<span class="q-h14-day">${esc(d.label === 'Today' ? 'T' : d.label[0])}</span>`).join('') + '</div>';
      data.habits.forEach((h) => {
        html += `<div class="q-h14-row"><span class="q-h14-name">${esc(h.name)}</span>` + days.map((d) => {
          const on = !!(set[String(h.id)] && set[String(h.id)][d.day]);
          return `<button type="button" class="q-h14-cell tint-${esc(h.tint || 'butter')} ${on ? 'on' : ''} ${d.day === today ? 'today' : ''}" data-h14="${h.id}" data-date="${d.day}" aria-pressed="${on}" aria-label="${esc(h.name)} — ${esc(d.day)}: ${on ? 'done' : 'not done'}">${on ? '✓' : ''}</button>`;
        }).join('') + '</div>';
      });
      box.innerHTML = html;
    };

    const renderWeeks = () => {
      const today = todayISO();
      const thisMon = CORE.weekStartISO(today);
      const weeks = [];
      for (let i = 3; i >= 0; i--) {
        const start = addDays(thisMon, -7 * i);
        const end = addDays(start, 7);
        const ticks = data.hlogs.filter((l) => l.log_date >= start && l.log_date < end).length;
        const possible = Math.max(1, data.habits.length * 7);
        const pct = Math.min(100, Math.round((ticks / possible) * 100));
        const d = start.split('-').map(Number);
        const dt = new Date(Date.UTC(d[0], d[1] - 1, d[2]));
        weeks.push({ label: i === 0 ? 'This wk' : dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }), pct, ticks });
      }
      const el = $('#hb14-weeks'); const empty = $('#hb14-weeks-empty');
      const has = data.habits.length > 0 && data.hlogs.length > 0;
      if (empty) empty.hidden = has;
      const c = $('#hb14-weeks-count'); if (c) c.textContent = has ? weeks[3].pct + '% this week' : '';
      if (!el) return;
      el.innerHTML = weeks.map((w) => `<div class="q-bar-col" title="${esc(w.label)} — ${w.pct}%">
        <span class="q-bar-val">${w.pct}%</span>
        <span class="q-bar-track"><i class="${w.pct ? '' : 'zero'}" style="height:${w.pct ? Math.max(8, w.pct) : 2}%"></i></span>
        <span class="q-bar-lab">${esc(w.label)}</span>
      </div>`).join('');
    };

    const renderMood = () => {
      const days = CORE.lastNDays(14, todayISO());
      const box = $('#hb14-mood'); const empty = $('#hb14-mood-empty');
      const map = {};
      data.checkins.forEach((c) => { map[c.checkin_date] = c; });
      const has = data.checkins.length > 0;
      if (empty) empty.hidden = has;
      if (!box) return;
      if (!has) { box.innerHTML = ''; return; }
      const series = [['energy', '#141414'], ['sleep', '#2d5bd7'], ['mood', '#b46a12']];
      const W = 560, H = 170, padL = 26, padB = 22, padT = 10, padR = 8;
      const x = (i) => padL + (i * (W - padL - padR)) / (days.length - 1);
      const y = (v) => padT + ((5 - v) * (H - padT - padB)) / 4;
      let svg = `<svg viewBox="0 0 ${W} ${H}" class="q-line-svg" role="img" aria-label="Energy, sleep and mood over the last 14 days">`;
      [1, 3, 5].forEach((v) => { svg += `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" class="q-line-grid"/><text x="2" y="${y(v) + 4}" class="q-line-txt">${v}</text>`; });
      days.forEach((d, i) => { if (i % 2 === 0 || i === days.length - 1) svg += `<text x="${x(i)}" y="${H - 4}" text-anchor="middle" class="q-line-txt">${d.day.slice(8)}</text>`; });
      series.forEach(([key, color]) => {
        const pts = [];
        days.forEach((d, i) => { const c = map[d.day]; if (c && c[key]) pts.push([x(i), y(c[key])]); });
        if (pts.length) {
          svg += `<polyline fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}"/>`;
          pts.forEach((p) => { svg += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2" fill="${color}"/>`; });
        }
      });
      svg += '</svg>';
      box.innerHTML = svg + '<div class="q-line-legend"><span><i style="background:#141414"></i>Energy</span><span><i style="background:#2d5bd7"></i>Sleep</span><span><i style="background:#b46a12"></i>Mood</span></div>';
    };

    const renderMonth = () => {
      const today = todayISO();
      const y = viewMonth.getFullYear(), m = viewMonth.getMonth();
      const first = new Date(y, m, 1);
      const startPad = (first.getDay() + 6) % 7;
      const dim = new Date(y, m + 1, 0).getDate();
      const map = {};
      data.checkins.forEach((c) => { map[c.checkin_date] = c; });
      const title = $('#hb14-month-title'); if (title) title.textContent = viewMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) + ' in colour';
      const box = $('#hb14-month'); if (!box) return;
      let html = '';
      for (let i = 0; i < startPad; i++) html += '<span class="q-mcell pad"></span>';
      let scored = 0;
      for (let d = 1; d <= dim; d++) {
        const key = y + '-' + pad(m + 1) + '-' + pad(d);
        const c = map[key];
        const score = c ? (c.mood || c.energy || c.sleep || 0) : 0;
        if (score) scored++;
        const future = key > today;
        const label = c ? [c.energy ? 'energy ' + c.energy : '', c.sleep ? 'sleep ' + c.sleep : '', c.mood ? 'mood ' + c.mood : ''].filter(Boolean).join(', ') : 'no check-in';
        html += `<span class="q-mcell ${score ? 's' + score : ''} ${key === today ? 'today' : ''} ${future ? 'future' : ''}" title="${key} — ${esc(label)}"><span>${d}</span></span>`;
      }
      box.innerHTML = html;
      const cnt = $('#hb14-month-count'); if (cnt) cnt.textContent = scored + ' check-in day' + (scored === 1 ? '' : 's');
    };

    const renderAll = () => { renderGrid(); renderWeeks(); renderMood(); renderMonth(); };
    const refresh = async () => {
      try { data = await loadAll(user); renderAll(); } catch (e) { note('#hb14-msg', 'Load nahi hua — internet check karo.', 'err'); }
    };

    const grid = $('#hb14-grid');
    if (grid) grid.addEventListener('click', async (e) => {
      const cell = e.target.closest('[data-h14]'); if (!cell) return;
      const hid = cell.getAttribute('data-h14'); const date = cell.getAttribute('data-date');
      const on = cell.classList.contains('on');
      const today = todayISO();
      try {
        if (on) await api('DELETE', 'zefox_habit_logs?habit_id=eq.' + encodeURIComponent(hid) + '&log_date=eq.' + encodeURIComponent(date), user, undefined, 'return=minimal');
        else await api('POST', 'zefox_habit_logs', user, { user_id: user.uid, habit_id: Number(hid), log_date: date }, 'return=minimal');
        if (!on && date === today) {
          await award(user, 'habit', 5, hid + ':' + date, today);
          note('#hb14-msg', 'Habit ticked — +5 XP.', 'ok');
        }
        await refresh();
        if (!on && date === today) { await settleMissions(user, data); await refresh(); }
      } catch (err) { note('#hb14-msg', 'Save nahi hua — try again.', 'err'); }
    });

    refresh();
  }

  /* ---------- XP for habit ticks done on the Habits page Today list ---------- */
  function habitTodayXp(user) {
    const box = $('#hb-today'); if (!box) return;
    box.addEventListener('click', (e) => {
      const tick = e.target.closest('[data-tick]'); if (!tick) return;
      const hid = tick.getAttribute('data-tick');
      const today = todayISO();
      setTimeout(async () => {
        try {
          const rows = await get('zefox_habit_logs?select=habit_id&habit_id=eq.' + encodeURIComponent(hid) + '&log_date=eq.' + today + '&limit=1', user);
          if (rows && rows.length) {
            await award(user, 'habit', 5, hid + ':' + today, today);
            const all = await loadAll(user);
            await settleMissions(user, all);
          }
        } catch (err) { /* offline */ }
      }, 900);
    });
  }

  /* ====================================================================== */
  /* TODAY page mini strip                                                  */
  /* ====================================================================== */
  function todayStrip(user) {
    const box = $('#today-quest'); if (!box) return;
    (async () => {
      try {
        const events = await get('zefox_xp_events?select=amount,reason,ref_id,day,created_at&order=created_at.desc&limit=3000', user);
        const xp = totalXp(events || []);
        const li = CORE.levelInfo(xp);
        box.hidden = false;
        const line = $('#today-quest-line');
        if (line) line.textContent = 'Level ' + li.level + ' · ' + li.title + ' — ' + li.into + ' / ' + li.span + ' XP';
      } catch (e) { /* offline: keep hidden */ }
    })();
  }

  /* ---------- boot (wait for DOM + shared auth init; dedupe per uid) ---------- */
  function startQuest(user) {
    questHome(user);
    questsPage(user);
    focusPage(user);
    progressPage(user);
    habitsExtras(user);
    habitTodayXp(user);
    todayStrip(user);
  }
  function boot() {
    if (typeof window.LIFEOS_ON_AUTH === 'function') {
      window.LIFEOS_ON_AUTH(startQuest);
      return;
    }
    const a = auth();
    if (!a) return;
    let bootedUid = null;
    a.onAuthStateChanged((user) => {
      if (!user) { bootedUid = null; return; }
      if (bootedUid === user.uid) return;
      bootedUid = user.uid;
      startQuest(user);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
})();
