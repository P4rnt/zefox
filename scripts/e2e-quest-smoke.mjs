/* E2E smoke for Second Brain Quest — serves dist/ locally, stubs Firebase + Supabase REST,
   loads quest.html / quests.html / focus.html / progress.html / demo.html in headless Chromium
   and checks for: no console errors, no uncaught page errors, one <h1>, the quest shell rendered,
   and the interactive demo Quest block works (complete a quest → XP rises, save a win → jar count).
   Run: node scripts/e2e-quest-smoke.mjs  (needs playwright-core + a chromium binary) */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const PUBLIC = join(ROOT, 'public');
const PORT = 4300 + Math.floor(Math.random() * 500);
const CHROMIUM = process.env.CHROMIUM_PATH || '/tmp/chromium';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain' };

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let p = decodeURIComponent(url.pathname);
    if (p === '/') p = '/index.html';
    if (p === '/functions/v1/account-delete') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}'); return; }
    let file = join(DIST, p);
    if (!existsSync(file)) file = join(PUBLIC, p); // assets are copied to dist, but fall back to public/
    if (existsSync(file) && !file.endsWith('/')) {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
      res.end(body);
    } else { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); }
  } catch (e) { res.writeHead(500); res.end(String(e)); }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const { chromium } = await import('playwright-core');
const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const FAKE_UID = 'e2e-uid-1';
const FAKE_USER = { uid: FAKE_UID, email: 'e2e@example.com', displayName: 'E2E Tester' };
// In-memory "database" for the REST stub.
const DB = {
  zefox_profiles: [{ id: FAKE_UID, full_name: 'E2E Tester', course: 'B.Tech', onboarding_completed_at: '2026-12-01T00:00:00Z' }],
  zefox_quests: [
    { id: 1, title: 'Sample quest one', first_step: 'Open notes', energy: 'medium', minutes: 15, status: 'open', is_top3: true, top3_date: null, xp: 20, due_date: null, created_at: '2026-12-16T01:00:00Z' },
  ],
  zefox_checkins: [], zefox_xp_events: [], zefox_braindump: [], zefox_wins: [], zefox_focus_sessions: [],
  zefox_focus_distractions: [], zefox_reminders: [], zefox_vision: [], zefox_habits: [], zefox_habit_logs: [],
  zefox_timetable_blocks: [], zefox_tasks: [], zefox_user_flags: [], zefox_admins: [], zefox_admin_config: [],
  admin_public_config: [], zefox_feedback: [], zefox_consents: [], zefox_subjects: [], zefox_study_sessions: [],
  zefox_attendance: [], zefox_expenses: [], zefox_settings: [], zefox_rate_events: [], zefox_client_errors: [],
};

const STUB_FIREBASE = `
(function(){
  if (window.firebase) return;
  var listeners = [];
  var apps = [];
  var user = { uid: '${FAKE_UID}', email: 'e2e@example.com', displayName: 'E2E Tester', emailVerified: true,
    getIdToken: function(){ return Promise.resolve('stub-token'); }, getIdTokenResult: function(){ return Promise.resolve({ claims: { role: 'authenticated' } }); } };
  var authInst = {
    currentUser: user,
    onAuthStateChanged: function(cb){ listeners.push(cb); setTimeout(function(){ cb(user); }, 0); return function(){}; },
    signOut: function(){ return Promise.resolve(); },
    sendEmailVerification: function(){ return Promise.resolve(); },
  };
  function auth(){
    if (!apps.length) throw new Error('Firebase: No Firebase App created');
    return authInst;
  }
  auth.EmailAuthProvider = {}; auth.GoogleAuthProvider = {};
  /* Match real Firebase compat SDK: apps starts EMPTY until initializeApp() is called. */
  window.firebase = {
    initializeApp: function(cfg){ if (!apps.length) apps.push(cfg || { name: '[DEFAULT]' }); return apps[0]; },
    apps: apps,
    auth: auth,
  };
})();`;

