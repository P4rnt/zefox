# Zefox Admin Panel — plan, security model & build log

Status: **Plan written 16 Dec 2026. Building Step A (v1) now.** This file is the source of truth for what the admin panel can do, what it must never do, and how each guarantee is enforced.

## 1. Why a new admin panel

Today `admin.html` is **Feedback moderation only** (Step 10): approve/unpublish/delete rows of `zefox_feedback` with admin RLS. Everything else (users, funnel, beta feedback, errors, guardians) meant opening the Supabase SQL editor by hand.

The new panel should be **the operator cockpit** for the beta:

- See **real data** from every `zefox_*` table that matters (users, activity, feedback, funnel, errors, consent, guardians, audits).
- **Change anything** an operator legitimately needs to change — feedback, beta feedback triage, waitlist intent, error status, safety/user controls (revoke guardians, send guardian events, force sign-out, delete an account), feature config, broadcast notice, audit log — **without ever touching the SQL editor**.
- Be **hard to misuse and hard to attack**: server-side authorisation, least privilege, explicit confirmation for destructive actions, and a complete admin audit trail.

## 2. Non-negotiable security rules (the "never" list)

These come from the product's own promises (DPDP, privacy page, under-18 rules, "no data selling"). The panel must not break them:

1. **No raw personal content for admins.** Admin tables/views never expose free-form user content: no task titles, timetable subjects, habit names, study labels, expense notes, notes/diary, guardian phone numbers. Only aggregate counts/sums and metadata.
2. **No under-18 surveillance.** For minor accounts the admin sees only consent state (`consent_status`, guardian verified/declined/pending timestamps) — never what the minor planned or wrote. Guardian emails are masked (`a•••@domain`). Phone numbers are never shown.
3. **No silent access.** Every admin write goes through one server-authorised gate (an Edge Function `admin-api`, or SECURITY DEFINER RPCs) that (a) verifies the Firebase ID token's signature, (b) checks the uid is in `zefox_admins`, (c) is rate-limited per admin, and (d) appends to `zefox_admin_log`.
4. **Reads through a view, writes through the gate.** Admin reads use `admin_*` **views** (`security_invoker = false`) that only return whitelisted columns; admins can `SELECT` the view, but have **no direct `SELECT` on user data tables**. Writes go through the gate only (no admin `UPDATE`/`DELETE` grants on user content tables).
5. **Service role / private keys never reach the browser.** The browser holds only the publishable key + the admin's own Firebase ID token.
6. **Destructive actions need typed confirmation + reason** (account delete, guardian revoke, broadcast off) and are logged.
7. **The gate is deny-by-default.** Non-admin, expired token, wrong `app` claim, rate-limited, or unknown action → `403`/`429` with no detail leak.
8. **Least privilege for admin roles.** v1 has `owner` (everything) and `support` (read + feedback triage only). Roles live in `zefox_admins.role`.
9. **The audit log itself is append-only** for admins: `INSERT` only by the gate, `SELECT` by admins, **no UPDATE/DELETE policy** for anyone (service role/SQL editor only).
10. **The demo/sample space never touches admin.** `demo.html` is client-only.

## 3. Threat model (short)

| Threat | Mitigation |
|---|---|
| Stolen admin session/token | Firebase ID token (1h) + gate re-verifies signature/aud/project; rate limit per uid; force-sign-out control revokes Firebase refresh tokens (`accounts:update` `validSince`); `zefox_admin_log` shows what happened |
| Non-admin calls REST directly | No admin RLS policies on user tables except the whitelisted views; every write goes through the gate, which re-checks `zefox_admins` |
| Admin (or bug) leaks PII to browser | Admin views expose only counts + masked metadata, never free-form content or guardian phone |
| CSRF | No cookies: `Authorization: Bearer <firebase id token>` + `Content-Type: application/json`; CORS restricted to the site origins in the gate |
| Privilege escalation via admin table | Browser has **no write** on `zefox_admins` (SQL editor only); gate never exposes "add admin" |
| Replay / enumeration | Gate checks `verify_jwt: false` but validates the Firebase JWT itself (same as `guardian-consent`) + rejects unknown actions; IDs are numeric/bigint |
| XSS through admin UI | All dynamic values `esc()`-escaped; no `innerHTML` with raw server text except through `esc()`; CSP unchanged (no inline scripts are added beyond the built bundle) |

## 4. Data model changes

