# Guardian verification (DPDP Act 2023 §9 / Rule 10)

Under-18 accounts (13–17) are created with the self-declaration checkbox, then **held** until a parent or guardian
confirms by email. The hold is enforced on every signed-in app page (`auth.js` → `initMinorGate()`), and by
`routeAfterAuth()` (after login/verify) and the onboarding save (redirect to `parental-consent.html`).

## Flow

1. **Child** (signed in): `parental-consent.html` → enters guardian name, email, optional phone + relationship →
   `POST /functions/v1/guardian-consent { action:'request' }` with the Firebase ID token.
   - Server creates a row in `zefox_guardians` (status `pending`, token + OTP stored only as SHA-256 hashes, link valid 7 days, code valid 15 minutes, one pending request per child).
   - If `RESEND_API_KEY` is set, the guardian gets an email with the link `…/guardian-consent.html?t=<token>` and the 6-digit code.
   - **No email provider yet?** The function returns `{ email_sent:false, link, otp }` once so the child can share the link + code with the guardian directly (the page shows them). Nothing is stored in plain text.
2. **Guardian** opens the link → `guardian-consent.html`:
   - `inspect` shows who is confirming (name, masked email, relationship, child DOB, expiry). Expired/used/declined/revoked links show a clear state.
   - Ticks the consent statement, enters the 6-digit code → `confirm` (max 5 wrong tries, code expiry enforced).
   - Can **decline** ("I am not this student's guardian") or ask for a **new code** (`issue_otp`).
3. **On confirm** (server, service role):
   - `zefox_guardians.status = 'approved'`, `approved_at`, `approved_method = 'email_link_otp'`
   - `zefox_profiles.consent_status = 'guardian_verified'`, `guardian_*`, `consent_recorded_at`, `consent_method = 'guardian_email_verified'`
   - `zefox_consents` row: `consent_type = 'guardian_verified'`, statement version `1.0`, hash `guardian-consent-v1-2026-12-16`, user agent
   - `zefox_guardian_events` audit row
4. **After approval** the hold disappears on next load (gate checks `age_band = 'minor_self'` and `consent_status != 'guardian_verified'`).
5. **Withdraw**: `action:'revoke'` (child, ID token) sets `consent_status = 'parental_pending'` and status `revoked` — the account is held again. (Wire it to a button in Account & data when needed.)

## Tables

| Table | Purpose | Access |
| --- | --- | --- |
| `zefox_guardians` | one row per request (token_hash, otp_hash, status, expires_at, attempts, approved_at, …) | owner (child) can read/insert/update/delete own rows via RLS; the Edge Function uses the service role |
| `zefox_guardian_events` | audit trail (`requested`, `email_sent`, `otp_issued`, `otp_mismatch`, `approved`, `declined`, `revoked`) | child reads own events via RLS; inserts are service-role only in practice |
| `zefox_profiles` | `consent_status` becomes `guardian_verified` | existing owner RLS |
| `zefox_consents` | evidence row for the guardian consent | existing owner RLS |

## Edge Function `guardian-consent`

- Source mirrored in `supabase/functions/guardian-consent/index.ts` (deployed separately via the Supabase connector/dashboard).
- Actions: `request`, `inspect`, `confirm`, `decline`, `issue_otp`, `revoke`.
- Secrets: `FIREBASE_SERVICE_ACCOUNT` (already set). Optional: `RESEND_API_KEY`, `GUARDIAN_FROM` (e.g. `Personal Life OS <consent@yourdomain>`), `PUBLIC_SITE_URL` (defaults to the request Origin when it is p4rnt.github.io / *.vercel.app / zefox.*, else `https://p4rnt.github.io/zefox`).

## Enable real guardian emails (2 steps)

1. Create a free account at <https://resend.com> → API Keys → copy the key.
2. Supabase → Project `gbrmeyndliitmxhhqydj` → Edge Functions → Secrets → add `RESEND_API_KEY` (and optionally `GUARDIAN_FROM` once your sending domain is verified).

Until then the flow still works end-to-end: the child sees the link + code once on screen and shares it with the guardian.

## Not included (deliberate)

- DigiLocker / virtual token verification is not integrated (it needs a registered lender/requester onboarding with DigiLocker).
  The email-link + one-time-code route is the primary verifiable-consent route; the self-declaration stays as a fallback record.
- Legal text remains a plain-language draft flagged for lawyer review.
