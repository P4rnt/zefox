# Hardening & operations (Step 13)

This is the honest, current state of abuse protection, backups, error monitoring,
accessibility and performance for Personal Life OS. Nothing here is aspirational —
if something is not enabled, it says so.

## 1. Abuse protection (rate limits)

| Surface | Limit | Where it is enforced |
| --- | --- | --- |
| Guardian consent request (`guardian-consent` → `action: request`) | 5 requests / hour / IP hash | Edge Function `rateLimit()` → `zefox_rate_events` (kind `guardian_request`), returns HTTP 429 `rate-limited` |
| Guardian one-time code resend (`action: issue_otp`) | 10 resends / hour / IP hash | Edge Function → `zefox_rate_events` (kind `guardian_otp`), HTTP 429 |
| Guardian OTP guessing (`action: confirm`) | 5 wrong tries per request, then `too-many-attempts` (429) | `zefox_guardians.attempts` counter |
| Guardian link lifetime | 7 days; OTP 15 minutes | `zefox_guardians.expires_at` / `otp_expires_at` |
| Public feedback / review form | text length 10–1200 chars; same text within 24 h rejected as `duplicate_review`; ≥ 6 reviews / 5 min from the same IP hash rejected as `rate_limited` | Postgres `BEFORE INSERT` trigger `zefox_feedback_throttle_trg` → `zefox_feedback_throttle()` on `zefox_feedback` |
| Client error reports | insert-only, message ≤ 500 chars | RLS on `zefox_client_errors` |

- IP addresses are **never stored raw** — only `sha256(ip + ':zefox-gsalt')` truncated to 64 hex chars.
- `zefox_rate_events` is insert-only for anon/authenticated; `SELECT` is denied to clients (`using (false)`), so visitors can neither read nor enumerate the log.
- Postgres trigger is defence-in-depth for the feedback table: even a direct REST insert from a browser goes through the same checks.
- If `zefox_rate_events` is unavailable the Edge Function **fails open** (the consent flow keeps working) — availability over a hard block for a legal-consent flow.

Known limits (accepted for a free beta):
- Rate limits are per IP hash, not per account. A shared college Wi-Fi NAT can hit the guardian-request ceiling; the user can retry after an hour. Per-account limits would need a verified identity on the `request` action (it does verify the Firebase ID token, so a future revision can key on `payload.sub`).
- No CAPTCHA is configured (would require a third-party key, deliberately avoided in the client).
- The feedback throttle runs in the database, so it also covers direct REST calls, but it is not a WAF.

## 1b. Local preview server (Step 22)

`scripts/dev.mjs` is a **local preview / development server only** — it is not deployed:

- Serves `dist/` on `0.0.0.0:4173` (override with `PORT`) and a tiny community API
  (`GET/PUT/POST /api/community/state`, `GET /api/community/ping`) that persists to
  `.local/community-state.json` (git-ignored).
- **No authentication by design** — it is meant for one machine or a trusted LAN demo. Do not expose it
  to the public internet. Writes are capped at 512 KB, must be `application/json`, and must match the
  community state shape; the file is written atomically (temp file + rename).
- The built site itself never calls this API unless a browser happens to be served from the same origin
  (it is not on GitHub Pages / Vercel): `community.html` falls back to localStorage-only.

## 2. Client error monitoring

`public/assets/js/monitor.js` is loaded on **every generated page** (all 65 pages, now incl. offline.html, demo.html and onboarding-classic.html) and does three things:

1. `window.onerror` / script errors → one row per unique message per page load (max 8 per load).
2. `unhandledrejection` → reported with the rejection message.
3. Failed asset loads (capture-phase `error` on `script`/`img`/`link`) → reported as `asset failed: <TAG>`.

Details:
- Sends only `page`, `message`, `source`, `line`, `user_agent` — all flattened and length-capped client-side, and again server-side (`char_length(message) <= 500`).
- No cookies, no user id, no form input; the request uses the publishable key against `zefox_client_errors`, which is **anon insert-only** (`SELECT` is not granted to clients).
- Skips `localhost` / `127.0.0.1` / `file:` so local previews do not pollute production.
- Best-effort by construction: the whole reporter is wrapped in try/catch and uses `keepalive` so a page unload does not lose the last error.
- Manual hook for caught-but-important errors: `window.zefoxReportError('message')`.

To review errors: Supabase SQL editor → `select page, message, count(*) from zefox_client_errors where created_at > now() - interval '7 days' group by 1,2 order by 3 desc;`

## 3. Backups — what the free plan actually gives you

- **Supabase free plan: daily automatic backups retained for 7 days. No point-in-time recovery (PITR), no on-demand backups.**
- Practical consequence: the worst realistic loss is up to ~24 hours of writes. For a beta student app with per-user rows, that is an accepted risk — and it is documented here rather than assumed.
- Manual export any time (JSON per user is already built into `account.html` → “Export my data”; the database-level dump for an operator is `pg_dump "$DB_URL" > zefox-$(date +%F).sql` using the connection string stored in the `DB_URL` secret).
- If PITR is needed later: Supabase Pro adds daily backups + PITR (7 days). Self-hosted Postgres/Vercel Postgres can run `pg_dump` on a cron instead.
- Edge Function source lives in this repo (`supabase/functions/`) and the deployed body matches the repo source; the dashboard is not the only copy.

## 4. Accessibility pass