### 4.1 `zefox_admins` (alter)
- add `role text not null default 'owner' check (role in ('owner','support'))`
- add `last_seen_at timestamptz`
- RLS unchanged (admin reads own row) + gate reads with service role.
- **No** anon/authenticated INSERT/UPDATE/DELETE → adding an admin is SQL-editor only.

### 4.2 `zefox_admin_log` (new, append-only)
```
id bigint generated always as identity primary key
admin_uid text not null
admin_label text
action text not null            -- e.g. 'feedback.approve', 'user.delete', 'broadcast.set'
target text                     -- table/id/uid (truncated)
detail jsonb                    -- small structured payload, no personal content
created_at timestamptz not null default now()
```
RLS: `SELECT` only for admins (`exists zefox_admins`), **no INSERT/UPDATE/DELETE policy** for anon/authenticated. The gate writes with the service role.

### 4.3 `zefox_admin_config` (new, single row key/value)
```
key text primary key
value jsonb not null
updated_at timestamptz not null default now()
updated_by text
```
Used for: `maintenance` (`{on:boolean, message:string}`), `announcement` (`{on:boolean, text:string, tone:'butter'|'sage'|'blush', id:string}`), `feature_flags` (`{ai:false, payments:false, ...}`), `beta_cap`.
RLS: admins may `SELECT`; **writes only through the gate**. Public pages read one **public-safe** view `admin_public_config` (`announcement`, `maintenance` only) — no flags leak.

### 4.4 Admin views (read-only, whitelisted columns only)
All `create or replace view public.admin_* with (security_invoker = false) as ...`, `revoke all on ... from anon; grant select on ... to authenticated;` and the **view query itself** is what a logged-in non-admin CAN query — so the view must filter `where exists (select 1 from zefox_admins a where a.user_id = auth.jwt()->>'sub')`? Views with `security_invoker=false` can't reference `auth.jwt()` reliably in the same way; the safe pattern is: view is owned by `postgres`, **no grants to anon/authenticated at all**, and the gate reads them with the service role; **admins read through the gate** (`action:'overview'` etc.). That removes a whole class of "who can select from the view" bugs. → **Decision: admin reads go through the gate (Edge Function) with service role; browser has zero grants on `admin_*` views.** Simpler, one choke point, one audit trail.

Views (gate-only, no grants):
- `admin_users` — one row per `zefox_profiles`: id (short), email_masked (from `zefox_consents`? no email in DB → show uid prefix + full_name initial only, email comes from Firebase only for single-user lookup), full_name, age_band, consent_status, onboarding_completed_at, created_at, last_activity_at, counts: blocks, tasks_open, tasks_done, habits, study_sessions, study_minutes, subjects, attendance_rows, expenses_rows, has_settings. **No task/habit/subject/expense text.**
- `admin_overview` — single row of totals: users, adults, minors, guardian_verified, guardian_pending, signups_7d, active_7d, sessions_total, study_minutes_total, tasks_total, habits_total, feedback_pending, beta_new, errors_24h, funnel counts by event (demo_view, onboarding_view, signup_created).
- `admin_funnel_daily` — day, event, count (last 30 days).
- `admin_activity_daily` — day, signups, study_sessions, tasks_done, habit_logs (last 30 days).
- `admin_errors` — `zefox_client_errors` + status (`new`/`seen`/`ignored` via new `status` column, default `new`).
- `admin_beta_feedback` — all cols of `zefox_beta_feedback` (already contains only what the user typed for feedback, which is meant to be read) + `status`.
- `admin_feedback` — all cols of `zefox_feedback`.
- `admin_guardians` — `zefox_guardians` with `guardian_email` masked, **no** `guardian_phone`, **no** token/otp hashes, plus last event.
- `admin_audit_log` — last 200 rows of `zefox_admin_log` joined with admin label.

### 4.5 Small schema additions for "change anything"
- `zefox_client_errors`: add `status text not null default 'new' check (status in ('new','seen','ignored'))`.
- `zefox_beta_feedback`: already has `status in ('new','seen','done')` ✅.
- `zefox_profiles`: add `suspended boolean not null default false`, `suspended_reason text`, `suspended_at timestamptz` — **soft suspend** (app gate reads it; suspended users see a "contact us" screen; data stays until they ask for deletion). Gate-only writes.

## 5. The gate: Edge Function `admin-api`

`supabase/functions/admin-api/index.ts` — `verify_jwt: false` (verifies Firebase JWT itself, like `guardian-consent`), CORS allowlist = the two site origins.

Request: `POST /functions/v1/admin-api` with `Authorization: Bearer <firebase id token>`, body `{ action, ...params }`.

