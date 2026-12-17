/* E2E smoke for Step 22 — Study Communities + Share (LOCAL, no Supabase/Firebase needed).
   Runs the real local preview server (scripts/dev.mjs) against dist/ on a random port with a temp
   community-state file, opens Chromium, and drives the whole feature end to end:
     - onboarding (local profile name), create community, add friends, invite code + copy,
     - join from a second browser context (= another user) with the code / ?join= link,
     - study minutes → leaderboard order + tie handling + period tabs,
     - post a study status (and delete it), remove member, leave/delete community,
     - share.html: WhatsApp deep links, video asset plays (readyState/duration), invite message copy,
     - offline: everything still loads with the network cut (local-first) and state persists in localStorage,
     - the local JSON API (GET/PUT /api/community/state) is shared between two browser profiles.
   Run: node scripts/e2e-community-smoke.mjs  (needs playwright-core + a chromium binary) */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const CHROMIUM = process.env.CHROMIUM_PATH || '/tmp/chromium';
if (!existsSync(join(DIST, 'community.html'))) { console.error('dist/ missing — run npm run build first'); process.exit(1); }

const PORT = 4900 + Math.floor(Math.random() * 400);
const TMP = mkdtempSync(join(tmpdir(), 'zefox-community-'));
const STATE_FILE = join(TMP, 'community-state.json');
const BASE = `http://127.0.0.1:${PORT}`;

const server = spawn(process.execPath, ['scripts/dev.mjs'], {
  cwd: ROOT, env: { ...process.env, PORT: String(PORT), COMMUNITY_STATE_PATH: STATE_FILE }, stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (d) => { serverLog += d; });
server.stderr.on('data', (d) => { serverLog += d; });
async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(BASE + '/api/community/ping'); if (r.ok) return true; } catch (e) { /* retry */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail: detail || '' }); console.log((ok ? '  ok  ' : 'FAIL  ') + name + (detail ? ' — ' + detail : '')); }

if (!(await waitForServer())) { console.error('dev server did not start:\n' + serverLog); server.kill(); process.exit(1); }

const { chromium } = await import('playwright-core');
const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const pageErrors = [];
const consoleErrors = [];
async function newPage(viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(String((e && e.message) || e)));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  // Block all external network so we prove the page needs no cloud.
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    return route.abort();
  });
  return { ctx, page };
}
async function onboard(page, name, emoji) {
  await page.goto(BASE + '/community.html', { waitUntil: 'load' });
  await page.waitForSelector('#cm-gate:not([hidden])', { timeout: 5000 });
  await page.fill('#cm-gate-name', name);
  if (emoji) await page.selectOption('#cm-gate-emoji', emoji);
  await page.click('#cm-gate-form button[type="submit"]');
  await page.waitForSelector('#cm-app:not([hidden])', { timeout: 5000 });
  await page.waitForTimeout(150);
}