Done in Step 13:
- Every page has `<html lang="en">`, a responsive viewport, a unique `<title>`, one `<h1>`, and a meta description (checked by `scripts/hardening-audit.mjs`).
- **Skip-to-content link on every page** — the public shell already had one; the internal/design shell and all signed-in app pages now have one too, and the app view uses a real `<main id="main">` landmark (it was a `<content>` element before).
- Focus visibility: a global `:focus-visible` ring (`3px solid var(--focus)`, 3px offset) already existed; Step 13 adds it explicitly on the top-nav links, burger, sticker chips and the preview dots (the dots are 8px, so the ring is offset outward to stay visible).
- Touch targets: on coarse pointers `min-height: 40px` for small buttons, 44px for nav links and the burger; the 8px preview dots get a `::after` hit area of 26px (negative inset) so they are tappable without looking bigger.
- Reduced motion: `@media (prefers-reduced-motion: reduce)` disables animations/transitions/smooth scrolling globally (the landing marquee and auto-tour stop animating for those users).
- Anchored headings get `scroll-margin-top: 84px` so keyboard/anchor jumps are not hidden under the sticky nav.
- Visually-hidden `.sr-only` helper added for icon-only labels.
- Tables: `.spec-table` is wrapped in `.table-scroll` (horizontal scroll container) on the template/database pages so they no longer push the page sideways on a 390px phone; all pages verified with zero horizontal overflow at 390×844 except the intentional marquee track.
- `prefers-color-scheme` is not used — the theme is a single warm-paper palette by design.

Not done (honest list):
- No screen-reader pass with NVDA/VoiceOver on real hardware (manual test still recommended; the DOM/labels are in place).
- No `axe` CI integration (the sandbox has no external npm access during this step); the audit script covers structural rules only, not full WCAG.
- Colour contrast is hand-checked for the core text pairs (ink `#141414` on paper `#fdf9f0` ≈ 17:1; muted `#8a857c` on paper ≈ 3.4:1 — used only for small secondary captions; body copy uses `--ink-soft`).

## 5. Performance / Lighthouse pass

Repo-side measurements (no network access to PageSpeed here):
- Fonts: all `@font-face` blocks use `font-display: swap`; the primary display face is preloaded (`rel="preload"` on every page).
- First-party JS bundles: largest is `app-lite.js` ≈ 77 KB raw (`auth.js` ≈ 56 KB, `public.js` ≈ 30 KB) — all plain scripts, no bundler, no framework runtime.
- CSS: `public.css` is the largest at ≈ 97 KB raw (all modules' step blocks); `tokens.css` ≈ 6 KB. No CSS framework.
- Third-party scripts: **none** on generated pages (Firebase compat SDKs are self-hosted under `assets/vendor/`, ≈ 137 KB, loaded only on auth/app pages).
- 65 HTML pages, ~260 files total in `dist/` (~11 MB, mostly the 152 screen previews).
- Step 13 fixes found by the mobile audit: `template.html` had ~82px horizontal overflow (two-column inline grid + 3-col spec table); `app.html` hero was 119px too wide (a `nowrap` tag row). Both are fixed; re-checked at 390×844 → 0 overflow on both.
- Quick wins taken: `touch-action: manipulation` on buttons/nav (removes the 300ms tap delay), `keepalive` on error reports.

How to run Lighthouse yourself: Chrome DevTools → Lighthouse → mode Mobile, categories Performance + Accessibility + Best practices + SEO, on https://p4rnt.github.io/zefox/ . Expected weak spot on the free GitHub Pages host: no Brotli/HTTP2 push tuning and no `Cache-Control` control (GitHub Pages sends 10 min cache on HTML, 1 hour on assets) — a Vercel deploy uses `vercel.json` (`public, max-age=3600, must-revalidate` on `/assets/*`) and the three security headers.

## 6. Audit script

`scripts/hardening-audit.mjs` runs **22** structural checks over `dist/` (16 a11y/security/perf + 6 PWA installability) and prints a score:

```
npm run audit            # check only
npm run audit:write      # also POST the result to zefox_audits
```

- `zefox_audits` table: `run_at`, `score`, `checks (jsonb)`, `notes`; **public read, admin-only insert** (`zefox_admins`). That is why `--write` from a plain browser/CI without an admin session will be rejected — the audit is still visible in the console output, and an admin can persist it from the Supabase SQL editor or by pasting the JSON into `zefox_audits`.
- Current score: **100/100 (22/22)**; it drops only for real regressions (all 22 checks are structural, none are vanity metrics). PWA checks are documented in `docs/PWA-INSTALL.md`.

## 7. What to do if something breaks

| Symptom | First place to look |
| --- | --- |
| Guardian link does nothing | Edge Function logs (Supabase → Edge Functions → `guardian-consent` → Logs); check `FIREBASE_SERVICE_ACCOUNT` secret is still set |
| Guardian request returns 429 | expected: > 5 requests/hour from one IP hash; rows in `zefox_rate_events` |
| Feedback form fails silently | check `zefox_feedback` trigger error codes: `invalid_text`, `duplicate_review`, `rate_limited` (shown as the form note) |
| A page crashes for some users | `select * from zefox_client_errors order by created_at desc limit 20;` |
| Wrong data in a user's space | use `account.html` export before any repair; the tables are owner-scoped by `auth.jwt()->>'sub'` |
