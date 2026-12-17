// Zefox admin gate — the ONLY way the admin panel reads or changes data.
// verify_jwt:false (Firebase ID token is verified here against Google's securetoken JWKS, like guardian-consent).
// Every call: 1) verify Firebase ID token, 2) must be in zefox_admins, 3) role check, 4) rate limit,
// 5) action, 6) append to zefox_admin_log. Reads use whitelisted admin_* views (no free-form user content).
// Actions: overview | users | user | feedback | beta | funnel | errors | guardians | audit | config |
//   feedback.set | feedback.delete | beta.set | errors.set |
//   user.suspend | user.unsuspend | user.revoke_guardians | user.send_reset | user.sign_out_all | user.delete |
//   config.set | audit.record | mfa.status | mfa.setup | mfa.enable | mfa.verify |
//   passkey.begin | passkey.finish | passkey.register.begin | passkey.register.finish | passkey.list | passkey.remove |
//   session.status | session.list | session.revoke_others | panel | ip.whoami | ip.list | ip.add | ip.remove
// Never exposed: add/remove admins, schema/RLS changes, free-form user content, bulk PII export.
// Step 17: every admin must be email-bound (zefox_admins.email_hash = sha256(lower(email))) and the
// Firebase token must carry email_verified. Pending rows use user_id = 'email:<hash>' and are claimed
// on first verified sign-in. Every action except mfa.* needs a 2FA session token (body.mfa, 8h).
// Step 18: WebAuthn passkeys (passwordless admin login; ES256/RS256, origin+rpId+challenge+signCount checks),
// DB-backed revocable 8h sessions (zefox_admin_sessions), and an optional IP allowlist (zefox_admin_ip_allow
// rows + ADMIN_IP_ALLOW env, CIDR; fail-closed when the list is non-empty).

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
  ['zefox_attendance', 'user_id'], ['zefox_expenses', 'user_id'],
  ['zefox_xp_events', 'user_id'], ['zefox_focus_distractions', 'user_id'], ['zefox_focus_sessions', 'user_id'],
  ['zefox_braindump', 'user_id'], ['zefox_wins', 'user_id'], ['zefox_reminders', 'user_id'], ['zefox_vision', 'user_id'],
  ['zefox_checkins', 'user_id'], ['zefox_quests', 'user_id'],
  ['zefox_settings', 'user_id'],
  ['zefox_toolkit_boosts', 'user_id'], ['zefox_toolkit_rewards', 'user_id'], ['zefox_journal', 'user_id'],
  ['zefox_meal_plan', 'user_id'], ['zefox_meals', 'user_id'], ['zefox_groceries', 'user_id'],
  ['zefox_cleaning_tasks', 'user_id'], ['zefox_cleaning_zones', 'user_id'],
  ['zefox_routine_logs', 'user_id'], ['zefox_routine_steps', 'user_id'], ['zefox_routines', 'user_id'],
  ['zefox_goal_steps', 'user_id'], ['zefox_goals', 'user_id'],
  ['zefox_selfcare_care_logs', 'user_id'], ['zefox_selfcare_care', 'user_id'], ['zefox_selfcare_movement', 'user_id'], ['zefox_selfcare_water', 'user_id'],
  ['zefox_cycle', 'user_id'], ['zefox_cycle_settings', 'user_id'], ['zefox_vision_tiles', 'user_id'],
  ['zefox_budget_income', 'user_id'], ['zefox_theme_settings', 'user_id'], ['zefox_home_banner', 'user_id'],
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

/* ---------- Step 18: revocable sessions ---------- */
const SESSION_TTL = 8 * 3600;
async function signSession(uid, sid, method, exp) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ uid, sid, m: method, exp, v: 2 })));
  const key = await getMfaKey();
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
  return payload + '.' + b64url(sig);
}
async function verifySessionToken(tok) {
  if (!tok || typeof tok !== 'string') return null;
  const parts = tok.split('.');
  if (parts.length !== 2) return null;
  try {
    const key = await getMfaKey();
    const ok = await crypto.subtle.verify('HMAC', key, b64urlToBytes(parts[1]), new TextEncoder().encode(parts[0]));
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
    if (!data || data.v !== 2 || !data.uid || !data.sid || !data.exp) return null;
    if (data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch (_e) { return null; }
}
async function loadSession(tok, uid) {
  const data = await verifySessionToken(tok);
  if (!data) return null;
  if (uid && data.uid !== uid) return null;
  const rows = await sbRows('zefox_admin_sessions?select=id,admin_uid,method,expires_at,revoked_at&id=eq.' + encodeURIComponent(data.sid) + '&limit=1');
  const row = rows && rows[0];
  if (!row || row.revoked_at) return null;
  if (row.admin_uid !== data.uid) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  return data;
}
async function createSession(uid, method, ip, ua) {
  const b = new Uint8Array(16); crypto.getRandomValues(b);
  const sid = Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL;
  await sb('zefox_admin_sessions', {
    method: 'POST', headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ id: sid, admin_uid: uid, method, ip_prefix: ipPrefix(ip), user_agent: String(ua || '').slice(0, 200), expires_at: new Date(exp * 1000).toISOString() }),
  });
  const token = await signSession(uid, sid, method, exp);
  return { token, sid, exp };
}

