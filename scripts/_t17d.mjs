import { chromium } from 'playwright-core';
async function run(admin) {
  const browser = await chromium.launch({ executablePath: await (await import('@sparticuz/chromium')).default.executablePath(), args: ['--no-sandbox'], env: { LD_LIBRARY_PATH: '/tmp/al2023libs/lib:' } });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await page.route('**/*', (r) => {
    const u = r.request().url();
    if (u.includes('firebase-app-compat.js')) return r.fulfill({ contentType: 'application/javascript', body: `
      window.firebase = { apps: [], initializeApp(){ this.apps.push({}); }, auth(){ return {
        onAuthStateChanged(cb){ setTimeout(()=>cb({ uid: 'u1', email: 'x@test.dev', displayName: 'X', getIdToken(){ return Promise.resolve('tok'); } }), 10); },
        signOut(){ return Promise.resolve(); } }; } };` });
    if (u.includes('firebase-auth-compat.js')) return r.fulfill({ contentType: 'application/javascript', body: '/* stub */' });
    if (u.includes('/rest/v1/zefox_admins')) return r.fulfill({ contentType: 'application/json', body: admin ? JSON.stringify([{ user_id: 'u1' }]) : '[]' });
    if (u.includes('/rest/v1/')) return r.fulfill({ contentType: 'application/json', body: '[]' });
    return r.continue();
  });
  await page.goto('http://localhost:4173/today.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1300);
  const out = await page.evaluate(() => { const s = document.querySelector('#side-admin'); return s ? { hidden: s.hidden, text: s.textContent } : null; });
  await browser.close();
  return out;
}
console.log('today ADMIN:', JSON.stringify(await run(true)));
console.log('today NONADMIN:', JSON.stringify(await run(false)));
