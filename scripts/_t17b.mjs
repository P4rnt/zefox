import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const gz = readFileSync('/tmp/panel_gz.b64', 'utf8').trim();
const browser = await chromium.launch({ executablePath: await (await import('@sparticuz/chromium')).default.executablePath(), args: ['--no-sandbox'], env: { LD_LIBRARY_PATH: '/tmp/al2023libs/lib:' } });
const ctx = await browser.newContext();
const page = await ctx.newPage();
page.on('console', (m) => console.log('[console]', m.text().slice(0, 300)));
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
page.on('request', (r) => { if (r.url().includes('zefox_admin_ui') || r.url().includes('admin-api')) console.log('[req]', r.method(), r.url().slice(0, 120)); });
await page.route('**/assets/vendor/firebase-app-compat.js', (r) => r.fulfill({ contentType: 'application/javascript', body: `
    window.firebase = { apps: [], initializeApp(){ this.apps.push({}); }, auth(){ return {
      onAuthStateChanged(cb){ setTimeout(()=>cb({ uid: 'f35M1viPRySXOK8yb6AEuxa0NMt1', email: 'owner@test.dev', displayName: 'Harsh', getIdToken(){ return Promise.resolve('tok'); } }), 10); },
      signOut(){ return Promise.resolve(); },
    }; } };` }));
await page.route('**/assets/vendor/firebase-auth-compat.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '/* stub */' }));
await page.route('**/rest/v1/zefox_admin_ui*', (r) => { console.log('[route ui] hit'); r.fulfill({ contentType: 'application/json', body: JSON.stringify([{ gz }]) }); });
await page.route('**/rest/v1/**', (r) => r.fulfill({ contentType: 'application/json', body: '[]' }));
await page.route('**/functions/v1/admin-api', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, role: 'owner', overview: {}, activity: [], funnel_totals: [], rows: [] }) }));
await page.goto('http://localhost:4173/admin.html', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
console.log('shell exists:', await page.evaluate(() => !!document.querySelector('#ad-shell')));
console.log('panel exists:', await page.evaluate(() => !!document.querySelector('#ad-panel')));
console.log('html len:', await page.evaluate(() => document.body.innerHTML.length));
await browser.close();