/* ---------- Step 18: client IP + CIDR allowlist ---------- */
function trustedClientIp(req) {
  const clean = (v) => { const s = String(v || '').trim(); return /^[0-9a-fA-F:.]+$/.test(s) ? s : ''; };
  const cf = clean(req.headers.get('cf-connecting-ip'));
  if (cf) return cf;
  const xff = String(req.headers.get('x-forwarded-for') || '');
  if (xff) { const hops = xff.split(',').map((s) => clean(s)).filter(Boolean); if (hops.length) return hops[hops.length - 1]; }
  return clean(req.headers.get('x-real-ip'));
}
function ipPrefix(ip) {
  const s = String(ip || '');
  if (!s) return null;
  if (s.indexOf(':') >= 0) { const p = s.split(':'); return p.slice(0, 4).join(':') + '::/64'; }
  const p = s.split('.'); return p.length === 4 ? p.slice(0, 3).join('.') + '.0/24' : null;
}
function ipv4ToBig(ip) {
  const p = String(ip || '').split('.');
  if (p.length !== 4) return null;
  let n = 0n;
  for (const part of p) {
    if (!/^[0-9]{1,3}$/.test(part)) return null;
    const v = Number(part); if (v > 255) return null;
    n = (n << 8n) | BigInt(v);
  }
  return n;
}
function ipv6ToBig(ip) {
  let s = String(ip || '').toLowerCase();
  if (s.indexOf(':') < 0) return null;
  const z = s.indexOf('%'); if (z >= 0) s = s.slice(0, z);
  const lastColon = s.lastIndexOf(':');
  if (s.indexOf('.') >= 0) {
    const v4 = ipv4ToBig(s.slice(lastColon + 1));
    if (v4 === null) return null;
    const hi = (v4 >> 16n) & 0xffffn, lo = v4 & 0xffffn;
    s = s.slice(0, lastColon + 1) + hi.toString(16) + ':' + lo.toString(16);
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && left.length !== 8) return null;
  if (missing < 0) return null;
  const parts = left.concat(new Array(halves.length === 2 ? missing : 0).fill('0'), right);
  if (parts.length !== 8) return null;
  let n = 0n;
  for (const part of parts) {
    if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
    n = (n << 16n) | BigInt(parseInt(part, 16));
  }
  return n;
}
function validCidr(cidr) {
  const parts = String(cidr || '').trim().split('/');
  if (parts.length > 2) return false;
  const net = parts[0];
  if (!net || !/^[0-9a-fA-F:.]+$/.test(net)) return false;
  const isV6 = net.indexOf(':') >= 0;
  if ((isV6 ? ipv6ToBig(net) : ipv4ToBig(net)) === null) return false;
  if (parts.length === 2) {
    if (!/^[0-9]{1,3}$/.test(parts[1])) return false;
    const bits = Number(parts[1]);
    if (bits > (isV6 ? 128 : 32)) return false;
  }
  return true;
}
function ipInCidr(ip, cidr) {
  const c = String(cidr || '').trim();
  if (!c) return false;
  const parts = c.split('/');
  const netRaw = parts[0];
  if (!netRaw) return false;
  const isV6 = netRaw.indexOf(':') >= 0;
  const ipN = isV6 ? ipv6ToBig(ip) : ipv4ToBig(ip);
  const netN = isV6 ? ipv6ToBig(netRaw) : ipv4ToBig(netRaw);
  if (ipN === null || netN === null) return false;
  const total = isV6 ? 128 : 32;
  const bits = parts.length === 2 && parts[1] !== '' ? Number(parts[1]) : total;
  if (!Number.isInteger(bits) || bits < 0 || bits > total) return false;
  const shift = BigInt(total - bits);
  return (ipN >> shift) === (netN >> shift);
}
async function loadIpAllow() {
  const out = [];
  const env = String(Deno.env.get('ADMIN_IP_ALLOW') || '');
  for (const part of env.split(',')) { const c = part.trim(); if (c) out.push({ cidr: c, label: 'env', env: true }); }
  try {
    const rows = await sbRows('zefox_admin_ip_allow?select=id,cidr,label,enabled&enabled=eq.true&order=created_at.asc');
    for (const r of rows || []) if (r && r.cidr) out.push({ id: r.id, cidr: r.cidr, label: r.label || '', env: false });
  } catch (_e) {}
  return out;
}

