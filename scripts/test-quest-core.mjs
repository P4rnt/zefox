/* Unit tests for the Second Brain Quest pure logic (public/assets/js/quest-core.js).
   Run: node scripts/test-quest-core.mjs
   No dependencies — uses node:assert. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/* The repo is "type": "module", so evaluate the UMD file with a fake CommonJS module object. */
const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', 'public', 'assets', 'js', 'quest-core.js'), 'utf8');
const mod = { exports: {} };
new Function('module', 'exports', 'self', src)(mod, mod.exports, undefined);
const CORE = mod.exports;
assert.ok(CORE && typeof CORE.levelInfo === 'function', 'quest-core did not export levelInfo');

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (err) { console.error('FAIL  ' + name + '\n      ' + (err && err.message)); process.exitCode = 1; }
}

/* ---- levels: level n spans 100*n XP ---- */
t('levelInfo(0) → L1, 0/100', () => {
  const l = CORE.levelInfo(0);
  assert.equal(l.level, 1); assert.equal(l.into, 0); assert.equal(l.span, 100); assert.equal(l.toNext, 100);
});
t('levelInfo(99) → L1, 99/100', () => {
  const l = CORE.levelInfo(99); assert.equal(l.level, 1); assert.equal(l.into, 99); assert.equal(l.toNext, 1);
});
t('levelInfo(100) → L2, 0/200', () => {
  const l = CORE.levelInfo(100); assert.equal(l.level, 2); assert.equal(l.into, 0); assert.equal(l.span, 200);
});
t('levelInfo(300) → L3, 0/300', () => {
  const l = CORE.levelInfo(300); assert.equal(l.level, 3); assert.equal(l.into, 0); assert.equal(l.span, 300);
});
t('levelInfo(2255) → level 7, 155 into span 700 (matches copy)', () => {
  const l = CORE.levelInfo(2255);
  assert.equal(l.level, 7); assert.equal(l.into, 155); assert.equal(l.span, 700); assert.equal(l.toNext, 545);
  assert.equal(l.pct, 22);
});
t('levelInfo(2100) → L7 start (2100 = 100*(1+2+3+4+5+6))', () => {
  const l = CORE.levelInfo(2100); assert.equal(l.level, 7); assert.equal(l.into, 0); assert.equal(l.span, 700);
});
t('levelInfo clamps negatives & junk', () => {
  assert.equal(CORE.levelInfo(-50).level, 1);
  assert.equal(CORE.levelInfo('abc').level, 1);
  assert.equal(CORE.levelInfo(undefined).into, 0);
});
t('level title wraps every 12 levels with a lap number', () => {
  assert.equal(CORE.levelInfo(0).title, 'First Step');
  assert.equal(CORE.levelInfo(7800).level, 13); // 100*(1..12) = 7800 → start of L13
  assert.equal(CORE.levelInfo(7800).title, 'First Step 2');
});

/* ---- xp / coins ---- */
t('xpForEnergy: low 10, medium 20, high 40, unknown defaults to 20', () => {
  assert.equal(CORE.xpForEnergy('low'), 10);
  assert.equal(CORE.xpForEnergy('medium'), 20);
  assert.equal(CORE.xpForEnergy('high'), 40);
  assert.equal(CORE.xpForEnergy('nope'), 20);
  assert.equal(CORE.xpForEnergy(undefined), 20);
});
t('coinsFor = round(xp / 10)', () => {
  assert.equal(CORE.coinsFor(0), 0);
  assert.equal(CORE.coinsFor(2255), 226);
  assert.equal(CORE.coinsFor(14), 1);
  assert.equal(CORE.coinsFor(-100), 0);
});

/* ---- missions ---- */
t('missionsFor returns the 5 daily missions', () => {
  const m = CORE.missionsFor({});
  assert.equal(m.length, 5);
  assert.deepEqual(m.map((x) => x.id), ['checkin', 'top3', 'focus', 'habits', 'win']);
  assert.ok(m.every((x) => x.done === false));
});
t('missionsFor marks thresholds (3 habits, 1 top3, 1 focus, 1 win, checkin)', () => {
  const m = CORE.missionsFor({ checkin: true, top3Done: 1, focusSessions: 1, habitTicks: 3, wins: 1 });
  assert.ok(m.every((x) => x.done === true));
  assert.equal(CORE.missionsAllDone(m), true);
  const two = CORE.missionsFor({ habitTicks: 2, wins: 1 });
  assert.equal(CORE.missionsAllDone(two), false);
  assert.equal(two.find((x) => x.id === 'habits').done, false);
});
t('missionsAllDone is false for empty list; BONUS_XP is 50', () => {
  assert.equal(CORE.missionsAllDone([]), false);
  assert.equal(CORE.BONUS_XP, 50);
});

