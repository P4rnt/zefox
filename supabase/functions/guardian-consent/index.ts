// Guardian verification for under-18 accounts (DPDP Act 2023 §9 / Rule 10).
// Deployed as Supabase Edge Function "guardian-consent" (verify_jwt: false, version 2).
// Actions: request | inspect | confirm | decline | issue_otp | revoke
// Secrets: FIREBASE_SERVICE_ACCOUNT (set), optional RESEND_API_KEY, GUARDIAN_FROM, PUBLIC_SITE_URL.
// Rate limits (Step 13): 5 guardian requests / hour / IP-hash, 10 OTP resends / hour / IP-hash (zefox_rate_events).
// NOTE: this file mirrors the deployed function body exactly; edit here and re-deploy with the Supabase connector.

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
const sha256 = async (s) => {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('');
};
const randHex = (bytes) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes))).map((b) => b.toString(16).padStart(2, '0')).join('');
const randOtp = () => {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
};
const maskEmail = (e) => {
  const [u, d] = String(e || '').split('@');
  if (!d) return '••••';
  return (u || '').slice(0, 2) + '•••@' + d;
};

let googleToken = null;
let googleJwks = null;

async function getGoogleJwks(force = false) {
  if (googleJwks && !force) return googleJwks;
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
  if (header.alg !== 'RS256') throw new Error('bad-alg');
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p)));
  let keys = await getGoogleJwks(false);
  let key = keys[header.kid];
  if (!key) {
    keys = await getGoogleJwks(true);
    key = keys[header.kid];
  }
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

