/* Personal Life OS — Study Assistant pure record engine (no DOM, no network).
   Read-only deterministic queries over the signed-in user's own records.
   Works in the browser (window.ZefoxAssistantCore) and in Node (module.exports) for tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZefoxAssistantCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var PAD = function (n) { return String(n).padStart(2, '0'); };

  function toISO(d) {
    return d.getFullYear() + '-' + PAD(d.getMonth() + 1) + '-' + PAD(d.getDate());
  }
  function shiftDays(d, delta) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + delta);
    return x;
  }
  function isoOf(val) {
    if (!val) return '';
    var s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    var d = new Date(s);
    return isNaN(d.getTime()) ? '' : toISO(d);
  }
  function dowISO(d) {
    var j = d.getDay();
    return j === 0 ? 7 : j;
  }
  function mondayOf(d) {
    return shiftDays(d, -(dowISO(d) - 1));
  }
  function fmtDate(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return String(iso || '');
    var p = iso.split('-');
    return Number(p[2]) + ' ' + MONTHS[Number(p[1]) - 1];
  }
  function fmtMin(mins) {
    var m = Math.max(0, Math.round(Number(mins) || 0));
    if (m < 60) return m + 'm';
    var h = Math.floor(m / 60);
    var r = m % 60;
    return r ? (h + 'h ' + r + 'm') : (h + 'h');
  }
  function fmtInr(val) {
    var n = Math.round(Number(val) || 0);
    var neg = n < 0;
    var s = String(Math.abs(n));
    if (s.length > 3) {
      var last = s.slice(-3);
      var rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
      s = rest + ',' + last;
    }
    return (neg ? '-₹' : '₹') + s;
  }
  function fmtTime(t) {
    if (!t) return '';
    return String(t).slice(0, 5);
  }
  function norm(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9\s%₹-]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function arr(v) { return Array.isArray(v) ? v : []; }

  function parseRange(q, now, defaultKind) {
    var t = toISO(now);
    if (/\b(today|aaj)\b/.test(q)) {
      return { kind: 'today', start: t, end: t, label: 'Today (' + fmtDate(t) + ')' };
    }
    if (/\b(yesterday|beeta kal)\b/.test(q)) {
      var y = toISO(shiftDays(now, -1));
      return { kind: 'yesterday', start: y, end: y, label: 'Yesterday (' + fmtDate(y) + ')' };
    }
    if (/\b(tomorrow|agla din)\b/.test(q)) {
      var tm = toISO(shiftDays(now, 1));
      return { kind: 'tomorrow', start: tm, end: tm, label: 'Tomorrow (' + fmtDate(tm) + ')' };
    }
    if (/\b(last week|pichle hafte|previous week|past week)\b/.test(q)) {
      var pm = shiftDays(mondayOf(now), -7);
      var ps = shiftDays(pm, 6);
      return { kind: 'last_week', start: toISO(pm), end: toISO(ps), label: 'Last week (' + fmtDate(toISO(pm)) + '–' + fmtDate(toISO(ps)) + ')' };
    }
    if (/\b(last 7|past 7|7 days|7 din)\b/.test(q)) {
      var s7 = toISO(shiftDays(now, -6));
      return { kind: 'last_7', start: s7, end: t, label: 'Last 7 days (' + fmtDate(s7) + '–' + fmtDate(t) + ')' };
    }
    if (/\b(this week|is hafte|hafte|hafta|weekly|week)\b/.test(q)) {
      var m = mondayOf(now);
      var sun = shiftDays(m, 6);
      return { kind: 'this_week', start: toISO(m), end: toISO(sun), label: 'This week (' + fmtDate(toISO(m)) + '–' + fmtDate(toISO(sun)) + ')' };
    }
    if (/\b(last month|pichle mahine|previous month)\b/.test(q)) {
      var lmStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      var lmEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      return { kind: 'last_month', start: toISO(lmStart), end: toISO(lmEnd), label: MONTHS[lmStart.getMonth()] + ' ' + lmStart.getFullYear() };
    }
    if (/\b(last 30|past 30|30 days|30 din)\b/.test(q)) {
      var s30 = toISO(shiftDays(now, -29));
      return { kind: 'last_30', start: s30, end: t, label: 'Last 30 days (' + fmtDate(s30) + '–' + fmtDate(t) + ')' };
    }
    if (/\b(this month|is mahine|mahine|mahina|monthly|month)\b/.test(q)) {
      var ms = new Date(now.getFullYear(), now.getMonth(), 1);
      return { kind: 'this_month', start: toISO(ms), end: t, label: 'This month (' + fmtDate(toISO(ms)) + '–' + fmtDate(t) + ')' };
    }
    if (/\b(all time|ab tak|overall|ever|lifetime)\b/.test(q)) {
      return { kind: 'all', start: null, end: null, label: 'All recorded time' };
    }
    if (defaultKind === 'this_month') {
      var dms = new Date(now.getFullYear(), now.getMonth(), 1);
      return { kind: 'this_month', start: toISO(dms), end: t, label: 'This month (' + fmtDate(toISO(dms)) + '–' + fmtDate(t) + ')' };
    }
    if (defaultKind === 'all') {
      return { kind: 'all', start: null, end: null, label: 'All recorded time' };
    }
    if (defaultKind === 'today') {
      return { kind: 'today', start: t, end: t, label: 'Today (' + fmtDate(t) + ')' };
    }
    var dm = mondayOf(now);
    var dsun = shiftDays(dm, 6);
    return { kind: 'this_week', start: toISO(dm), end: toISO(dsun), label: 'This week (' + fmtDate(toISO(dm)) + '–' + fmtDate(toISO(dsun)) + ')' };
  }

  function inRange(iso, range) {
    if (!range || !range.start) return true;
    if (!iso) return false;
    if (range.start && iso < range.start) return false;
    if (range.end && iso > range.end) return false;
    return true;
  }

  function matchNamedItem(q, candidates) {
    var best = '';
    var seen = {};
    for (var i = 0; i < candidates.length; i++) {
      var raw = String(candidates[i] || '').trim();
      var key = norm(raw);
      if (key.length < 3 || seen[key]) continue;
      seen[key] = true;
      if (q.indexOf(key) >= 0 && key.length > norm(best).length) {
        best = raw;
      }
    }
    return best;
  }

  function computeAttendance(attendanceRows) {
    var map = {};
    arr(attendanceRows).forEach(function (r) {
      var sub = String(r.subject || 'Untitled').trim() || 'Untitled';
      if (!map[sub]) map[sub] = { subject: sub, present: 0, total: 0 };
      map[sub].total += 1;
      if (r.status === 'present') map[sub].present += 1;
    });
    return Object.keys(map).map(function (k) {
      var o = map[k];
      var pct = o.total ? Math.round((o.present / o.total) * 1000) / 10 : 0;
      var needFor75 = Math.max(0, 3 * o.total - 4 * o.present);
      var safeMiss = Math.max(0, Math.floor((4 * o.present - 3 * o.total) / 3));
      return { subject: o.subject, present: o.present, total: o.total, pct: pct, needFor75: needFor75, safeMiss: safeMiss };
    }).sort(function (a, b) { return a.pct - b.pct || a.subject.localeCompare(b.subject); });
  }

  function streakOf(dateSet, now) {
    var today = toISO(now);
    var cur = dateSet[today] ? now : shiftDays(now, -1);
    if (!dateSet[toISO(cur)]) return 0;
    var n = 0;
    while (dateSet[toISO(cur)] && n < 3660) {
      n += 1;
      cur = shiftDays(cur, -1);
    }
    return n;
  }

  function answerWriteRefusal(q) {
    var links = [];
    if (/\b(task|assignment|kaam|todo)\b/.test(q)) links.push({ label: 'Open Tasks', href: 'tasks.html' });
    if (/\b(quest)\b/.test(q)) links.push({ label: 'Open Quests', href: 'quests.html' });
    if (/\b(expense|budget|kharch|income|money)\b/.test(q)) links.push({ label: 'Open Budget', href: 'budget.html' });
    if (/\b(habit|aadat)\b/.test(q)) links.push({ label: 'Open Habits', href: 'habits.html' });
    if (/\b(attendance|present|absent|bunk)\b/.test(q)) links.push({ label: 'Open Attendance', href: 'attendance.html' });
    if (/\b(class|timetable|lecture)\b/.test(q)) links.push({ label: 'Open Timetable', href: 'timetable.html' });
    if (/\b(reminder|bill|fee)\b/.test(q)) links.push({ label: 'Open Reminders', href: 'reminders.html' });
    if (/\b(goal)\b/.test(q)) links.push({ label: 'Open Goals', href: 'goals.html' });
    if (!links.length) links.push({ label: 'Open Today', href: 'today.html' }, { label: 'Open Tasks', href: 'tasks.html' });
    return {
      intent: 'write_refusal',
      mode: 'local',
      confidence: 'refusal',
      title: 'Read-only assistant',
      rangeLabel: '',
      summary: 'Main sirf tumhare records padh sakta hoon — koi bhi item add, edit ya delete nahi karta taaki galti se data na badle. Neeche link se seedha update kar lo.',
      bullets: [],
      stats: [{ label: 'Access', value: 'Read-only', tone: 'plain' }],
      sources: links,
      followUps: ['Aaj kya due hai?', 'Is hafte kitna padha?', 'Attendance check karo'],
    };
  }

  function answerStudy(q, rec, now) {
    var range = parseRange(q, now, 'this_week');
    var all = [];
    arr(rec.studySessions).forEach(function (s) {
      all.push({
        kind: 'study',
        subject: String(s.subject || '').trim(),
        label: String(s.label || s.subject || 'Study session').trim(),
        minutes: Math.max(0, Number(s.minutes) || 0),
        date: isoOf(s.started_at || s.created_at),
      });
    });
    arr(rec.focusSessions).forEach(function (s) {
      all.push({
        kind: 'focus',
        subject: '',
        label: String(s.label || 'Focus session').trim(),
        minutes: Math.max(0, Number(s.minutes) || 0),
        date: isoOf(s.started_at || s.created_at),
      });
    });
    var candidates = arr(rec.subjects).map(function (s) { return s.name; })
      .concat(all.map(function (s) { return s.subject; }))
      .concat(all.map(function (s) { return s.label; }));
    var filter = matchNamedItem(q, candidates);
    var inWin = all.filter(function (s) { return inRange(s.date, range) && s.minutes > 0; });
    var matched = filter
      ? inWin.filter(function (s) { return norm(s.subject + ' ' + s.label).indexOf(norm(filter)) >= 0; })
      : inWin;
    var totalMin = matched.reduce(function (sum, s) { return sum + s.minutes; }, 0);
    var bySub = {};
    matched.forEach(function (s) {
      var k = s.subject || s.label || 'Untagged';
      bySub[k] = (bySub[k] || 0) + s.minutes;
    });
    var ranked = Object.keys(bySub).map(function (k) { return { name: k, minutes: bySub[k] }; })
      .sort(function (a, b) { return b.minutes - a.minutes; });

    var bullets = ranked.slice(0, 6).map(function (r) {
      var pct = totalMin ? Math.round((r.minutes / totalMin) * 100) : 0;
      return r.name + ': ' + fmtMin(r.minutes) + ' (' + pct + '%)';
    });
    var heading = filter ? ('Study time — ' + filter) : 'Study & focus time';
    var summary = matched.length === 0
      ? ('Is period me ' + (filter ? ('“' + filter + '” ke liye ') : '') + 'koi study ya focus session logged nahi hai.')
      : ((filter ? ('“' + filter + '” me ') : 'Total ') + fmtMin(totalMin) + ' logged hai (' + matched.length + (matched.length === 1 ? ' session' : ' sessions') + ', study + focus timer combined).');

    return {
      intent: 'study',
      mode: 'local',
      confidence: 'high',
      title: heading,
      rangeLabel: range.label,
      summary: summary,
      bullets: bullets,
      stats: [
        { label: 'Total time', value: fmtMin(totalMin), tone: totalMin > 0 ? 'sage' : 'plain' },
        { label: 'Sessions', value: String(matched.length), tone: 'butter' },
        { label: 'Subjects', value: String(ranked.length), tone: 'sky' },
      ],
      sources: [
        { label: 'Study timer', href: 'study.html' },
        { label: 'Focus timer', href: 'focus.html' },
        { label: 'Insights', href: 'insights.html' },
      ],
      followUps: ['Pichle hafte kitna padha?', 'Aaj kitna padha?', 'Is mahine ka total study'],
    };
  }

  function answerAttendance(q, rec, now) {
    var range = parseRange(q, now, 'all');
    var rows = arr(rec.attendance).filter(function (r) { return inRange(isoOf(r.attend_date || r.created_at), range); });
    if (!rows.length) {
      return {
        intent: 'attendance',
        mode: 'local',
        confidence: 'high',
        title: 'Attendance status',
        rangeLabel: range.label,
        summary: 'Abhi koi attendance entry logged nahi hai. Attendance page par classes mark karte hi percentage aur 75% buffer yahan dikhega.',
        bullets: [],
        stats: [{ label: 'Entries', value: '0', tone: 'plain' }],
        sources: [{ label: 'Open Attendance', href: 'attendance.html' }],
        followUps: ['Aaj kya due hai?', 'Is hafte kitna padha?'],
      };
    }
    var list = computeAttendance(rows);
    var filter = matchNamedItem(q, list.map(function (x) { return x.subject; }));
    var totalP = rows.filter(function (r) { return r.status === 'present'; }).length;
    var overall = Math.round((totalP / rows.length) * 1000) / 10;
    var low = list.filter(function (x) { return x.pct < 75; });
    var show = filter ? list.filter(function (x) { return norm(x.subject) === norm(filter); }) : list;
    var bullets = show.map(function (x) {
      if (x.pct < 75) {
        return x.subject + ': ' + x.pct + '% (' + x.present + '/' + x.total + ') — 75% se kam; lagataar ' + x.needFor75 + ' ' + (x.needFor75 === 1 ? 'class' : 'classes') + ' attend karni padengi.';
      }
      return x.subject + ': ' + x.pct + '% (' + x.present + '/' + x.total + ') — safe (' + x.safeMiss + ' miss kar sakte ho).';
    });
    var summary = filter && show.length
      ? (show[0].subject + ' me attendance ' + show[0].pct + '% hai (' + show[0].present + ' of ' + show[0].total + ' classes).')
      : (low.length
        ? (low.length + (low.length === 1 ? ' subject' : ' subjects') + ' 75% se neeche hai. Overall attendance ' + overall + '% (' + totalP + '/' + rows.length + ').')
        : ('Sabhi ' + list.length + ' subjects 75% ya usse upar hain! Overall attendance ' + overall + '% (' + totalP + '/' + rows.length + ').'));

    return {
      intent: 'attendance',
      mode: 'local',
      confidence: 'high',
      title: filter ? ('Attendance — ' + filter) : 'Attendance status (75% rule)',
      rangeLabel: range.label,
      summary: summary,
      bullets: bullets,
      stats: [
        { label: 'Overall', value: overall + '%', tone: overall >= 75 ? 'sage' : 'blush' },
        { label: 'Below 75%', value: String(low.length), tone: low.length ? 'blush' : 'sage' },
        { label: 'Subjects', value: String(list.length), tone: 'sky' },
      ],
      sources: [
        { label: 'Open Attendance', href: 'attendance.html' },
        { label: 'Timetable', href: 'timetable.html' },
      ],
      followUps: ['Aaj ki classes batao', 'Is hafte kitna padha?', 'Weekly overview'],
    };
  }

  function answerBudget(q, rec, now) {
    var range = parseRange(q, now, 'this_month');
    var exp = arr(rec.expenses).filter(function (e) { return inRange(isoOf(e.spend_date || e.created_at), range); });
    var inc = arr(rec.income).filter(function (i) { return inRange(isoOf(i.day || i.created_at), range); });
    var catNames = exp.map(function (e) { return e.category; }).filter(Boolean);
    var filter = matchNamedItem(q, catNames);
    var shownExp = filter ? exp.filter(function (e) { return norm(e.category) === norm(filter); }) : exp;
    var totalSpent = shownExp.reduce(function (s, e) { return s + Math.max(0, Number(e.amount) || 0); }, 0);
    var totalInc = inc.reduce(function (s, i) { return s + Math.max(0, Number(i.amount) || 0); }, 0);
    var byCat = {};
    shownExp.forEach(function (e) {
      var c = String(e.category || 'Other').trim() || 'Other';
      byCat[c] = (byCat[c] || 0) + Math.max(0, Number(e.amount) || 0);
    });
    var ranked = Object.keys(byCat).map(function (c) { return { name: c, amount: byCat[c] }; })
      .sort(function (a, b) { return b.amount - a.amount; });
    var bullets = ranked.slice(0, 6).map(function (r) {
      var pct = totalSpent ? Math.round((r.amount / totalSpent) * 100) : 0;
      return r.name + ': ' + fmtInr(r.amount) + ' (' + pct + '%)';
    });
    var net = totalInc - totalSpent;
    var summary = shownExp.length === 0
      ? ('Is period me ' + (filter ? ('“' + filter + '” category me ') : '') + 'koi expense logged nahi hai.' + (totalInc > 0 ? (' Recorded income: ' + fmtInr(totalInc) + '.') : ''))
      : ((filter ? ('“' + filter + '” par ') : 'Total ') + fmtInr(totalSpent) + ' kharch hua (' + shownExp.length + (shownExp.length === 1 ? ' entry' : ' entries') + ').' + (totalInc > 0 && !filter ? (' Income ' + fmtInr(totalInc) + ', net ' + fmtInr(net) + '.') : ''));
    var stats = [
      { label: 'Spent', value: fmtInr(totalSpent), tone: totalSpent > 0 ? 'peach' : 'plain' },
      { label: 'Entries', value: String(shownExp.length), tone: 'butter' },
    ];
    if (totalInc > 0 && !filter) {
      stats.push({ label: 'Income', value: fmtInr(totalInc), tone: 'sage' });
      stats.push({ label: 'Net', value: fmtInr(net), tone: net >= 0 ? 'sage' : 'blush' });
    }
    return {
      intent: 'budget',
      mode: 'local',
      confidence: 'high',
      title: filter ? ('Spending — ' + filter) : 'Spending & budget',
      rangeLabel: range.label,
      summary: summary,
      bullets: bullets,
      stats: stats,
      sources: [
        { label: 'Open Budget', href: 'budget.html' },
        { label: 'Reminders & bills', href: 'reminders.html' },
      ],
      followUps: ['Pichle mahine kitna kharch hua?', 'Aaj kitna kharch hua?', 'Upcoming bills/reminders'],
    };
  }

  function answerDue(q, rec, now) {
    var today = toISO(now);
    var isTomorrow = /\b(tomorrow|agla din)\b/.test(q);
    var targetDate = isTomorrow ? shiftDays(now, 1) : now;
    var targetISO = toISO(targetDate);
    var horizonISO = toISO(shiftDays(now, 7));
    var dow = dowISO(targetDate);

    var openTasks = arr(rec.tasks).filter(function (t) { return !t.done; });
    var overdue = openTasks.filter(function (t) { return t.due_date && isoOf(t.due_date) < today; });
    var dueTarget = openTasks.filter(function (t) { return isoOf(t.due_date) === targetISO; });
    var upcoming = openTasks.filter(function (t) {
      var d = isoOf(t.due_date);
      return d && d > targetISO && d <= horizonISO;
    });
    var openQuests = arr(rec.quests).filter(function (x) {
      return x.status !== 'done' && (x.is_top3 && isoOf(x.top3_date) === targetISO || isoOf(x.due_date) === targetISO);
    });
    var dueRem = arr(rec.reminders).filter(function (r) {
      if (r.done) return false;
      var d = isoOf(r.due_date);
      return d && d <= horizonISO;
    }).sort(function (a, b) { return String(a.due_date || '').localeCompare(String(b.due_date || '')); });
    var classes = arr(rec.timetable).filter(function (b) { return Number(b.day_of_week) === dow; })
      .sort(function (a, b) { return String(a.start_time || '').localeCompare(String(b.start_time || '')); });

    var bullets = [];
    classes.slice(0, 6).forEach(function (c) {
      var span = fmtTime(c.start_time) + (c.end_time ? ('–' + fmtTime(c.end_time)) : '');
      bullets.push('Class: ' + (c.title || c.subject || 'Class') + (span ? (' (' + span + ')') : ''));
    });
    overdue.slice(0, 5).forEach(function (t) {
      bullets.push('Overdue task: ' + t.title + ' (due ' + fmtDate(isoOf(t.due_date)) + ')');
    });
    dueTarget.slice(0, 6).forEach(function (t) {
      bullets.push((isTomorrow ? 'Tomorrow task: ' : 'Due today: ') + t.title);
    });
    openQuests.slice(0, 4).forEach(function (x) {
      bullets.push('Quest: ' + x.title + (x.minutes ? (' (' + x.minutes + 'm)') : ''));
    });
    dueRem.slice(0, 5).forEach(function (r) {
      var amt = Number(r.amount) > 0 ? (' · ' + fmtInr(r.amount)) : '';
      bullets.push('Reminder: ' + r.title + ' (' + fmtDate(isoOf(r.due_date)) + amt + ')');
    });
    upcoming.slice(0, 4).forEach(function (t) {
      bullets.push('Upcoming task: ' + t.title + ' (' + fmtDate(isoOf(t.due_date)) + ')');
    });

    var dayWord = isTomorrow ? 'Kal' : 'Aaj';
    var summary = bullets.length === 0
      ? (dayWord + ' (' + DAYS[targetDate.getDay()] + ', ' + fmtDate(targetISO) + ') ke liye koi class, pending task ya upcoming reminder (agla 7 din) due nahi hai.')
      : (dayWord + ' (' + DAYS[targetDate.getDay()] + '): ' + classes.length + ' ' + (classes.length === 1 ? 'class' : 'classes') + ', ' + dueTarget.length + ' due tasks' + (overdue.length ? (', ' + overdue.length + ' overdue') : '') + (dueRem.length ? (', ' + dueRem.length + ' reminders within 7 days') : '') + '.');

    return {
      intent: 'due',
      mode: 'local',
      confidence: 'high',
      title: isTomorrow ? 'Tomorrow’s plan' : 'Today & upcoming due',
      rangeLabel: fmtDate(targetISO) + ' · next 7 days',
      summary: summary,
      bullets: bullets,
      stats: [
        { label: 'Classes', value: String(classes.length), tone: 'sky' },
        { label: 'Due ' + (isTomorrow ? 'tomorrow' : 'today'), value: String(dueTarget.length + openQuests.length), tone: 'butter' },
        { label: 'Overdue', value: String(overdue.length), tone: overdue.length ? 'blush' : 'sage' },
        { label: 'Reminders', value: String(dueRem.length), tone: 'lavender' },
      ],
      sources: [
        { label: 'Today', href: 'today.html' },
        { label: 'Tasks', href: 'tasks.html' },
        { label: 'Timetable', href: 'timetable.html' },
        { label: 'Reminders', href: 'reminders.html' },
      ],
      followUps: ['Tomorrow schedule', 'Habits status', 'Attendance check karo'],
    };
  }

  function answerHabits(q, rec, now) {
    var range = parseRange(q, now, 'this_week');
    var today = toISO(now);
    var habits = arr(rec.habits).filter(function (h) { return !h.archived; });
    if (!habits.length) {
      return {
        intent: 'habits',
        mode: 'local',
        confidence: 'high',
        title: 'Habits & streaks',
        rangeLabel: range.label,
        summary: 'Abhi koi active habit saved nahi hai. Habits page se ek chhoti daily habit add karo.',
        bullets: [],
        stats: [{ label: 'Active habits', value: '0', tone: 'plain' }],
        sources: [{ label: 'Open Habits', href: 'habits.html' }],
        followUps: ['Aaj kya due hai?', 'Weekly overview'],
      };
    }
    var logsByHabit = {};
    arr(rec.habitLogs).forEach(function (l) {
      var id = String(l.habit_id || '');
      if (!logsByHabit[id]) logsByHabit[id] = {};
      var d = isoOf(l.log_date || l.created_at);
      if (d) logsByHabit[id][d] = true;
    });
    var doneToday = 0;
    var bullets = habits.map(function (h) {
      var set = logsByHabit[String(h.id)] || {};
      var isToday = !!set[today];
      if (isToday) doneToday += 1;
      var inWin = Object.keys(set).filter(function (d) { return inRange(d, range); }).length;
      var st = streakOf(set, now);
      return h.name + ': ' + (isToday ? 'done today' : 'pending today') + ' · ' + inWin + ' ticks in range · ' + st + '-day streak';
    });
    return {
      intent: 'habits',
      mode: 'local',
      confidence: 'high',
      title: 'Habits & streaks',
      rangeLabel: range.label,
      summary: 'Aaj ' + doneToday + ' of ' + habits.length + ' active habits checked-in hain.',
      bullets: bullets,
      stats: [
        { label: 'Done today', value: doneToday + '/' + habits.length, tone: doneToday === habits.length ? 'sage' : 'butter' },
        { label: 'Active', value: String(habits.length), tone: 'sky' },
      ],
      sources: [{ label: 'Open Habits', href: 'habits.html' }, { label: 'Progress', href: 'progress.html' }],
      followUps: ['Aaj kya due hai?', 'Is hafte kitna padha?'],
    };
  }

  function answerGoals(q, rec) {
    var goals = arr(rec.goals);
    var active = goals.filter(function (g) { return !g.reached_at; })
      .sort(function (a, b) { return String(a.deadline || '9999').localeCompare(String(b.deadline || '9999')); });
    var reached = goals.filter(function (g) { return !!g.reached_at; });
    var bullets = active.slice(0, 8).map(function (g) {
      return g.title + (g.area ? (' · ' + g.area) : '') + (g.deadline ? (' (deadline ' + fmtDate(isoOf(g.deadline)) + ')') : '');
    });
    if (!bullets.length && reached.length) {
      reached.slice(0, 5).forEach(function (g) { bullets.push('Reached: ' + g.title); });
    }
    return {
      intent: 'goals',
      mode: 'local',
      confidence: 'high',
      title: 'Goals',
      rangeLabel: 'All recorded time',
      summary: goals.length === 0
        ? 'Abhi koi goal saved nahi hai.'
        : (active.length + ' active ' + (active.length === 1 ? 'goal' : 'goals') + ', ' + reached.length + ' reached.'),
      bullets: bullets,
      stats: [
        { label: 'Active', value: String(active.length), tone: 'butter' },
        { label: 'Reached', value: String(reached.length), tone: 'sage' },
      ],
      sources: [{ label: 'Open Goals', href: 'goals.html' }, { label: 'Quests', href: 'quests.html' }],
      followUps: ['Aaj kya due hai?', 'Weekly overview'],
    };
  }

  function answerSummary(rec, now) {
    var st = answerStudy('this week', rec, now);
    var att = answerAttendance('all time', rec, now);
    var bud = answerBudget('this month', rec, now);
    var due = answerDue('today', rec, now);
    var hab = answerHabits('this week', rec, now);
    var bullets = [
      'Study (this week): ' + st.stats[0].value + ' across ' + st.stats[1].value + ' sessions',
      'Today: ' + due.summary,
      'Habits: ' + hab.summary,
      'Attendance: ' + att.summary,
      'Budget (this month): ' + bud.stats[0].value + ' spent',
    ];
    return {
      intent: 'summary',
      mode: 'local',
      confidence: 'high',
      title: 'Quick snapshot',
      rangeLabel: 'As of ' + fmtDate(toISO(now)),
      summary: 'Yeh tumhare real records ka instant summary hai (kuch bhi estimate ya guess nahi kiya gaya).',
      bullets: bullets,
      stats: [
        { label: 'Study (week)', value: st.stats[0].value, tone: 'sage' },
        { label: 'Overdue', value: due.stats[2].value, tone: due.stats[2].tone },
        { label: 'Habits today', value: hab.stats[0].value, tone: 'butter' },
        { label: 'Spent (month)', value: bud.stats[0].value, tone: 'peach' },
      ],
      sources: [
        { label: 'Today', href: 'today.html' },
        { label: 'Insights', href: 'insights.html' },
        { label: 'Attendance', href: 'attendance.html' },
        { label: 'Budget', href: 'budget.html' },
      ],
      followUps: ['Kya attendance 75% se kam hai?', 'Is hafte kitna padha?', 'Is mahine kitna kharch hua?'],
    };
  }

  function answerExams(rec, now) {
    var today = toISO(now);
    var rows = arr(rec.exams).filter(function (x) { return !x.archived; })
      .sort(function (a, b) { return String(a.exam_date).localeCompare(String(b.exam_date)); });
    var upcoming = rows.filter(function (x) { return String(x.exam_date) >= today; });
    if (!rows.length) {
      return { intent: 'exams', mode: 'local', confidence: 'high', title: 'Exams', rangeLabel: '', summary: 'Abhi koi exam added nahi hai.', bullets: [], stats: [], sources: [{ label: 'Exams', href: 'exams.html' }], followUps: ['Aaj kya due hai?', 'Weekly overview'] };
    }
    return {
      intent: 'exams', mode: 'local', confidence: 'high', title: 'Upcoming exams', rangeLabel: 'From ' + fmtDate(today),
      summary: upcoming.length + ' upcoming exam' + (upcoming.length === 1 ? '' : 's') + ' (' + rows.length + ' total saved).',
      bullets: (upcoming.length ? upcoming : rows).slice(0, 8).map(function (e) {
        return e.subject + (e.title ? (' — ' + e.title) : '') + ' · ' + fmtDate(e.exam_date) + (e.target_score ? (' (target ' + e.target_score + ')') : '');
      }),
      stats: [{ label: 'Upcoming', value: String(upcoming.length) }, { label: 'Total', value: String(rows.length) }],
      sources: [{ label: 'Exams', href: 'exams.html' }, { label: 'Study timer', href: 'study.html' }],
      followUps: ['Is hafte kitna padha?', 'My notes'],
    };
  }

  function answerNotes(rec) {
    var rows = arr(rec.notes).filter(function (n) { return !n.archived; });
    var pinned = rows.filter(function (n) { return n.pinned; });
    if (!rows.length) {
      return { intent: 'notes', mode: 'local', confidence: 'high', title: 'Notes', rangeLabel: '', summary: 'Abhi koi note save nahi hai.', bullets: [], stats: [], sources: [{ label: 'Notes', href: 'notes.html' }], followUps: ['Upcoming exams', 'Weekly overview'] };
    }
    var ordered = pinned.concat(rows.filter(function (n) { return !n.pinned; }));
    return {
      intent: 'notes', mode: 'local', confidence: 'high', title: 'Your notes', rangeLabel: '',
      summary: rows.length + ' note' + (rows.length === 1 ? '' : 's') + ' saved (' + pinned.length + ' pinned).',
      bullets: ordered.slice(0, 8).map(function (n) {
        return (n.pinned ? '[Pinned] ' : '') + n.title + (n.subject ? (' · ' + n.subject) : '');
      }),
      stats: [{ label: 'Notes', value: String(rows.length) }, { label: 'Pinned', value: String(pinned.length) }],
      sources: [{ label: 'Notes', href: 'notes.html' }],
      followUps: ['Upcoming exams', 'Active projects'],
    };
  }

  function answerProjects(rec) {
    var rows = arr(rec.projects);
    var active = rows.filter(function (p) { return p.status === 'active'; });
    if (!rows.length) {
      return { intent: 'projects', mode: 'local', confidence: 'high', title: 'Projects', rangeLabel: '', summary: 'Abhi koi project added nahi hai.', bullets: [], stats: [], sources: [{ label: 'Projects', href: 'projects.html' }], followUps: ['Goals', 'Aaj kya due hai?'] };
    }
    return {
      intent: 'projects', mode: 'local', confidence: 'high', title: 'Projects', rangeLabel: '',
      summary: active.length + ' active project' + (active.length === 1 ? '' : 's') + ' out of ' + rows.length + ' total.',
      bullets: rows.slice(0, 8).map(function (p) {
        return '[' + p.status + '] ' + p.title + (p.area ? (' · ' + p.area) : '') + (p.deadline ? (' · due ' + fmtDate(p.deadline)) : '');
      }),
      stats: [{ label: 'Active', value: String(active.length) }, { label: 'Total', value: String(rows.length) }],
      sources: [{ label: 'Projects', href: 'projects.html' }, { label: 'Goals', href: 'goals.html' }],
      followUps: ['Goals', 'Aaj kya due hai?'],
    };
  }

  function answerTrips(rec, now) {
    var today = toISO(now);
    var rows = arr(rec.trips).sort(function (a, b) { return String(a.start_date).localeCompare(String(b.start_date)); });
    var upcoming = rows.filter(function (t) { return String(t.start_date) >= today; });
    if (!rows.length) {
      return { intent: 'trips', mode: 'local', confidence: 'high', title: 'Travel & trips', rangeLabel: '', summary: 'Abhi koi trip planned nahi hai.', bullets: [], stats: [], sources: [{ label: 'Travel', href: 'travel.html' }], followUps: ['Is mahine kitna kharch hua?'] };
    }
    return {
      intent: 'trips', mode: 'local', confidence: 'high', title: 'Trips', rangeLabel: '',
      summary: upcoming.length + ' upcoming trip' + (upcoming.length === 1 ? '' : 's') + ' (' + rows.length + ' total).',
      bullets: (upcoming.length ? upcoming : rows).slice(0, 6).map(function (t) {
        return t.title + (t.destination ? (' (' + t.destination + ')') : '') + ' · ' + fmtDate(t.start_date) + (Number(t.budget_inr) > 0 ? (' · ' + fmtInr(t.budget_inr)) : '');
      }),
      stats: [{ label: 'Upcoming', value: String(upcoming.length) }, { label: 'Total', value: String(rows.length) }],
      sources: [{ label: 'Travel', href: 'travel.html' }, { label: 'Budget', href: 'budget.html' }],
      followUps: ['Is mahine kitna kharch hua?'],
    };
  }

  function answer(rawQuery, records, nowInput) {
    var now = nowInput instanceof Date && !isNaN(nowInput.getTime()) ? nowInput : new Date();
    var rec = records || {};
    var q = norm(rawQuery);
    if (!q) {
      return answerSummary(rec, now);
    }
    // Strict read-only guard before anything else
    if (/\b(delete|remove|drop|erase|clear all|add a|add task|add expense|create task|create habit|mark done|mark as done|complete my|update my|edit my|change my|hata do|delete karo|add karo|bana do|badal do|save karo)\b/.test(q)) {
      return answerWriteRefusal(q);
    }
    // Explicit open-ended planning prompts should flag low confidence so optional AI can help (when configured)
    var isOpenEnded = /\b(plan a|make a|write a|explain|why am i|motivate|advice|tips|strategy|how should i|schedule for|suggest|summarize my|help me prepare|kaise karu|kaise padhu|batao kaise)\b/.test(q);
    if (isOpenEnded) {
      var snap = answerSummary(rec, now);
      return {
        intent: 'unknown',
        mode: 'local',
        confidence: 'low',
        title: 'Open-ended question',
        rangeLabel: snap.rangeLabel,
        summary: 'Local mode sirf exact record lookups karta hai (study hours, attendance %, expenses, due items, habits, goals). Is question ka tailored plan/advice AI mode se milta hai (jab server par AI_API_KEY set ho). Tab tak tumhara current snapshot:',
        bullets: snap.bullets,
        stats: snap.stats,
        sources: snap.sources,
        followUps: ['Is hafte kitna padha?', 'Kya attendance 75% se kam hai?', 'Aaj kya due hai?'],
      };
    }
    if (/\b(attendance|attend|present|absent|bunk|75%|75|shortage|miss|hajiri)\b/.test(q)) return answerAttendance(q, rec, now);
    if (/\b(spend|spent|expense|expenses|kharch|kharcha|budget|paisa|paise|rupee|income|saved|saving|money|category|₹)\b/.test(q)) return answerBudget(q, rec, now);
    if (/\b(study|studied|padha|padhai|focus|hours|hour|minutes|ghante|ghanta|pomodoro|session|sessions)\b/.test(q)) return answerStudy(q, rec, now);
    if (/\b(habit|habits|aadat|streak|streaks|consistency)\b/.test(q)) return answerHabits(q, rec, now);
    if (/\b(exam|exams|pariksha|test|tests|midsem|mid-sem|syllabus|revision)\b/.test(q)) return answerExams(rec, now);
    if (/\b(note|notes|notebook)\b/.test(q)) return answerNotes(rec);
    if (/\b(project|projects|milestone|milestones|submission)\b/.test(q)) return answerProjects(rec);
    if (/\b(trip|trips|travel|packing|yatra|journey)\b/.test(q)) return answerTrips(rec, now);
    if (/\b(goal|goals|target|lakshya|reached)\b/.test(q)) return answerGoals(q, rec);
    if (/\b(due|overdue|pending|deadline|task|tasks|kaam|assignment|class|classes|timetable|schedule|lecture|reminder|reminders|bill|bills|fee|fees|quest|quests|top 3|tomorrow|today|aaj|kya hai|kya karna)\b/.test(q)) return answerDue(q, rec, now);
    if (/\b(summary|overview|brief|briefing|report|recap|snapshot|status|kaisa raha|help|hi|hello)\b/.test(q)) return answerSummary(rec, now);

    return {
      intent: 'unknown',
      mode: 'local',
      confidence: 'low',
      title: 'Try a record question',
      rangeLabel: '',
      summary: 'Yeh sawal local record filters se match nahi hua. Main study time, attendance (75% rule), budget/expenses, aaj ke due tasks/classes/reminders, habits, aur goals ke exact numbers bata sakta hoon.',
      bullets: [
        '“Is hafte kitna padha?” (ya subject ka naam jodo)',
        '“Kya attendance 75% se kam hai?”',
        '“Is mahine kitna kharch hua?”',
        '“Aaj kya due hai?” / “Tomorrow schedule”',
        '“Habits status” / “Goals”',
      ],
      stats: [],
      sources: [{ label: 'Today', href: 'today.html' }, { label: 'Insights', href: 'insights.html' }],
      followUps: ['Weekly overview', 'Is hafte kitna padha?', 'Kya attendance 75% se kam hai?', 'Aaj kya due hai?'],
    };
  }

  /* Compact, privacy-minimised JSON summary for the optional AI Edge Function.
     Explicitly excludes email, phone, DOB, guardian info, and private journal entries. */
  function buildContextSummary(records, nowInput) {
    var now = nowInput instanceof Date && !isNaN(nowInput.getTime()) ? nowInput : new Date();
    var rec = records || {};
    var today = toISO(now);
    var wk = parseRange('this week', now, 'this_week');
    var mo = parseRange('this month', now, 'this_month');
    var studyBySub = {};
    arr(rec.studySessions).concat(arr(rec.focusSessions)).forEach(function (s) {
      if (!inRange(isoOf(s.started_at || s.created_at), wk)) return;
      var k = String(s.subject || s.label || 'Focus').trim().slice(0, 40) || 'Focus';
      studyBySub[k] = (studyBySub[k] || 0) + Math.max(0, Number(s.minutes) || 0);
    });
    var att = computeAttendance(rec.attendance).slice(0, 20).map(function (a) {
      return { subject: a.subject.slice(0, 40), present: a.present, total: a.total, pct: a.pct, need_for_75: a.needFor75 };
    });
    var expByCat = {};
    var expTotal = 0;
    arr(rec.expenses).forEach(function (e) {
      if (!inRange(isoOf(e.spend_date || e.created_at), mo)) return;
      var amt = Math.max(0, Number(e.amount) || 0);
      var c = String(e.category || 'Other').trim().slice(0, 30) || 'Other';
      expByCat[c] = (expByCat[c] || 0) + amt;
      expTotal += amt;
    });
    var openTasks = arr(rec.tasks).filter(function (t) { return !t.done; })
      .sort(function (a, b) { return String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')); })
      .slice(0, 25)
      .map(function (t) { return { title: String(t.title || '').slice(0, 80), due_date: isoOf(t.due_date) || null }; });
    var classesToday = arr(rec.timetable).filter(function (b) { return Number(b.day_of_week) === dowISO(now); })
      .sort(function (a, b) { return String(a.start_time || '').localeCompare(String(b.start_time || '')); })
      .slice(0, 12)
      .map(function (b) { return { title: String(b.title || b.subject || '').slice(0, 50), start: fmtTime(b.start_time), end: fmtTime(b.end_time) }; });
    var logsByHabit = {};
    arr(rec.habitLogs).forEach(function (l) {
      var id = String(l.habit_id || '');
      if (!logsByHabit[id]) logsByHabit[id] = {};
      var d = isoOf(l.log_date || l.created_at);
      if (d) logsByHabit[id][d] = true;
    });
    var habits = arr(rec.habits).filter(function (h) { return !h.archived; }).slice(0, 20).map(function (h) {
      var set = logsByHabit[String(h.id)] || {};
      return { name: String(h.name || '').slice(0, 50), done_today: !!set[today], streak_days: streakOf(set, now) };
    });
    var goals = arr(rec.goals).filter(function (g) { return !g.reached_at; }).slice(0, 12).map(function (g) {
      return { title: String(g.title || '').slice(0, 70), area: g.area || null, deadline: isoOf(g.deadline) || null };
    });
    var reminders = arr(rec.reminders).filter(function (r) { return !r.done; })
      .sort(function (a, b) { return String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')); })
      .slice(0, 15)
      .map(function (r) { return { title: String(r.title || '').slice(0, 60), due_date: isoOf(r.due_date) || null, amount: Number(r.amount) || 0 }; });

    return {
      as_of: today,
      weekday: DAYS[now.getDay()],
      study_minutes_this_week_by_subject: studyBySub,
      attendance: att,
      month_spend_inr: Math.round(expTotal),
      month_spend_by_category: expByCat,
      open_tasks: openTasks,
      classes_today: classesToday,
      habits: habits,
      active_goals: goals,
      upcoming_reminders: reminders,
    };
  }

  return {
    answer: answer,
    buildContextSummary: buildContextSummary,
    computeAttendance: computeAttendance,
    parseRange: parseRange,
    fmtMin: fmtMin,
    fmtInr: fmtInr,
    toISO: toISO,
  };
});
