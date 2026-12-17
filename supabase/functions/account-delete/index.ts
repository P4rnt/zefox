// Deletes a signed-in user's account: all of their zefox_* rows (via zefox_purge_user_data RPC
// across all 52 user-scoped tables + zefox_profiles, even if no profile row exists) and their Firebase Auth user.
// Deployed as Supabase Edge Function "account-delete" (verify_jwt: false — verifies Firebase RS256 JWKS).
// NOTE: keep this file mirrored with the deployed Supabase Edge Function.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlToBytes = (s: string) => {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(pad + '='.repeat((4 - (pad.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const pemToKey = async (pem: string, alg: AlgorithmIdentifier | RsaHashedImportParams) => {
  const clean = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey('pkcs8', der, alg, false, ['sign']);
};

let googleToken: { value: string; exp: number } | null = null;
let googleJwks: Record<string, CryptoKey> | null = null;

async function getGoogleJwks(force = false): Promise<Record<string, CryptoKey>> {
  if (googleJwks && !force) return googleJwks;
  const res = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!res.ok) throw new Error('jwks-fetch-failed');
  const data = await res.json();
  const map: Record<string, CryptoKey> = {};
  for (const k of data.keys || []) {
    map[k.kid] = await crypto.subtle.importKey(
      'jwk',
      { kty: k.kty, n: k.n, e: k.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
  }
  googleJwks = map;
  return map;
}

async function verifyFirebaseIdToken(idToken: string, projectId: string) {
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
  return payload as { sub: string; email?: string };
}

async function getGoogleAccessToken(sa: { client_email: string; private_key: string }): Promise<string> {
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
  if (!res.ok) throw new Error('google-token-failed: ' + (await res.text()).slice(0, 200));
  const data = await res.json();
  googleToken = { value: data.access_token, exp: now + (data.expires_in || 3600) };
  return googleToken.value;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, 405);
  try {
    const authHeader = req.headers.get('Authorization') || '';
    const idToken = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!idToken) return json({ error: 'missing-token' }, 401);

    const raw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
    if (!raw) return json({ error: 'missing-secret' }, 500);
    const sa = JSON.parse(raw);
    const projectId = sa.project_id;
    if (!projectId || !sa.private_key || !sa.client_email) return json({ error: 'bad-secret-json' }, 500);

    const payload = await verifyFirebaseIdToken(idToken, projectId);
    const uid = payload.sub;

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceKey) return json({ error: 'missing-runtime-env' }, 500);

    // 1) Purge all rows belonging to this uid atomically via service_role RPC (covers all 52 tables + zefox_profiles)
    const purgeRes = await fetch(`${supabaseUrl}/rest/v1/rpc/zefox_purge_user_data`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: 'Bearer ' + serviceKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_uid: uid }),
    });
    if (!purgeRes.ok) {
      const t = await purgeRes.text();
      return json({ error: 'db-delete-failed', detail: t.slice(0, 300) }, 502);
    }
    const deleted = await purgeRes.json().catch(() => ({}));

    // 2) Delete the Firebase Auth user
    const accessToken = await getGoogleAccessToken(sa);
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:delete`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ localId: uid }),
    });
    if (!res.ok) {
      const t = await res.text();
      if (t.includes('USER_NOT_FOUND')) return json({ ok: true, uid, deleted, firebase: 'already-absent' });
      return json({ error: 'firebase-delete-failed', detail: t.slice(0, 300), deleted }, 502);
    }
    return json({ ok: true, uid, deleted, firebase: 'deleted' });
  } catch (err) {
    const msg = String((err as Error)?.message || err);
    if (/bad-token|bad-alg|unknown-kid|bad-signature|token-expired|bad-aud|bad-iss|no-sub/.test(msg)) {
      return json({ error: 'unauthorized', detail: msg }, 401);
    }
    return json({ error: msg.slice(0, 160) }, 400);
  }
});