Every call:
1. verify Firebase ID token (signature, exp, aud, iss, sub)
2. look up `zefox_admins` by `sub` (service role) → role; else `403`
3. rate limit: max 120 calls / 5 min per admin uid (in-memory + `zefox_rate_events` kind `admin_api`)
4. role check per action (support: read + feedback/beta triage + errors triage only; owner: everything)
5. perform action
6. append `zefox_admin_log` (action, target, small detail) — **before returning**, even for failed destructive ops (with `detail.error`)
7. return JSON

### Actions (v1)

**Read**
- `overview` → totals + last-30-day activity + funnel counts
- `users` → paginated/searchable list from `admin_users` (`q` on full_name/uid, `filter`: all|minor|guardian_pending|onboarded|suspended)
- `user` → one user's safe detail: profile meta, consent rows, guardian requests (masked), counts, recent study minutes by day (aggregate), settings modules, **never** content text
- `feedback` → all rows
- `beta` → all rows
- `funnel` → events grouped by day/event
- `errors` → last 200
- `guardians` → masked list
- `audit` → last 200 admin log rows
- `config` → current config rows

**Write — feedback / triage (support+owner)**
- `feedback.set` `{id, approved}` — publish/unpublish a public review
- `feedback.delete` `{id}`
- `beta.set` `{id, status}` — new|seen|done
- `errors.set` `{id, status}` — new|seen|ignored

