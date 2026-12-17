import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const gz = readFileSync('/tmp/panel_gz.b64', 'utf8').trim();
console.log('gz len', gz.length);

async function run(admin) {
  const browser = await chromium.launch({ executablePath: await (async()=>{const c=await import('@sparticuz/chromium'); return c.default.executablePath();})(), args: ['--no-sandbox'], env: { LD_LIBRARY_PATH: '/tmp/al2023libs/lib:' } });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.route('**/assets/vendor/firebase-app-compat.js', (r) => r.fulfill({ contentType: 'application/javascript', body: `
    window.firebase = { apps: [], initializeApp(){ this.apps.push({}); }, auth(){ return {
      onAuthStateChanged(cb){ setTimeout(()=>cb({ uid: 'f35M1viPRySXOK8yb6AEuxa0NMt1', email: 'owner@test.dev', displayName: 'Harsh', getIdToken(){ return Promise.resolve('tok'); } }), 10); },
      signOut(){ return Promise.resolve(); },
    }; } };` }));
  await page.route('**/assets/vendor/firebase-auth-compat.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '/* stub */' }));
  await page.route('**/rest/v1/zefox_admin_ui*', (r) => r.fulfill({ contentType: 'application/json', body: admin ? JSON.stringify([{ gz }]) : '[]' }));
  await page.route('**/rest/v1/**', (r) => r.fulfill({ contentType: 'application/json', body: '[]' }));
  await page.route('**/functions/v1/admin-api', (r) => {
    const body = JSON.parse(r.request().postData() || '{}');
    if (!admin) return r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'not-an-admin' }) });
    if (body.action === 'overview') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, role: 'owner', overview: { users: 1, adults: 1, minors: 0, guardian_verified: 0, guardian_pending: 0, signups_7d: 1, onboarded: 1, study_sessions: 0, study_minutes: 0, tasks_done: 0, habits: 0, feedback_pending: 0, feedback_approved: 0, beta_new: 0, beta_total: 0, errors_new: 0, errors_total: 0, guardians_pending: 0, guardians_approved: 0, funnel_demo: 0, funnel_onboarding: 1, funnel_signup: 1 }, activity: [], funnel_totals: [] }) });
    if (body.action === 'audit') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, rows: [] }) });
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, rows: [] }) });
  });
  await page.goto('http://localhost:4173/admin.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1400);
  const out = await page.evaluate(() => ({
    panel: !!document.querySelector('#ad-panel'), panelHidden: document.querySelector('#ad-panel') ? document.querySelector('#ad-panel').hidden : null,
    shell: !!document.querySelector('#ad-shell'), tabs: document.querySelectorAll('#ad-tabs button').length,
    stats: document.querySelectorAll('#ad-stats .ad-stat').length,
    role: (document.querySelector('#ad-role') || {}).textContent,
    bodyText: document.body.innerText.slice(0, 200),
    sideAdmin: document.querySelector('#side-admin') ? { hidden: document.querySelector('#side-admin').hidden, text: document.querySelector('#side-admin').textContent } : null,
  }));
  await browser.close();
  return { out, errors };
}
console.log('ADMIN:', JSON.stringify(await run(true), null, 1));
console.log('NONADMIN:', JSON.stringify(await run(false), null, 1));