const pageErrors = [];
const consoleErrors = [];

async function newPage() {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.on('pageerror', (e) => pageErrors.push(String(e && e.message || e)));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  // Stub firebase SDK + REST backend.
  await page.route('**/assets/vendor/firebase-*.js', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: STUB_FIREBASE }));
  await page.route('**/rest/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const table = url.pathname.split('/rest/v1/')[1].split('/')[0];
    const method = req.method();
    if (table.startsWith('admin_') || table === 'zefox_admins') { return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); }
    if (!DB[table]) DB[table] = [];
    if (method === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(DB[table]) });
    if (method === 'POST') {
      let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (Array.isArray(body)) DB[table].push.apply(DB[table], body);
      else { body.id = body.id || (Date.now() + Math.floor(Math.random() * 1000)); body.created_at = body.created_at || new Date().toISOString(); DB[table].push(body); }
      const prefer = req.headers()['prefer'] || '';
      return route.fulfill({ status: 201, contentType: 'application/json', body: prefer.includes('return=minimal') ? '' : JSON.stringify(Array.isArray(body) ? body : [body]) });
    }
    if (method === 'PATCH' || method === 'DELETE') {
      let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
      const match = (row) => {
        for (const [k, v] of url.searchParams) {
          if (k === 'on_conflict' || k === 'select' || !/-?eq\.|is\./.test(v)) continue;
          if (v.startsWith('eq.')) { if (String(row[k]) !== decodeURIComponent(v.slice(3))) return false; }
          else if (v === 'is.null') { if (row[k] != null) return false; }
        }
        return true;
      };
      const hits = (DB[table] || []).filter(match);
      if (method === 'PATCH') hits.forEach((row) => Object.assign(row, body));
      else DB[table] = (DB[table] || []).filter((row) => !match(row));
      return route.fulfill({ status: 204, contentType: 'application/json', body: '' });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  // Avoid real network for monitoring / fonts.
  await page.route('**/rest/v1/client_errors**', (route) => route.fulfill({ status: 201, body: '' }));
  return page;
}

const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail: detail || '' }); console.log((ok ? '  ok  ' : 'FAIL  ') + name + (detail ? ' — ' + detail : '')); }

/* ---- 1. demo.html: interactive sample Quest block ---- */
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/demo.html`, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  const h1 = await page.locator('h1').count();
  check('demo.html has one <h1>', h1 === 1, 'count=' + h1);
  const qList = await page.locator('#demo-quests li').count();
  check('demo Quest block renders 3 sample quests', qList === 3, 'rows=' + qList);
  const xpBefore = await page.locator('#demo-q-xp').textContent();
  await page.locator('.demo-q-check').first().check();
  await page.waitForTimeout(150);
  const xpAfter = await page.locator('#demo-q-xp').textContent();
  check('completing a sample quest raises XP', xpBefore !== xpAfter, xpBefore + ' → ' + xpAfter);
  await page.locator('#demo-q-win-in').fill('E2E win');
  await page.locator('#demo-q-win-add').click();
  await page.waitForTimeout(150);
  const winsTxt = await page.locator('#demo-q-wins-count').textContent();
  check('Wins jar saves a win', /wins saved/.test(winsTxt || ''), winsTxt);
  // reload — demo state persists in localStorage
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(200);
  const winsAfterReload = await page.locator('#demo-q-wins-count').textContent();
  check('demo state persists in localStorage across reload', /wins saved/.test(winsAfterReload || ''), winsAfterReload);
  await page.close();
}

/* ---- 2. Signed-in quest pages ---- */
for (const name of ['quest', 'quests', 'focus', 'progress']) {
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/${name}.html`, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  const url = page.url();
  check(`${name}.html stays signed-in (not bounced to login)`, !/login\.html/.test(url), url);
  const h1 = await page.locator('h1').count();
  check(`${name}.html has one <h1>`, h1 === 1, 'count=' + h1);
  const side = await page.locator('.app-nav a[href$="' + name + '.html"]').count();
  check(`${name}.html has its sidebar link`, side >= 1, 'links=' + side);
  const bodyText = await page.locator('main').innerText();
  check(`${name}.html renders real content`, bodyText.trim().length > 60, 'len=' + bodyText.trim().length);
  await page.close();
}

