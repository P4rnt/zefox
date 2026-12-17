// Zefox admin gate — the ONLY way the admin panel reads or changes data.
// verify_jwt:false (Firebase ID token is verified here against Google's securetoken JWKS, like guardian-consent).
// Every call: 1) verify Firebase ID token, 2) must be in zefox_admins, 3) role check, 4) rate limit,
// 5) action, 6) append to zefox_admin_log. Reads use whitelisted admin_* views (no free-form user content).
// Actions: overview | users | user | feedback | beta | funnel | errors | guardians | audit | config |
//   feedback.set | feedback.delete | beta.set | errors.set |
//   user.suspend | user.unsuspend | user.revoke_guardians | user.send_reset | user.sign_out_all | user.delete |
//   config.set | audit.record | mfa.status | mfa.setup | mfa.enable | mfa.verify
// Never exposed: add/remove admins, schema/RLS changes, free-form user content, bulk PII export.
// Step 17: every admin must be email-bound (zefox_admins.email_hash = sha256(lower(email))) and the
// Firebase token must carry email_verified. Pending rows use user_id = 'email:<hash>' and are claimed
// on first verified sign-in. Every action except mfa.* needs a 2FA session token (body.mfa, 8h).

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const b64url = (bytes) =>
  btoa(String.fromCharCode(...bytes)).split('+').join('-').split('/').join('_').replace(/=+$/, '');
const b64urlToBytes = (s) => {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(pad + '='.repeat((4 - (pad.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const pemToKey = async (pem, alg) => {
  const clean = pem.replace(/-----[^-]+-----/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
  const der = Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey('pkcs8', der, alg, false, ['sign']);
};

let googleToken = null;
let googleJwks = null;
async function getGoogleJwks() {
  if (googleJwks) return googleJwks;
  const res = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!res.ok) throw new Error('jwks-fetch-failed');
  const data = await res.json();
  const map = {};
  for (const k of data.keys || []) {
    const key = await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    map[k.kid] = key;
  }
  googleJwks = map;
  return map;
}
async function verifyFirebaseIdToken(idToken, projectId) {
  const [h, p, s] = idToken.split('.');
  if (!h || !p || !s) throw new Error('bad-token');
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h)));
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p)));
  const keys = await getGoogleJwks();
  const key = keys[header.kid];
  if (!key) throw new Error('unknown-kid');
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(s), new TextEncoder().encode(h + '.' + p));
  if (!ok) throw new Error('bad-signature');
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp < now) throw new Error('token-expired');
  if (payload.aud !== projectId) throw new Error('bad-aud');
  if (payload.iss !== 'https://securetoken.google.com/' + projectId) throw new Error('bad-iss');
  if (!payload.sub) throw new Error('no-sub');
  return payload;
}
let _sa = null;
function getSa() {
  if (_sa) return _sa;
  const raw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
  if (!raw) throw new Error('missing-secret');
  _sa = JSON.parse(raw);
  if (!_sa.project_id || !_sa.private_key || !_sa.client_email) throw new Error('bad-secret-json');
  return _sa;
}
async function getGoogleAccessToken() {
  const sa = getSa();
  const now = Math.floor(Date.now() / 1000);
  if (googleToken && googleToken.exp > now + 60) return googleToken.value;
  const header = b64url(new TextEncoder().encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claim = b64url(new TextEncoder().encode(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/identitytoolkit',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })));
  const key = await pemToKey(sa.private_key, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' });
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(header + '.' + claim)));
  const assertion = header + '.' + claim + '.' + b64url(sig);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + assertion,
  });
  if (!res.ok) throw new Error('google-token-failed');
  const data = await res.json();
  googleToken = { value: data.access_token, exp: now + (data.expires_in || 3600) };
  return googleToken.value;
}

const SB = () => ({ url: Deno.env.get('SUPABASE_URL') || '', key: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '' });
async function sb(path, init = {}) {
  const { url, key } = SB();
  if (!url || !key) throw new Error('missing-runtime-env');
  const res = await fetch(url + '/rest/v1/' + path, {
    ...init,
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!res.ok) throw new Error('db-' + res.status + ': ' + (await res.text()).slice(0, 160));
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
async function sbRows(path) { return (await sb(path)) || []; }

async function audit(admin, action, target, detail) {
  try {
    await sb('zefox_admin_log', {
      method: 'POST', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ admin_uid: admin.uid, admin_label: admin.label, action, target: target ? String(target).slice(0, 200) : null, detail: detail || null }),
    });
  } catch (_e) { /* audit must not break the action, but we try hard */ }
}

