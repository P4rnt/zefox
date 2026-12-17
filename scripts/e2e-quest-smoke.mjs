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
  var listeners = [];
  var user = { uid: '${FAKE_UID}', email: 'e2e@example.com', displayName: 'E2E Tester', emailVerified: true,
    getIdToken: function(){ return Promise.resolve('stub-token'); }, getIdTokenResult: function(){ return Promise.resolve({ claims: { role: 'authenticated' } }); } };
  function auth(){ return {
    currentUser: user,
    onAuthStateChanged: function(cb){ listeners.push(cb); setTimeout(function(){ cb(user); }, 0); return function(){}; },
    signOut: function(){ return Promise.resolve(); },
    sendEmailVerification: function(){ return Promise.resolve(); },
  }; }
  auth.EmailAuthProvider = {}; auth.GoogleAuthProvider = {};
  window.firebase = { initializeApp: function(){}, apps: [1], auth: auth };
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
    if (method === 'PATCH' || method === 'DELETE') return route.fulfill({ status: 200, contentType: 'application/json', body: '' });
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

check('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
const fatalConsole = consoleErrors.filter((t) => !/Failed to load resource|net::ERR|firebase|Firebase/i.test(t));
check('no console errors (ignoring network/firebase)', fatalConsole.length === 0, fatalConsole.slice(0, 3).join(' | '));

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
if (failed.length) process.exitCode = 1;
