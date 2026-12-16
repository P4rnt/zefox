# Firebase Authentication — setup notes for project `zefox-1e193`

## What is done (Firebase Console)
- Project `zefox-1e193` (Spark plan), web app registered.
- Email/Password provider enabled.
- Authorized domain `p4rnt.github.io` added.
- Web config lives in `public/assets/js/site-config.js` (public by design).

## What still needs doing (outside the repo)
1. **Supabase → Authentication → Sign In / Providers → Third-Party Auth → Add provider → Firebase**
   → enter Firebase Project ID `zefox-1e193`.
2. **Supabase → Project Settings → Database → Reset database password** (the connector's postgres
   credential was failing with 28P01; after reset, migrations can run again).
3. **`role: "authenticated"` custom claim on Firebase ID tokens** — Supabase's PostgREST assigns the
   Postgres role from the JWT `role` claim. Firebase tokens have no such claim by default, so a
   signed-in Firebase user would be treated as `anon` by RLS.

   Options:
   - **Free (recommended):** a Supabase Edge Function (service key server-side) that verifies the
     Firebase ID token and calls Identity Toolkit `accounts:update` with
     `customAttributes: {"role":"authenticated"}`. Client calls it right after signup and forces
     `getIdToken(true)` so the refreshed token carries the claim.
   - **Blaze plan:** Firebase `onCreate` Cloud Function with the Admin SDK
     `setCustomUserClaims(uid, { role: 'authenticated' })` + force refresh on the client.

## Database rules when Firebase is the auth provider
- Owner column is **text** (Firebase UID), never `uuid`, never a FK to `auth.users`.
- Default it to the caller: `user_id text not null default (auth.jwt() ->> 'sub')`.
- Policies: `to authenticated using ((select auth.jwt()->>'sub') = user_id) with check (...)`.
- `GRANT SELECT, INSERT, UPDATE, DELETE ON <table> TO authenticated;` and `ENABLE ROW LEVEL SECURITY`.
- Do not use `auth.uid()` — it casts `sub` to uuid and fails for Firebase UIDs.
- Public tables (e.g. `public_feedback`): `GRANT INSERT TO anon, authenticated`, policy for insert
  with `approved = false`, select policy for `approved = true`.

## Client
- `public/assets/js/auth.js` uses the Firebase compat SDK (vendored in `public/assets/vendor/`).
- Profile draft (full name, DOB, age band) is stored locally under `lifeos_profile_v1_<uid>` until
  the Supabase `profiles` table is wired; then it will be upserted on first sign-in.