async function getGoogleAccessToken(sa) {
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

let _sa = null;
function getSa() {
  if (_sa) return _sa;
  const raw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
  if (!raw) throw new Error('missing-secret');
  _sa = JSON.parse(raw);
  if (!_sa.project_id || !_sa.private_key || !_sa.client_email) throw new Error('bad-secret-json');
  return _sa;
}

const SB = () => ({ url: Deno.env.get('SUPABASE_URL') || '', key: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '' });
async function sb(path, init = {}) {
  const { url, key } = SB();
  if (!url || !key) throw new Error('missing-runtime-env');
  const res = await fetch(url + '/rest/v1/' + path, {
    ...init,
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!res.ok) throw new Error('db-' + res.status + ': ' + (await res.text()).slice(0, 200));
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
async function sbRows(path) { return (await sb(path)) || []; }

async function logEvent(guardianId, name, detail) {
  try { await sb('zefox_guardian_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ guardian_id: guardianId, event: name, detail: detail || null }) }); } catch (_e) { /* best-effort audit */ }
}

/* ---------- rate limiting (per IP hash, stored in zefox_rate_events) ---------- */
async function rateLimit(kind, ipHash, max, minutes) {
  try {
    const since = new Date(Date.now() - minutes * 60e3).toISOString();
    const rows = await sbRows('zefox_rate_events?select=id&kind=eq.' + kind + '&ip_hash=eq.' + encodeURIComponent(ipHash) + '&created_at=gt.' + encodeURIComponent(since) + '&limit=' + max);
    if (rows.length >= max) return false;
    await sb('zefox_rate_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ kind, ip_hash: ipHash }) });
    return true;
  } catch (_e) { return true; } // never block the flow if the log table is unavailable
}

const DEFAULT_ORIGIN = 'https://p4rnt.github.io/zefox';
function safeOrigin(raw, req) {
  const env = Deno.env.get('PUBLIC_SITE_URL');
  if (env && /^https:\/\//.test(env)) return env.replace(/\/$/, '');
  const cand = String(raw || req.headers.get('Origin') || '').replace(/\/$/, '');
  if (/^https:\/\/p4rnt\.github\.io$/i.test(cand)) return DEFAULT_ORIGIN;
  if (/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[a-z0-9._-]+)?$/i.test(cand) && /(p4rnt\.github\.io|\.vercel\.app|zefox\.)/i.test(cand)) return cand;
  return DEFAULT_ORIGIN;
}

async function sendEmail(to, subject, text) {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) return false;
  try {
    const from = Deno.env.get('GUARDIAN_FROM') || 'Personal Life OS <onboarding@resend.dev>';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    return res.ok;
  } catch (_e) { return false; }
}

async function findGuardian(by) {
  if (by.token) {
    const hash = await sha256(by.token);
    const rows = await sbRows('zefox_guardians?select=*&token_hash=eq.' + encodeURIComponent(hash) + '&limit=1');
    return rows[0] || null;
  }
  if (by.id) {
    const rows = await sbRows('zefox_guardians?select=*&id=eq.' + encodeURIComponent(by.id) + '&limit=1');
    return rows[0] || null;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');
    const authHeader = req.headers.get('Authorization') || '';
    const idToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    const projectId = getSa().project_id;

    /* ---------- child: start / refresh a guardian request ---------- */
    if (action === 'request') {
      if (!idToken) return json({ error: 'missing-token' }, 401);
      const payload = await verifyFirebaseIdToken(idToken, projectId);
      const uid = payload.sub;
      const name = String(body.guardian_name || '').trim().slice(0, 80);
      const email = String(body.guardian_email || '').trim().toLowerCase().slice(0, 160);
      const phone = body.guardian_phone ? String(body.guardian_phone).trim().slice(0, 24) : null;
      const rel = body.relationship ? String(body.relationship).trim().slice(0, 40) : null;
      const dob = body.child_dob ? String(body.child_dob).slice(0, 10) : null;
      if (name.length < 2) return json({ error: 'guardian-name' }, 400);
      if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) return json({ error: 'guardian-email' }, 400);
      if (email === String(payload.email || '').toLowerCase()) return json({ error: 'guardian-email-is-child' }, 400);
      const ipHash = (await sha256((req.headers.get('x-forwarded-for') || 'local') + ':zefox-gsalt')).slice(0, 64);
      if (!(await rateLimit('guardian_request', ipHash, 5, 60))) return json({ error: 'rate-limited', message: 'Too many guardian requests. Please try again in an hour.' }, 429);

      // one pending request per child: replace the old pending one
      await sb('zefox_guardians?child_uid=eq.' + encodeURIComponent(uid) + '&status=eq.pending', { method: 'DELETE', headers: { Prefer: 'return=minimal' } });

      const token = randHex(24);
      const otp = randOtp();
      const token_hash = await sha256(token);
      const otp_hash = await sha256(token + ':' + otp);
      const inserted = await sb('zefox_guardians', {
        method: 'POST', headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          child_uid: uid, guardian_name: name, guardian_email: email, guardian_phone: phone, relationship: rel, child_dob: dob,
          status: 'pending', token_hash, otp_hash,
          expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
          otp_expires_at: new Date(Date.now() + 15 * 60e3).toISOString(),
          ip_hash: ipHash, user_agent: String(req.headers.get('user-agent') || '').slice(0, 200),
        }),
      });
      const g = Array.isArray(inserted) ? inserted[0] : inserted;
      await logEvent(g.id, 'requested', 'email=' + maskEmail(email));

      const origin = safeOrigin(body.origin, req);
      const link = origin + '/guardian-consent.html?t=' + token;
      const text = `Hello ${name},\n\n${payload.email || 'Your child'} has asked you to confirm that you are their parent or guardian for a Personal Life OS (Zefox) account (DPDP Act 2023 §9).\n\nOpen this link within 7 days to review and confirm:\n${link}\n\nYour one-time code: ${otp} (valid 15 minutes).\n\nIf you do not recognise this request, do not open the link — just ignore this email.\n\nPersonal Life OS by Zefox`;
      const email_sent = await sendEmail(email, 'Confirm parental consent — Personal Life OS', text);
      await logEvent(g.id, email_sent ? 'email_sent' : 'email_not_configured');
      return json({
        ok: true, guardian_id: g.id, email_sent, expires_at: g.expires_at, masked_email: maskEmail(email),
        ...(email_sent ? {} : { link, otp, note: 'No email provider configured. Share the link and code with your guardian directly.' }),
      });
    }

    /* ---------- guardian: look up by link token ---------- */
    if (action === 'inspect') {
      const token = String(body.token || '');
      if (token.length < 20) return json({ error: 'bad-token' }, 400);
      const g = await findGuardian({ token });
      if (!g) return json({ error: 'not-found' }, 404);
      const expired = new Date(g.expires_at).getTime() < Date.now();
      return json({
        ok: true, status: expired && g.status === 'pending' ? 'expired' : g.status,
        guardian_name: g.guardian_name, guardian_email: maskEmail(g.guardian_email),
        child_dob: g.child_dob || null, relationship: g.relationship || null,
        expires_at: g.expires_at, approved_at: g.approved_at || null, approved_method: g.approved_method || null,
      });
    }

    /* ---------- guardian: resend code ---------- */
    if (action === 'issue_otp') {
      const token = String(body.token || '');
      const g = await findGuardian({ token });
      if (!g) return json({ error: 'not-found' }, 404);
      if (g.status !== 'pending') return json({ error: 'already-' + g.status }, 409);
      if (new Date(g.expires_at).getTime() < Date.now()) return json({ error: 'expired' }, 410);
      const ipHash = (await sha256((req.headers.get('x-forwarded-for') || 'local') + ':zefox-gsalt')).slice(0, 64);
      if (!(await rateLimit('guardian_otp', ipHash, 10, 60))) return json({ error: 'rate-limited', message: 'Too many code requests. Please try again later.' }, 429);
      const otp = randOtp();
      await sb('zefox_guardians?id=eq.' + g.id, {
        method: 'PATCH', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ otp_hash: await sha256(token + ':' + otp), otp_expires_at: new Date(Date.now() + 15 * 60e3).toISOString(), attempts: 0 }),
      });
      const email_sent = await sendEmail(g.guardian_email, 'Your new one-time code — Personal Life OS', `Your new Personal Life OS guardian code: ${otp} (valid 15 minutes).\n\nIf you did not ask for this, ignore this email.`);
      await logEvent(g.id, 'otp_issued', email_sent ? 'email' : 'no-email');
      return json({ ok: true, email_sent, ...(email_sent ? {} : { otp }) });
    }

    /* ---------- guardian: confirm consent ---------- */
    if (action === 'confirm') {
      const token = String(body.token || '');
      const otp = String(body.otp || '').replace(/\D/g, '');
      const g = await findGuardian({ token });
      if (!g) return json({ error: 'not-found' }, 404);
      if (g.status === 'approved') return json({ ok: true, status: 'approved', already: true, approved_at: g.approved_at });
      if (g.status !== 'pending') return json({ error: 'already-' + g.status }, 409);
      if (new Date(g.expires_at).getTime() < Date.now()) return json({ error: 'expired' }, 410);
      if (Number(g.attempts || 0) >= 5) return json({ error: 'too-many-attempts' }, 429);
      const otpValid = g.otp_expires_at && new Date(g.otp_expires_at).getTime() > Date.now();
      if (!otpValid) return json({ error: 'otp-expired' }, 410);
      if (!/^\d{6}$/.test(otp) || (await sha256(token + ':' + otp)) !== g.otp_hash) {
        await sb('zefox_guardians?id=eq.' + g.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ attempts: Number(g.attempts || 0) + 1 }) });
        await logEvent(g.id, 'otp_mismatch');
        return json({ error: 'otp-wrong' }, 400);
      }
      if (body.name_confirmed !== true) return json({ error: 'not-confirmed' }, 400);
      const version = String(body.statement_version || '1.0').slice(0, 20);
      const hash = String(body.statement_hash || 'guardian-consent-v1').slice(0, 80);
      const now = new Date().toISOString();

      await sb('zefox_guardians?id=eq.' + g.id, {
        method: 'PATCH', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ status: 'approved', approved_at: now, approved_method: 'email_link_otp', otp_hash: null }),
      });
      await sb('zefox_profiles?id=eq.' + encodeURIComponent(g.child_uid), {
        method: 'PATCH', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          consent_status: 'guardian_verified', guardian_name: g.guardian_name, guardian_email: g.guardian_email,
          guardian_phone: g.guardian_phone || null, consent_recorded_at: now, consent_method: 'guardian_email_verified',
        }),
      });
      await sb('zefox_consents', {
        method: 'POST', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          user_id: g.child_uid, consent_type: 'guardian_verified', document_version: version, statement_version: version,
          statement_hash: hash, coppa_under_13: false, user_agent: String(body.user_agent || req.headers.get('user-agent') || '').slice(0, 300),
        }),
      });
      await logEvent(g.id, 'approved', 'method=email_link_otp; v=' + version);
      return json({ ok: true, status: 'approved', approved_at: now });
    }

    /* ---------- guardian: decline ---------- */
    if (action === 'decline') {
      const token = String(body.token || '');
      const g = await findGuardian({ token });
      if (!g) return json({ error: 'not-found' }, 404);
      if (g.status !== 'pending') return json({ error: 'already-' + g.status }, 409);
      await sb('zefox_guardians?id=eq.' + g.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'declined', otp_hash: null }) });
      await logEvent(g.id, 'declined', String(body.reason || '').slice(0, 120) || null);
      return json({ ok: true, status: 'declined' });
    }

    /* ---------- child: revoke an approved consent ---------- */
    if (action === 'revoke') {
      if (!idToken) return json({ error: 'missing-token' }, 401);
      const payload = await verifyFirebaseIdToken(idToken, projectId);
      const g = await findGuardian({ id: String(body.guardian_id || '') });
      if (!g || g.child_uid !== payload.sub) return json({ error: 'not-found' }, 404);
      const now = new Date().toISOString();
      await sb('zefox_guardians?id=eq.' + g.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'revoked', revoked_at: now }) });
      await sb('zefox_profiles?id=eq.' + encodeURIComponent(g.child_uid), {
        method: 'PATCH', headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ consent_status: 'parental_pending', consent_method: null }),
      });
      await logEvent(g.id, 'revoked', 'by=child');
      return json({ ok: true, status: 'revoked' });
    }

    return json({ error: 'unknown-action' }, 400);
  } catch (err) {
    const msg = String((err as Error)?.message || err);
    if (/bad-token|bad-alg|unknown-kid|bad-signature|token-expired|bad-aud|bad-iss|no-sub/.test(msg)) {
      return json({ error: 'unauthorized', detail: msg }, 401);
    }
    return json({ error: msg.slice(0, 300) }, 400);
  }
});