/* ---------- Step 18: WebAuthn (passkeys) — ES256 / RS256 ---------- */
function eqBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
function cborDecode(input) {
  const u8 = input instanceof Uint8Array ? input : new Uint8Array(input);
  let pos = 0;
  function readLen(ai) {
    if (ai < 24) return ai;
    if (ai === 24) return u8[pos++];
    if (ai === 25) { const n = (u8[pos] << 8) | u8[pos + 1]; pos += 2; return n; }
    if (ai === 26) { const n = ((u8[pos] << 24) >>> 0) + (u8[pos + 1] << 16) + (u8[pos + 2] << 8) + u8[pos + 3]; pos += 4; return n; }
    if (ai === 27) { let n = 0n; for (let i = 0; i < 8; i++) n = (n << 8n) | BigInt(u8[pos + i]); pos += 8; return Number(n); }
    throw new Error('cbor-len');
  }
  function read() {
    if (pos >= u8.length) throw new Error('cbor-eof');
    const b = u8[pos++];
    const major = b >> 5, ai = b & 31;
    if (major === 0) return readLen(ai);
    if (major === 1) return -1 - readLen(ai);
    if (major === 2) { const n = readLen(ai); const out = u8.slice(pos, pos + n); pos += n; return out; }
    if (major === 3) { const n = readLen(ai); const out = new TextDecoder().decode(u8.slice(pos, pos + n)); pos += n; return out; }
    if (major === 4) { const n = readLen(ai); const arr = []; for (let i = 0; i < n; i++) arr.push(read()); return arr; }
    if (major === 5) { const n = readLen(ai); const obj = {}; for (let i = 0; i < n; i++) { const k = read(); obj[String(k)] = read(); } return obj; }
    if (major === 6) { read(); return read(); }
    if (major === 7) {
      if (ai === 20) return false;
      if (ai === 21) return true;
      if (ai === 22 || ai === 23) return null;
      throw new Error('cbor-simple');
    }
    throw new Error('cbor-major');
  }
  return read();
}
function derSigToRaw(sig) {
  /* WebAuthn sends ECDSA signatures as ASN.1 DER (0x30 len 0x02 rlen r 0x02 slen s).
     WebCrypto verify() wants raw r||s (32+32 bytes for P-256). */
  const u = sig instanceof Uint8Array ? sig : new Uint8Array(sig);
  if (u.length === 64) return u; // already raw
  if (u.length < 8 || u[0] !== 0x30) return u;
  let pos = 2;
  if (u[1] & 0x80) pos += (u[1] & 0x7f);
  const parseInt = () => {
    if (u[pos] !== 0x02) return null;
    pos++;
    const len = u[pos++];
    if (pos + len > u.length) return null;
    let v = u.slice(pos, pos + len);
    pos += len;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    return v;
  };
  const r = parseInt(); if (!r) return u;
  const s2 = parseInt(); if (!s2) return u;
  if (r.length > 32 || s2.length > 32) return u;
  const out = new Uint8Array(64);
  out.set(r, 32 - r.length);
  out.set(s2, 64 - s2.length);
  return out;
}
function parseAuthData(ad) {
  if (!(ad instanceof Uint8Array) || ad.length < 37) return null;
  const flags = ad[32];
  const signCount = ((ad[33] << 24) >>> 0) + (ad[34] << 16) + (ad[35] << 8) + ad[36];
  const out = { rpIdHash: ad.slice(0, 32), flags, signCount, aaguid: null, credId: null, cose: null };
  if (flags & 0x40) {
    let p = 37;
    if (ad.length < p + 18) return null;
    out.aaguid = ad.slice(p, p + 16); p += 16;
    const len = (ad[p] << 8) | ad[p + 1]; p += 2;
    if (ad.length < p + len) return null;
    out.credId = ad.slice(p, p + len); p += len;
    try { out.cose = cborDecode(ad.slice(p)); } catch (_e) { out.cose = null; }
  }
  return out;
}
function coseToJwk(cose) {
  if (!cose || typeof cose !== 'object') return null;
  const kty = cose[1];
  if (kty === 2) {
    if (cose[-1] !== 1) return null;
    const x = cose[-2], y = cose[-3];
    if (!(x instanceof Uint8Array) || !(y instanceof Uint8Array)) return null;
    return { alg: 'ES256', jwk: { kty: 'EC', crv: 'P-256', x: b64url(x), y: b64url(y), ext: true } };
  }
  if (kty === 3) {
    const n = cose[-1], e = cose[-2];
    if (!(n instanceof Uint8Array) || !(e instanceof Uint8Array)) return null;
    return { alg: 'RS256', jwk: { kty: 'RSA', n: b64url(n), e: b64url(e), ext: true } };
  }
  return null;
}
function webauthnConfig() {
  const raw = String(Deno.env.get('ADMIN_WEBAUTHN_ORIGINS') || '');
  const origins = (raw ? raw.split(',') : ['https://p4rnt.github.io']).map((s) => s.trim()).filter(Boolean);
  let rpId = String(Deno.env.get('ADMIN_WEBAUTHN_RPID') || '').trim();
  if (!rpId && origins.length) { try { rpId = new URL(origins[0]).hostname; } catch (_e) { rpId = 'p4rnt.github.io'; } }
  if (!rpId) rpId = 'p4rnt.github.io';
  return { origins, rpId };
}
async function newChallenge(kind, adminUid) {
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  const challenge = b64url(b);
  const id = (await sha256hex(challenge + kind + String(Date.now()))).slice(0, 32);
  /* housekeeping: drop challenges that expired more than an hour ago (best-effort) */
  try {
    const oldIso = new Date(Date.now() - 3600e3).toISOString();
    sb('zefox_admin_webauthn?expires_at=lt.' + encodeURIComponent(oldIso), { method: 'DELETE', headers: { Prefer: 'return=minimal' } }).catch(() => {});
  } catch (_e) {}
  await sb('zefox_admin_webauthn', {
    method: 'POST', headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ id, kind, admin_uid: adminUid || null, challenge, expires_at: new Date(Date.now() + 5 * 60e3).toISOString() }),
  });
  return { id, challenge };
}
async function findChallenge(challenge, kind) {
  if (!challenge) return null;
  const rows = await sbRows('zefox_admin_webauthn?select=id,kind,admin_uid,challenge,expires_at,used_at&challenge=eq.' + encodeURIComponent(challenge) + '&kind=eq.' + kind + '&order=created_at.desc&limit=3');
  const now = Date.now();
  for (const r of rows || []) {
    if (r.used_at) continue;
    if (new Date(r.expires_at).getTime() < now) continue;
    return r;
  }
  return null;
}
async function consumeChallenge(id) {
  await sb('zefox_admin_webauthn?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ used_at: new Date().toISOString() }) });
}
async function passkeyBegin(body) {
  const email = String(body.email || '').trim().toLowerCase();
  let adminUid = null;
  if (email) {
    const h = await sha256hex(email);
    const rows = await sbRows('zefox_admins?select=user_id,email_hash&email_hash=eq.' + encodeURIComponent(h) + '&limit=1');
    if (rows && rows.length && rows[0].email_hash === h && !String(rows[0].user_id).startsWith('email:')) adminUid = rows[0].user_id;
  }
  const cfg = webauthnConfig();
  const ch = await newChallenge('login', adminUid);
  let creds = [];
  if (adminUid) {
    const pks = await sbRows('zefox_admin_passkeys?select=id,transports&admin_uid=eq.' + encodeURIComponent(adminUid) + '&limit=10');
    creds = (pks || []).map((p) => {
      const item = { type: 'public-key', id: p.id };
      if (p.transports) item.transports = String(p.transports).split(',');
      return item;
    });
  }
  return json({ ok: true, challenge: ch.challenge, rpId: cfg.rpId, timeout: 60000, userVerification: 'preferred', allowCredentials: creds });
}
async function passkeyFinish(body, req, ip) {
  try {
    const cdBytes = b64urlToBytes(String(body.clientDataJSON || ''));
    let cd;
    try { cd = JSON.parse(new TextDecoder().decode(cdBytes)); } catch (_e) { return json({ error: 'bad-client-data' }, 400); }
    if (!cd || cd.type !== 'webauthn.get') return json({ error: 'bad-type' }, 400);
    const chRow = await findChallenge(String(cd.challenge || ''), 'login');
    if (!chRow) return json({ error: 'bad-challenge' }, 400);
    const cfg = webauthnConfig();
    if (!cfg.origins.includes(String(cd.origin || ''))) return json({ error: 'bad-origin' }, 400);
    const credId = String(body.id || '').trim();
    if (!credId) return json({ error: 'missing-credential' }, 400);
    const rows = await sbRows('zefox_admin_passkeys?select=id,admin_uid,public_key,alg,sign_count&id=eq.' + encodeURIComponent(credId) + '&limit=1');
    const pk = rows && rows[0];
    if (!pk) return json({ error: 'bad-passkey' }, 401);
    /* Discoverable login: the challenge may be admin-less; the credential row tells us whose passkey it is.
       If the challenge was email-scoped, the credential must belong to that same admin. */
    if (chRow.admin_uid && chRow.admin_uid !== pk.admin_uid) return json({ error: 'bad-passkey' }, 401);
    const ownerUid = pk.admin_uid;
    const authData = b64urlToBytes(String(body.authenticatorData || ''));
    const parsed = parseAuthData(authData);
    if (!parsed || !(parsed.flags & 0x01)) return json({ error: 'bad-authdata' }, 400);
    const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cfg.rpId)));
    if (!eqBytes(rpHash, parsed.rpIdHash)) return json({ error: 'bad-rpid' }, 400);
    const pkData = pk.public_key || {};
    const jwk = pkData.jwk || pkData;
    const alg = pk.alg || pkData.alg || 'ES256';
    let key;
    try {
      key = alg === 'RS256'
        ? await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
        : await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    } catch (_e) { return json({ error: 'bad-key' }, 500); }
    const clientHash = new Uint8Array(await crypto.subtle.digest('SHA-256', cdBytes));
    const signed = new Uint8Array(authData.length + clientHash.length);
    signed.set(authData, 0); signed.set(clientHash, authData.length);
    const sigRaw = b64urlToBytes(String(body.signature || ''));
    const sig = alg === 'RS256' ? sigRaw : derSigToRaw(sigRaw);
    let okSig = false;
    try {
      okSig = await crypto.subtle.verify(alg === 'RS256' ? { name: 'RSASSA-PKCS1-v1_5' } : { name: 'ECDSA', hash: 'SHA-256' }, key, sig, signed);
    } catch (_e) { okSig = false; }
    if (!okSig) return json({ error: 'bad-signature' }, 401);
    const stored = Number(pk.sign_count || 0);
    if (stored > 0 && parsed.signCount > 0 && parsed.signCount <= stored) return json({ error: 'replayed' }, 401);
    const admins = await sbRows('zefox_admins?select=user_id,label,role,email_hash&user_id=eq.' + encodeURIComponent(ownerUid) + '&limit=1');
    if (!admins.length || !admins[0].email_hash) return json({ error: 'not-an-admin' }, 403);
    /* If TOTP is also enrolled, a passkey alone is not enough to start a session: require the 6-digit code too. */
    const mfaRows = await sbRows('zefox_admin_mfa?select=secret,enrolled_at&admin_uid=eq.' + encodeURIComponent(ownerUid) + '&limit=1');
    const totpOn = !!(mfaRows && mfaRows[0] && mfaRows[0].secret && mfaRows[0].enrolled_at);
    if (totpOn) {
      const code = String(body.code || '').replace(/[^0-9]/g, '');
      if (code.length !== 6) return json({ error: 'totp-required' }, 401);
      if ((await verifyTotp(mfaRows[0].secret, code)) <= 0) return json({ error: 'totp-invalid' }, 401);
    }
    /* Commit side effects only after every check has passed (the earlier TOTP-required path must not
       burn the challenge or the sign counter). */
    await consumeChallenge(chRow.id);
    await sb('zefox_admin_passkeys?id=eq.' + encodeURIComponent(credId), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ sign_count: Math.max(stored, parsed.signCount), last_used_at: new Date().toISOString() }) });
    const sess = await createSession(ownerUid, 'passkey', ip, req.headers.get('user-agent'));
    try {
      await sb('zefox_admin_log', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ admin_uid: ownerUid, admin_label: admins[0].label || 'admin', action: 'passkey.login', target: credId.slice(0, 24), detail: null }) });
    } catch (_e) {}
    return json({ ok: true, token: sess.token, expires_in: SESSION_TTL, role: admins[0].role || 'owner', label: admins[0].label || 'admin', uid: ownerUid });
  } catch (_err) { return json({ error: 'passkey-failed' }, 400); }
}

