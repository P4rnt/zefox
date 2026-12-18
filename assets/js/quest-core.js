/* Personal Life OS — Second Brain Quest: pure logic (no DOM, no network).
   Works in the browser (window.ZefoxQuestCore) and in Node (module.exports) for tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZefoxQuestCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var LEVEL_WORDS = ['First Step', 'Getting Going', 'Steady Starter', 'Habit Builder', 'Calm Planner', 'Focus Keeper', 'Calm Commander', 'Deep Worker', 'Quest Master', 'Second Brain', 'Unstoppable', 'Legend'];

  /* Level n spans 100*n XP, starting at 100*(n-1)*n/2.
     L1: 0–100, L2: 100–300, L3: 300–600 … L7: 2100–2800 (155/700 XP into L7 → total 2255 XP). */
  function levelInfo(totalXp) {
    var xp = Math.max(0, Math.floor(Number(totalXp) || 0));
    var n = 1, start = 0;
    while (xp >= start + 100 * n) { start += 100 * n; n++; }
    var span = 100 * n;
    var word = LEVEL_WORDS[(n - 1) % LEVEL_WORDS.length];
    var lap = Math.floor((n - 1) / LEVEL_WORDS.length);
    return {
      level: n,
      title: word + (lap > 0 ? ' ' + (lap + 1) : ''),
      into: xp - start,
      span: span,
      toNext: start + span - xp,
      nextAt: start + span,
      pct: Math.max(0, Math.min(100, Math.round(((xp - start) / span) * 100))),
    };
  }

  var XP_BY_ENERGY = { low: 10, medium: 20, high: 40 };
  function xpForEnergy(energy) { return XP_BY_ENERGY[energy] || 20; }

  function coinsFor(amount) { return Math.max(0, Math.round((Number(amount) || 0) / 10)); }

  /* Mission definition for a day, given the raw counts. */
  function missionsFor(state) {
    var s = state || {};
    return [
      { id: 'checkin', label: 'Check in', done: !!s.checkin, hint: 'Energy, sleep, mood' },
      { id: 'top3', label: '1 Top-3 quest', done: (s.top3Done || 0) >= 1, hint: 'Finish one of today\u2019s Top 3' },
      { id: 'focus', label: 'Focus session', done: (s.focusSessions || 0) >= 1, hint: 'One focus session today' },
      { id: 'habits', label: '3 habits', done: (s.habitTicks || 0) >= 3, hint: 'Tick 3 habits today' },
      { id: 'win', label: 'Log a win', done: (s.wins || 0) >= 1, hint: 'One line in the Wins jar' },
    ];
  }
  var BONUS_XP = 50;
  function missionsAllDone(list) { return list.length > 0 && list.every(function (m) { return m.done; }); }

  /* Streak: number of consecutive days ending today (or yesterday) with at least one XP event. */
  function streakFromDays(dayList, todayISO) {
    var set = {};
    (dayList || []).forEach(function (d) { if (d) set[String(d).slice(0, 10)] = true; });
    function addDays(iso, n) { var p = iso.split('-').map(Number); var dt = new Date(Date.UTC(p[0], p[1] - 1, p[2])); dt.setUTCDate(dt.getUTCDate() + n); return dt.toISOString().slice(0, 10); }
    var d = todayISO;
    if (!set[d]) d = addDays(d, -1);
    var n = 0;
    while (set[d]) { n++; d = addDays(d, -1); }
    return n;
  }

  /* Last N days ending at todayISO, oldest first: [{day, label}] */
  function lastNDays(n, todayISO) {
    function addDays(iso, k) { var p = iso.split('-').map(Number); var dt = new Date(Date.UTC(p[0], p[1] - 1, p[2])); dt.setUTCDate(dt.getUTCDate() + k); return dt; }
    var out = [];
    for (var i = n - 1; i >= 0; i--) {
      var dt = addDays(todayISO, -i);
      var dows = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
      out.push({ day: dt.toISOString().slice(0, 10), label: i === 0 ? 'Today' : dows[dt.getUTCDay()] });
    }
    return out;
  }

  function weekStartISO(todayISO) {
    var p = todayISO.split('-').map(Number);
    var dt = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    var dow = (dt.getUTCDay() + 6) % 7; /* 0 = Monday */
    dt.setUTCDate(dt.getUTCDate() - dow);
    return dt.toISOString().slice(0, 10);
  }

  /* Habits: ticks in the current week (Monday..Sunday) and percentage. */
  function habitsWeek(habitsTotal, logs, todayISO) {
    var start = weekStartISO(todayISO);
    var end = (function () { var p = start.split('-').map(Number); var dt = new Date(Date.UTC(p[0], p[1] - 1, p[2])); dt.setUTCDate(dt.getUTCDate() + 7); return dt.toISOString().slice(0, 10); })();
    var ticks = (logs || []).filter(function (l) { return l.log_date >= start && l.log_date < end; }).length;
    var possible = Math.max(1, (habitsTotal || 0) * 7);
    return { ticks: ticks, possible: possible, pct: Math.min(100, Math.round((ticks / possible) * 100)), start: start, end: end };
  }

  var BADGES = [
    { id: 'first-quest', name: 'First Quest', desc: 'Finish 1 quest', test: function (s) { return s.questsDone >= 1; } },
    { id: 'quest-crusher', name: 'Quest Crusher', desc: 'Finish 25 quests', test: function (s) { return s.questsDone >= 25; } },
    { id: 'on-fire', name: 'On Fire', desc: '3-day streak', test: function (s) { return s.streak >= 3; } },
    { id: 'week-warrior', name: 'Week Warrior', desc: '7-day streak', test: function (s) { return s.streak >= 7; } },
    { id: 'deep-diver', name: 'Deep Diver', desc: '60 focus minutes', test: function (s) { return s.focusMinutes >= 60; } },
    { id: 'focus-master', name: 'Focus Master', desc: '10 focus hours', test: function (s) { return s.focusMinutes >= 600; } },
    { id: 'habit-hero', name: 'Habit Hero', desc: '100 habit ticks', test: function (s) { return s.habitTicks >= 100; } },
    { id: 'brain-unloaded', name: 'Brain Unloaded', desc: '20 brain dumps', test: function (s) { return s.brainDumps >= 20; } },
    { id: 'win-collector', name: 'Win Collector', desc: '10 wins in the jar', test: function (s) { return s.wins >= 10; } },
    { id: 'calm-captain', name: 'Calm Captain', desc: 'Use Emergency Reset', test: function (s) { return !!s.usedReset; } },
    { id: 'self-aware', name: 'Self-Aware', desc: '7 check-ins', test: function (s) { return s.checkins >= 7; } },
    { id: 'level-10', name: 'Level 10', desc: 'Reach level 10', test: function (s) { return s.level >= 10; } },
  ];
  function badgesFor(stats) {
    var s = stats || {};
    return BADGES.map(function (b) { return { id: b.id, name: b.name, desc: b.desc, unlocked: !!b.test(s) }; });
  }

  /* Countdown label for a due date relative to today. */
  function dueLabel(dueISO, todayISO) {
    if (!dueISO) return '';
    var a = dueISO.slice(0, 10), b = todayISO.slice(0, 10);
    function ms(iso) { var p = iso.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); }
    var diff = Math.round((ms(a) - ms(b)) / 86400000);
    if (diff < 0) return 'Overdue by ' + (-diff) + ' day' + (-diff > 1 ? 's' : '');
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    return 'In ' + diff + ' days';
  }

  function fmtMinutes(n) {
    var m = Math.max(0, Math.round(Number(n) || 0));
    if (m < 60) return m + ' min';
    return (Math.round((m / 60) * 10) / 10) + ' h';
  }

  function monthLabel(iso) {
    var p = (iso || '').split('-').map(Number);
    if (p.length < 2) return iso || '';
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] || 1));
    return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  }

  return {
    LEVEL_WORDS: LEVEL_WORDS, BADGES: BADGES, XP_BY_ENERGY: XP_BY_ENERGY, BONUS_XP: BONUS_XP,
    levelInfo: levelInfo, xpForEnergy: xpForEnergy, coinsFor: coinsFor,
    missionsFor: missionsFor, missionsAllDone: missionsAllDone,
    streakFromDays: streakFromDays, lastNDays: lastNDays, weekStartISO: weekStartISO,
    habitsWeek: habitsWeek, badgesFor: badgesFor, dueLabel: dueLabel,
    fmtMinutes: fmtMinutes, monthLabel: monthLabel,
  };
});
