# Auth + Database setup — Zefox (Firebase Auth + Supabase Postgres)

## Done
- **Firebase** project `zefox-1e193`: Email/Password on, authorized domain `p4rnt.github.io`, web config in `public/assets/js/site-config.js`.
- **Supabase** `3rd-sem` (`gbrmeyndliitmxhhqydj`): Third-Party Auth → Firebase (`zefox-1e193`) added, DB password reset.
- **Tables** (in `public`, `zefox_` prefix so the old 3rd-sem tables are untouched):
  - `zefox_profiles` (id **text** = Firebase UID, full_name, dob, age_band, guardian_*, consent_status, timestamps) — RLS: owner reads/inserts/updates own row; client can never set `parental_verified`.
  - `zefox_feedback` (name, role, text, rating, approved=false, created_at) — RLS: anyone can insert unapproved; anyone reads `approved = true` only.
- **Edge Function** `firebase-role-claim` (verify_jwt off; verifies the Firebase ID token itself, sets custom claim `role: "authenticated"` via Identity Toolkit). Client calls it after signup/login and forces a token refresh.

## Remaining manual step (one secret — sensitive, never in chat)
1. Firebase Console → Project Settings → **Service accounts** → **Generate new private key** → JSON downloads.
2. Supabase Dashboard → **Edge Functions → Secrets** → add `FIREBASE_SERVICE_ACCOUNT` = the full JSON text (one line is fine).
3. Until the secret is added, sign-in works but DB writes from a signed-in user stay blocked by RLS (the function returns `missing-secret`).

## Admin panel (Step 16 / 16b) — `admin.html` (neutral) + admin-only markup

The operator cockpit. Every read and write goes through the **`admin-api` Edge Function** (`verify_jwt: false`; it verifies the Firebase ID token against Google's securetoken JWKS, checks `zefox_admins`, enforces a role, rate-limits 120 calls / 5 min per admin, and appends to `zefox_admin_log` on every call).

**Step 16b (privacy of the panel itself):** `dist/admin.html` is a neutral `Account` page — no admin markup, no tab names, no "Admin" link text in app HTML. The cockpit markup lives in `public.zefox_admin_ui` (`id='panel'`, gzip+base64; RLS `select` only when `auth.jwt()->>'sub'` is in `zefox_admins`; no anon grants; writes revoked). `admin.js` fetches it with the Firebase ID token, gunzips, injects, then boots. Direct URL guessing from any normal account → neutral "Page not available". `robots.txt` disallows `/admin.html`.

- **Roles** (`zefox_admins.role`): `owner` (everything) and `support` (read + feedback/beta/error triage). Default `owner`.
- **Admin reads** go through whitelisted `admin_*` views (`admin_users`, `admin_overview`, `admin_activity_daily`, `admin_funnel_daily`, `admin_funnel_totals`, `admin_errors`, `admin_beta_feedback`, `admin_guardians`, `admin_audit_log`, `admin_user_settings`, `admin_study_daily`). Those views have **no grants** to `anon`/`authenticated` — only the service role (inside the gate) can read them. `admin_public_config` is public (announcement + maintenance only).
- **Never exposed:** task titles, timetable blocks/subjects, habit names, study labels, expense notes, guardian phone numbers, OTP/token hashes, full guardian email, or email addresses. Email is only ever shown masked inside gate responses (e.g. `a•••@gmail.com` on `user.send_reset`).
- **Tabs:** Overview · Users (search by uid, filters, user drawer) · Feedback · Beta · Funnel · Errors · Guardians · Config (announcement / maintenance / feature flags) · Audit log.
- **Owner-only actions** (in the user drawer): sign out everywhere (Firebase `validSince`), send password reset, suspend / unsuspend (`zefox_user_flags`; the app shows a paused screen), revoke guardian consent, delete account (typed `DELETE <uid8>` + reason; removes rows + Firebase user). Admin accounts can never be targeted.
- **Config:** `zefox_admin_config` (`announcement`, `maintenance`, `feature_flags`, `beta_cap`) — written only through the gate; public pages read the banner from `admin_public_config` (`public.js` / `app-lite.js`).
- **Audit:** `zefox_admin_log` is append-only for admins (`SELECT` only via RLS; writes only from the gate's service role).
- **Still SQL-editor-only on purpose:** adding/removing admins, changing roles, schema/RLS changes, Edge secrets.
- Full plan & threat model: `docs/ADMIN-PANEL.md`.

## Moderation of public feedback
`zefox_feedback` rows arrive with `approved = false` and are hidden from the site. 

**In-app moderation (Step 10):** sign in as an admin account and open `admin.html` → *Feedback moderation*.
Admin accounts live in `public.zefox_admins (user_id = Firebase uid)`. The page lists pending/approved/all feedback with **Approve / Unpublish / Delete**. The sidebar link "Moderation" appears only for admins.
Access is enforced in the database, not just the UI: RLS on `zefox_feedback` lets a user read only `approved = true` rows, while admins (sub present in `zefox_admins`) can read all rows and update/delete any. A non-admin opening `admin.html` sees "Not authorised" and the queries return nothing.

**Who is admin:** the owner uid `f35M1viPRySXOK8yb6AEuxa0NMt1` (seeded). To add/remove an admin run SQL:

```sql
insert into public.zefox_admins (user_id, label) values ('<firebase uid>', 'Name');
delete from public.zefox_admins where user_id = '<firebase uid>';
```

**SQL fallback (still works):** to publish one:
```sql
update public.zefox_feedback set approved = true where id = <id>;
```

## Client notes
- `public/assets/js/auth.js`: Firebase auth (signup, login, link verification, reset, logout) + `ensureClaim` + `syncProfile`.
- `public/assets/js/public.js`: reviews slider reads approved rows from `zefox_feedback` (anon REST) and posts new ones.
- Never put `service_role`, Firebase private key or DB connection string in the frontend. `site-config.js` holds only public URL + publishable key + Firebase web config.
