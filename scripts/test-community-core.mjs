/* Unit tests for the Study Communities + Share pure logic (public/assets/js/community-core.js).
   Run: node scripts/test-community-core.mjs
   No dependencies — uses node:assert. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, '..', 'public', 'assets', 'js', 'community-core.js'), 'utf8');
const mod = { exports: {} };
new Function('module', 'exports', 'self', src)(mod, mod.exports, undefined);
const C = mod.exports;
assert.ok(C && typeof C.createCommunity === 'function', 'community-core did not export createCommunity');

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (err) { console.error('FAIL  ' + name + '\n      ' + (err && err.message)); process.exitCode = 1; }
}
const A = { id: 'u_a', name: 'Aarav' };
const B = { id: 'u_b', name: 'Bhavna' };
const D = { id: 'u_d', name: 'Dev' };
const NOW = '2026-12-16T10:00:00.000Z';

t('emptyState + normalizeState handle junk without throwing', () => {
  const s = C.emptyState();
  assert.equal(s.communities.length, 0); assert.equal(s.rev, 0);
  for (const junk of [null, undefined, 42, 'x', [], { communities: 'nope' }, { members: [{ community_id: 'ghost' }] }]) {
    const n = C.normalizeState(junk);
    assert.deepEqual(n.communities, []); assert.deepEqual(n.members, []);
  }
});

t('makeCode is 6 chars from the readable alphabet (no I/L/O/0/1)', () => {
  for (let i = 0; i < 60; i++) {
    const code = C.makeCode();
    assert.equal(code.length, 6);
    assert.ok(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(code), code);
  }
});

t('normalizeCode + fmtCode: lowercase, punctuation tolerated, grouped 3-3', () => {
  assert.equal(C.normalizeCode(' ab-cd ef '), 'ABCDEF');
  assert.equal(C.fmtCode('abc def'), 'ABC-DEF');
  assert.equal(C.fmtCode('abc'), 'ABC');
});

t('createCommunity: owner becomes a member with role owner, code is findable', () => {
  const r = C.createCommunity(C.emptyState(), A, { name: 'Thermo Squad', emoji: '\uD83D\uDCDA', goal_minutes: 600 }, NOW);
  assert.equal(r.community.owner_id, 'u_a');
  assert.equal(r.community.name, 'Thermo Squad');
  assert.equal(r.community.code.length, 6);
  assert.equal(C.roleOf(r.state, r.community.id, 'u_a'), 'owner');
  assert.equal(C.communityByCode(r.state, r.community.code.toLowerCase()).id, r.community.id);
  assert.equal(C.communitiesFor(r.state, 'u_a').length, 1);
});

t('createCommunity rejects short names and duplicate codes', () => {
  assert.throws(() => C.createCommunity(C.emptyState(), A, { name: 'x' }), /too short/);
  const first = C.createCommunity(C.emptyState(), A, { name: 'One', code: 'ABCDEF' }, NOW);
  assert.throws(() => C.createCommunity(first.state, B, { name: 'Two', code: 'ABC-DEF' }), /already in use/);
  assert.throws(() => C.createCommunity(first.state, B, { name: 'Two', code: 'ABC' }), /6 letters/);
});

t('joinCommunity: a friend joins with the code as role member', () => {
  const r = C.createCommunity(C.emptyState(), A, { name: 'Thermo Squad', code: 'THERMO' }, NOW);
  const j = C.joinCommunity(r.state, B, 'ther-mo', NOW);
  assert.equal(C.roleOf(j.state, r.community.id, 'u_b'), 'member');
  assert.equal(C.membersOf(j.state, r.community.id).length, 2);
  assert.equal(j.state.rev, r.state.rev + 1);
  assert.throws(() => C.joinCommunity(j.state, B, 'THERMO'), /already in/);
  assert.throws(() => C.joinCommunity(j.state, D, 'ZZZZZZ'), /No community found/);
});

t('joinCommunity enforces the 30-member cap', () => {
  const r = C.createCommunity(C.emptyState(), A, { name: 'Big group', code: 'BIGGRP' }, NOW);
  let s = r.state;
  for (let i = 0; i < 29; i++) s = C.addMember(s, 'u_a', r.community.id, { name: 'Friend ' + i }, NOW).state;
  assert.equal(C.membersOf(s, r.community.id).length, 30);
  assert.throws(() => C.joinCommunity(s, B, 'BIGGRP'), /full/);
  assert.throws(() => C.addMember(s, 'u_a', r.community.id, { name: 'One more' }, NOW), /full/);
});

t('addMember: only the owner can add; same name again is an idempotent re-invite', () => {
  const r = C.createCommunity(C.emptyState(), A, { name: 'Thermo Squad', code: 'THERMO' }, NOW);
  const added = C.addMember(r.state, 'u_a', r.community.id, { name: 'Riya', emoji: '\uD83D\uDD25' }, NOW);
  assert.equal(added.invited, true); assert.equal(added.already, false);
  assert.equal(C.membersOf(added.state, r.community.id).length, 2);
  const again = C.addMember(added.state, 'u_a', r.community.id, { name: 'riya' }, NOW);
  assert.equal(again.already, true); assert.equal(again.invited, false);
  assert.equal(C.membersOf(again.state, r.community.id).length, 2);
  assert.throws(() => C.addMember(r.state, 'u_b', r.community.id, { name: 'Riya' }), /owner/);
  assert.throws(() => C.addMember(r.state, 'u_a', r.community.id, { name: 'Riya', email: 'nope' }), /email/);
});

t('removeMember / leaveCommunity / deleteCommunity rules', () => {
  let r = C.createCommunity(C.emptyState(), A, { name: 'Thermo Squad', code: 'THERMO' }, NOW);
  let s = C.addMember(r.state, 'u_a', r.community.id, { name: 'Riya' }, NOW).state;
  const riya = C.membersOf(s, r.community.id).find((m) => m.user.name === 'Riya').user;
  assert.throws(() => C.removeMember(s, 'u_a', r.community.id, 'u_a'), /owner cannot remove/);
  assert.throws(() => C.removeMember(s, riya.id, r.community.id, 'u_a'), /owner/);
  s = C.removeMember(s, 'u_a', r.community.id, riya.id);
  assert.equal(C.membersOf(s, r.community.id).length, 1);
  // a non-owner leaves
  s = C.joinCommunity(s, B, 'THERMO', NOW).state;
  assert.throws(() => C.leaveCommunity(s, 'u_a', r.community.id), /delete it instead/);
  s = C.leaveCommunity(s, 'u_b', r.community.id, NOW).state;
  assert.equal(C.membersOf(s, r.community.id).length, 1);
  assert.throws(() => C.deleteCommunity(s, 'u_b', r.community.id), /owner/);
  const gone = C.deleteCommunity(s, 'u_a', r.community.id);
  assert.equal(gone.communities.length, 0);
  assert.equal(gone.members.length, 0);
});

t('addStudy: members log minutes; non-members and bad values are rejected', () => {
  let r = C.createCommunity(C.emptyState(), A, { name: 'Thermo Squad', code: 'THERMO' }, NOW);
  const ok = C.addStudy(r.state, A, { community_id: r.community.id, minutes: 50, subject: 'Thermodynamics', date: '2026-12-16' }, NOW);
  assert.equal(ok.entry.minutes, 50); assert.equal(ok.entry.subject, 'Thermodynamics');
  const dup = C.addStudy(ok.state, A, { id: ok.entry.id, community_id: r.community.id, minutes: 50 }, NOW);
  assert.equal(dup.duplicate, true); assert.equal(dup.state.study.length, 1);
  assert.throws(() => C.addStudy(ok.state, B, { community_id: r.community.id, minutes: 30 }), /Join this community/);
  assert.throws(() => C.addStudy(ok.state, A, { community_id: r.community.id, minutes: 0 }), /between 1 and 720/);
  assert.throws(() => C.addStudy(ok.state, A, { community_id: r.community.id, minutes: 9999 }), /between 1 and 720/);
  assert.throws(() => C.addStudy(ok.state, A, { community_id: 'nope', minutes: 30 }), /not found/);
});

t('periodRange: week starts Monday, month starts the 1st, all-time spans everything', () => {
  assert.deepEqual(C.periodRange('week', '2026-12-16'), { from: '2026-12-14', to: '2026-12-16', label: 'This week' });
  assert.deepEqual(C.periodRange('month', '2026-12-16'), { from: '2026-12-01', to: '2026-12-16', label: 'This month' });
  assert.equal(C.periodRange('all', '2026-12-16').label, 'All time');
  assert.equal(C.periodRange('week', '2026-12-14').from, '2026-12-14'); // a Monday
  assert.equal(C.periodRange('week', '2026-12-20').from, '2026-12-14'); // a Sunday → same Monday
});

t('rankLeaderboard: sorts by study minutes, ties share a rank (1,1,3)', () => {
  const r = C.createCommunity(C.emptyState(), A, { name: 'Thermo Squad', code: 'THERMO' }, NOW);
  let s = C.joinCommunity(r.state, B, 'THERMO', NOW).state;
  s = C.joinCommunity(s, D, 'THERMO', NOW).state;
  s = C.addStudy(s, A, { community_id: r.community.id, minutes: 30, date: '2026-12-15' }, NOW).state;
  s = C.addStudy(s, B, { community_id: r.community.id, minutes: 60, date: '2026-12-16' }, NOW).state;
  s = C.addStudy(s, D, { community_id: r.community.id, minutes: 60, date: '2026-12-16' }, NOW).state;
  const board = C.rankLeaderboard(s, r.community.id, C.periodRange('all', '2026-12-16'));
  assert.deepEqual(board.map((x) => x.user.name), ['Bhavna', 'Dev', 'Aarav']);
  assert.deepEqual(board.map((x) => x.rank), [1, 1, 3]);
  assert.equal(board[0].minutes, 60); assert.equal(board[0].hours, 1);
  assert.equal(board[2].minutes, 30); assert.equal(board[2].hours, 0.5);
  const week = C.rankLeaderboard(s, r.community.id, C.periodRange('week', '2026-12-16'));
  assert.equal(week[2].minutes, 30); // 15 Dec is this week too (Mon 14th)
  const today = C.rankLeaderboard(s, r.community.id, { from: '2026-12-16', to: '2026-12-16' });
  assert.equal(today[0].minutes, 60); assert.equal(today[2].minutes, 0);
  assert.equal(C.communityMinutes(s, r.community.id, { from: '2026-12-16', to: '2026-12-16' }), 120);
  assert.equal(C.communityMinutes(s, r.community.id, C.periodRange('all', '2026-12-16')), 150);
});

t('rankLeaderboard keeps zero-minute members on the board', () => {
  let r = C.createCommunity(C.emptyState(), A, { name: 'Thermo Squad', code: 'THERMO' }, NOW);
  const s = C.joinCommunity(r.state, B, 'THERMO', NOW).state;
  const board = C.rankLeaderboard(s, r.community.id, C.periodRange('all', '2026-12-16'));
  assert.equal(board.length, 2); assert.equal(board[0].minutes, 0);
  assert.deepEqual(board.map((x) => x.rank), [1, 1]);
});

t('statuses: post, list newest first, delete own only, text validated', () => {
  const r = C.createCommunity(C.emptyState(), A, { name: 'Thermo Squad', code: 'THERMO' }, NOW);
  let s = C.joinCommunity(r.state, B, 'THERMO', NOW).state;
  const p1 = C.postStatus(s, A, { community_id: r.community.id, text: 'Starting Thermo unit 3', minutes: 25, subject: 'Thermo', mood: '\uD83D\uDD25', date: '2026-12-16' }, '2026-12-16T09:00:00Z');
  assert.equal(p1.status.minutes, 25);
  const p2 = C.postStatus(p1.state, B, { community_id: r.community.id, text: 'Revising formulas', minutes: 10 }, '2026-12-16T11:00:00Z');
  const list = C.statusesFor(p2.state, r.community.id);
  assert.equal(list.length, 2); assert.equal(list[0].text, 'Revising formulas'); assert.equal(list[0].user.name, 'Bhavna');
  assert.throws(() => C.postStatus(p2.state, A, { community_id: r.community.id, text: ' ' }), /at least 2/);
  assert.throws(() => C.postStatus(p2.state, A, { community_id: r.community.id, text: 'x' }), /at least 2/);
  assert.throws(() => C.postStatus(p2.state, D, { community_id: r.community.id, text: 'hello there' }), /Join this community/);
  assert.throws(() => C.deleteStatus(p2.state, 'u_a', p2.status.id), /your own/);
  const after = C.deleteStatus(p2.state, 'u_b', p2.status.id);
  assert.equal(C.statusesFor(after, r.community.id).length, 1);
  const long = C.postStatus(after, A, { community_id: r.community.id, text: 'a'.repeat(400) }, NOW);
  assert.equal(long.status.text.length, C.LIMITS.statusMax);
});

t('join links + parseJoinFromUrl round-trip, and preserve an existing query string', () => {
  const link = C.joinLink('thermo', 'https://example.com/app/');
  assert.equal(link, 'https://example.com/app/community.html?join=THERMO');
  assert.equal(C.parseJoinFromUrl(link), 'THERMO');
  assert.equal(C.parseJoinFromUrl('https://x.test/community.html?a=1&join=abc-def#top'), 'ABCDEF');
  assert.equal(C.parseJoinFromUrl('https://x.test/'), '');
  assert.equal(C.joinLink('ABCDEF', 'https://x.test/?src=wa'), 'https://x.test/community.html?join=ABCDEF');
  assert.equal(C.joinLink('ABCDEF', 'https://x.test/zefox'), 'https://x.test/zefox/community.html?join=ABCDEF');
});

t('whatsapp share links carry the URL-encoded message + app link', () => {
  const r = C.createCommunity(C.emptyState(), A, { name: 'Thermo Squad', code: 'THERMO' }, NOW);
  const inv = C.shareInviteMessage(r.community, 'https://example.com/');
  assert.ok(inv.wa.startsWith('https://wa.me/?text='));
  assert.equal(inv.code, 'THE-RMO');
  const decoded = decodeURIComponent(inv.wa.split('text=')[1]);
  assert.ok(decoded.includes('Thermo Squad')); assert.ok(decoded.includes('https://example.com/community.html?join=THERMO'));
  const app = C.shareAppMessage('https://example.com/');
  assert.ok(app.text.includes('Personal Life OS')); assert.ok(app.text.includes('https://example.com/'));
  const st = C.shareStatusMessage({ text: 'Unit 3 done', minutes: 75, subject: 'Thermo', mood: '\uD83D\uDD25' }, A, 'https://example.com/');
  assert.ok(st.text.includes('Aarav studied Thermo for 1h 15m')); assert.ok(st.text.includes('Unit 3 done'));
  const rk = C.shareRankMessage({ rank: 1, minutes: 125 }, r.community, 'https://example.com/');
  assert.ok(rk.text.includes('#1')); assert.ok(rk.text.includes('2h 5m')); assert.ok(rk.text.includes('THE-RMO'));
});

t('fmtHours + fmtDateShort format minutes and dates compactly', () => {
  assert.equal(C.fmtHours(0), '0m'); assert.equal(C.fmtHours(45), '45m');
  assert.equal(C.fmtHours(60), '1h'); assert.equal(C.fmtHours(90), '1h 30m'); assert.equal(C.fmtHours(725), '12h 5m');
  assert.equal(C.fmtDateShort('2026-12-16'), 'Wed, 16 Dec');
  assert.equal(C.fmtDateShort(''), '');
});

t('state stays deterministic: mutating helpers never touch the input state', () => {
  const base = C.emptyState();
  const r = C.createCommunity(base, A, { name: 'Fresh', code: 'FRESHH' }, NOW);
  assert.equal(base.communities.length, 0); // input untouched
  assert.notEqual(r.state, base);
  const before = JSON.stringify(r.state);
  C.addStudy(r.state, A, { community_id: r.community.id, minutes: 10 }, NOW);
  assert.equal(JSON.stringify(r.state), before); // helpers clone before writing
});

console.log('\n' + passed + ' community-core assertions passed' + (process.exitCode ? ' (with failures above)' : ''));