**Write — user safety (owner only, typed confirmation + reason)**
- `user.suspend` `{uid, reason}` / `user.unsuspend` `{uid}`
- `user.delete` `{uid, confirm:'DELETE <uid8>', reason}` — calls the same deletion routine as `account-delete` (rows + Firebase user). **Refuses to delete an admin uid.**
- `user.revoke_guardians` `{uid}` — mark all approved guardian consents `revoked`, profile back to `parental_pending`
- `user.send_reset` `{uid}` — Firebase `accounts:sendOobCode` password reset email (needs the user's email; gate fetches it from Firebase user record by localId, never returns it in full)
- `user.sign_out_all` `{uid}` — Firebase `accounts:update` with `validSince = now` (invalidates refresh tokens)

**Write — config (owner only)**
- `config.set` `{key, value}` for whitelisted keys (`announcement`, `maintenance`, `feature_flags`, `beta_cap`)

**Write — audits**
- `audit.record` `{score, checks, notes}` — persists the hardening audit JSON to `zefox_audits` (replaces "paste JSON in SQL editor")

**Explicitly NOT in the gate** (kept in SQL editor, on purpose):
- add/remove admins, change roles
- any change to RLS/policies, DB schema, Edge secrets
- reading free-form user content (tasks/habits/notes/expenses text)
- bulk export of personal data (use per-user export from `account.html`, or a DPDP request process)

## 6. Frontend `admin.html` (app shell, `assets/js/admin.js`)

Keep the existing sidebar look; replace the single "Feedback moderation" card with an admin workspace:

- **Tab bar**: Overview · Users · Feedback · Beta · Funnel · Errors · Guardians · Config · Audit
- **Overview**: 10 stat cards (users, active 7d, minors, guardian pending, study minutes, tasks done, reviews pending, beta new, errors 24h, funnel events) + two small CSS bar charts (signups/activity 14 days; funnel by event). All numbers come from the gate — nothing hard-coded.
- **Users**: search box (name / uid prefix), filter chips, table on desktop / cards on mobile: name, age band, consent badge, onboarding, created, counts summary. Row → **User drawer**: profile meta, consent history, guardian requests (masked), module settings; actions: *Sign out everywhere*, *Send reset email*, *Suspend/Unsuspend* (+ reason), *Revoke guardian consent*, *Delete account* (typed confirm). Every destructive button opens a confirm sheet showing exactly what will happen + a reason field.
- **Feedback**: existing approve / unpublish / delete + filters (pending/approved/all).
- **Beta**: problem/idea/review/waitlist chips + status select (new/seen/done) + mailto reply link (only if the user gave an email; shown to admin as typed by user).
- **Funnel**: event totals + daily table (last 30 days), filter by event.
- **Errors**: list with page, message, source:line, time, status toggle.
- **Guardians**: masked list with status + last event; "Open user" link.
- **Config**: announcement editor (on/off, text, tone), maintenance toggle + message, feature flags read (not editable in v1 beyond flags), Save → gate.
- **Audit**: last 200 admin actions (who, what, target, when), read-only.

**Admin UX rules**: role badge ("Owner" / "Support") in the header; support admins see destructive controls disabled with a tooltip; every action shows an inline success/error note; no modal without a keyboard-escapable close; everything wrapped in `esc()`.

**Public announcement banner**: `public.js` + `app-lite.js` read `admin_public_config` (anon-readable view returning only `announcement` + `maintenance`) and show a dismissible paper banner on public pages / app pages. Maintenance = banner only (no lockout in v1 — a hard lockout is a foot-gun on a free beta).

## 7. Build order (each step shippable)

### Step A — DB foundation (now)
1. `zefox_admins` + role/last_seen_at; `zefox_admin_log`; `zefox_admin_config`; `zefox_audits.notes` exists; `zefox_client_errors.status`; `zefox_profiles.suspended*`.
2. Views: `admin_users`, `admin_overview`, `admin_funnel_daily`, `admin_activity_daily`, `admin_errors`, `admin_beta_feedback`, `admin_feedback`, `admin_guardians`, `admin_audit_log`, `admin_public_config`. Revoke all from `anon`/`authenticated` except `admin_public_config` (SELECT anon+authenticated).
3. Verify with SQL: counts, view outputs, no grants to authenticated on private views, RLS on new tables.

### Step B — Edge Function `admin-api`
1. Write `supabase/functions/admin-api/index.ts` (Deno, same JWT verification helper as `guardian-consent`, CORS allowlist, rate limit, role checks, audit log, all actions in §5).
2. Deploy via Supabase connector (`create_edge_function`, `verify_jwt: false`).
3. Verify: unauthenticated → 401; non-admin token → 403 (can't test a real non-admin token from here, so assert function-level behaviour with curl using the publishable key only, and code-read the role gate); owner call from the UI works.

### Step C — Admin frontend
1. `src/pages/public-app.mjs` `buildAdmin()` rewritten (tabs + panels + drawers); sidebar label "Admin".
2. New `public/assets/js/admin.js` (loaded only on `admin.html`): auth gate (Firebase + gate call), tab routing, renderers, actions, confirm sheets. `initAdmin()` removed from `app-lite.js` (so the old code can't drift). `initBetaFeedback()` is called from `admin.js` too if the trigger exists.
3. CSS in `public.css` (admin uses `publicShell` → `public.css` is loaded; app-only rules live there already, e.g. `.ad-*`).
4. Build + audit (h1 per page, no inline scripts, a11y).

### Step D — Tests & docs
1. Headless 390×844: admin as owner (stubbed gate) → tabs render, overview numbers, user drawer opens, feedback approve calls gate with right action, audit list; non-admin → "Not authorised"; support role → destructive buttons disabled.
2. `docs/ROADMAP.md` Step 16, `docs/ADMIN-PANEL.md` (this file) build log, `docs/firebase/setup.md` admin section (roles, how to add an admin, what the gate can do).
3. Commit → PR → merge → Pages build check.

### Step E — after v1 (not in this pass)
- ~~TOTP/2FA for owners~~ — **done in Step 17** (self-built TOTP, RFC 6238, no console config; `zefox_admin_mfa` + `mfa.*` actions).
- ~~Passkeys / hardware keys (WebAuthn) + IP allowlist~~ — **done in Step 18** (`zefox_admin_passkeys`, `zefox_admin_sessions`, `zefox_admin_ip_allow`, `zefox_admin_webauthn`; `passkey.*`, `session.*`, `ip.*` actions; Security tab; see §7e).
- Real-time presence/analytics charts (needs more data volume to be useful).
- Export of aggregate CSV (no personal content).
- Admin invite flow (still SQL-only on purpose).

## 7b. How to get access (operator checklist)

**Step 17 — email-bound admin + 2-step verification (TOTP).** An admin row is now bound to exactly one email
(`zefox_admins.email_hash = encode(sha256(lower(email)),'hex')`) and the Firebase ID token must carry
`email_verified: true` with that same email. Rows keyed by uid are checked against `email_hash` too: the
uid alone is not enough any more. Pending rows use `user_id = 'email:<email_hash>'` and are claimed on the
first verified sign-in with that email (`admin-api` swaps `user_id` to the Firebase uid, stamps `bound_at`,
writes an `admin.claim` audit row). The email itself is never stored — only its SHA-256.

**Owner for now:** `xevronixtechnologiesprivatelim@gmail.com` (label “Owner — Xevronix Technologies”,
role `owner`, sha256 `e75a4eaa…3769`), bound to Firebase uid `FnA1pDkoEjcwYWyu8XYN4wnN2Mj1`. This is the
only row in `zefox_admins`.

1. **Create/sign in the Firebase account** for that email on `signup.html` (or `login.html` → Create account), then click the verification link (site login already gates on `emailVerified`).
2. Open `https://p4rnt.github.io/zefox/login.html?next=admin.html` (or log in, then `admin.html`, or use the **Admin** link in the sidebar). The `next` allowlist includes `admin.html`.
3. First time on `admin.html`: the page asks you to **set up an authenticator app** — shows a setup key and an `otpauth://` link (Google Authenticator / Authy / 1Password / phone authenticator). Add it, enter the 6-digit code, save the 8 backup codes it shows once.
4. After that, every fresh browser session asks for the 6-digit code (or an 8-backup-code). A verified session lasts **8 hours** (`sessionStorage` key `zefox_admin_mfa_v1`; closing the tab or logging out clears it; the server also rejects replayed time-steps).
5. Every action except the `mfa.*` calls needs the 2FA session token (`body.mfa`). Wrong codes are rate-limited: 8 failures / 15 min → `429 mfa-locked`.
6. First successful call claims the pending row, writes `last_seen_at` and an `admin_log` row.

**Add another admin (SQL editor only, by design):**
```sql
-- preferred: pending row, claims on first verified sign-in with the email
insert into public.zefox_admins (user_id, email_hash, label, role)
values ('email:' || encode(sha256(convert_to('person@example.com','UTF8')),'hex'),
        encode(sha256(convert_to('person@example.com','UTF8')),'hex'),
        'Name', 'support'); -- or 'owner'
-- only if the person already signed in and you have the uid:
insert into public.zefox_admins (user_id, email_hash, label, role)
values ('<firebase uid>', encode(sha256(convert_to('person@example.com','UTF8')),'hex'), 'Name', 'support');
```
**Remove / change role:**
```sql
delete from public.zefox_admins where user_id = '<firebase uid or email:<hash>>';
update public.zefox_admins set role = 'support' where user_id = '<firebase uid or email:<hash>>';
```
**See who is admin:** `select user_id, label, role, email_hash, bound_at, last_seen_at from public.zefox_admins;`
**See access log:** `select admin_label, action, target, created_at from public.zefox_admin_log order by created_at desc limit 50;`
**Reset someone's 2FA** (lost phone and lost backup codes):
```sql
delete from public.zefox_admin_mfa where admin_uid = '<firebase uid>';
-- next admin.html visit starts setup again
```

Error map from the gate: `not-an-admin` (no row), `email-binding-required` (row has no `email_hash` — bind it),
`email-mismatch` (signed-in email ≠ bound email), `email-not-verified`, `mfa-required` (2FA token missing/expired),
`mfa-invalid`, `mfa-locked`. All show as a neutral “Page not available” on `admin.html`.

## 7c. Step 16b — public HTML is neutral, panel markup is admin-only

**What changed.** `admin.html` in `dist/` no longer contains the panel markup, the tab names, or even the word "Admin". It is a plain neutral page (`Account tools — Checking your access…`, title `Account`). The sidebar entry in app pages is an empty `<a hidden id="side-admin">` that gets its label only after `zefox_admins` confirms the uid. `robots.txt` adds `Disallow: /admin.html`.

**Where the panel lives now.** `public.zefox_admin_ui` (one row, `id='panel'`, gzip+base64 HTML). RLS: `select` for `authenticated` only when `auth.jwt()->>'sub'` is in `zefox_admins`; `anon` has no grants; `insert/update/delete` revoked from `authenticated`. `admin.js` fetches it with the user's Firebase ID token, gunzips via `DecompressionStream`, injects into `#ad-shell`, then boots the tabs. Non-admins get zero rows, so the page just shows "Page not available" — nothing to enumerate.

**Why this is still only defence-in-depth.** The real gate was always server-side: `admin-api` verifies the Firebase ID token signature (Google JWKS), looks up `zefox_admins`, enforces the role, rate-limits per uid, and audits. Guessing or editing the URL (`?admin=1`, `#admin`, `admin.html` from a normal account) gets a 403 + neutral page. Nothing in `dist/` can grant data access. What 16b adds is hiding the panel's existence and layout from curious users.

**SQL to view/update the panel markup:**
```sql
select id, length(gz), updated_at from public.zefox_admin_ui;
-- replace (gzip -9 the new markup, base64 it, then):
update public.zefox_admin_ui set gz = '<base64>', updated_at = now() where id = 'panel';
```
Canonical source copy kept at `supabase/admin/panel-body.html` (not in `dist/`, not in `public/`).

## 8. How an owner uses it

1. Sign in at `login.html` with the admin email (`xevronixtechnologiesprivatelim@gmail.com`) — verified email required.
2. Open `admin.html` (sidebar link "Admin" appears only for admins), enter the authenticator 6-digit code (or backup code).
3. Overview → real numbers. Users → search, open a user drawer, act. Feedback/Beta/Errors → triage. Config → announcement/maintenance. Audit → who did what.

## 9. What admins can never see (repeat, because it matters)
- task titles, timetable blocks/subjects, habit names, study session labels, expense notes, future notes/diary
- guardian phone numbers, OTP/token hashes, full guardian email
- another user's free-form feedback message is fine (they wrote it for us), but a user's private planning content is not.

If a legal/DPDP request needs personal content, it is handled through the user's own export (`account.html`) or a documented DPDP request — not through this panel.

## 7d. Step 17 — email-bound admins + TOTP 2-step verification

**Schema.** `zefox_admins` gains `email_hash` (unique partial index when not null) and `bound_at`. New table
`public.zefox_admin_mfa (admin_uid text pk, secret text, pending_secret text, codes jsonb, pending_codes jsonb,
last_step bigint, enrolled_at timestamptz, updated_at timestamptz default now())` — RLS on, zero grants for
`anon`/`authenticated`; only the service role (the gate) reads/writes it. TOTP secrets never reach the browser
except once during setup (`mfa.setup` returns the config key for the authenticator app).

**Gate order now** (`admin-api` v4): verify Firebase ID token (JWKS) → derive `email_hash` → claim pending
`email:<hash>` row if present and email verified → confirm row `email_hash` matches and email is verified →
rate limit 120/5 min per uid → role check → **2FA check** (all actions except `mfa.status|setup|enable|verify`
need a valid 8h `body.mfa` token, HMAC-SHA256 over `{uid, exp, v}` with a key derived from the service-account
private key) → action → `zefox_admin_log`.

**MFA actions.** `mfa.status` → `{enrolled, pending}`. `mfa.setup` → generates 160-bit base32 secret (stored in
`pending_secret`), returns `secret` + `otpauth://` URI. `mfa.enable` → verifies a 6-digit code against the pending
secret, promotes it to `secret`, issues 8 one-time backup codes (only `sha256('backup:'+code)` stored), returns
`backup_codes` once + an 8h session token. `mfa.verify` → accepts a TOTP (must be a step later than `last_step`,
±1 window) or a backup code (single use), issues an 8h session token. 8 failures / 15 min → `mfa-locked`.
`zefox_rate_events` kinds added: `admin_mfa_fail`.

**Token design.** Stateless: `{uid, exp, v:1}` + HMAC. Key = HMAC-SHA256(`'zefox-admin-mfa-v1:' + FIREBASE private_key`).
No new secret needed. A token is valid only for the uid it was issued to. TOTP replay is blocked by `last_step`
(the same code cannot be used twice).

**Why not Firebase MFA?** Enrolling Firebase multi-factor needs Identity Platform billing + console config;
this keeps the gate self-contained in the existing Edge Function. Also binds the admin identity to an email
(hash) rather than trusting a uid row alone — a copied/dangling uid row can no longer sign in from another
Firebase account.

## 7e. Step 18 — passkeys (WebAuthn) + revocable sessions + IP allowlist

**Tables (all RLS on, zero grants for `anon`/`authenticated` — service-role/gate only):**

| table | purpose |
|---|---|
| `zefox_admin_passkeys` (`id` = credential id b64url pk, `admin_uid`, `rp_id`, `label`, `public_key` jsonb `{jwk, alg}`, `alg` ES256/RS256, `sign_count`, `transports`, `backed_up`, `created_at`, `last_used_at`) | registered passkeys (phone / laptop / hardware key) |
| `zefox_admin_webauthn` (`id`, `kind` register/login, `admin_uid`, `challenge`, `expires_at` 5 min, `used_at`) | single-use challenges; consumed only after the full check succeeds |
| `zefox_admin_sessions` (`id` = sid, `admin_uid`, `method` totp/passkey, `ip_prefix`, `user_agent`, `created_at`, `expires_at`, `revoked_at`, `last_used_at`) | **server-side, revocable** 8h sessions (replaces the stateless v1 token) |
| `zefox_admin_ip_allow` (`id`, `cidr` unique, `label`, `enabled`, `created_at`) | optional IP/CIDR allowlist; empty table = open |

**Gate order now (`admin-api` v5):**
1. `OPTIONS` → `POST` → client IP = `cf-connecting-ip` else **right-most** `x-forwarded-for` hop else `x-real-ip` (never left-most: client-controlled/spoofable).
2. `ip.whoami` (returns only the caller's own IP — pre-auth so a locked-out owner can see the new IP).
3. **IP allowlist** — union of enabled `zefox_admin_ip_allow` rows + `ADMIN_IP_ALLOW` env (comma-separated CIDRs). Empty = open; non-empty = fail closed (`403 ip-not-allowed`, logged as `admin_ip_block` in `zefox_rate_events`, missing IP also blocked).
4. `passkey.begin` / `passkey.finish` (pre-Firebase, passwordless path).
5. Firebase ID token path: JWKS → email hash → claim pending row → email_hash/email_verified checks → rate limit 120/5 min → role → **session** (`body.mfa` = `{uid, sid, m, exp, v:2}` + HMAC, plus DB row must exist, not revoked, not expired, same uid). `passkey.finish` issues the same token.
6. Path B: no Firebase token, valid `body.mfa` session + `body.uid` (so a passkey login — no password — can drive the panel).
7. Actions → `zefox_admin_log`.

**Passkey actions.** `passkey.register.begin` (needs session; if TOTP enrolled also a fresh 6-digit `code` — otherwise first-factor setup allowed) → options (`rpId` from `ADMIN_WEBAUTHN_RPID` / origin, ES256+RS256, `excludeCredentials`). `passkey.register.finish` → parses attestationObject (CBOR, self-built decoder), verifies `webauthn.create`, origin, challenge, `rpIdHash = sha256(rpId)`, UP+AT flags, COSE EC2/RSA → JWK, stores credential. `passkey.begin` (login) → challenge + `allowCredentials` (by `email` if given, else discoverable/resident). `passkey.finish` → verifies `webauthn.get`, origin, challenge, `rpIdHash`, UP, **ES256/RS256 signature** over `authData || sha256(clientDataJSON)` (ECDSA DER → raw r||s), `signCount` replay guard, credential owner; **if TOTP is also enrolled the 6-digit code is required too** (`totp-required`); then consumes challenge, bumps `sign_count`, creates a session, logs `passkey.login`. `passkey.list`, `passkey.remove` (last factor cannot be removed unless TOTP exists).

**Session actions.** `session.status`, `session.list` (mark current), `session.revoke`, `session.revoke_self`, `session.revoke_others`, `session.revoke_all`. Revocation is immediate (every request checks the DB row).

**IP actions (owner).** `ip.list` (rows + env + current IP + which rows match), `ip.add {cidr, label, force?}` (validates IPv4/IPv6 CIDR; refuses `would-lockout` 409 when the resulting allowlist would not include the caller's current IP, unless `force:true`), `ip.remove {id, force?}` (same lock-out guard). `ip.whoami` pre-auth.

**Env (optional).** `ADMIN_WEBAUTHN_ORIGINS` (default `https://p4rnt.github.io`), `ADMIN_WEBAUTHN_RPID` (default host of first origin → `p4rnt.github.io`), `ADMIN_IP_ALLOW` (e.g. `49.36.112.0/24,2409:40c0::/32`). Note `rpId` must be `p4rnt.github.io` (or a registrable suffix) for passkeys created on the live GitHub Pages site.

**UI.** `login.html` shows “Log in with a passkey” when WebAuthn exists (passwordless: `passkey.begin` → browser prompt → `passkey.finish`; if TOTP is also on it asks for the 6-digit code). `admin.html`: first-time card offers **Add a passkey** (recommended) or authenticator app; verify card offers passkey button + code; panel markup is fetched via `action:'panel'` (no direct PostgREST RLS read anymore); new **Security** tab — passkeys (add/remove), active sessions (per-device revoke, revoke others), IP allowlist (current IP, add my IP, add/remove range, would-lockout confirms). Logout revokes the current session (`session.revoke_self`).

**Escape hatch (always works from SQL / service role — no browser needed):**
```sql
-- turn the IP allowlist off
delete from public.zefox_admin_ip_allow;
-- remove all passkeys (TOTP still works)
delete from public.zefox_admin_passkeys where admin_uid = 'FnA1pDkoEjcwYWyu8XYN4wnN2Mj1';
-- kill every session right now
update public.zefox_admin_sessions set revoked_at = now() where revoked_at is null;
```

**Honest limits.** Passkeys are bound to the origin, so a passkey created on `https://p4rnt.github.io` only
works there (that is the point — phishing fails). `rpId` for `github.io` is a shared suffix, so a passkey is
scoped to `p4rnt.github.io` by browser rules; a custom domain later would need a new passkey. IP allowlist is
by IP, not identity — shared/CGNAT IPs (mobile data) change; add a range before removing the old one. TOTP
enrolled + passkey both on = both needed (passkey alone is not enough). The gate runs on Supabase's edge; the
dashboard/service-role key and the database itself remain outside this gate's control.

## 7f. Deploying `admin-api` (v12+, Step 20) — wrapper body

The deployed body is **generated from `supabase/functions/admin-api/index.ts`** — never hand-edited:

```bash
npx esbuild supabase/functions/admin-api/index.ts --minify --format=esm --target=es2022 --outfile=/tmp/admin-api-body.mjs
node --check /tmp/admin-api-body.mjs
```

`TABLES_FOR_DELETE` now has **45** tables: the 22 pre-Step-20 tables (incl. the 9 Step 19 quest tables `zefox_xp_events, zefox_focus_distractions, zefox_focus_sessions, zefox_braindump, zefox_wins, zefox_reminders, zefox_vision, zefox_checkins, zefox_quests`) plus the 23 Step 20 tables (`toolkit_boosts, toolkit_rewards, journal, meals, meal_plan, groceries, cleaning_zones, cleaning_tasks, routines, routine_steps, routine_logs, goals, goal_steps, selfcare_water, selfcare_movement, selfcare_care, selfcare_care_logs, cycle, cycle_settings, vision_tiles, budget_income, theme_settings, home_banner`). `user.delete` walks this list and deletes every row per table through the service role.

**Why a wrapper.** The minified body is ~41.7 KB, which is larger than one reliable tool-call payload (a direct paste gets truncated mid-string → stored body ends in `...` → `503 BOOT_ERROR`). Deploy a tiny self-extracting wrapper instead: raw-deflate the body, base64 it, and guard with a SHA-256 of the decompressed text:

```python
import zlib, base64, hashlib
src = open('/tmp/admin-api-body.mjs','rb').read()
co = zlib.compressobj(9, zlib.DEFLATED, -15); raw = co.compress(src) + co.flush()
b64 = base64.b64encode(raw).decode()
sha = hashlib.sha256(src).hexdigest()
open('/tmp/admin-api-wrapper.mjs','w').write(
  'const B="'+b64+'";'
  'const S=await new Response(new Blob([Uint8Array.from(atob(B),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();'
  'const D=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(S)))).map(b=>b.toString(16).padStart(2,"0")).join("");'
  'if(D!=="'+sha+'")throw new Error("body-integrity");'
  'new Function(S)();\n')
print(len(open('/tmp/admin-api-wrapper.mjs').read()))  # ~16 KB
```

The wrapper runs unchanged in the Supabase edge runtime (`new Function` and `DecompressionStream("deflate-raw")` are both available — verified with a throwaway `eval-probe` function). If a single base64 character is lost in transit, the SHA check throws `body-integrity` (visible in the response / logs) instead of booting a corrupted gate.

Deploy the wrapper body via the Supabase connector (`update_edge_function`, `project_ref: gbrmeyndliitmxhhqydj`, `function_slug: admin-api`, `verify_jwt: false`), then verify with `pg_net` from SQL (the sandbox cannot reach `*.supabase.co` directly):

```sql
select net.http_post(
  url := 'https://gbrmeyndliitmxhhqydj.supabase.co/functions/v1/admin-api',
  body := '{"action":"ip.whoami"}'::jsonb,
  headers := '{"Content-Type":"application/json"}'::jsonb);
-- then: select status_code, content from net._http_response order by id desc limit 1;
```

Expected: `200 {"ok":true,"ip":"…","prefix":"…"}` for `ip.whoami`, and `401 {"error":"missing-token"}` for an unauthenticated `overview`. A `503 BOOT_ERROR` means the stored body was truncated — redeploy the wrapper. Do not store the wrapper or `/tmp` artifacts in the repo.

**Current live state:** `admin-api` **version 13 ACTIVE** (wrapper around the 41,723-byte esbuilt body, sha256 `72ffd01c…83d42`, 45-table delete list, Step 20 tables included). `verify_jwt: false`. `eval-probe` was deleted after the check.
