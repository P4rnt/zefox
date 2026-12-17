/* Screenshots for Step 20 (Second Brain Quest 2.0) — serves dist/ locally, stubs Firebase + Supabase REST
   with seeded sample data, and captures each new page to docs/screenshots/step20/*.jpg.
   Run: node scripts/shoot-quest2.mjs  (needs playwright-core + a chromium binary; CHROMIUM_PATH env) */
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const PUBLIC = join(ROOT, 'public');
const OUT = join(ROOT, 'docs', 'screenshots', 'step20');
const PORT = 4900 + Math.floor(Math.random() * 400);
const CHROMIUM = process.env.CHROMIUM_PATH || '/tmp/chromium';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain' };

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let p = decodeURIComponent(url.pathname);
    if (p === '/') p = '/index.html';
    let file = join(DIST, p);
    if (!existsSync(file)) file = join(PUBLIC, p);
    if (existsSync(file) && !file.endsWith('/')) {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(body);
    } else { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); }
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const { chromium } = await import('playwright-core');
const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const UID = 'shot-uid-1';
const T = new Date();
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = iso(T);
const addD = (n) => { const d = new Date(T); d.setDate(d.getDate() + n); return iso(d); };
const mon = today.slice(0, 8) + '01';

const DB = {
  zefox_profiles: [{ id: UID, full_name: 'Harsh Mishra', course: 'Mechanical Engineering', onboarding_completed_at: '2026-12-01T00:00:00Z' }],
  zefox_xp_events: [
    { user_id: UID, amount: 2255, reason: 'seed', ref_id: 'seed-1', day: addD(-4), created_at: T.toISOString() },
    { user_id: UID, amount: 20, reason: 'quest', ref_id: 'q1', day: today, created_at: T.toISOString() },
  ],
  zefox_quests: [
    { id: 1, title: 'Thermodynamics chapter 4 — first 10 pages', first_step: 'Open notes', energy: 'medium', minutes: 25, status: 'open', is_top3: true, top3_date: today, due_date: today, plan_time: '09:00', xp: 20, created_at: T.toISOString() },
    { id: 2, title: 'Submit lab record', first_step: 'Find the record file', energy: 'low', minutes: 10, status: 'open', is_top3: false, due_date: addD(2), plan_time: '14:00', xp: 10, created_at: T.toISOString() },
    { id: 3, title: 'Revise Physics formulas', first_step: 'List 5 formulas', energy: 'high', minutes: 40, status: 'done', is_top3: false, due_date: addD(-1), completed_at: T.toISOString(), xp: 40, created_at: T.toISOString() },
  ],
  zefox_reminders: [
    { id: 1, title: 'Hostel fees', kind: 'bill', due_date: addD(5), amount: 4500, recurrence: 'monthly', done: false },
    { id: 2, title: 'Phone recharge', kind: 'bill', due_date: addD(12), amount: 299, recurrence: 'monthly', done: false },
    { id: 3, title: 'Lab viva', kind: 'appointment', due_date: addD(3), amount: null, recurrence: 'none', done: false },
    { id: 4, title: 'Electricity bill', kind: 'bill', due_date: addD(-2), amount: 800, recurrence: 'monthly', done: false },
  ],
  zefox_timetable_blocks: [
    { id: 1, title: 'Thermodynamics', start_time: '09:00', end_time: '10:00', day_of_week: 1 },
    { id: 2, title: 'Machine Drawing lab', start_time: '11:00', end_time: '13:00', day_of_week: 3 },
    { id: 3, title: 'Maths III', start_time: '10:00', end_time: '11:00', day_of_week: 5 },
  ],
  zefox_goals: [
    { id: 1, title: 'Score 80% in Maths III', why: 'Keep my CGPA above 8', area: 'study', deadline: addD(24), reached_at: null, created_at: T.toISOString() },
    { id: 2, title: 'Run 3 km without stopping', why: 'Feel lighter and sleep better', area: 'health', deadline: addD(45), reached_at: null, created_at: T.toISOString() },
    { id: 3, title: 'Save ₹2000 this month', why: 'New drawing set', area: 'money', deadline: addD(14), reached_at: null, created_at: T.toISOString() },
  ],
  zefox_goal_steps: [
    { id: 1, goal_id: 1, name: 'Solve previous year paper', position: 0, done_at: T.toISOString() },
    { id: 2, goal_id: 1, name: 'Revise integration formulas', position: 1, done_at: null },
    { id: 3, goal_id: 2, name: 'Jog 1 km three times a week', position: 0, done_at: null },
    { id: 4, goal_id: 3, name: 'Skip one canteen meal a week', position: 0, done_at: T.toISOString() },
  ],
  zefox_vision_tiles: [
    { id: 1, kind: 'words', body: 'Calm mind, steady pace', caption: 'This year', position: 0 },
    { id: 2, kind: 'sticker', sticker: '🚀', caption: 'CGPA 8+', position: 1 },
    { id: 3, kind: 'goal', goal_id: 1, body: 'Score 80% in Maths III', caption: 'Goal', position: 2 },
    { id: 4, kind: 'sticker', sticker: '🧘', caption: 'Sleep by 11', position: 3 },
  ],
  zefox_meals: [
    { id: 1, name: 'Dal chawal', ingredients: 'dal, rice, tomato, salt', fav: true },
    { id: 2, name: 'Aloo paratha + curd', ingredients: 'atta, aloo, curd, butter', fav: false },
    { id: 3, name: 'Paneer bhurji + roti', ingredients: 'paneer, onion, roti', fav: true },
  ],
  zefox_meal_plan: [
    { id: 1, plan_date: addD(-1), slot: 'breakfast', meal_id: 2 },
    { id: 2, plan_date: addD(-1), slot: 'dinner', meal_id: 1 },
    { id: 3, plan_date: today, slot: 'breakfast', meal_id: 2 },
    { id: 4, plan_date: today, slot: 'dinner', meal_id: 3 },
  ],
  zefox_groceries: [
    { id: 1, name: 'Atta 5kg', aisle: 'grains', done: false },
    { id: 2, name: 'Paneer 250g', aisle: 'dairy', done: false },
    { id: 3, name: 'Tomato 1kg', aisle: 'vegetables', done: true },
  ],
  zefox_routines: [
    { id: 1, name: 'Morning reset', time_of_day: 'morning', days: [1, 2, 3, 4, 5, 6, 7], icon: '🌅' },
    { id: 2, name: 'Night wind-down', time_of_day: 'night', days: [1, 2, 3, 4, 5, 6, 7], icon: '🌙' },
  ],
  zefox_routine_steps: [
    { id: 1, routine_id: 1, name: 'Drink water', minutes: 2, position: 0 },
    { id: 2, routine_id: 1, name: 'Wash face + stretch', minutes: 5, position: 1 },
    { id: 3, routine_id: 1, name: 'Plan top 3', minutes: 5, position: 2 },
    { id: 4, routine_id: 2, name: 'Phone away', minutes: 2, position: 0 },
    { id: 5, routine_id: 2, name: 'Read 5 pages', minutes: 15, position: 1 },
  ],
  zefox_routine_logs: [{ id: 1, step_id: 1, log_date: today }],
  zefox_journal: [
    { id: 1, entry_date: today, mood: 4, energy: 4, good1: 'Woke up on time', good2: 'Finished one chapter', good3: 'Called a friend', win: 'Started before scrolling', good_q: 'Morning walk', drain_q: 'Late-night phone', free_text: 'Aaj thoda light feel hua. Kal maths pe focus.', stickers: ['☀️', '🌱'], handwriting: false },
    { id: 2, entry_date: addD(-1), mood: 3, energy: 2, good1: 'Went to class', good2: 'Ate properly', good3: 'Slept 7 hours', win: 'No snooze', good_q: 'Early dinner', drain_q: 'Too much screen', free_text: '', stickers: ['🌙'], handwriting: false },
    { id: 3, entry_date: addD(-2), mood: 5, energy: 4, good1: 'Lab record done', good2: 'Gym', good3: 'Movie night', win: 'Submitted on time', good_q: '', drain_q: '', free_text: 'Good day!', stickers: ['🔥'], handwriting: false },
  ],
  zefox_cleaning_zones: [
    { id: 1, name: 'Study desk', icon: '📚' },
    { id: 2, name: 'Bedroom', icon: '🛏' },
  ],
  zefox_cleaning_tasks: [
    { id: 1, zone_id: 1, name: 'Clear paper stack', every_n: 3, every_unit: 'day', last_done: addD(-5) },
    { id: 2, zone_id: 1, name: 'Wipe desk', every_n: 7, every_unit: 'day', last_done: addD(-2) },
    { id: 3, zone_id: 2, name: 'Change bedsheet', every_n: 7, every_unit: 'day', last_done: addD(-8) },
    { id: 4, zone_id: 2, name: 'Dust shelf', every_n: 14, every_unit: 'day', last_done: addD(-4) },
  ],
  zefox_selfcare_water: [
    { id: 1, day: addD(-2), glasses: 6, goal: 8 }, { id: 2, day: addD(-1), glasses: 8, goal: 8 },
    { id: 3, day: today, glasses: 3, goal: 8 },
  ],
  zefox_selfcare_movement: [
    { id: 1, day: today, kind: 'Yoga', minutes: 20, created_at: T.toISOString() },
    { id: 2, day: addD(-1), kind: 'Walk', minutes: 35, created_at: T.toISOString() },
  ],
  zefox_selfcare_care: [
    { id: 1, item: '10 min sunlight', position: 0 }, { id: 2, item: 'No phone first 30 min', position: 1 },
    { id: 3, item: 'Stretch before bed', position: 2 }, { id: 4, item: 'Call family once a week', position: 3 },
  ],
  zefox_selfcare_care_logs: [{ id: 1, care_id: 1, log_date: today }],
  zefox_cycle_settings: [{ user_id: UID, cycle_length: 28, period_length: 5, last_start: addD(-9) }],
  zefox_cycle: [{ id: 1, user_id: UID, day: addD(-9), flow: 'medium', symptoms: [], note: null }, { id: 2, user_id: UID, day: addD(-8), flow: 'light', symptoms: [], note: null }],
  zefox_toolkit_boosts: [{ id: 1, user_id: UID, kind: 'starters', body: 'Stretch 30 seconds' }],
  zefox_toolkit_rewards: [
    { id: 1, user_id: UID, title: '30 min gaming', coins: 20, claimed_at: null },
    { id: 2, user_id: UID, title: 'Favourite snack', coins: 10, claimed_at: T.toISOString() },
  ],
  zefox_wins: [{ id: 1, user_id: UID, body: 'Answered the 3-mark question', created_at: T.toISOString() }, { id: 2, user_id: UID, body: 'Slept before 11', created_at: addD(-1) + 'T00:00:00Z' }],
  zefox_expenses: [
    { id: 1, user_id: UID, amount: 120, category: 'food', note: 'Canteen lunch', spend_date: addD(-1) },
    { id: 2, user_id: UID, amount: 260, category: 'stationery', note: 'Drawing sheets', spend_date: today },
    { id: 3, user_id: UID, amount: 299, category: 'recharge', note: 'Data pack', spend_date: mon },
    { id: 4, user_id: UID, amount: 80, category: 'travel', note: 'Auto', spend_date: addD(-3) },
    { id: 5, user_id: UID, amount: 450, category: 'fun', note: 'Movie', spend_date: addD(-20) },
  ],
  zefox_budget_income: [
    { id: 1, user_id: UID, day: mon, amount: 8000, note: 'Pocket money' },
    { id: 2, user_id: UID, day: addD(-35), amount: 6000, note: 'Pocket money' },
  ],
  zefox_theme_settings: [{ user_id: UID, theme: 'lavender-cloud', style: 'soft', title_font: 'display', background: 'plain', banner_icon: '🌙', sections: {}, language: 'hinglish', currency: 'INR', sound: true, name: 'Harsh' }],
  zefox_home_banner: [{ user_id: UID, icon: '🌙', greeting: '' }],
  zefox_vision: [{ user_id: UID, year: 2027, word: 'Consistent', line: 'Roz thoda, har hafte zyada', image_urls: [] }],
  zefox_habits: [], zefox_habit_logs: [], zefox_checkins: [], zefox_braindump: [], zefox_focus_sessions: [], zefox_focus_distractions: [], zefox_tasks: [],
};