/* ---- 3. quest.html with seeded data shows level/xp ---- */
{
  // add an xp event so the hero shows a level
  DB.zefox_xp_events.push({ user_id: FAKE_UID, amount: 2255, reason: 'seed', ref_id: 'seed-1', day: '2026-12-16', created_at: '2026-12-16T01:00:00Z' });
  DB.zefox_quests[0].status = 'done'; DB.zefox_quests[0].completed_at = '2026-12-16T02:00:00Z';
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/quest.html`, { waitUntil: 'load' });
  await page.waitForTimeout(700);
  const level = await page.locator('#q-level-num').textContent();
  check('quest.html shows level 7 for 2255 XP', String(level).trim() === '7', 'level=' + level);
  const bodyText = await page.locator('main').innerText();
  check('quest.html shows the XP/level hero copy', /Level/i.test(bodyText) || /XP/i.test(bodyText), '');
  await page.close();
}


/* ---- 4. Step 20 pages: calendar, goals, vision, meals, routines, journal, cleaning, selfcare, toolkit, reminders, customize ---- */
for (const name of ['calendar', 'goals', 'vision', 'meals', 'routines', 'journal', 'cleaning', 'selfcare', 'toolkit', 'reminders', 'customize']) {
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/${name}.html`, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  const url = page.url();
  check(`${name}.html stays signed-in (not bounced to login)`, !/login\.html/.test(url), url);
  const h1 = await page.locator('h1').count();
  check(`${name}.html has one <h1>`, h1 === 1, 'count=' + h1);
  const side = await page.locator(`.app-nav a[href$="${name}.html"]`).count();
  check(`${name}.html has its sidebar link`, side >= 1, 'links=' + side);
  const bodyText = await page.locator('main').innerText();
  check(`${name}.html renders real content`, bodyText.trim().length > 120, 'len=' + bodyText.trim().length);
  const chips = await page.locator('#app-chips .hchip').count();
  check(`${name}.html header chips rendered`, chips >= 1, 'chips=' + chips);
  await page.close();
}