function sessionOwned(session, uid) {
  return !!(session && session.uid && uid && session.uid === uid);
}
const MFA_PRE_OK = new Set(['mfa.status', 'mfa.setup', 'mfa.enable', 'mfa.verify', 'passkey.list', 'session.status']);

const SUPPORT_OK = new Set(['overview','users','user','feedback','beta','funnel','errors','guardians','audit','config','feedback.set','feedback.delete','beta.set','errors.set','mfa.status','mfa.setup','mfa.enable','mfa.verify','passkey.list','session.list','session.status','session.revoke_self','panel','ip.whoami','ip.list']);
const CONFIG_KEYS = ['announcement','maintenance','feature_flags','beta_cap'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, 405);
  try {
    const clientIp = trustedClientIp(req);
    const ua = req.headers.get('user-agent') || '';

    const body0 = await req.json().catch(() => ({}));
    const action0 = String(body0.action || '');

    /* Step 18: who am I (caller's own IP only — safe pre-auth, and stays reachable even when the
       allowlist is blocking this IP, so a locked-out owner can see their new IP and fix the list). */
    if (action0 === 'ip.whoami') {
      return json({ ok: true, ip: clientIp || '', prefix: ipPrefix(clientIp) || '' });
    }

    /* Step 18: optional IP allowlist. Empty list = open (current behaviour); non-empty = fail closed. */
    const allow = await loadIpAllow();
    if (allow.length) {
      const okIp = !!clientIp && allow.some((r) => ipInCidr(clientIp, r.cidr));
      if (!okIp) {
        try {
          await sb('zefox_rate_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ kind: 'admin_ip_block', ip_hash: 'ip:' + (clientIp ? (await sha256hex(clientIp)).slice(0, 16) : 'unknown') }) });
        } catch (_e) {}
        return json({ error: 'ip-not-allowed' }, 403);
      }
    }

    /* Step 18: passwordless passkey login (pre-Firebase) */
    if (action0 === 'passkey.begin') return await passkeyBegin(body0);
    if (action0 === 'passkey.finish') return await passkeyFinish(body0, req, clientIp);

    const idToken = (req.headers.get('Authorization') || '').replace(/^Bearer +/i, '').trim();
    let uid = '';
    let email = '';
    let emailVerified = false;
    let emailHash = '';
    let admins = [];
    let row = null;
    let claimed = false;
    let passkeySession = null;

    if (idToken) {
      /* path A: Firebase ID token (password login) */
      const sa = getSa();
      let payload;
      try { payload = await verifyFirebaseIdToken(idToken, sa.project_id); }
      catch (e) { return json({ error: 'bad-token' }, 401); }
      uid = payload.sub;
      email = String(payload.email || '').trim().toLowerCase();
      emailVerified = payload.email_verified === true;
      emailHash = email ? await sha256hex(email) : '';
      admins = await sbRows('zefox_admins?select=user_id,label,role,email_hash,bound_at&user_id=eq.' + encodeURIComponent(uid) + '&limit=1');
      if (!admins.length && emailHash) {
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
      row = admins[0];
      if (!row.email_hash) return json({ error: 'email-binding-required' }, 403);
      if (!emailVerified) return json({ error: 'email-not-verified' }, 403);
      if (row.email_hash !== emailHash) return json({ error: 'email-mismatch' }, 403);
    }
    let preSession = null;
    if (!idToken && typeof body0.mfa === 'string' && body0.mfa) {
      /* path B (Step 18): passkey session token in body.mfa — no Firebase password involved */
      preSession = await loadSession(body0.mfa, null);
      if (!preSession || !preSession.uid) return json({ error: 'mfa-required' }, 401);
      passkeySession = preSession;
    }
    /* path A' (Step 18): request without a Firebase token, but with a valid session token + uid in the body.
       An existing session must not be able to keep working without the Firebase login (e.g. after sign-out). */
    if (preSession) {
      if (String(body0.uid || '') !== preSession.uid) return json({ error: 'mfa-required' }, 401);
      uid = preSession.uid;
      admins = await sbRows('zefox_admins?select=user_id,label,role,email_hash,bound_at&user_id=eq.' + encodeURIComponent(uid) + '&limit=1');
      if (!admins.length) return json({ error: 'not-an-admin' }, 403);
      row = admins[0];
      if (!row.email_hash) return json({ error: 'email-binding-required' }, 403);
      email = '';
      emailHash = row.email_hash;
    }
    if (!row) return json({ error: 'missing-token' }, 401);
    const admin = { uid, label: row.label || 'admin', role: row.role || 'owner' };

    // 3) rate limit: 120 calls / 5 min per admin (zefox_rate_events)
    try {
      const since = new Date(Date.now() - 5 * 60e3).toISOString();
      const rl = await sbRows('zefox_rate_events?select=id&kind=eq.admin_api&ip_hash=eq.' + encodeURIComponent('uid:' + uid) + '&created_at=gt.' + encodeURIComponent(since) + '&limit=120');
      if (rl.length >= 120) return json({ error: 'rate-limited' }, 429);
      await sb('zefox_rate_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ kind: 'admin_api', ip_hash: 'uid:' + uid }) });
    } catch (_e) { /* never block if rate table is down */ }

    const body = body0;
    const action = action0;
    if (!action) return json({ error: 'missing-action' }, 400);

    // 4) role check
    if (admin.role !== 'owner' && !SUPPORT_OK.has(action)) return json({ error: 'forbidden-role' }, 403);

    // 5) 2FA session (every action except mfa.* / first-factor setup needs a live server-side session)
    const mfaRow = (await sbRows('zefox_admin_mfa?admin_uid=eq.' + encodeURIComponent(uid) + '&limit=1'))[0] || null;
    const enrolled = !!(mfaRow && mfaRow.secret && mfaRow.enrolled_at);
    const passkeys = await sbRows('zefox_admin_passkeys?select=id,label,transports,backed_up,created_at,last_used_at&admin_uid=eq.' + encodeURIComponent(uid) + '&order=created_at.asc&limit=20').catch(() => []);
    const hasSecondFactor = enrolled || (passkeys && passkeys.length > 0);
    let session = passkeySession;
    if (!MFA_PRE_OK.has(action) && !session) {
      const firstFactorSetup = (action === 'passkey.register.begin' || action === 'passkey.register.finish') && !hasSecondFactor;
      if (!firstFactorSetup) {
        session = await loadSession(body.mfa, uid);
        if (!session) return json({ error: 'mfa-required' }, 401);
      }
    }
    if (session) {
      if (!sessionOwned(session, uid)) return json({ error: 'mfa-required' }, 401);
      sb('zefox_admin_sessions?id=eq.' + encodeURIComponent(session.sid), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ last_used_at: new Date().toISOString() }) }).catch(() => {});
    }
    if (claimed) await audit(admin, 'admin.claim', uid, { email_hash: emailHash.slice(0, 12) });

    /* ============================ MFA (2-step verification) ============================ */
    if (action === 'mfa.status') {
      const stSess = body.mfa ? await loadSession(body.mfa, uid) : null;
      return json({ ok: true, enrolled, passkeys: (passkeys || []).length, hasSecondFactor, hasSession: !!stSess, pending: !!(mfaRow && mfaRow.pending_secret), role: admin.role, label: admin.label, ip: clientIp ? (ipPrefix(clientIp) || '') : '', ipAllowOn: allow.length > 0 });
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
      const sess = await createSession(uid, 'totp', clientIp, ua);
      return json({ ok: true, token: sess.token, expires_in: SESSION_TTL, backup_codes: codes, role: admin.role });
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
      const sess = await createSession(uid, 'totp', clientIp, ua);
      return json({ ok: true, token: sess.token, expires_in: SESSION_TTL, role: admin.role, backup: usedBackup });
    }

    /* ============================ Step 18: PASSKEY REGISTRATION (needs a live session) ============================ */
    if (action === 'passkey.register.begin') {
      if (enrolled) {
        const codeOk = await verifyTotp(mfaRow.secret, body.code);
        if (!codeOk) return json({ error: 'reauth-required' }, 401);
      }
      const cfg = webauthnConfig();
      const ch = await newChallenge('register', uid);
      const uidBytes = new TextEncoder().encode(uid);
      return json({
        ok: true,
        challenge: ch.challenge,
        rpId: cfg.rpId,
        rpName: 'Zefox Admin',
        timeout: 60000,
        userVerification: 'preferred',
        attestation: 'none',
        user: { id: b64url(uidBytes), name: email || admin.label, displayName: admin.label },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        excludeCredentials: (passkeys || []).map((p) => ({ type: 'public-key', id: p.id })),
      });
    }
    if (action === 'passkey.register.finish') {
      try {
        const cdBytes = b64urlToBytes(String(body.clientDataJSON || ''));
        let cd;
        try { cd = JSON.parse(new TextDecoder().decode(cdBytes)); } catch (_e) { return json({ error: 'bad-client-data' }, 400); }
        if (!cd || cd.type !== 'webauthn.create') return json({ error: 'bad-type' }, 400);
        const chRow = await findChallenge(String(cd.challenge || ''), 'register');
        if (!chRow || chRow.admin_uid !== uid) return json({ error: 'bad-challenge' }, 400);
        const cfg = webauthnConfig();
        if (!cfg.origins.includes(String(cd.origin || ''))) return json({ error: 'bad-origin' }, 400);
        const att = cborDecode(b64urlToBytes(String(body.attestationObject || '')));
        if (!att || typeof att !== 'object') return json({ error: 'bad-attestation' }, 400);
        const authData = att.authData;
        const parsed = parseAuthData(authData instanceof Uint8Array ? authData : new Uint8Array(authData));
        if (!parsed) return json({ error: 'bad-authdata' }, 400);
        if (!(parsed.flags & 0x01) || !(parsed.flags & 0x40)) return json({ error: 'bad-flags' }, 400);
        const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cfg.rpId)));
        if (!eqBytes(rpHash, parsed.rpIdHash)) return json({ error: 'bad-rpid' }, 400);
        if (!parsed.credId || !parsed.cose) return json({ error: 'bad-credential' }, 400);
        const credId = b64url(parsed.credId);
        if (credId !== String(body.id || '')) return json({ error: 'cred-id-mismatch' }, 400);
        const converted = coseToJwk(parsed.cose);
        if (!converted) return json({ error: 'unsupported-key' }, 400);
        const exist = await sbRows('zefox_admin_passkeys?select=id&id=eq.' + encodeURIComponent(credId) + '&limit=1');
        if (exist && exist.length) return json({ error: 'already-exists' }, 409);
        const transports = String(body.transports || '').split(',').map((t) => t.trim()).filter((t) => ['usb', 'nfc', 'ble', 'hybrid', 'internal'].includes(t)).join(',');
        const label = String(body.label || 'Passkey').trim().slice(0, 60) || 'Passkey';
        await sb('zefox_admin_passkeys', {
          method: 'POST', headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ id: credId, admin_uid: uid, rp_id: cfg.rpId, label, public_key: { jwk: converted.jwk, alg: converted.alg }, alg: converted.alg, sign_count: parsed.signCount, transports: transports || null, backed_up: !!(parsed.flags & 0x08) }),
        });
        await consumeChallenge(chRow.id);
        await audit(admin, 'passkey.add', credId.slice(0, 24), { label, alg: converted.alg });
        return json({ ok: true, id: credId, label, alg: converted.alg });
      } catch (_err) { return json({ error: 'passkey-register-failed' }, 400); }
    }
    if (action === 'passkey.list') {
      return json({ ok: true, passkeys: (passkeys || []).map((p) => ({ id: p.id, label: p.label || 'Passkey', backed_up: !!p.backed_up, transports: p.transports || '', created_at: p.created_at, last_used_at: p.last_used_at })) });
    }
    if (action === 'passkey.remove') {
      const id = String(body.id || '').trim();
      if (!id) return json({ error: 'bad-id' }, 400);
      const mine = (passkeys || []).filter((p) => p.id === id);
      if (!mine.length) return json({ error: 'not-found' }, 404);
      if (!enrolled && (passkeys || []).length <= 1) return json({ error: 'last-factor' }, 400);
      await sb('zefox_admin_passkeys?id=eq.' + encodeURIComponent(id) + '&admin_uid=eq.' + encodeURIComponent(uid), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      await audit(admin, 'passkey.remove', id.slice(0, 24), {});
      return json({ ok: true });
    }

    /* ============================ Step 18: SESSIONS ============================ */
    if (action === 'session.status') {
      if (!enrolled && !(passkeys || []).length) return json({ ok: true, hasSecondFactor: false, passkeys: 0, ipAllowOn: allow.length > 0, ip: clientIp ? (ipPrefix(clientIp) || '') : '' });
      return json({ ok: true, hasSecondFactor, passkeys: (passkeys || []).length, ipAllowOn: allow.length > 0, ip: clientIp ? (ipPrefix(clientIp) || '') : '' });
    }
    if (action === 'session.list') {
      const rows = await sbRows('zefox_admin_sessions?select=id,method,ip_prefix,user_agent,created_at,expires_at,revoked_at,last_used_at&admin_uid=eq.' + encodeURIComponent(uid) + '&order=created_at.desc&limit=20');
      return json({ ok: true, current: session ? session.sid : null, rows: rows || [] });
    }
    if (action === 'session.revoke') {
      const sid = String(body.id || '').trim();
      if (!sid) return json({ error: 'bad-id' }, 400);
      await sb('zefox_admin_sessions?id=eq.' + encodeURIComponent(sid) + '&admin_uid=eq.' + encodeURIComponent(uid), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ revoked_at: new Date().toISOString() }) });
      await audit(admin, 'session.revoke', sid.slice(0, 12), {});
      return json({ ok: true });
    }
    if (action === 'session.revoke_self') {
      if (!session) return json({ ok: true });
      await sb('zefox_admin_sessions?id=eq.' + encodeURIComponent(session.sid) + '&admin_uid=eq.' + encodeURIComponent(uid), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ revoked_at: new Date().toISOString() }) });
      await audit(admin, 'session.revoke_self', session.sid.slice(0, 12), {});
      return json({ ok: true });
    }
    if (action === 'session.revoke_others') {
      const cur = session ? session.sid : '';
      const all = await sbRows('zefox_admin_sessions?select=id&admin_uid=eq.' + encodeURIComponent(uid) + '&revoked_at=is.null&order=created_at.desc&limit=50');
      let n = 0;
      for (const r of all || []) {
        if (r.id === cur) continue;
        await sb('zefox_admin_sessions?id=eq.' + encodeURIComponent(r.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ revoked_at: new Date().toISOString() }) });
        n++;
      }
      await audit(admin, 'session.revoke_others', uid, { count: n });
      return json({ ok: true, revoked: n });
    }
    if (action === 'session.revoke_all') {
      const all = await sbRows('zefox_admin_sessions?select=id&admin_uid=eq.' + encodeURIComponent(uid) + '&revoked_at=is.null&order=created_at.desc&limit=50');
      let n = 0;
      for (const r of all || []) {
        await sb('zefox_admin_sessions?id=eq.' + encodeURIComponent(r.id), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ revoked_at: new Date().toISOString() }) });
        n++;
      }
      await audit(admin, 'session.revoke_all', uid, { count: n });
      return json({ ok: true, revoked: n });
    }

    /* ============================ Step 18: PANEL MARKUP (admin-only, served through the gate) ============================ */
    if (action === 'panel') {
      const rows = await sbRows('zefox_admin_ui?select=gz,updated_at&id=eq.panel&limit=1');
      const gz = rows && rows[0] ? rows[0].gz : '';
      return json({ ok: true, gz: gz || '', updated_at: rows && rows[0] ? rows[0].updated_at : null });
    }

    /* ============================ Step 18: IP ALLOWLIST (owner) ============================ */
    if (action === 'ip.whoami') {
      return json({ ok: true, ip: clientIp || '', prefix: ipPrefix(clientIp) || '', ipAllowOn: allow.length > 0, hits: allow.filter((r) => clientIp && ipInCidr(clientIp, r.cidr)).map((r) => r.cidr) });
    }
    if (action === 'ip.list') {
      const rows = await sbRows('zefox_admin_ip_allow?select=id,cidr,label,enabled,created_at&order=created_at.asc');
      return json({ ok: true, on: allow.length > 0, ip: clientIp || '', prefix: ipPrefix(clientIp) || '', hits: allow.filter((r) => clientIp && ipInCidr(clientIp, r.cidr)).map((r) => r.cidr), env: allow.filter((r) => r.env).map((r) => r.cidr), rows: rows || [] });
    }
    if (action === 'ip.add') {
      const cidr = String(body.cidr || '').trim();
      const label = String(body.label || '').trim().slice(0, 60);
      if (!validCidr(cidr)) return json({ error: 'bad-cidr' }, 400);
      /* The allowlist turns ON the moment it has any row. Adding a range that excludes the caller's
         own IP would lock them out on the very next request, so refuse unless force:true. */
      const after = allow.map((r) => r.cidr).concat([cidr]);
      const stillIn = !!clientIp && after.some((c) => ipInCidr(clientIp, c));
      if (!stillIn && body.force !== true) {
        return json({ error: 'would-lockout', hint: 'This range does not include your current IP ' + (clientIp || '(unknown)') + ' — adding it would block you. Pass force:true if you really want that.' }, 409);
      }
      await sb('zefox_admin_ip_allow?on_conflict=cidr', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ cidr, label: label || null, enabled: true }) });
      await audit(admin, 'ip.add', cidr, { label });
      return json({ ok: true, cidr });
    }
    if (action === 'ip.remove') {
      const id = Number(body.id);
      if (!Number.isFinite(id)) return json({ error: 'bad-id' }, 400);
      const rows = await sbRows('zefox_admin_ip_allow?select=id,cidr&id=eq.' + id + '&limit=1');
      const row = rows && rows[0];
      if (!row) return json({ error: 'not-found' }, 404);
      const envRanges = String(Deno.env.get('ADMIN_IP_ALLOW') || '').split(',').map((x) => x.trim()).filter(Boolean);
      const remaining = allow.map((r) => r.cidr).filter((c) => c !== row.cidr);
      const stillAllowed = !!clientIp && (remaining.some((c) => ipInCidr(clientIp, c)) || envRanges.some((c) => ipInCidr(clientIp, c)));
      if (remaining.length > 0 || envRanges.length > 0) {
        if (!stillAllowed && body.force !== true) {
          return json({ error: 'would-lockout', hint: 'After removing ' + row.cidr + ' your current IP ' + (clientIp || '(unknown)') + ' is in no remaining range. Pass force:true to remove anyway.' }, 409);
        }
      }
      await sb('zefox_admin_ip_allow?id=eq.' + id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      await audit(admin, 'ip.remove', row.cidr, {});
      return json({ ok: true, ipAllowOn: remaining.length > 0 || envRanges.length > 0 });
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
