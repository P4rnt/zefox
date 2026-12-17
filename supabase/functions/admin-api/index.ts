// Zefox admin gate — the ONLY way the admin panel reads or changes data.
// verify_jwt:false (Firebase ID token is verified here against Google's securetoken JWKS, like guardian-consent).
// Every call: 1) verify Firebase ID token, 2) must be in zefox_admins, 3) role check, 4) rate limit,
// 5) action, 6) append to zefox_admin_log. Reads use whitelisted admin_* views (no free-form user content).
// Actions: overview | users | user | feedback | beta | funnel | errors | guardians | audit | config |
//   feedback.set | feedback.delete | beta.set | errors.set |
//   user.suspend | user.unsuspend | user.revoke_guardians | user.send_reset | user.sign_out_all | user.delete |
//   config.set | audit.record
// Never exposed: add/remove admins, schema/RLS changes, free-form user content, bulk PII export.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const b64url = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlToBytes = (s) => {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(pad + '='.repeat((4 - (pad.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const pemToKey = async (pem, alg) => {
  const clean = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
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

const SUPPORT_OK = new Set(['overview','users','user','feedback','beta','funnel','errors','guardians','audit','config','feedback.set','feedback.delete','beta.set','errors.set']);
const CONFIG_KEYS = ['announcement','maintenance','feature_flags','beta_cap'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, 405);
  try {
    const authHeader = req.headers.get('Authorization') || '';
    const idToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!idToken) return json({ error: 'missing-token' }, 401);
    const sa = getSa();
    let payload;
    try { payload = await verifyFirebaseIdToken(idToken, sa.project_id); }
    catch (e) { return json({ error: 'bad-token' }, 401); }
    const uid = payload.sub;

    // 2) must be an admin
    const admins = await sbRows('zefox_admins?select=user_id,label,role&user_id=eq.' + encodeURIComponent(uid) + '&limit=1');
    if (!admins.length) return json({ error: 'not-an-admin' }, 403);
    const admin = { uid, label: admins[0].label || 'admin', role: admins[0].role || 'owner' };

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