/* ---- 5. Step 20 interactions ---- */
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/goals.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.locator('#go-title').fill('E2E goal');
  await page.locator('#go-area').selectOption('study');
  await page.locator('#go-form button[type="submit"]').click();
  await page.waitForTimeout(500);
  const goals = await page.locator('#go-list .goal-card').count();
  check('goals: creating a goal adds a card', goals >= 1, 'cards=' + goals);
  await page.locator('#go-list .goal-add input').first().fill('First step');
  await page.locator('#go-list .goal-add button').first().click();
  await page.waitForTimeout(500);
  const steps = await page.locator('#go-list .goal-step').count();
  check('goals: adding a step works', steps >= 1, 'steps=' + steps);
  await page.locator('#go-list .goal-step .m2-check').first().click();
  await page.waitForTimeout(700);
  const doneSteps = await page.locator('main .goal-step.done').count();
  check('goals: ticking the last step marks it done + goal reached', doneSteps >= 1, 'done=' + doneSteps);
  const reached = await page.locator('#go-reached-list .goal-card').count();
  check('goals: all steps done auto-moves goal to Reached', reached >= 1, 'reached=' + reached);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/journal.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.locator('#jr-good1').fill('Woke up early');
  await page.locator('#jr-mood [data-val="4"]').click();
  await page.locator('#jr-save').click();
  await page.waitForTimeout(500);
  const msg = await page.locator('#jr-msg').textContent();
  check('journal: saving a page shows confirmation', /save ho gaya/i.test(msg || ''), msg);
  const saved = DB.zefox_journal.length;
  check('journal: page saved to the table', saved >= 1, 'rows=' + saved);
  const stuck = await page.locator('#jr-entries').textContent();
  check('journal: entries counter updates', String(stuck).trim() === '1', 'entries=' + stuck);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/cleaning.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.locator('#cl-zone-name').fill('Study desk');
  await page.locator('#cl-zone-form button[type="submit"]').click();
  await page.waitForTimeout(500);
  const zones = await page.locator('#cl-zones-list .cl-zone').count();
  check('cleaning: adding a zone works', zones >= 1, 'zones=' + zones);
  await page.locator('[data-cl-add-task] input').first().fill('Clear paper stack | 3 days');
  await page.locator('[data-cl-add-task] button').first().click();
  await page.waitForTimeout(500);
  const tasks = await page.locator('#cl-zones-list .cl-task').count();
  check('cleaning: adding a task (name | N days) works', tasks >= 1, 'tasks=' + tasks);
  await page.locator('#cl-zones-list .cl-task .m2-check').first().click();
  await page.waitForTimeout(500);
  const done = await page.locator('#cl-zones-list .cl-task .m2-check.on').count();
  check('cleaning: ticking a task marks it done', done >= 1, 'done=' + done);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/selfcare.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.locator('#sc-water-grid [data-glass="3"]').click();
  await page.waitForTimeout(400);
  const n = await page.locator('#sc-water-n').textContent();
  check('selfcare: tapping a glass updates water count', String(n).trim() === '3', 'water=' + n);
  await page.locator('#sc-water-inc').click();
  await page.waitForTimeout(300);
  const nInc = await page.locator('#sc-water-n').textContent();
  check('selfcare: +1 water stepper increments count', String(nInc).trim() === '4', 'water=' + nInc);
  await page.locator('#sc-water-dec').click();
  await page.waitForTimeout(300);
  const nDec = await page.locator('#sc-water-n').textContent();
  check('selfcare: -1 water stepper decrements count', String(nDec).trim() === '3', 'water=' + nDec);
  await page.locator('[data-kind="Yoga"]').click();
  await page.locator('#sc-move-min').fill('45');
  await page.locator('#sc-move-form button[type="submit"]').click();
  await page.waitForTimeout(500);
  const mv = await page.locator('#sc-move-list .m2-row').count();
  check('selfcare: logging movement adds a row', mv >= 1, 'moves=' + mv);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/toolkit.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.locator('#tk-spin').click();
  await page.waitForTimeout(1100);
  const lab = await page.locator('#tk-wheel-lab').textContent();
  check('toolkit: spin the wheel picks a break', /→/.test(lab || ''), lab);
  await page.locator('.tk-tool[data-tool="reset"]').click();
  await page.waitForTimeout(300);
  const sheetVisible = await page.locator('#tk-sheet').isVisible();
  check('toolkit: Emergency Reset sheet opens', sheetVisible, '');
  await page.locator('#tk-reward-title').fill('30 min gaming');
  await page.locator('#tk-reward-coins').fill('5');
  await page.locator('#tk-reward-form button[type="submit"]').click();
  await page.waitForTimeout(500);
  const rewards = await page.locator('#tk-rewards .tk-reward').count();
  check('toolkit: adding a reward works', rewards >= 1, 'rewards=' + rewards);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/customize.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  const defTheme = await page.locator('.app-mode').getAttribute('data-theme');
  check('customize: default theme is zefox-clean', defTheme === 'zefox-clean', 'default=' + defTheme);
  check('customize: no dead #set-dark switch, plain-text backup warning shown', (await page.locator('#set-dark').count()) === 0 && (await page.locator('.bk-warn').count()) >= 1);
  await page.locator('#thm-sec-all').click();
  await page.waitForTimeout(250);
  const allTxt = await page.locator('#thm-section-count').textContent();
  check('customize: Show all turns on all 18 sections', /^18\s*\/\s*18/.test((allTxt || '').trim()), 'count=' + allTxt);
  await page.locator('#thm-sec-min').click();
  await page.waitForTimeout(250);
  const minTxt = await page.locator('#thm-section-count').textContent();
  check('customize: Minimal keeps 12/18 core sections', /^12\s*\/\s*18/.test((minTxt || '').trim()), 'count=' + minTxt);
  await page.locator('#thm-grid .thm-card[data-theme="matcha"]').click();
  await page.waitForTimeout(400);
  const theme = await page.locator('.app-mode').getAttribute('data-theme');
  check('customize: picking a theme applies it to the shell', theme === 'matcha', 'theme=' + theme);
  const sw = await page.locator('#thm-sections [data-section]').first();
  await sw.click();
  await page.waitForTimeout(300);
  const off = await sw.getAttribute('aria-checked');
  check('customize: section toggle flips', off === 'false', 'aria-checked=' + off);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/budget.html`, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  await page.locator('#bgx-in-amt').fill('5000');
  await page.locator('#bgx-in-note').fill('Pocket money');
  await page.locator('#bgx-in-save').click();
  await page.waitForTimeout(500);
  const inTxt = await page.locator('#bgx-in').textContent();
  check('budget extras: money in updates the KPI', /5,000|5000/.test(inTxt || ''), 'in=' + inTxt);
  const calCells = await page.locator('#bgx-cal .bg-cal-cell').count();
  check('budget extras: money calendar renders day cells', calCells >= 28, 'cells=' + calCells);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/meals.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.locator('#ml-name').fill('Dal chawal');
  await page.locator('#ml-ing').fill('dal, rice');
  await page.locator('#ml-form button[type="submit"]').click();
  await page.waitForTimeout(500);
  const mealsN = await page.locator('#ml-meals .m2-row').count();
  check('meals: adding a meal to the library works', mealsN >= 1, 'meals=' + mealsN);
  await page.locator('#ml-grid .ml-cell').first().click();
  await page.waitForTimeout(300);
  await page.locator('#ml-pick-list button').first().click();
  await page.waitForTimeout(500);
  const planned = await page.locator('#ml-grid .ml-cell.has').count();
  check('meals: picking a meal fills a plan cell', planned >= 1, 'cells=' + planned);
  await page.locator('#groc-name').fill('Atta');
  await page.locator('#groc-form button[type="submit"]').click();
  await page.waitForTimeout(400);
  const groc = await page.locator('#groc-list .m2-row').count();
  check('meals: grocery list add works', groc >= 1, 'items=' + groc);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/routines.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.locator('#rt-name').fill('Morning reset');
  const rows = page.locator('#rt-builder .rt-b-row');
  await rows.nth(0).locator('.rt-b-name').fill('Drink water');
  await rows.nth(0).locator('.rt-b-min').fill('2');
  await rows.nth(1).locator('.rt-b-name').fill('Wash face');
  await rows.nth(1).locator('.rt-b-min').fill('5');
  await page.locator('#rt-form button[type="submit"]').click();
  await page.waitForTimeout(700);
  const steps = await page.locator('#rt-list .rt-step').count();
  check('routines: step builder saves its steps', steps >= 2, 'steps=' + steps);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/reminders.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.locator('#rm-title').fill('Hostel fees');
  await page.locator('#rm-date').fill('2026-12-25');
  await page.locator('#rm-amount').fill('2500');
  await page.locator('#rm-form button[type="submit"]').click();
  await page.waitForTimeout(500);
  const rows = await page.locator('#rm-list .rm-row').count();
  check('reminders: adding a reminder works', rows >= 1, 'rows=' + rows);
  await page.locator('#rm-list .rm-row .m2-check').first().click();
  await page.waitForTimeout(400);
  const doneRow = await page.locator('#rm-list .rm-row.done').count();
  check('reminders: marking done works', doneRow >= 1, 'done=' + doneRow);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/calendar.html`, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const cells = await page.locator('#cal-grid .cal-cell').count();
  check('calendar: month view renders 42 day cells', cells === 42, 'cells=' + cells);
  await page.locator('#cal-card [data-mode="week"]').click();
  await page.waitForTimeout(200);
  const wk = await page.locator('#cal-grid .cal-cell').count();
  check('calendar: week view renders 7 columns', wk === 7, 'cells=' + wk);
  await page.locator('#cal-card [data-mode="day"]').click();
  await page.waitForTimeout(200);
  const dayRows = await page.locator('#cal-grid .cal-hour').count();
  check('calendar: day view renders hour rows', dayRows >= 12, 'hours=' + dayRows);
  await page.locator('#cal-card [data-mode="year"]').click();
  await page.waitForTimeout(200);
  const yearRows = await page.locator('#cal-grid .m2-row').count();
  check('calendar: year view renders 12 months', yearRows === 12, 'months=' + yearRows);
  await page.locator('#cal-card [data-mode="month"]').click();
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/vision.html`, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.locator('#vb-word-in').fill('Consistent');
  await page.locator('#vb-word-form button[type="submit"]').click();
  await page.waitForTimeout(400);
  const word = await page.locator('#vb-word').textContent();
  check('vision: saving the word of the year shows it', word === 'Consistent', 'word=' + word);
  await page.locator('#vb-form button[type="submit"]').click();
  await page.waitForTimeout(500);
  const tiles = await page.locator('#vb-grid .vb-tile').count();
  check('vision: adding a tile adds it to the board', tiles >= 1, 'tiles=' + tiles);
  await page.close();
}

/* ---------- Step 1 regression checks (real apps:[] boot, profile card, Sunday class, demo reload, DOB max, sample name) ---------- */
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/today.html`, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const tName = (await page.locator('#today-name').textContent() || '').trim();
  const tEmail = (await page.locator('#today-email').textContent() || '').trim();
  const tCourse = (await page.locator('#today-course').textContent() || '').trim();
  check('today: profile name populated (not dash)', tName === 'E2E Tester', 'name=' + tName);
  check('today: profile email populated (not dash)', tEmail === 'e2e@example.com', 'email=' + tEmail);
  check('today: profile course populated (not dash)', tCourse === 'B.Tech', 'course=' + tCourse);
  const appCount = await page.evaluate(() => window.firebase && window.firebase.apps ? window.firebase.apps.length : 0);
  check('auth: firebase initialized exactly once from empty apps[]', appCount === 1, 'apps=' + appCount);
  await page.close();
}
{
  // Seed a Sunday class (day_of_week: 7) and verify it appears in month & day view on a Sunday
  DB.zefox_timetable_blocks.push({ id: 9991, user_id: FAKE_UID, title: 'Sunday Revision', start_time: '10:00', end_time: '11:00', day_of_week: 7, tint: 'sage' });
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/calendar.html`, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const hasSunInMonth = (await page.locator('#cal-grid .cal-ev.class', { hasText: 'Sunday Revision' }).count()) >= 4;
  check('calendar: Sunday class (day_of_week=7) renders in month view', hasSunInMonth, 'found=' + hasSunInMonth);
  // Click the first visible Sunday cell (every 7th .cal-cell in Mon-first grid)
  await page.locator('#cal-grid .cal-cell').nth(6).click();
  await page.locator('#cal-card [data-mode="day"]').click();
  await page.waitForTimeout(200);
  const hasSunInDay = (await page.locator('#cal-grid .cal-hour .cal-ev.class', { hasText: 'Sunday Revision' }).count()) >= 1;
  check('calendar: timed class renders in Day view', hasSunInDay, 'found=' + hasSunInDay);
  DB.zefox_timetable_blocks = DB.zefox_timetable_blocks.filter((b) => b.id !== 9991);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/demo.html`, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  const coldCount = await page.locator('#demo-blocks li').count();
  const coldErrHidden = await page.locator('#demo-blocks-empty').isHidden();
  check('demo: cold load renders sample timetable without error', coldCount >= 1 && coldErrHidden, `items=${coldCount} errHidden=${coldErrHidden}`);
  const bannerTxt = (await page.locator('.demo-banner').textContent() || '').toLowerCase();
  check('demo: banner honestly states local browser persistence + max 5 habits', bannerTxt.includes('local') && bannerTxt.includes('max 5'), bannerTxt.slice(0, 120));
  // Reload & corrupted localStorage recovery
  await page.evaluate(() => localStorage.setItem('zefox_demo_v1', '{broken-json'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(300);
  const reloadCount = await page.locator('#demo-blocks li').count();
  const reloadErrHidden = await page.locator('#demo-blocks-empty').isHidden();
  check('demo: reload recovers from corrupt localStorage & renders timetable', reloadCount >= 1 && reloadErrHidden, `items=${reloadCount} errHidden=${reloadErrHidden}`);
  await page.close();
}
{
  const page = await newPage();
  await page.goto(`http://127.0.0.1:${PORT}/signup.html`, { waitUntil: 'load' });
  await page.waitForTimeout(200);
  const dobMax = await page.locator('#dob').getAttribute('max');
  const expected = await page.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  check('signup: DOB max is set dynamically to today', dobMax === expected, `max=${dobMax} expected=${expected}`);
  await page.close();
}
{
  const indexHtml = await readFile(join(DIST, 'index.html'), 'utf8');
  const samplesJs = await readFile(join(DIST, 'assets/js/samples.js'), 'utf8');
  const renderJs = await readFile(join(DIST, 'assets/js/screen-render.js'), 'utf8');
  check('privacy: no personal Prashant name in landing or sample renderers', !/Prashant/i.test(indexHtml + samplesJs + renderJs));
}

{
  const readDist = (f) => readFile(join(DIST, f), 'utf8');
  const [hab, bud, tt, qst, ins, acc, cust] = await Promise.all([
    readDist('habits.html'), readDist('budget.html'), readDist('timetable.html'),
    readDist('quest.html'), readDist('insights.html'), readDist('account.html'), readDist('customize.html'),
  ]);
  check('step3: sidebar uses inline SVG icons (no raw emojis in .nav-ico)', !/<span class="nav-ico[^"]*"[^>]*>[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(hab) && /<span class="nav-ico[^"]*"[^>]*><svg /.test(hab));
  check('step3: habits uses Habit calendar (not Journal calendar)', hab.includes('Habit calendar') && !hab.includes('Journal calendar'));
  check('step3: budget removes duplicate Where it went headings', bud.includes('By category') && bud.includes('Spending share') && !bud.includes('Where it went'));
  check('step3: timetable removes roadmap leak and links to Calendar', !tt.includes('come in later steps') && tt.includes('href="calendar.html"'));
  check('step3: quest uses Calm pause and Let go chip (not Emergency reset / Cancel)', qst.includes('Calm pause (30s)') && !qst.includes('Emergency reset') && qst.includes('>Let go</button>'));
  check('step3: insights separates Week & report preferences with link to Customize', ins.includes('Week &amp; report preferences') && ins.includes('href="customize.html"'));
  check('step3: account includes plain-text backup warning', acc.includes('bk-warn') && /not encrypted/i.test(acc));
  check('step3: customize removes hardcoded Supporting card caption', !cust.includes('>Supporting</b>') && cust.includes('>Card tint</b>'));
}

check('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
const fatalConsole = consoleErrors.filter((t) => !/Failed to load resource|net::ERR|firebase|Firebase/i.test(t));
check('no console errors (ignoring network/firebase)', fatalConsole.length === 0, fatalConsole.slice(0, 3).join(' | '));

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
if (failed.length) process.exitCode = 1;
