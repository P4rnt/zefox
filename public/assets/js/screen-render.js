/* Personal Life OS — screen blueprint renderer.
   Renders any of the 152 screens as a stylised mobile blueprint using the
   Canva template design system (cream paper, pastel blocks, black rules,
   hand-drawn marker headings). Used by module pages, the gallery and the
   template preview. Pure string HTML → works without a framework. */
(function () {
  const S = window.LIFEOS_SAMPLES || {};
  const svg = S.svg || (() => '');
  const TINTS = S.tints || { butter: '#fbe9a6', blush: '#f9d9e1', sage: '#d7ecdc', peach: '#fbe0c6', sky: '#dce9fb', lav: '#e5e0fb', coral: '#f9b8ae' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bar = (v, tint, h) => `<div class="pb ${tint || ''}" style="height:${h || 8}px;width:${Math.max(4, Math.min(100, v))}%"></div>`;
  const chip = (t, cls) => `<span class="chip ${cls || ''}">${t}</span>`;
  const row = (l, r, tint) => `<div class="sr"><span>${l}</span><b class="${tint || ''}">${r}</b></div>`;

  /* ---------- screen archetypes ---------- */
  function renderOnboarding(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)}</span><span class="ph-dots">● ● ○</span></div>
      <div class="ph-hero" style="background:${TINTS[d.tint]}">
        <span class="ph-sticker">${esc(d.modName)}</span>
        <h4>${esc(d.hero[0])}<br><em>${esc(d.hero[1])}</em></h4>
        <p>${esc(d.body)}</p>
      </div>
      <div class="ph-chips">${d.chips.map((c, i) => chip(c, i === 0 ? 'on' : '')).join('')}</div>
      <div class="ph-block">
        <div class="ph-lbl">Step ${d.screenId.slice(-2) * 1} of 6</div>
        ${bar(100, '', 6)}
        <div class="ph-note">Everything is saved locally first — you can finish setup offline.</div>
      </div>
      <div class="ph-cta">${esc(d.primary)} →</div>`;
  }
  function renderAuth(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)}</span><span class="ph-k">●</span></div>
      <div class="ph-split">
        <div class="ph-split-l" style="background:${TINTS[d.tint]}">
          <h4>${esc(d.hero[0])}<br><em>${esc(d.hero[1])}</em></h4>
          <p>${esc(d.body)}</p>
        </div>
        <div class="ph-split-r">
          <div class="ph-input"><span>${esc(d.fields[0])}</span></div>
          <div class="ph-input"><span>${esc(d.fields[1])}</span></div>
          <div class="ph-cta">${esc(d.primary)}</div>
          <div class="ph-link">${esc(d.link)}</div>
        </div>
      </div>`;
  }
  function renderToday(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · TODAY</span><span class="ph-k">WED · 16 DEC</span></div>
      <div class="ph-hero" style="background:${TINTS[d.tint]}">
        <h4>${esc(d.greet.split(',')[0])},<br><em>${esc(d.greet.split(',')[1] || '')}</em></h4>
        <p>${esc(d.date)}</p>
      </div>
      <div class="ph-block">
        <div class="ph-lbl">Top priorities</div>
        ${d.focus.map((f, i) => `<div class="ph-check ${i === 0 ? 'on' : ''}"><span class="ph-cb">${i === 0 ? '✓' : ''}</span>${esc(f)}</div>`).join('')}
      </div>
      <div class="ph-block">
        <div class="ph-lbl">Habits</div>
        <div class="ph-grid2">${d.habits.map(([h, on]) => `<div class="ph-pill ${on ? 'on' : ''}">${esc(h)}</div>`).join('')}</div>
      </div>
      <div class="ph-block">
        <div class="ph-lbl">Timeline</div>
        ${d.timeline.map(([t, e]) => `<div class="ph-tl"><b>${t}</b><span>${esc(e)}</span></div>`).join('')}
      </div>`;
  }
  function renderHabits(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · HABITS</span><span class="ph-k">4 ACTIVE</span></div>
      <div class="ph-hero" style="background:${TINTS[d.tint]}">
        <h4>Small things,<br><em>every day.</em></h4>
        <p>Streak safe: missed days never delete history.</p>
      </div>
      ${d.habits.map(([h, s, v, tint]) => `
        <div class="ph-habit">
          <div class="ph-habit-top"><span class="ph-hb" style="background:${TINTS[tint]}">${esc(h[0])}</span><b>${esc(h)}</b><span class="ph-streak">${esc(s)}</span></div>
          ${bar(v, tint, 8)}
        </div>`).join('')}
      <div class="ph-cta">+ New habit</div>`;
  }
  function renderAcademics(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · ACADEMICS</span><span class="ph-k">SEM 4</span></div>
      <div class="ph-stats">${d.stats.map(([k, v], i) => `<div class="ph-stat" style="background:${TINTS[['butter', 'blush', 'sage'][i % 3]]}"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
      <div class="ph-block">
        <div class="ph-lbl">Subjects</div>
        ${d.subjects.map(([s, c, p, tint]) => `<div class="ph-subj"><div class="ph-subj-top"><b>${esc(s)}</b><span>${esc(c)}</span></div>${bar(p, tint, 7)}</div>`).join('')}
      </div>`;
  }
  function renderStudy(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · STUDY</span><span class="ph-k">FOCUS</span></div>
      <div class="ph-timer" style="background:${TINTS[d.tint]}">
        <div class="ph-lbl">Focus timer</div>
        <div class="ph-clock">${esc(d.timer)}</div>
        <div class="ph-sub">${esc(d.subject)}</div>
        <div class="ph-sub">${esc(d.goal)}</div>
      </div>
      <div class="ph-block">
        <div class="ph-lbl">Today's sessions</div>
        ${d.today.map(([s, t]) => row(esc(s), esc(t))).join('')}
      </div>
      <div class="ph-cta">Start session</div>`;
  }
  function renderCollege(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · COLLEGE</span><span class="ph-k">WED</span></div>
      <div class="ph-block">
        <div class="ph-lbl">Attendance</div>
        ${d.attendance.map(([s, p]) => `<div class="ph-subj"><div class="ph-subj-top"><b>${esc(s)}</b><span>${p}%</span></div>${bar(p, p < 75 ? 'coral' : 'sage', 7)}</div>`).join('')}
      </div>
      <div class="ph-block">
        <div class="ph-lbl">Today's lectures</div>
        ${d.today.map(([t, e]) => `<div class="ph-tl"><b>${t}</b><span>${esc(e)}</span></div>`).join('')}
      </div>
      ${d.alerts.map((a) => `<div class="ph-alert">${esc(a)}</div>`).join('')}`;
  }
  function renderExams(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · EXAMS</span><span class="ph-k">REVISION</span></div>
      <div class="ph-count">${d.countdown.map(([n, t, tint]) => `<div class="ph-countc" style="background:${TINTS[tint]}"><b>${esc(t)}</b><span>${esc(n)}</span></div>`).join('')}</div>
      <div class="ph-block">
        <div class="ph-lbl">Preparation</div>
        ${d.prep.map(([s, p]) => `<div class="ph-subj"><div class="ph-subj-top"><b>${esc(s)}</b><span>${p}%</span></div>${bar(p, 'butter', 7)}</div>`).join('')}
      </div>
      <div class="ph-cta">Add mock test</div>`;
  }
  function renderTasks(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · TASKS</span><span class="ph-k">3 OPEN</span></div>
      ${d.groups.map(([g, items]) => `
        <div class="ph-block">
          <div class="ph-lbl">${esc(g)}</div>
          ${items.map(([t, done, pr]) => `<div class="ph-task"><span class="ph-cb ${done ? 'on' : ''}">${done ? '✓' : ''}</span><span class="${done ? 'ph-strike' : ''}">${esc(t)}</span><span class="ph-prio ${pr.toLowerCase()}">${esc(pr)}</span></div>`).join('')}
        </div>`).join('')}
      <div class="ph-cta">+ Add task</div>`;
  }
  function renderCalendar(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · PLANNER</span><span class="ph-k">DEC 2026</span></div>
      <div class="ph-cal">
        ${d.week.map((w, i) => `<div class="ph-cal-c ${i === d.today ? 'today' : ''}"><div class="ph-cal-d">${w}</div>${d.days[i].map(([n, tint]) => `<div class="ph-ev" style="background:${TINTS[tint]}">${esc(n)}</div>`).join('')}</div>`).join('')}
      </div>
      <div class="ph-block">
        <div class="ph-lbl">Next block</div>
        <div class="ph-tl"><b>18:00</b><span>Study block · Thermodynamics</span></div>
        <div class="ph-tl"><b>19:30</b><span>Workout · 30 min</span></div>
      </div>`;
  }
  function renderTravel(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · TRAVEL</span><span class="ph-k">TRIPS</span></div>
      ${d.trips.map(([n, s, b, tint]) => `<div class="ph-trip" style="background:${TINTS[tint]}"><b>${esc(n)}</b><span>${esc(s)}</span><em>${esc(b)}</em></div>`).join('')}
      <div class="ph-block">
        <div class="ph-lbl">Travel expense</div>
        ${d.expense.map(([n, v]) => row(esc(n), esc(v))).join('')}
      </div>`;
  }
  function renderWellness(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · WELLNESS</span><span class="ph-k">TODAY</span></div>
      <div class="ph-stats">${d.stats.map(([k, v, tint]) => `<div class="ph-stat" style="background:${TINTS[tint]}"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
      <div class="ph-block">
        <div class="ph-lbl">Today's log</div>
        ${d.log.map(([t, e]) => `<div class="ph-tl"><b>${t}</b><span>${esc(e)}</span></div>`).join('')}
      </div>`;
  }
  function renderGoals(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · GOALS</span><span class="ph-k">2026</span></div>
      ${d.goals.map(([n, p, tint, sub]) => `<div class="ph-block" style="border-left:7px solid ${TINTS[tint]}"><div class="ph-subj-top"><b>${esc(n)}</b><span>${p}%</span></div>${bar(p, tint, 8)}<div class="ph-note">${esc(sub)}</div></div>`).join('')}
      <div class="ph-cta">+ New goal</div>`;
  }
  function renderProjects(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · PROJECTS</span><span class="ph-k">3 ACTIVE</span></div>
      ${d.projects.map(([n, s, p, tint, tags]) => `<div class="ph-block" style="background:${TINTS[tint]}"><div class="ph-subj-top"><b>${esc(n)}</b><span>${esc(s)}</span></div>${bar(p, '', 7)}<div class="ph-chips">${tags.map((x) => `<span class="ph-tag">${esc(x)}</span>`).join('')}</div></div>`).join('')}`;
  }
  function renderNotes(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · NOTES</span><span class="ph-k">4 ITEMS</span></div>
      ${d.notes.map(([n, s, tint]) => `<div class="ph-note-card" style="background:${TINTS[tint]}"><b>${esc(n)}</b><span>${esc(s)}</span></div>`).join('')}
      <div class="ph-input"><span>Search notes, formulas, journals…</span></div>`;
  }
  function renderFinance(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · FINANCE</span><span class="ph-k">DEC</span></div>
      <div class="ph-stats">${d.stats.map(([k, v, tint]) => `<div class="ph-stat" style="background:${TINTS[tint]}"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
      <div class="ph-block">
        <div class="ph-lbl">Categories</div>
        ${d.cats.map(([c, v, p, tint]) => `<div class="ph-subj"><div class="ph-subj-top"><b>${esc(c)}</b><span>${esc(v)} · ${p}%</span></div>${bar(p, tint, 7)}</div>`).join('')}
      </div>
      <div class="ph-cta">+ Add expense</div>`;
  }
  function renderAnalytics(d) {
    const max = Math.max(...d.bars);
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · INSIGHTS</span><span class="ph-k">THIS WEEK</span></div>
      <div class="ph-stats">${d.kpis.map(([k, v, s], i) => `<div class="ph-stat" style="background:${TINTS[['butter', 'blush', 'sage', 'sky'][i % 4]]}"><span>${esc(k)}</span><b>${esc(v)}</b><em>${esc(s)}</em></div>`).join('')}</div>
      <div class="ph-block">
        <div class="ph-lbl">Daily study minutes</div>
        <div class="ph-bars">${d.bars.map((b, i) => `<i class="ph-bar b${(i % 6) + 1}" style="height:${(b / max) * 70}px"></i>`).join('')}</div>
        <div class="ph-bars-x"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>
      </div>`;
  }
  function renderAI(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · AI</span><span class="ph-k">Grounded</span></div>
      <div class="ph-chat">
        ${d.chat.map(([who, text]) => `<div class="ph-msg ${who}">${esc(text)}</div>`).join('')}
      </div>
      <div class="ph-note" style="margin-top:8px">Reads only your permitted records. Any write needs your confirmation.</div>
      <div class="ph-input"><span>Ask about your records…</span></div>`;
  }
  function renderNotifications(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · ALERTS</span><span class="ph-k">4 ITEMS</span></div>
      ${d.items.map(([n, s, st, tint]) => `<div class="ph-notif" style="border-left:7px solid ${TINTS[tint]}"><div><b>${esc(n)}</b><span>${esc(s)}</span></div>${st === 'unread' ? '<span class="ph-dot"></span>' : ''}</div>`).join('')}
      <div class="ph-block"><div class="ph-lbl">Reminder rules</div><div class="ph-note">Habit reminders · 06:00 daily · enabled</div></div>`;
  }
  function renderSettings(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · SETTINGS</span><span class="ph-k">PROFILE</span></div>
      <div class="ph-profile"><div class="ph-avatar" style="background:${TINTS[d.tint]}">PK</div><div><b>Prashant Kumar</b><span>prashant@example.com · Asia/Kolkata</span></div></div>
      <div class="ph-block">
        ${d.rows.map(([k, v]) => `<div class="ph-setrow"><b>${esc(k)}</b><span>${esc(v)} ›</span></div>`).join('')}
      </div>`;
  }
  function renderSync(d) {
    return `
      <div class="ph-head"><span class="ph-k">${esc(d.screenId)} · SYNC</span><span class="ph-k">${esc(d.state)}</span></div>
      <div class="ph-stats">${d.stats.map(([k, v, tint]) => `<div class="ph-stat" style="background:${TINTS[tint]}"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
      <div class="ph-block">
        <div class="ph-lbl">Recent activity</div>
        ${d.timeline.map(([t, e]) => `<div class="ph-tl"><b>${t}</b><span>${esc(e)}</span></div>`).join('')}
      </div>
      <div class="ph-note">Writes go to the local store first, then the outbox drains when online.</div>`;
  }

  const renderers = {
    onboarding: renderOnboarding, auth: renderAuth, today: renderToday, habits: renderHabits,
    academics: renderAcademics, study: renderStudy, college: renderCollege, exams: renderExams,
    tasks: renderTasks, calendar: renderCalendar, travel: renderTravel, wellness: renderWellness,
    goals: renderGoals, projects: renderProjects, notes: renderNotes, finance: renderFinance,
    analytics: renderAnalytics, ai: renderAI, notifications: renderNotifications,
    settings: renderSettings, sync: renderSync,
  };

  function renderPhone(data) {
    const fn = renderers[data.type] || renderToday;
    return fn(data);
  }

  window.LIFEOS_RENDER = { renderPhone };
})();