const STUB_FIREBASE = `(function(){
  var user = { uid: '${UID}', email: 'harsh@example.com', displayName: 'Harsh Mishra', emailVerified: true,
    getIdToken: function(){ return Promise.resolve('stub-token'); }, getIdTokenResult: function(){ return Promise.resolve({ claims: { role: 'authenticated' } }); } };
  function authModel(){ return {
    currentUser: user,
    onAuthStateChanged: function(cb){ setTimeout(function(){ cb(user); }, 0); return function(){}; },
    signOut: function(){ return Promise.resolve(); },
    sendEmailVerification: function(){ return Promise.resolve(); },
  }; }
  authModel.EmailAuthProvider = { credential: function(){} }; authModel.GoogleAuthProvider = { credential: function(){} };
  window.firebase = { initializeApp: function(){}, apps: [1], auth: authModel };
})();`;

/* serviceWorkers blocked: the harness reuses one context, and the PWA precache would serve cached pages */
const page = await (await browser.newContext({ viewport: { width: 1320, height: 940 }, deviceScaleFactor: 1, serviceWorkers: 'block' })).newPage();
await page.route('**/assets/vendor/firebase-*.js', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: STUB_FIREBASE }));
await page.route('**/rest/v1/client_errors**', (route) => route.fulfill({ status: 201, body: '' }));
await page.route('**/rest/v1/**', async (route) => {
  const req = route.request();
  const url = new URL(req.url());
  const table = url.pathname.split('/rest/v1/')[1].split('/')[0];
  const method = req.method();
  if (table.startsWith('admin_') || table === 'zefox_admins') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  if (!DB[table]) DB[table] = [];
  if (method === 'GET') {
    let rows = DB[table].slice();
    for (const [k, v] of url.searchParams) {
      if (k === 'select' || k === 'order' || k === 'limit' || k === 'on_conflict' || k === 'offset') continue;
      const m = String(v).match(/^(gte|lte|gt|lt|eq)\.(.*)$/);
      if (m) {
        const [, op, val] = m;
        rows = rows.filter((r) => { const a = String(r[k] == null ? '' : r[k]); if (op === 'eq') return a === decodeURIComponent(val); if (op === 'gte') return a >= val; if (op === 'lte') return a <= val; if (op === 'gt') return a > val; return a < val; });
      }
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows) });
  }
  if (method === 'POST') {
    let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
    const rows = Array.isArray(body) ? body : [body];
    const prefer = req.headers()['prefer'] || '';
    rows.forEach((r) => { if (url.searchParams.get('on_conflict')) { const keys = url.searchParams.get('on_conflict').split(','); const hit = DB[table].find((x) => keys.every((k) => String(x[k]) === String(r[k]))); if (hit) { Object.assign(hit, r); return; } } r.id = r.id || (Date.now() + Math.floor(Math.random() * 1000)); r.created_at = r.created_at || new Date().toISOString(); DB[table].push(r); });
    return route.fulfill({ status: 201, contentType: 'application/json', body: prefer.includes('return=minimal') ? '' : JSON.stringify(Array.isArray(body) ? body : [body]) });
  }
  if (method === 'PATCH' || method === 'DELETE') {
    let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
    const match = (row) => { for (const [k, v] of url.searchParams) { if (['on_conflict', 'select'].includes(k)) continue; const mm = String(v).match(/^(eq)\.(.*)$/); if (mm && String(row[k]) !== decodeURIComponent(mm[2])) return false; if (v === 'is.null' && row[k] != null) return false; } return true; };
    if (method === 'PATCH') DB[table].filter(match).forEach((r) => Object.assign(r, body));
    else DB[table] = DB[table].filter((r) => !match(r));
    return route.fulfill({ status: 204, body: '' });
  }
  return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
});

/* any accidental redirect to login.html is blocked so a mis-stub shows up instead of a login shot */
await page.route('**/login.html*', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body><h1>REDIRECTED TO LOGIN — stub auth failed</h1></body></html>' }));

await mkdir(OUT, { recursive: true });
const shots = [
  ['quest', 'quest-home'], ['quests', 'quests'], ['calendar', 'calendar'], ['goals', 'goals'], ['vision', 'vision-board'],
  ['meals', 'meals'], ['routines', 'routines'], ['journal', 'journal'], ['cleaning', 'cleaning'], ['selfcare', 'self-care'],
  ['toolkit', 'toolkit'], ['progress', 'progress'], ['budget', 'budget'], ['reminders', 'reminders'], ['customize', 'customize'],
  ['focus', 'focus'], ['habits', 'habits'],
];
for (const [file, name] of shots) {
  await page.goto(`http://127.0.0.1:${PORT}/${file}.html`, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  if (/login/.test(page.url())) { console.error('ERROR: redirected to login on', file); process.exitCode = 1; }
  await page.screenshot({ path: join(OUT, name + '.jpg'), type: 'jpeg', quality: 72, fullPage: true });
  console.log('shot', name);
}
await browser.close();
server.close();
console.log('done →', OUT);