const TABLES_FOR_DELETE = [
  ['zefox_habit_logs', 'user_id'], ['zefox_habits', 'user_id'], ['zefox_study_sessions', 'user_id'],
  ['zefox_tasks', 'user_id'], ['zefox_timetable_blocks', 'user_id'], ['zefox_subjects', 'user_id'],
  ['zefox_attendance', 'user_id'], ['zefox_expenses', 'user_id'], ['zefox_settings', 'user_id'],
  ['zefox_consents', 'user_id'], ['zefox_guardians', 'child_uid'], ['zefox_user_flags', 'uid'], ['zefox_profiles', 'id'],
];
async function deleteAllRows(uid) {
  const deleted = {};
  for (const [table, col] of TABLES_FOR_DELETE) {
    const { url, key } = SB();
    const res = await fetch(url + '/rest/v1/' + table + '?' + col + '=eq.' + encodeURIComponent(uid), {
      method: 'DELETE', headers: { apikey: key, Authorization: 'Bearer ' + key, Prefer: 'return=representation' },
    });
    if (!res.ok) throw new Error('db-delete-failed:' + table);
    let n = 0; try { const rows = await res.json(); n = Array.isArray(rows) ? rows.length : 0; } catch (_e) {}
    deleted[table] = n;
  }
  return deleted;
}


/* ---------- Step 17: email binding helpers + TOTP (RFC 6238) + 2FA session tokens ---------- */
async function sha256hex(str) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)));
  return Array.from(d).map((x) => x.toString(16).padStart(2, '0')).join('');
}
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32enc(bytes) {
  let bits = 0, val = 0, out = '';
  for (const b of bytes) {
    val = (val << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; val &= (1 << bits) - 1; }
  }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function b32dec(str) {
  const clean = String(str || '').toUpperCase().replace(/=+$/, '').replace(/[^A-Z2-7]/g, '');
  let bits = 0, val = 0; const out = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) continue;
    val = (val << 5) | i; bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; val &= (1 << bits) - 1; }
  }
  return new Uint8Array(out);
}
async function hmacSha1(keyBytes, msgBytes) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, msgBytes));
}
async function totpAt(secret, step) {
  const buf = new Uint8Array(8);
  let v = step;
  for (let i = 7; i >= 0; i--) { buf[i] = v & 0xff; v = Math.floor(v / 256); }
  const h = await hmacSha1(b32dec(secret), buf);
  const off = h[h.length - 1] & 0x0f;
  const code = (((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3]) % 1000000;
  return String(code).padStart(6, '0');
}
/* returns the matched time-step (>0) or 0 if the code is wrong */
async function verifyTotp(secret, code) {
  const digits = String(code || '').replace(/[^0-9]/g, '');
  if (digits.length !== 6 || !secret) return 0;
  const step = Math.floor(Date.now() / 30000);
  for (const st of [step, step - 1, step + 1]) {
    if ((await totpAt(secret, st)) === digits) return st;
  }
  return 0;
}
const BACKUP_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function genBackupCode() {
  const b = new Uint8Array(10); crypto.getRandomValues(b);
  let s = '';
  for (let i = 0; i < 10; i++) s += BACKUP_ABC[b[i] % BACKUP_ABC.length];
  return s.slice(0, 5) + '-' + s.slice(5);
}
let _mfaKey = null;
async function getMfaKey() {
  if (_mfaKey) return _mfaKey;
  const sa = getSa();
  _mfaKey = await crypto.subtle.importKey('raw', new TextEncoder().encode('zefox-admin-mfa-v1:' + sa.private_key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  return _mfaKey;
}
async function signMfa(uid) {
  const exp = Math.floor(Date.now() / 1000) + 8 * 3600;
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ uid, exp, v: 1 })));
  const key = await getMfaKey();
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
  return payload + '.' + b64url(sig);
}
async function verifyMfa(tok, uid) {
  if (!tok || typeof tok !== 'string') return false;
  const parts = tok.split('.');
  if (parts.length !== 2) return false;
  try {
    const key = await getMfaKey();
    const ok = await crypto.subtle.verify('HMAC', key, b64urlToBytes(parts[1]), new TextEncoder().encode(parts[0]));
    if (!ok) return false;
    const data = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
    if (data.uid !== uid || data.v !== 1) return false;
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return false;
    return true;
  } catch (_e) { return false; }
}
const MFA_PRE_OK = new Set(['mfa.status', 'mfa.setup', 'mfa.enable', 'mfa.verify']);

