/* Unit tests for the read-only Study Assistant core engine (public/assets/js/assistant-core.js).
   Run: node scripts/test-assistant-core.mjs
   No dependencies — uses node:assert. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', 'public', 'assets', 'js', 'assistant-core.js'), 'utf8');
const mod = { exports: {} };
new Function('module', 'exports', 'self', src)(mod, mod.exports, undefined);
const CORE = mod.exports;
assert.ok(CORE && typeof CORE.answer === 'function', 'assistant-core did not export answer');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  ok ', name);
}

// Fixed Thursday, 17 Dec 2026 (local noon to avoid timezone shifts)
const NOW = new Date(2026, 11, 17, 12, 0, 0);

const SAMPLE = {
  subjects: [{ name: 'Thermodynamics' }, { name: 'Calculus' }, { name: 'Physics' }],
  studySessions: [
    { subject: 'Thermodynamics', label: 'Unit 3', minutes: 90, started_at: '2026-12-15T10:00:00Z' },
    { subject: 'Calculus', label: 'Integrals', minutes: 45, started_at: '2026-12-17T08:00:00Z' },
    { subject: 'Thermodynamics', label: 'Old week', minutes: 120, started_at: '2026-12-08T10:00:00Z' },
  ],
  focusSessions: [
    { label: 'Thermodynamics revision', minutes: 30, started_at: '2026-12-16T18:00:00Z' },
  ],
  attendance: [
    // Physics: 2/4 = 50% -> needs 3*4 - 4*2 = 4 consecutive classes (6/8 = 75%)
    { subject: 'Physics', attend_date: '2026-12-01', status: 'present' },
    { subject: 'Physics', attend_date: '2026-12-02', status: 'present' },
    { subject: 'Physics', attend_date: '2026-12-03', status: 'absent' },
    { subject: 'Physics', attend_date: '2026-12-04', status: 'absent' },
    // Calculus: 4/4 = 100% -> can safely miss floor((16-12)/3) = 1 class (4/5 = 80%)
    { subject: 'Calculus', attend_date: '2026-12-01', status: 'present' },
    { subject: 'Calculus', attend_date: '2026-12-02', status: 'present' },
    { subject: 'Calculus', attend_date: '2026-12-03', status: 'present' },
    { subject: 'Calculus', attend_date: '2026-12-04', status: 'present' },
  ],
  expenses: [
    { amount: 450, category: 'Food', spend_date: '2026-12-10' },
    { amount: 1200, category: 'Books', spend_date: '2026-12-14' },
    { amount: 250, category: 'Food', spend_date: '2026-12-17' },
    { amount: 900, category: 'Food', spend_date: '2026-11-20' },
  ],
  income: [
    { amount: 5000, day: '2026-12-01', note: 'Pocket money' },
  ],
  tasks: [
    { title: 'Submit lab record', due_date: '2026-12-15', done: false },
    { title: 'Finish problem set 4', due_date: '2026-12-17', done: false },
    { title: 'Prepare seminar slides', due_date: '2026-12-20', done: false },
    { title: 'Already completed task', due_date: '2026-12-10', done: true },
  ],
  quests: [
    { title: 'Revise Carnot cycle', minutes: 25, is_top3: true, top3_date: '2026-12-17', status: 'open' },
  ],
  reminders: [
    { title: 'Hostel mess fee', due_date: '2026-12-19', amount: 3200, done: false },
    { title: 'Far future reminder', due_date: '2027-02-01', amount: 0, done: false },
  ],
  timetable: [
    { day_of_week: 4, start_time: '09:00:00', end_time: '10:00:00', title: 'Thermodynamics', subject: 'Thermodynamics' },
    { day_of_week: 5, start_time: '11:00:00', end_time: '12:00:00', title: 'Calculus', subject: 'Calculus' },
  ],
  habits: [
    { id: 'h1', name: 'Read 20 pages', archived: false },
    { id: 'h2', name: 'Drink water', archived: false },
    { id: 'h3', name: 'Old archived habit', archived: true },
  ],
  habitLogs: [
    { habit_id: 'h1', log_date: '2026-12-17' },
    { habit_id: 'h1', log_date: '2026-12-16' },
    { habit_id: 'h1', log_date: '2026-12-15' },
    { habit_id: 'h2', log_date: '2026-12-16' },
  ],
  goals: [
    { title: 'Score 9+ SGPA', area: 'Study', deadline: '2027-05-01', reached_at: null },
    { title: 'Finish DSA basics', area: 'Career', deadline: '2026-10-01', reached_at: '2026-09-28T00:00:00Z' },
  ],
};

test('fmtMin formats minutes and hours cleanly', () => {
  assert.equal(CORE.fmtMin(0), '0m');
  assert.equal(CORE.fmtMin(45), '45m');
  assert.equal(CORE.fmtMin(120), '2h');
  assert.equal(CORE.fmtMin(165), '2h 45m');
});

test('fmtInr formats Indian rupee grouping', () => {
  assert.equal(CORE.fmtInr(0), '₹0');
  assert.equal(CORE.fmtInr(1900), '₹1,900');
  assert.equal(CORE.fmtInr(125000), '₹1,25,000');
  assert.equal(CORE.fmtInr(-450), '-₹450');
});

test('study this week combines study + focus sessions and excludes last week', () => {
  const r = CORE.answer('Is hafte kitna padha?', SAMPLE, NOW);
  assert.equal(r.intent, 'study');
  assert.equal(r.confidence, 'high');
  assert.equal(r.stats[0].value, '2h 45m'); // 90 + 45 + 30 = 165m
  assert.equal(r.stats[1].value, '3');
});

test('study with subject filter matches Thermodynamics across study + focus', () => {
  const r = CORE.answer('Is hafte Thermodynamics kitna padha?', SAMPLE, NOW);
  assert.equal(r.intent, 'study');
  assert.equal(r.stats[0].value, '2h'); // 90 + 30
  assert.match(r.title, /Thermodynamics/);
});

test('study last week returns previous Monday–Sunday window', () => {
  const r = CORE.answer('Pichle hafte kitna padha?', SAMPLE, NOW);
  assert.equal(r.stats[0].value, '2h'); // 120m on Dec 8
});

test('study today returns only Dec 17 sessions', () => {
  const r = CORE.answer('How much did I study today?', SAMPLE, NOW);
  assert.equal(r.stats[0].value, '45m');
});

test('attendance computes exact 75% recovery and safe-miss buffer', () => {
  const r = CORE.answer('Kya attendance 75% se kam hai?', SAMPLE, NOW);
  assert.equal(r.intent, 'attendance');
  assert.equal(r.stats[0].value, '75%'); // 6/8
  assert.equal(r.stats[1].value, '1'); // Physics below 75%
  assert.ok(r.bullets.some((b) => /Physics.*50%.*4 classes/.test(b)), r.bullets.join(' | '));
  assert.ok(r.bullets.some((b) => /Calculus.*100%.*1 miss/.test(b)), r.bullets.join(' | '));
});

test('attendance filters to a single subject when named', () => {
  const r = CORE.answer('Physics attendance status', SAMPLE, NOW);
  assert.equal(r.bullets.length, 1);
  assert.match(r.bullets[0], /Physics/);
});

test('attendance handles empty records honestly', () => {
  const r = CORE.answer('attendance check', {}, NOW);
  assert.equal(r.stats[0].value, '0');
  assert.match(r.summary, /koi attendance entry logged nahi/i);
});

test('budget this month totals expenses, income, net, and excludes last month', () => {
  const r = CORE.answer('Is mahine kitna kharch hua?', SAMPLE, NOW);
  assert.equal(r.intent, 'budget');
  assert.equal(r.stats[0].value, '₹1,900'); // 450 + 1200 + 250
  assert.equal(r.stats[2].value, '₹5,000');
  assert.equal(r.stats[3].value, '₹3,100');
  assert.match(r.bullets[0], /Books: ₹1,200/);
});

test('budget filters by category name (Food)', () => {
  const r = CORE.answer('Food par kitna kharch hua is mahine?', SAMPLE, NOW);
  assert.equal(r.stats[0].value, '₹700'); // 450 + 250
});

test('budget last month returns November expenses only', () => {
  const r = CORE.answer('Pichle mahine kitna kharch hua?', SAMPLE, NOW);
  assert.equal(r.stats[0].value, '₹900');
});

test('due today lists classes, overdue, due today, quests, and 7-day reminders (not done/far)', () => {
  const r = CORE.answer('Aaj kya due hai?', SAMPLE, NOW);
  assert.equal(r.intent, 'due');
  assert.equal(r.stats[0].value, '1'); // Thursday class: Thermodynamics
  assert.equal(r.stats[1].value, '2'); // 1 task + 1 top3 quest
  assert.equal(r.stats[2].value, '1'); // 1 overdue
  assert.equal(r.stats[3].value, '1'); // hostel mess fee within 7d
  assert.ok(!r.bullets.some((b) => /Already completed/.test(b)));
  assert.ok(!r.bullets.some((b) => /Far future/.test(b)));
});

test('tomorrow schedule picks Friday classes', () => {
  const r = CORE.answer('Tomorrow schedule', SAMPLE, NOW);
  assert.ok(r.bullets.some((b) => /Class: Calculus/.test(b)));
});

test('habits excludes archived and calculates active streaks (today or yesterday)', () => {
  const r = CORE.answer('Habits status', SAMPLE, NOW);
  assert.equal(r.intent, 'habits');
  assert.equal(r.stats[0].value, '1/2');
  assert.ok(r.bullets.some((b) => /Read 20 pages.*done today.*3-day streak/.test(b)));
  assert.ok(r.bullets.some((b) => /Drink water.*pending today.*1-day streak/.test(b)));
  assert.ok(!r.bullets.some((b) => /archived/i.test(b)));
});

test('goals reports active and reached counts', () => {
  const r = CORE.answer('My goals', SAMPLE, NOW);
  assert.equal(r.intent, 'goals');
  assert.equal(r.stats[0].value, '1');
  assert.equal(r.stats[1].value, '1');
});

test('write refusal blocks delete/add/edit requests and links to relevant page', () => {
  const r = CORE.answer('Delete my Physics task', SAMPLE, NOW);
  assert.equal(r.intent, 'write_refusal');
  assert.equal(r.confidence, 'refusal');
  assert.ok(r.sources.some((s) => s.href === 'tasks.html'));
});

test('Hinglish write refusal works (add karo / hata do)', () => {
  const r = CORE.answer('Ek naya expense add karo', SAMPLE, NOW);
  assert.equal(r.intent, 'write_refusal');
  assert.ok(r.sources.some((s) => s.href === 'budget.html'));
});

test('open-ended planning prompt returns low confidence so optional AI can handle it', () => {
  const r = CORE.answer('Plan a 3-day revision schedule for my weakest subject', SAMPLE, NOW);
  assert.equal(r.confidence, 'low');
  assert.ok(r.bullets.length >= 4); // includes real snapshot
});

test('summary returns multi-domain snapshot with real numbers', () => {
  const r = CORE.answer('Weekly overview', SAMPLE, NOW);
  assert.equal(r.intent, 'summary');
  assert.equal(r.stats[0].value, '2h 45m');
  assert.equal(r.stats[3].value, '₹1,900');
});

test('buildContextSummary omits PII and private journal data', () => {
  const ctx = CORE.buildContextSummary({ ...SAMPLE, email: 'secret@example.com', dob: '2004-01-01', journal: [{ body: 'private' }] }, NOW);
  const s = JSON.stringify(ctx);
  assert.ok(!s.includes('secret@example.com'));
  assert.ok(!s.includes('2004-01-01'));
  assert.ok(!s.includes('private'));
  assert.equal(ctx.month_spend_inr, 1900);
  assert.equal(ctx.as_of, '2026-12-17');
});

test('handles empty/null/garbage input safely without throwing', () => {
  assert.equal(CORE.answer('', null, NOW).intent, 'summary');
  assert.equal(CORE.answer(null, undefined, null).intent, 'summary');
  assert.equal(CORE.answer('xyzzy blarg foo', {}, NOW).confidence, 'low');
});

test('answers exams, notes, projects, and trips with links', () => {
  const extra = {
    exams: [{ subject: 'DBMS', title: 'End-sem', exam_date: '2026-12-28', target_score: '90%', archived: false }],
    notes: [{ title: 'Thermo Law 1', subject: 'Physics', pinned: true, archived: false }],
    projects: [{ title: 'Zefox App', area: 'Personal', status: 'active', deadline: '2027-01-05' }],
    trips: [{ title: 'Home visit', destination: 'Patna', start_date: '2026-12-30', budget_inr: 2500 }],
  };
  const ex = CORE.answer('Upcoming exams', extra, NOW);
  assert.equal(ex.intent, 'exams'); assert.match(ex.summary, /1 upcoming exam/); assert.ok(ex.sources.some((s) => s.href === 'exams.html'));
  const nt = CORE.answer('Show my notes', extra, NOW);
  assert.equal(nt.intent, 'notes'); assert.match(nt.summary, /1 note.*1 pinned/); assert.ok(nt.sources.some((s) => s.href === 'notes.html'));
  const pr = CORE.answer('Active projects', extra, NOW);
  assert.equal(pr.intent, 'projects'); assert.match(pr.summary, /1 active project/); assert.ok(pr.sources.some((s) => s.href === 'projects.html'));
  const tr = CORE.answer('My trips', extra, NOW);
  assert.equal(tr.intent, 'trips'); assert.match(tr.summary, /1 upcoming trip/); assert.ok(tr.sources.some((s) => s.href === 'travel.html'));
});

console.log(`\n${passed} assistant-core assertions passed`);