/* ---- 1. first visitor: onboarding → create community ---- */
const A = await newPage();
{
  const { page } = A;
  await page.goto(BASE + '/community.html', { waitUntil: 'load' });
  await page.waitForTimeout(250);
  const h1 = await page.locator('h1').count();
  check('community.html has one <h1>', h1 === 1, 'count=' + h1);
  const gateVisible = await page.locator('#cm-gate').isVisible();
  check('first visit shows the local-profile gate (no login required)', gateVisible, '');
  // short name rejected
  await page.fill('#cm-gate-name', 'A');
  await page.click('#cm-gate-form button[type="submit"]');
  await page.waitForTimeout(150);
  const gateMsg = await page.locator('#cm-gate-msg').textContent();
  check('gate rejects a 1-letter name', /at least 2|too short|name/i.test(gateMsg || ''), gateMsg);
  await page.fill('#cm-gate-name', 'Aarav');
  await page.click('#cm-gate-form button[type="submit"]');
  await page.waitForSelector('#cm-app:not([hidden])', { timeout: 5000 });
  check('valid name opens the community workspace', await page.locator('#cm-app').isVisible(), '');

  await page.fill('#cm-create-name', 'Thermo Squad');
  await page.click('#cm-create-form button[type="submit"]');
  await page.waitForTimeout(400);
  const listCount = await page.locator('#cm-list .cm-item').count();
  check('creating a community adds it to "Your communities"', listCount === 1, 'items=' + listCount);
  const codeTxt = (await page.locator('#cm-code').textContent() || '').trim();
  check('community shows a grouped 6-char invite code', /^[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(codeTxt), codeTxt);
  const detailName = (await page.locator('#cm-name').textContent() || '').trim();
  check('detail panel opens the new community', detailName === 'Thermo Squad', detailName);
  const meta = await page.locator('#cm-meta').textContent();
  check('owner role is shown', /owner/i.test(meta || ''), meta);
  await page.click('#cm-copy-code');
  await page.waitForTimeout(200);
  const toastTxt = await page.locator('.q-toast').textContent();
  check('copy invite code gives toast feedback', /copied|code/i.test(toastTxt || ''), toastTxt);

  /* add friends: single + several at once */
  await page.fill('#cm-add-name', 'Riya');
  await page.click('#cm-add-form button[type="submit"]');
  await page.waitForTimeout(450);
  await page.fill('#cm-add-name', 'Riya');
  await page.click('#cm-add-form button[type="submit"]');
  await page.waitForTimeout(450);
  const membersAfterDup = await page.locator('#cm-members .cm-member').count();
  check('adding the same friend twice does not duplicate the member', membersAfterDup === 2, 'members=' + membersAfterDup);
  await page.click('#cm-multi-toggle');
  await page.fill('#cm-multi-names', 'Dev\nSara\nRiya');
  await page.click('#cm-multi-add');
  await page.waitForTimeout(600);
  const membersAfterMulti = await page.locator('#cm-members .cm-member').count();
  check('"add several at once" adds only the new names', membersAfterMulti === 4, 'members=' + membersAfterMulti);

  /* leaderboard for the owner */
  const boardRows = await page.locator('#cm-board .cm-row').count();
  check('leaderboard lists every member', boardRows === 4, 'rows=' + boardRows);
  await page.fill('#cm-study-min', '90');
  await page.fill('#cm-study-subject', 'Thermodynamics');
  await page.click('#cm-study-form button[type="submit"]');
  await page.waitForTimeout(450);
  const firstRow = await page.locator('#cm-board .cm-row').first().innerText();
  check('logging study minutes puts the owner on top of the board', /Aarav/.test(firstRow) && /1h 30m/.test(firstRow), firstRow.replace(/\s+/g, ' ').trim());
  const kpiTotal = await page.locator('.cm-kpi').nth(1).innerText();
  check('KPI total study updates to 1h 30m', /1h 30m/.test(kpiTotal), kpiTotal.replace(/\s+/g, ' ').trim());
  // invalid minutes rejected
  await page.fill('#cm-study-min', '0');
  await page.click('#cm-study-form button[type="submit"]');
  await page.waitForTimeout(250);
  const sMsg = await page.locator('#cm-study-msg').textContent();
  check('0 minutes is rejected with a message', /between 1 and 720/.test(sMsg || ''), sMsg);
  await page.fill('#cm-study-min', '30');

  /* status */
  await page.fill('#cm-status-text', 'Starting Thermo unit 3');
  await page.fill('#cm-status-min', '45');
  await page.click('#cm-status-moods .cm-mood[data-mood="🔥"]');
  await page.click('#cm-status-form button[type="submit"]');
  await page.waitForTimeout(450);
  const statuses = await page.locator('#cm-status-list .cm-status').count();
  check('posting a study status adds it to the feed', statuses === 1, 'posts=' + statuses);
  const stTxt = await page.locator('#cm-status-list .cm-status').first().innerText();
  check('status shows text, minutes and mood', /Starting Thermo unit 3/.test(stTxt) && /45m/i.test(stTxt) && /🔥/.test(stTxt), stTxt.replace(/\s+/g, ' ').trim().slice(0, 80));

  // reload → still there (localStorage)
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(500);
  const persisted = await page.locator('#cm-list .cm-item').count();
  check('community + study minutes persist across reload (localStorage)', persisted === 1, 'items=' + persisted);

  // import today's minutes from the local Study timer log (written by app-lite.js saveSession)
  const todayISO = new Date().toISOString().slice(0, 10);
  await page.evaluate((d) => {
    localStorage.setItem('zefox_study_log_v1', JSON.stringify([
      { id: 'saaa1', date: d, minutes: 25, subject: 'Thermo', label: 'Unit 3', completed: true },
      { id: 'saaa2', date: '2026-01-01', minutes: 90, subject: 'Old', label: '', completed: true },
    ]));
  }, todayISO);
  await page.click('#cm-study-sync');
  await page.waitForTimeout(500);
  const syncMsg = await page.locator('#cm-study-msg').textContent();
  check('"Import today\'s timer minutes" adds today\'s local session (and skips older days)', /Imported 25m/.test(syncMsg || ''), syncMsg);
  const boardAfterImport = await page.locator('#cm-board .cm-row.me').innerText();
  check('imported minutes are on the leaderboard (1h 30m + 25m = 1h 55m)', /1h 55m/.test(boardAfterImport), boardAfterImport.replace(/\s+/g, ' ').trim());
  await page.click('#cm-study-sync');
  await page.waitForTimeout(450);
  const syncMsg2 = await page.locator('#cm-study-msg').textContent();
  check('importing twice does not double-count', /already imported|No new timer minutes|already on the board/i.test(syncMsg2 || ''), syncMsg2);

  // localStorage state shape
  const ls = await page.evaluate(() => JSON.parse(localStorage.getItem('zefox_community_v1') || 'null'));
  check('localStorage holds the full community state', !!(ls && ls.communities && ls.communities.length === 1 && ls.study.length === 2), ls ? 'communities=' + ls.communities.length + ' study=' + ls.study.length : 'missing');

  // the local API mirrored the state to a JSON file
  const api = await (await fetch(BASE + '/api/community/state')).json();
  check('local dev API returns the mirrored state', api && api.communities && api.communities.length === 1 && api.members.length === 4, 'communities=' + (api.communities || []).length + ' members=' + (api.members || []).length);
  check('state JSON file exists on disk', existsSync(STATE_FILE), STATE_FILE);
  globalThis.__CODE = codeTxt.replace('-', '');
  globalThis.__COMMUNITY_ID = await page.evaluate(() => JSON.parse(localStorage.getItem('zefox_community_v1')).communities[0].id);
}

/* ---- 2. second user (fresh browser profile) joins with the invite code ---- */
const B = await newPage();
{
  const { page } = B;
  await page.goto(BASE + '/community.html?join=' + globalThis.__CODE, { waitUntil: 'load' });
  await page.waitForSelector('#cm-gate:not([hidden])', { timeout: 5000 });
  await page.fill('#cm-gate-name', 'Bhavna');
  await page.click('#cm-gate-form button[type="submit"]');
  await page.waitForSelector('#cm-app:not([hidden])', { timeout: 5000 });
  await page.waitForTimeout(450);
  const prefilled = await page.inputValue('#cm-join-code');
  check('?join=CODE pre-fills the join code', prefilled.replace('-', '') === globalThis.__CODE, prefilled);
  await page.click('#cm-join-form button[type="submit"]');
  await page.waitForTimeout(500);
  const joined = await page.locator('#cm-list .cm-item').count();
  check('a user who did not create the community joins via the code', joined === 1, 'items=' + joined);
  const name = (await page.locator('#cm-name').textContent() || '').trim();
  check('joined community detail opens', name === 'Thermo Squad', name);
  const meta = await page.locator('#cm-meta').textContent();
  check('joined user is a member, not owner', /a member/.test(meta || '') && !/owner/.test(meta || ''), meta);
  // the joined member sees the owner at the top of the leaderboard (state came from the local API)
  const topRow = await page.locator('#cm-board .cm-row').first().innerText();
  check('joined user sees the shared leaderboard from the local API', /Aarav/.test(topRow) && /1h 55m/.test(topRow), topRow.replace(/\s+/g, ' ').trim());
  const addForm = await page.locator('#cm-add-form').count();
  check('non-owner does not get the "add friend" form', addForm === 0, 'forms=' + addForm);
  // log study minutes → becomes #1
  await page.fill('#cm-study-min', '120');
  await page.click('#cm-study-form button[type="submit"]');
  await page.waitForTimeout(450);
  const top2 = await page.locator('#cm-board .cm-row').first().innerText();
  check('new member with more minutes moves to #1', /Bhavna/.test(top2) && /2h/.test(top2), top2.replace(/\s+/g, ' ').trim());
  const ranks = await page.locator('#cm-board .cm-row .cm-rank').allInnerTexts();
  check('leaderboard ranks: #1, #2, then the three 0-minute members all tie at #3', ranks.length === 5 && ranks[2].trim() === '#3' && ranks[3].trim() === '#3' && ranks[4].trim() === '#3', ranks.join(','));
  // period tabs: this week includes today's 120 min for Bhavna
  await page.click('.cm-tab[data-period="week"]');
  await page.waitForTimeout(250);
  const wkTop = await page.locator('#cm-board .cm-row').first().innerText();
  check('period tab "This week" keeps today\'s minutes', /Bhavna/.test(wkTop), wkTop.replace(/\s+/g, ' ').trim());
  await page.click('.cm-tab[data-period="all"]');
  await page.waitForTimeout(200);
  // status from the second user + delete own
  await page.fill('#cm-status-text', 'Revising formulas');
  await page.click('#cm-status-form button[type="submit"]');
  await page.waitForTimeout(450);
  const hasDel = await page.locator('[data-status-del]').count();
  check('own status has a delete control', hasDel === 1, 'del=' + hasDel);
  await page.click('[data-status-del]');
  await page.waitForTimeout(400);
  const afterDel = await page.locator('#cm-status-list .cm-status').count();
  check('deleting own status removes it', afterDel === 1, 'posts=' + afterDel);
}

/* ---- 3b. a non-owner can join with the code and leave again ---- */
{
  const { ctx, page } = await newPage();
  await onboard(page, 'Chitra');
  await page.fill('#cm-join-code', globalThis.__CODE);
  await page.click('#cm-join-form button[type="submit"]');
  await page.waitForTimeout(450);
  check('a third user joins with the code', (await page.locator('#cm-list .cm-item').count()) === 1, '');
  page.once('dialog', (d) => d.accept());
  await page.click('#cm-leave');
  await page.waitForTimeout(450);
  const afterLeave = await page.locator('#cm-list .cm-item').count();
  check('a member can leave the community', afterLeave === 0, 'items=' + afterLeave);
  await ctx.close();
}

/* ---- 3. owner sees the other user's minutes after a refresh ---- */
{
  const { page } = A;
  await page.evaluate(() => window.ZefoxCommunity.refreshFromApi());
  await page.waitForTimeout(500);
  // reload to pick up the API state (rev is newer)
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(600);
  const sharedTop = await page.locator('#cm-board .cm-row').first().innerText();
  const meta = await page.locator('#cm-meta').textContent();
  check('owner sees the member\'s study minutes in the shared state', /Bhavna/.test(sharedTop) && /2h/.test(sharedTop), sharedTop.replace(/\s+/g, ' ').trim() + ' | ' + meta);
  // remove member (owner only)
  const removeBtns = await page.locator('[data-remove-member]').count();
  check('owner gets remove buttons for other members', removeBtns >= 1, 'buttons=' + removeBtns);
  page.once('dialog', (d) => d.accept());
  await page.click('[data-remove-member]');
  await page.waitForTimeout(450);
  const membersNow = await page.locator('#cm-members .cm-member').count();
  check('owner can remove a member', membersNow === 4, 'members=' + membersNow);
  // delete community
  page.once('dialog', (d) => d.accept());
  await page.click('#cm-delete');
  await page.waitForTimeout(450);
  const empty = await page.locator('#cm-detail .cm-empty').count();
  check('owner can delete the community', empty === 1 && (await page.locator('#cm-list .cm-item').count()) === 0, 'empty=' + empty);
}

/* ---- 4. share.html ---- */
{
  const { page } = await newPage();
  await page.goto(BASE + '/share.html', { waitUntil: 'load' });
  await page.waitForTimeout(300);
  const h1 = await page.locator('h1').count();
  check('share.html has one <h1>', h1 === 1, 'count=' + h1);
  const waHref = await page.getAttribute('#sh-app-wa', 'href');
  check('WhatsApp share button is a wa.me deep link with the app message', /^https:\/\/wa\.me\/\?text=/.test(waHref || '') && decodeURIComponent(waHref).includes('Personal Life OS'), (waHref || '').slice(0, 70));
  const appLink = await page.inputValue('#sh-app-link');
  check('app link field holds the live site URL', appLink === 'https://p4rnt.github.io/zefox/', appLink);
  const src = await page.getAttribute('#sh-video source', 'src');
  const vidRes = await page.request.get(BASE + '/' + src);
  check('animated share video exists and is served as video/mp4', vidRes.ok() && /video\/mp4/.test(vidRes.headers()['content-type'] || '') && Number(vidRes.headers()['content-length'] || (await vidRes.body()).length) > 20000, src + ' ' + (vidRes.headers()['content-length'] || ''));
  const vidOk = await page.evaluate(async () => {
    const v = document.querySelector('#sh-video');
    if (v.readyState < 1) await new Promise((r) => { v.addEventListener('loadedmetadata', r, { once: true }); setTimeout(r, 2500); });
    return { w: v.videoWidth, h: v.videoHeight, dur: v.duration, controls: v.controls, muted: v.muted, poster: !!v.poster };
  });
  check('video element loads metadata (640×360, ~7s, controls, poster)', vidOk.w === 640 && vidOk.h === 360 && vidOk.dur > 5 && vidOk.controls && vidOk.poster, JSON.stringify(vidOk));
  const dlAttr = await page.getAttribute('#sh-video-dl', 'download');
  check('video download link offers the mp4 file', dlAttr === 'personal-life-os-intro.mp4', dlAttr);
  await page.click('#sh-app-copy');
  await page.waitForTimeout(250);
  const shToast = await page.locator('.q-toast').textContent();
  check('"Copy message + link" gives toast feedback (clipboard or fallback)', /copied|failed/i.test(shToast || ''), shToast);
  await page.fill('#sh-code', 'abc-def');
  await page.click('#sh-invite-preview');
  await page.waitForTimeout(250);
  const invMsg = await page.locator('#sh-invite-msg').textContent();
  check('community invite helper copies a message with the join link', /copied|ABC-DEF/i.test(invMsg || ''), invMsg);
  await page.fill('#sh-code', 'ABC');
  await page.click('#sh-invite-preview');
  await page.waitForTimeout(200);
  const invBad = await page.locator('#sh-invite-msg').textContent();
  check('invite helper rejects an incomplete code', /6-character/i.test(invBad || ''), invBad);
  const nativeShareFn = await page.evaluate(() => typeof (navigator.share));
  check('native share helper degrades safely when Web Share API is missing', nativeShareFn === 'undefined', 'navigator.share=' + nativeShareFn);
}

/* ---- 5. offline (network cut after load) — the community page still works ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(String((e && e.message) || e)));
  await page.goto(BASE + '/community.html', { waitUntil: 'load' });
  await page.waitForTimeout(250);
  await page.fill('#cm-gate-name', 'Offline Ollie');
  await page.click('#cm-gate-form button[type="submit"]');
  await page.waitForSelector('#cm-app:not([hidden])', { timeout: 5000 });
  // cut the network completely
  await ctx.setOffline(true);
  await page.fill('#cm-create-name', 'Night Owls');
  await page.click('#cm-create-form button[type="submit"]');
  await page.waitForTimeout(400);
  const offList = await page.locator('#cm-list .cm-item').count();
  check('offline: can still create a community (local-first)', offList === 1, 'items=' + offList);
  await page.fill('#cm-study-min', '40');
  await page.click('#cm-study-form button[type="submit"]');
  await page.waitForTimeout(350);
  const offRow = await page.locator('#cm-board .cm-row').first().innerText();
  check('offline: study minutes still land on the leaderboard', /40m/.test(offRow), offRow.replace(/\s+/g, ' ').trim());
  const mobOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('mobile 390px: community page has no horizontal overflow', mobOverflow <= 1, 'overflow=' + mobOverflow + 'px');
  await ctx.close();
}

check('no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
const fatalConsole = consoleErrors.filter((t) => !/Failed to load resource|net::ERR|ERR_INTERNET/i.test(t));
check('no console errors (ignoring blocked external requests)', fatalConsole.length === 0, fatalConsole.slice(0, 3).join(' | '));

await browser.close();
server.kill();
try { rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
const failed = results.filter((r) => !r.ok);
console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
if (failed.length) process.exitCode = 1;