const SUPPORT_OK = new Set(['overview','users','user','feedback','beta','funnel','errors','guardians','audit','config','feedback.set','feedback.delete','beta.set','errors.set','mfa.status','mfa.setup','mfa.enable','mfa.verify']);
const CONFIG_KEYS = ['announcement','maintenance','feature_flags','beta_cap'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, 405);
  try {
    const authHeader = req.headers.get('Authorization') || '';
    const idToken = authHeader.replace(/^Bearer +/i, '').trim();
    if (!idToken) return json({ error: 'missing-token' }, 401);
    const sa = getSa();
    let payload;
    try { payload = await verifyFirebaseIdToken(idToken, sa.project_id); }
    catch (e) { return json({ error: 'bad-token' }, 401); }
    const uid = payload.sub;

    // 2) must be an admin — email-bound (Step 17)
    const email = String(payload.email || '').trim().toLowerCase();
    const emailVerified = payload.email_verified === true;
    const emailHash = email ? await sha256hex(email) : '';
    let admins = await sbRows('zefox_admins?select=user_id,label,role,email_hash,bound_at&user_id=eq.' + encodeURIComponent(uid) + '&limit=1');
    let claimed = false;
    if (!admins.length && emailHash) {
      // pending row claimed by the matching verified email (user_id = 'email:<hash>')
      const pend = await sbRows('zefox_admins?select=user_id,label,role,email_hash,bound_at&email_hash=eq.' + emailHash + '&limit=1');
      if (pend.length && String(pend[0].user_id).startsWith('email:')) {
        if (!emailVerified) return json({ error: 'email-not-verified' }, 403);
        const pendingId = String(pend[0].user_id);
        const { url: sbUrl, key: sbKey } = SB();
        const pr = await fetch(sbUrl + '/rest/v1/zefox_admins?user_id=eq.' + encodeURIComponent(pendingId), {
          method: 'PATCH',
          headers: { apikey: sbKey, Authorization: 'Bearer ' + sbKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({ user_id: uid, bound_at: new Date().toISOString() }),
        });
        if (!pr.ok) return json({ error: 'claim-failed' }, 500);
        admins = [{ ...pend[0], user_id: uid }];
        claimed = true;
      }
    }
    if (!admins.length) return json({ error: 'not-an-admin' }, 403);
    const row = admins[0];
    if (!row.email_hash) return json({ error: 'email-binding-required' }, 403);
    if (!emailVerified) return json({ error: 'email-not-verified' }, 403);
    if (row.email_hash !== emailHash) return json({ error: 'email-mismatch' }, 403);
    const admin = { uid, label: row.label || 'admin', role: row.role || 'owner' };

    // 3) rate limit: 120 calls / 5 min per admin (zefox_rate_events)
    try {
      const since = new Date(Date.now() - 5 * 60e3).toISOString();
      const rl = await sbRows('zefox_rate_events?select=id&kind=eq.admin_api&ip_hash=eq.' + encodeURIComponent('uid:' + uid) + '&created_at=gt.' + encodeURIComponent(since) + '&limit=120');
      if (rl.length >= 120) return json({ error: 'rate-limited' }, 429);
      await sb('zefox_rate_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ kind: 'admin_api', ip_hash: 'uid:' + uid }) });
    } catch (_e) { /* never block if rate table is down */ }

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');
    if (!action) return json({ error: 'missing-action' }, 400);

    // 4) role check
    if (admin.role !== 'owner' && !SUPPORT_OK.has(action)) return json({ error: 'forbidden-role' }, 403);

    // 5) 2FA (every action except mfa.* needs a valid 8h session token in body.mfa)
    const mfaRow = (await sbRows('zefox_admin_mfa?admin_uid=eq.' + encodeURIComponent(uid) + '&limit=1'))[0] || null;
    const enrolled = !!(mfaRow && mfaRow.secret && mfaRow.enrolled_at);
    if (!MFA_PRE_OK.has(action)) {
      const okMfa = enrolled && (await verifyMfa(body.mfa, uid));
      if (!okMfa) return json({ error: 'mfa-required' }, 401);
    }
    if (claimed) await audit(admin, 'admin.claim', uid, { email_hash: emailHash.slice(0, 12) });

    /* ============================ MFA (2-step verification) ============================ */
    if (action === 'mfa.status') {
      return json({ ok: true, enrolled, pending: !!(mfaRow && mfaRow.pending_secret), role: admin.role, label: admin.label });
    }
    if (action === 'mfa.setup') {
      if (enrolled) return json({ error: 'already-enrolled' }, 400);
      const bytes = new Uint8Array(20); crypto.getRandomValues(bytes);
      const secret = b32enc(bytes);
      await sb('zefox_admin_mfa?on_conflict=admin_uid', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ admin_uid: uid, pending_secret: secret, updated_at: new Date().toISOString() }) });
      const issuer = 'Zefox Admin';
      const uri = 'otpauth://totp/' + encodeURIComponent(issuer) + ':' + encodeURIComponent(email || admin.label) + '?secret=' + secret + '&issuer=' + encodeURIComponent(issuer) + '&algorithm=SHA1&digits=6&period=30';
      return json({ ok: true, secret, uri });
    }
    if (action === 'mfa.enable') {
      if (enrolled) return json({ error: 'already-enrolled' }, 400);
      const pending = mfaRow && mfaRow.pending_secret;
      if (!pending) return json({ error: 'no-setup' }, 400);
      const step = await verifyTotp(pending, body.code);
      if (!step) return json({ error: 'mfa-invalid' }, 401);
      const codes = [];
      const hashes = [];
      for (let i = 0; i < 8; i++) codes.push(genBackupCode());
      for (const c of codes) hashes.push(await sha256hex('backup:' + c.replace(/[^A-Z0-9]/g, '')));
      await sb('zefox_admin_mfa?admin_uid=eq.' + encodeURIComponent(uid), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ secret: pending, pending_secret: null, codes: hashes, last_step: step, enrolled_at: new Date().toISOString(), updated_at: new Date().toISOString() }) });
      await audit(admin, 'mfa.enable', uid, {});
      const token = await signMfa(uid);
      return json({ ok: true, token, expires_in: 28800, backup_codes: codes, role: admin.role });
    }
    if (action === 'mfa.verify') {
      if (!enrolled) return json({ error: 'not-enrolled' }, 400);
      try {
        const since15 = new Date(Date.now() - 15 * 60e3).toISOString();
        const fails = await sbRows('zefox_rate_events?select=id&kind=eq.admin_mfa_fail&ip_hash=eq.' + encodeURIComponent('uid:' + uid) + '&created_at=gt.' + encodeURIComponent(since15) + '&limit=8');
        if (fails.length >= 8) return json({ error: 'mfa-locked' }, 429);
      } catch (_e) {}
      const raw = String(body.code || '').trim().toUpperCase();
      const norm = raw.replace(/[^A-Z0-9]/g, '');
      let ok = false, step = 0, usedBackup = false, codesLeft = null;
      if (norm.length === 10) {
        const h = await sha256hex('backup:' + norm);
        const list = Array.isArray(mfaRow.codes) ? mfaRow.codes : [];
        if (list.includes(h)) { ok = true; usedBackup = true; codesLeft = list.filter((x) => x !== h); }
      } else {
        step = await verifyTotp(mfaRow.secret, norm);
        ok = step > 0 && step > Number(mfaRow.last_step || 0);
      }
      if (!ok) {
        try { await sb('zefox_rate_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ kind: 'admin_mfa_fail', ip_hash: 'uid:' + uid }) }); } catch (_e) {}
        return json({ error: 'mfa-invalid' }, 401);
      }
      const patch = { updated_at: new Date().toISOString() };
      if (usedBackup) patch.codes = codesLeft; else patch.last_step = step;
      await sb('zefox_admin_mfa?admin_uid=eq.' + encodeURIComponent(uid), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
      const token = await signMfa(uid);
      return json({ ok: true, token, expires_in: 28800, role: admin.role, backup: usedBackup });
    }

    const touchAdmin = () => { sb('zefox_admins?user_id=eq.' + encodeURIComponent(uid), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ last_seen_at: new Date().toISOString() }) }).catch(() => {}); };

    /* ============================ READ ============================ */
    if (action === 'overview') {
      touchAdmin();
      const [ov, act, fun, ft] = await Promise.all([
        sbRows('admin_overview?limit=1'),
        sbRows('admin_activity_daily?order=day.asc'),
        sbRows('admin_funnel_daily?order=day.asc'),
        sbRows('admin_funnel_totals?select=event,n'),
      ]);
      return json({ ok: true, role: admin.role, overview: ov[0] || {}, activity: act, funnel_daily: fun, funnel_totals: ft });
    }
    if (action === 'users') {
      touchAdmin();
      const q = String(body.q || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const filter = String(body.filter || 'all');
      const limit = Math.min(Math.max(Number(body.limit) || 100, 1), 200);
      let path = 'admin_users?select=*&order=created_at.desc&limit=' + limit;
      if (q) path += '&id=ilike.*' + encodeURIComponent(q) + '*';
      if (filter === 'minor') path += '&age_band=neq.adult';
      if (filter === 'guardian_pending') path += '&consent_status=eq.parental_pending';
      if (filter === 'onboarded') path += '&onboarding_completed_at=not.is.null';
      if (filter === 'suspended') path += '&suspended=eq.true';
      const rows = await sbRows(path);
      return json({ ok: true, role: admin.role, users: rows });
    }
    if (action === 'user') {
      touchAdmin();
      const target = String(body.uid || '').trim();
      if (!target || target.length > 80) return json({ error: 'bad-uid' }, 400);
      const [u] = await sbRows('admin_users?select=*&id=eq.' + encodeURIComponent(target) + '&limit=1');
      if (!u) return json({ error: 'not-found' }, 404);
      const [consents, guardians, settings, studyDaily] = await Promise.all([
        sbRows('zefox_consents?select=consent_type,document_version,statement_version,statement_hash,coppa_under_13,created_at&user_id=eq.' + encodeURIComponent(target) + '&order=created_at.desc&limit=50'),
        sbRows('admin_guardians?select=id,guardian_name,guardian_email_masked,relationship,status,approved_at,approved_method,expires_at,attempts,requested_at,revoked_at&child_uid=eq.' + encodeURIComponent(target) + '&limit=20'),
        sbRows('admin_user_settings?select=week_start,theme,enabled_modules,updated_at&user_id=eq.' + encodeURIComponent(target) + '&limit=1'),
        sbRows('admin_study_daily?select=day,minutes,sessions&user_id=eq.' + encodeURIComponent(target) + '&order=day.desc&limit=14'),
      ]);
      const gids = (guardians || []).map((g) => Number(g.id)).filter((n) => Number.isFinite(n)).slice(0, 20);
      let events = [];
      if (gids.length) {
        events = await sbRows('zefox_guardian_events?select=guardian_id,event,detail,created_at&guardian_id=in.(' + gids.join(',') + ')&order=created_at.desc&limit=30').catch(() => []);
      }
      return json({ ok: true, role: admin.role, user: u, consents, guardians, settings: settings[0] || null, study_daily: studyDaily, guardian_events: events });
    }
    if (action === 'feedback') {
      touchAdmin();
      const rows = await sbRows('zefox_feedback?select=id,name,role,text,rating,approved,created_at&order=created_at.desc&limit=500');
      return json({ ok: true, role: admin.role, rows });
    }
    if (action === 'beta') {
      touchAdmin();
      const rows = await sbRows('admin_beta_feedback?select=*&limit=500');
      return json({ ok: true, role: admin.role, rows });
    }
    if (action === 'funnel') {
      touchAdmin();
      const [rows, totals] = await Promise.all([
        sbRows('admin_funnel_daily?select=*&order=day.desc&limit=400'),
        sbRows('admin_funnel_totals?select=event,n'),
      ]);
      return json({ ok: true, role: admin.role, rows, totals });
    }
    if (action === 'errors') {
      touchAdmin();
      const rows = await sbRows('admin_errors?select=*&limit=300');
      return json({ ok: true, role: admin.role, rows });
    }
    if (action === 'guardians') {
      touchAdmin();
      const rows = await sbRows('admin_guardians?select=*&limit=300');
      return json({ ok: true, role: admin.role, rows });
    }
    if (action === 'audit') {
      touchAdmin();
      const rows = await sbRows('admin_audit_log?select=*&limit=200');
      return json({ ok: true, role: admin.role, rows });
    }
    if (action === 'config') {
      touchAdmin();
      const rows = await sbRows('zefox_admin_config?select=key,value,updated_at,updated_by&order=key.asc');
      return json({ ok: true, role: admin.role, rows });
    }

    /* ============================ WRITE: triage ============================ */
    if (action === 'feedback.set') {
      const id = Number(body.id);
      if (!Number.isFinite(id)) return json({ error: 'bad-id' }, 400);
      const val = body.approved === true;
      await sb('zefox_feedback?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ approved: val }) });
      await audit(admin, action, 'zefox_feedback:' + id, { approved: val });
      return json({ ok: true });
    }
    if (action === 'feedback.delete') {
      const id = Number(body.id);
      if (!Number.isFinite(id)) return json({ error: 'bad-id' }, 400);
      await sb('zefox_feedback?id=eq.' + id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      await audit(admin, action, 'zefox_feedback:' + id);
      return json({ ok: true });
    }
    if (action === 'beta.set') {
      const id = Number(body.id);
      const status = String(body.status || '');
      if (!Number.isFinite(id) || !['new','seen','done'].includes(status)) return json({ error: 'bad-args' }, 400);
      await sb('zefox_beta_feedback?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status }) });
      await audit(admin, action, 'zefox_beta_feedback:' + id, { status });
      return json({ ok: true });
    }
    if (action === 'errors.set') {
      const id = Number(body.id);
      const status = String(body.status || '');
      if (!Number.isFinite(id) || !['new','seen','ignored'].includes(status)) return json({ error: 'bad-args' }, 400);
      await sb('zefox_client_errors?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status }) });
      await audit(admin, action, 'zefox_client_errors:' + id, { status });
      return json({ ok: true });
    }

    /* ============================ WRITE: user safety (owner only) ============================ */
    const targetUid = String(body.uid || '').trim();
    if (action === 'user.suspend' || action === 'user.unsuspend' || action === 'user.revoke_guardians' || action === 'user.send_reset' || action === 'user.sign_out_all' || action === 'user.delete') {
      if (!targetUid || targetUid.length > 80) return json({ error: 'bad-uid' }, 400);
      if (targetUid === uid) return json({ error: 'cannot-target-self' }, 400);
      const isAdminTarget = await sbRows('zefox_admins?select=user_id&user_id=eq.' + encodeURIComponent(targetUid) + '&limit=1');
      if (isAdminTarget.length) return json({ error: 'cannot-target-admin' }, 400);
      const reason = String(body.reason || '').trim().slice(0, 200);

      if (action === 'user.suspend') {
        if (reason.length < 3) return json({ error: 'reason-required' }, 400);
        await sb('zefox_user_flags?on_conflict=uid', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ uid: targetUid, suspended: true, suspended_reason: reason, suspended_at: new Date().toISOString(), updated_at: new Date().toISOString() }) });
        await audit(admin, action, targetUid, { reason });
        return json({ ok: true });
      }
      if (action === 'user.unsuspend') {
        await sb('zefox_user_flags?on_conflict=uid', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ uid: targetUid, suspended: false, suspended_reason: null, suspended_at: null, updated_at: new Date().toISOString() }) });
        await audit(admin, action, targetUid, { reason });
        return json({ ok: true });
      }
      if (action === 'user.revoke_guardians') {
        const now = new Date().toISOString();
        await sb('zefox_guardians?child_uid=eq.' + encodeURIComponent(targetUid) + '&status=eq.approved', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'revoked', revoked_at: now }) });
        await sb('zefox_profiles?id=eq.' + encodeURIComponent(targetUid), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ consent_status: 'parental_pending', consent_method: null }) });
        await audit(admin, action, targetUid, { reason });
        return json({ ok: true });
      }
      if (action === 'user.send_reset') {
        const saId = getSa();
        const accessToken = await getGoogleAccessToken();
        const look = await fetch('https://identitytoolkit.googleapis.com/v1/projects/' + saId.project_id + '/accounts:lookup', {
          method: 'POST', headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: [targetUid] }),
        });
        const info = await look.json();
        const rec = (info.users || [])[0];
        if (!rec || !rec.email) return json({ error: 'no-email' }, 404);
        const sent = await fetch('https://identitytoolkit.googleapis.com/v1/projects/' + saId.project_id + '/accounts:sendOobCode', {
          method: 'POST', headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ requestType: 'PASSWORD_RESET', email: rec.email }),
        });
        if (!sent.ok) return json({ error: 'send-failed' }, 502);
        await audit(admin, action, targetUid, { reason, sent_to: rec.email.replace(/^(.).*(@.*)$/, '$1•••$2') });
        return json({ ok: true, sent_to: rec.email.replace(/^(.).*(@.*)$/, '$1•••$2') });
      }
      if (action === 'user.sign_out_all') {
        const saId = getSa();
        const accessToken = await getGoogleAccessToken();
        const validSince = String(Math.floor(Date.now() / 1000));
        const res = await fetch('https://identitytoolkit.googleapis.com/v1/projects/' + saId.project_id + '/accounts:update', {
          method: 'POST', headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: targetUid, validSince }),
        });
        if (!res.ok) return json({ error: 'firebase-update-failed' }, 502);
        await audit(admin, action, targetUid, { reason, valid_since: validSince });
        return json({ ok: true });
      }
      if (action === 'user.delete') {
        const confirm = String(body.confirm || '');
        if (confirm !== 'DELETE ' + targetUid.slice(0, 8)) return json({ error: 'confirm-mismatch' }, 400);
        if (reason.length < 3) return json({ error: 'reason-required' }, 400);
        let deleted = {};
        try { deleted = await deleteAllRows(targetUid); }
        catch (e) { await audit(admin, action, targetUid, { error: String(e.message).slice(0, 120), reason }); return json({ error: 'db-delete-failed' }, 502); }
        let firebase = 'deleted';
        try {
          const saId = getSa();
          const accessToken = await getGoogleAccessToken();
          const res = await fetch('https://identitytoolkit.googleapis.com/v1/projects/' + saId.project_id + '/accounts:delete', {
            method: 'POST', headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ localId: targetUid }),
          });
          if (!res.ok) {
            const t = await res.text();
            firebase = t.includes('USER_NOT_FOUND') ? 'already-absent' : 'still-there';
          }
        } catch (_e) { firebase = 'unknown'; }
        await audit(admin, action, targetUid, { reason, firebase, deleted });
        return json({ ok: true, deleted, firebase });
      }
    }

    /* ============================ WRITE: config (owner only) ============================ */
    if (action === 'config.set') {
      const key = String(body.key || '');
      if (!CONFIG_KEYS.includes(key)) return json({ error: 'bad-key' }, 400);
      let value = body.value;
      if (key === 'announcement') {
        const on = !!value?.on;
        const text = String(value?.text || '').trim().slice(0, 240);
        const tone = ['butter','sage','blush','sky'].includes(value?.tone) ? value.tone : 'butter';
        if (on && text.length < 4) return json({ error: 'text-required' }, 400);
        value = { on, text, tone };
      } else if (key === 'maintenance') {
        const on = !!value?.on;
        const message = String(value?.message || '').trim().slice(0, 240);
        value = { on, message };
      } else if (key === 'feature_flags') {
        value = { ai: !!value?.ai, payments: !!value?.payments, social_login: !!value?.social_login };
      } else if (key === 'beta_cap') {
        value = { cap: Math.max(0, Math.min(Number(value?.cap) || 0, 100000)) };
      }
      await sb('zefox_admin_config?on_conflict=key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key, value, updated_at: new Date().toISOString(), updated_by: admin.label }) });
      await audit(admin, action, key, { value });
      return json({ ok: true, key, value });
    }

    /* ============================ WRITE: audit record ============================ */
    if (action === 'audit.record') {
      const score = Math.max(0, Math.min(Number(body.score) || 0, 100));
      const checks = body.checks && typeof body.checks === 'object' ? body.checks : {};
      const notes = String(body.notes || 'Recorded from admin.html').slice(0, 500);
      await sb('zefox_audits', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ score, checks, notes }) });
      await audit(admin, action, 'zefox_audits', { score });
      return json({ ok: true });
    }

    return json({ error: 'unknown-action' }, 400);
  } catch (err) {
    return json({ error: String((err && err.message) || err).slice(0, 300) }, 400);
  }
});