/* ---- streak ---- */
t('streakFromDays counts consecutive days ending today', () => {
  assert.equal(CORE.streakFromDays(['2026-12-16', '2026-12-15', '2026-12-14'], '2026-12-16'), 3);
});
t('streakFromDays tolerates missing today but counts from yesterday', () => {
  assert.equal(CORE.streakFromDays(['2026-12-15', '2026-12-14'], '2026-12-16'), 2);
  assert.equal(CORE.streakFromDays(['2026-12-13'], '2026-12-16'), 0);
});
t('streakFromDays breaks on a gap, ignores duplicates and timestamps', () => {
  assert.equal(CORE.streakFromDays(['2026-12-16T10:00:00Z', '2026-12-16', '2026-12-15', '2026-12-13'], '2026-12-16'), 2);
  assert.equal(CORE.streakFromDays([], '2026-12-16'), 0);
});

/* ---- day helpers ---- */
t('lastNDays(7) ends today, oldest first, right labels', () => {
  const d = CORE.lastNDays(7, '2026-12-16');
  assert.equal(d.length, 7);
  assert.equal(d[0].day, '2026-12-10');
  assert.equal(d[6].day, '2026-12-16');
  assert.equal(d[6].label, 'Today');
  assert.equal(d[5].label, 'Tu'); // 15 Dec 2026 is a Tuesday
});
t('weekStartISO uses Monday as the start', () => {
  assert.equal(CORE.weekStartISO('2026-12-16'), '2026-12-14'); // Wed → Mon 14th
  assert.equal(CORE.weekStartISO('2026-12-14'), '2026-12-14');
  assert.equal(CORE.weekStartISO('2026-12-20'), '2026-12-14'); // Sun belongs to the week starting Mon 14th
});
t('habitsWeek counts ticks in the Monday–Sunday window', () => {
  const logs = [
    { log_date: '2026-12-13' }, // previous week — excluded
    { log_date: '2026-12-14' },
    { log_date: '2026-12-16' },
    { log_date: '2026-12-20' },
    { log_date: '2026-12-21' }, // next week — excluded
  ];
  const w = CORE.habitsWeek(4, logs, '2026-12-16');
  assert.equal(w.ticks, 3);
  assert.equal(w.possible, 28);
  assert.equal(w.pct, 11);
  assert.equal(w.start, '2026-12-14');
  assert.equal(w.end, '2026-12-21');
});

/* ---- badges ---- */
t('badgesFor: all 12 badges, none at zero, unlocks respect thresholds', () => {
  const none = CORE.badgesFor({});
  assert.equal(none.length, 12);
  assert.ok(none.every((b) => b.unlocked === false));
  const some = CORE.badgesFor({ questsDone: 25, streak: 7, focusMinutes: 600, habitTicks: 100, brainDumps: 20, wins: 10, usedReset: true, checkins: 7, level: 10 });
  assert.equal(some.length, 12);
  assert.ok(some.every((b) => b.unlocked === true));
  const one = CORE.badgesFor({ questsDone: 1 });
  assert.equal(one.find((b) => b.id === 'first-quest').unlocked, true);
  assert.equal(one.find((b) => b.id === 'quest-crusher').unlocked, false);
});

/* ---- labels ---- */
t('dueLabel: overdue, today, tomorrow, future', () => {
  assert.equal(CORE.dueLabel('2026-12-16', '2026-12-16'), 'Today');
  assert.equal(CORE.dueLabel('2026-12-17', '2026-12-16'), 'Tomorrow');
  assert.equal(CORE.dueLabel('2026-12-20', '2026-12-16'), 'In 4 days');
  assert.equal(CORE.dueLabel('2026-12-14', '2026-12-16'), 'Overdue by 2 days');
  assert.equal(CORE.dueLabel('2026-12-15', '2026-12-16'), 'Overdue by 1 day');
  assert.equal(CORE.dueLabel('', '2026-12-16'), '');
  assert.equal(CORE.dueLabel(null, '2026-12-16'), '');
});
t('fmtMinutes: minutes under an hour, hours above', () => {
  assert.equal(CORE.fmtMinutes(0), '0 min');
  assert.equal(CORE.fmtMinutes(45), '45 min');
  assert.equal(CORE.fmtMinutes(60), '1 h');
  assert.equal(CORE.fmtMinutes(90), '1.5 h');
  assert.equal(CORE.fmtMinutes(35.6), '36 min');
});
t('monthLabel: short month + day in en-IN', () => {
  assert.equal(CORE.monthLabel('2026-12-16'), '16 Dec');
  assert.equal(CORE.monthLabel(''), '');
});

console.log('\n' + passed + ' assertions passed');
