/* Unit tests for the IndexedDB offline cache & write-queue pure logic (public/assets/js/offline-db.js).
   Run: node scripts/test-offline-db.mjs
   No dependencies — uses node:assert. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', 'public', 'assets', 'js', 'offline-db.js'), 'utf8');
const mod = { exports: {} };
new Function('module', 'exports', 'self', src)(mod, mod.exports, undefined);
const ODB = mod.exports;
assert.ok(ODB && typeof ODB.drainQueueItems === 'function', 'offline-db did not export drainQueueItems');

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log('  ok ', name);
}

const BASE = 'https://gbrmeyndliitmxhhqydj.supabase.co';

await test('parseRestTarget matches allowlisted user-owned tables including Phase B2', () => {
  const t1 = ODB.parseRestTarget(BASE + '/rest/v1/zefox_tasks?user_id=eq.u1&select=*', BASE);
  assert.deepEqual(t1, { table: 'zefox_tasks', pathAndQuery: 'zefox_tasks?user_id=eq.u1&select=*' });
  for (const tbl of ['zefox_notes', 'zefox_exams', 'zefox_exam_topics', 'zefox_projects', 'zefox_project_steps', 'zefox_trips', 'zefox_trip_items']) {
    assert.ok(ODB.parseRestTarget(BASE + '/rest/v1/' + tbl, BASE), tbl + ' should be allowlisted');
  }
});

await test('parseRestTarget rejects admin, telemetry, consent, guardian, Edge Functions, and other origins', () => {
  for (const bad of [
    BASE + '/rest/v1/zefox_admins',
    BASE + '/rest/v1/zefox_admin_sessions',
    BASE + '/rest/v1/zefox_funnel',
    BASE + '/rest/v1/zefox_rate_events',
    BASE + '/rest/v1/zefox_client_errors',
    BASE + '/rest/v1/zefox_consents',
    BASE + '/rest/v1/zefox_guardians',
    BASE + '/functions/v1/ai-assistant',
    'https://evil.example.com/rest/v1/zefox_tasks',
  ]) {
    assert.equal(ODB.parseRestTarget(bad, BASE), null, bad + ' must be rejected');
  }
});

await test('classifyReplayStatus distinguishes 2xx done, 401/403 refresh once, 4xx permanent fail, 5xx retry', () => {
  assert.equal(ODB.classifyReplayStatus(200, false), 'done');
  assert.equal(ODB.classifyReplayStatus(204, false), 'done');
  assert.equal(ODB.classifyReplayStatus(401, false), 'refresh_auth');
  assert.equal(ODB.classifyReplayStatus(401, true), 'failed');
  assert.equal(ODB.classifyReplayStatus(403, false), 'refresh_auth');
  assert.equal(ODB.classifyReplayStatus(400, false), 'failed');
  assert.equal(ODB.classifyReplayStatus(409, false), 'failed');
  assert.equal(ODB.classifyReplayStatus(422, false), 'failed');
  assert.equal(ODB.classifyReplayStatus(500, false), 'retry_later');
  assert.equal(ODB.classifyReplayStatus(503, false), 'retry_later');
});

await test('isCacheFresh enforces TTL and rejects missing timestamps', () => {
  const now = 1_700_000_000_000;
  assert.equal(ODB.isCacheFresh(now - 1000, now, 5000), true);
  assert.equal(ODB.isCacheFresh(now - 6000, now, 5000), false);
  assert.equal(ODB.isCacheFresh(null, now, 5000), false);
});

await test('computeBannerState renders accurate messages & buttons for every state', () => {
  assert.equal(ODB.computeBannerState({ online: true, pending: 0, failed: 0 }).visible, false);
  const off0 = ODB.computeBannerState({ online: false, pending: 0, failed: 0 });
  assert.equal(off0.visible, true);
  assert.match(off0.text, /queue/i);
  const off2 = ODB.computeBannerState({ online: false, pending: 2, failed: 0 });
  assert.match(off2.text, /2 changes queued/);
  const on3 = ODB.computeBannerState({ online: true, pending: 3, failed: 0 });
  assert.equal(on3.showSync, true);
  const fail1 = ODB.computeBannerState({ online: true, pending: 0, failed: 1 });
  assert.equal(fail1.showFailedActions, true);
  assert.equal(fail1.tone, 'warn');
  const sync = ODB.computeBannerState({ online: true, pending: 2, syncing: true });
  assert.match(sync.text, /Syncing 2/);
  const done = ODB.computeBannerState({ online: true, pending: 0, justSynced: 1 });
  assert.match(done.text, /Synced 1 offline change/);
});

await test('drainQueueItems replays pending items in FIFO order and skips already-failed items', async () => {
  const order = [];
  const items = [
    { id: 'b', status: 'pending', createdAt: 200 },
    { id: 'old-fail', status: 'failed', createdAt: 50 },
    { id: 'a', status: 'pending', createdAt: 100 },
  ];
  const res = await ODB.drainQueueItems(items, async (it) => { order.push(it.id); return { status: 201 }; });
  assert.deepEqual(order, ['a', 'b']);
  assert.equal(res.synced, 2);
  assert.equal(res.failed, 0);
  assert.equal(res.updates.filter((u) => u.action === 'delete').length, 2);
});

await test('drainQueueItems marks 4xx as failed without stopping later items', async () => {
  const items = [
    { id: 'bad', status: 'pending', createdAt: 1 },
    { id: 'good', status: 'pending', createdAt: 2 },
  ];
  const res = await ODB.drainQueueItems(items, async (it) => (it.id === 'bad' ? { status: 400, detail: 'check constraint' } : { status: 200 }));
  assert.equal(res.failed, 1);
  assert.equal(res.synced, 1);
  assert.equal(res.stopped, false);
  assert.equal(res.updates[0].action, 'fail');
  assert.match(res.updates[0].lastError, /HTTP 400/);
  assert.equal(res.updates[1].action, 'delete');
});

await test('drainQueueItems stops on 5xx / network error to preserve FIFO ordering', async () => {
  const seen = [];
  const items = [
    { id: '1', status: 'pending', createdAt: 1 },
    { id: '2', status: 'pending', createdAt: 2 },
  ];
  const res = await ODB.drainQueueItems(items, async (it) => { seen.push(it.id); return { status: 503 }; });
  assert.deepEqual(seen, ['1']);
  assert.equal(res.stopped, true);
  assert.equal(res.updates[0].action, 'bump');
});

await test('drainQueueItems refreshes auth token once on 401 and succeeds on retry', async () => {
  let refreshes = 0;
  let tries = 0;
  const items = [{ id: 'x', status: 'pending', createdAt: 1 }];
  const res = await ODB.drainQueueItems(
    items,
    async () => { tries += 1; return tries === 1 ? { status: 401 } : { status: 200 }; },
    async () => { refreshes += 1; }
  );
  assert.equal(refreshes, 1);
  assert.equal(tries, 2);
  assert.equal(res.synced, 1);
});

console.log(`\n${passed} offline-db assertions passed`);
