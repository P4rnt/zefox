# Personal Life OS — Roadmap (after auth is live)

Status as of 16 Dec 2026: public site + auth (Firebase) + DB layer (Supabase) are live.
This list is what remains. Work top to bottom; each step is shippable on its own.

## Done so far
- **Phase A (Steps 1–7) — DONE:** onboarding + gate, signed-in shell + Today, timetable + tasks, study timer, habits + attendance, budget, insights.
- **Phase B (Steps 8–13) — DONE:** DPDP export + deletion, Vercel-ready repo config (deploy click blocked on token scope), feedback moderation, Figma export + drift check (push blocked on PAT scope), guardian verification, hardening (Step 13, PR #26).
- **Full roadmap status: all 13 steps complete**, apart from two outside-the-repo actions: Vercel import click and a live Figma push/lawyer review of legal text.
- Public website (landing, info, legal, modules, gallery, 152 screens, docs)
- Auth: Firebase email/password signup, verify link, login, reset password, session page
- DB: `zefox_profiles`, `zefox_consents`, `zefox_feedback` in Supabase with Firebase-JWT RLS
- Edge Function `firebase-role-claim` (sets role:authenticated on Firebase tokens)
- Under-18 declaration (13–17 self-declaration recorded; under-13 blocked)
- Branded email templates (ready to paste in Firebase console)

---

## Phase A — After login: the real app begins

### Step 1. Onboarding + app gate — DONE — DONE
- `onboarding.html`: 4 short steps after first login — name, date of birth (age check again), course/class + exam goal, which life areas to start with.
- Saved to `zefox_profiles` (`course`, `exam_goal`, `life_areas`, `onboarding_completed_at`).
- After verification/login: if onboarding is not complete → `onboarding.html`, else → `app.html`.
- `app.html` becomes a **signed-in only** page: no session → redirect to `login.html?next=app.html`.
- `login.html?next=…` returns the user to the page they wanted after login.

### Step 2. App shell + Today page (real data) — DONE
- Real signed-in app shell (sidebar, top bar with user name, sign out) at `app.html`.
- **Today** page: today's timetable blocks, habits, study target — read/write from Supabase tables.
- Empty states with "add your first task / block" buttons.

### Step 3. Timetable + Tasks (CRUD) — DONE
- Tables: `zefox_timetable_blocks`, `zefox_tasks` (each with `user_id text default auth.jwt()->>'sub'` + owner RLS).
- Weekly timetable grid + today list; add / edit / complete / delete.

### Step 4. Study timer + sessions log — DONE
- `zefox_study_sessions` (subject, minutes, started_at, ended_at).
- Pomodoro-style timer on Today + weekly total on a small stats card.

### Step 5. Habits + Attendance — DONE
- `zefox_habits`, `zefox_habit_logs`; `zefox_subjects`, `zefox_attendance`.
- Streaks, 7-day grid, attendance %.

### Step 6. Budget (light) — DONE
- `zefox_expenses` (amount, category, note, date) + monthly total. Keep it simple.

### Step 7. Dashboard / Insights — DONE
- `zefox_settings` row per user (week start, theme, enabled modules).
- Small charts from the tables above (study minutes per day, habit streak, attendance trend).

### Step 8. Data requests + account deletion (DPDP) — DONE
- `account.html`: "Download my data" builds a JSON file on-device from the 11 `zefox_*` tables; "Delete my account" (checkbox + type DELETE, then browser confirm) calls Edge Function `account-delete` which deletes the uid's rows and the Firebase Auth user, clears local storage and signs out.
- Edge Function `account-delete` (ACTIVE) reuses `FIREBASE_SERVICE_ACCOUNT` + runtime `SUPABASE_SERVICE_ROLE_KEY`.
- Matches what `data-requests.html` promises (access, correction, erasure, consent withdrawal).

---

## Phase B — Launch & polish

### Step 9. Vercel deploy — repo ready; final click needs a write-scoped Vercel token
- **Done in repo**: `vercel.json` (build `npm run build`, install `npm ci --omit=dev`, output `dist`, security headers, asset cache), `.vercel` ignored, `siteUrl` in `site-config.js` is now host-aware (GitHub Pages `/zefox/` vs Vercel root, fallback = Pages URL), clean-install build verified (zero prod deps, 65 files, ~10 MB), `docs/DEPLOY-VERCEL.md` guide with post-deploy Firebase authorized domains + Supabase redirect URLs + email `continueUrl` steps.
- **Blocked**: the connected Vercel token is read-only (`get_authenticated_user` / `list_projects` work; `create_project` → "Access denied"). Deploy via Vercel dashboard Import (`P4rnt/zefox`) or `vercel --prod` with a write token.

### Step 10. Feedback moderation — DONE
- `admin.html` (sidebar → "Moderation", visible to admins only): pending/approved/all tabs with counts, each item shows name, role, text, 5-star rating, timestamp; **Approve / Unpublish / Delete** with inline toast.
- DB: `zefox_admins` (user_id = Firebase uid, label) + admin-only RLS on `zefox_feedback` (read all, update, delete for admins; everyone still reads only `approved = true`, inserts forced `approved = false`). Owner uid seeded.
- Docs: `docs/firebase/setup.md` updated (add/remove admin SQL + how the UI works).

### Step 11. Figma sync — export + check done; Figma push blocked by token scope
- `scripts/figma-sync.mjs` (also runs inside `npm run build`, and `npm run figma:sync` / `npm run figma:check`):
  reads `tokens.css` → writes **`dist/design/figma-tokens.json`** (Tokens Studio / Figma Variables format, 55 tokens in 8 groups: color, font, font-size, radius, border, shadow, spacing, layout), **`dist/design/screens-manifest.json`** (152 frames, `NN. Module / Screen` names) and **`dist/design/naming-map.json`** (CSS custom property → Figma variable path, e.g. `--paper-deep → color/paper/deep`).
- `figma:check` fails the build if a token in `tokens.css` is missing from the export or the export has a stale token (names stay in sync).
- **Blocked**: the connected Figma credential is a read-only PAT (`figd_…`) — team/library endpoints return permission errors and no file key exists in the repo, so the plugin/MCP cannot write into a Figma file. To finish: in Figma (Starter plan) open the design file → **Variables → Import** `dist/design/figma-tokens.json` (or run the free Tokens Studio plugin → Import → same file), then name frames from `screens-manifest.json`.
- Doc: `docs/FIGMA-SYNC.md`.

### Step 12. Guardian verification (DPDP hard requirement) — DONE (email link + one-time code)
- Tables: `zefox_guardians` (token_hash, otp_hash, status pending/approved/declined/revoked/expired, expires 7d, code 15m, attempts), `zefox_guardian_events` (audit trail); `zefox_profiles.consent_status = 'guardian_verified'`; `zefox_consents` evidence row.
- Edge Function `guardian-consent` (ACTIVE): `request` / `inspect` / `confirm` / `decline` / `issue_otp` / `revoke`; source mirrored in `supabase/functions/guardian-consent/index.ts`.
- Pages: `parental-consent.html` (child sends/reshows the request) and `guardian-consent.html?t=<token>` (guardian reads, ticks the statement, enters the 6-digit code, confirms or declines; clear expired/used/declined states).
- App hold: under-18 accounts with `consent_status != 'guardian_verified'` see a "consent on hold" card instead of the app on every signed-in page; login/verify and onboarding route them to `parental-consent.html`.
- Email: uses `RESEND_API_KEY` when configured; without it the flow still works — the link + code are shown once for the child to share (no plaintext stored).
- Doc: `docs/GUARDIAN-VERIFICATION.md`. **Still open:** lawyer review of legal text; DigiLocker/virtual-token is not integrated (needs DigiLocker requester onboarding) — email link + OTP is the verifiable route.

### Step 13. Hardening — DONE ✅
- **Rate limits / abuse checks:** `zefox_rate_events` + `rateLimit()` in the `guardian-consent` Edge Function (guardian request 5/hour/IP-hash, OTP resend 10/hour, HTTP 429 `rate-limited`; live v2 deployed 2026-12-16). Feedback table guarded in Postgres by trigger `zefox_feedback_throttle_trg` (length 10–1200, duplicate text 24h → `duplicate_review`, ≥6 reviews/5min → `rate_limited`). Note: signup itself is Firebase Auth (Google-hosted, has its own IP throttling) — there is no custom signup endpoint to rate-limit; the app-side equivalent (`guardian-consent`) is covered.
- **Error monitoring:** `public/assets/js/monitor.js` on all 62 pages → `zefox_client_errors` (anon insert-only; `window.onerror`, `unhandledrejection`, failed assets; no cookies/user id; localhost skipped).
- **Audit script:** `scripts/hardening-audit.mjs` (`npm run audit` / `npm run audit:write`) — 16 structural checks, writes `zefox_audits` (public read, admin-only insert). Score 100/100 after this step.
- **Backups check:** documented honestly in `docs/HARDENING.md` — Supabase free = daily backups, 7-day retention, no PITR; manual `pg_dump` via `DB_URL`; per-user JSON export already in `account.html`.
- **Accessibility pass:** skip link + `<main id="main">` landmark on every page (internal shell + app pages previously lacked them), explicit focus rings on nav/chips/preview dots, 40–44px coarse-pointer hit targets, 26px hit area for the 8px preview dots, global `prefers-reduced-motion`, `scroll-margin-top` for anchored headings, `.sr-only` helper, `.table-scroll` wrappers for spec tables.
- **Lighthouse / mobile pass:** zero horizontal overflow at 390×844 on template (was 82px) and app (was 119px) plus database/docs/gallery; `font-display: swap` + preload already in place; no third-party scripts; no first-party bundle > 120KB. Full details + "how to run Lighthouse yourself" in `docs/HARDENING.md`.
- **Open:** real screen-reader pass (NVDA/VoiceOver) and a live PageSpeed run from a browser — both need a device/network this environment does not have; the repo-side checks are green.

### Step 14. PWA install ("download the app") — DONE ✅
- `manifest.json` (standalone, icons 192/512 + maskable, shortcuts, `start_url: ./today.html?source=pwa`), `sw.js` (precache app shell, network-first HTML, stale-while-revalidate assets, never caches auth/API), `offline.html`.
- `assets/js/pwa.js` on every page: registers the SW, captures `beforeinstallprompt`, `[data-pwa-install]` buttons, iOS "Share → Add to Home Screen" sheet, offline pill, hides buttons when standalone.
- Icons: `assets/img/pwa-192.png`, `pwa-512.png`, `pwa-maskable-512.png`, `apple-touch-icon.png`; head meta (manifest link, apple-touch-icon, iOS meta, theme-color) in both shells.
- `download.html` rebuilt as the install page: **Install app** CTA, Android / iOS / desktop steps, offline note, app link + **Copy link**, PWA file self-check links. Top bar gets a **Download app** button (desktop).
- Audit: 6 new PWA checks in `scripts/hardening-audit.mjs` → 22/22 (100/100). Full notes: `docs/PWA-INSTALL.md`.
- **Not done:** Play Store listing (needs a Play Console account + upload key), push notifications.

### Step 23. Android app + two separate designs — DONE ✅
- **Two designs, one codebase:** the browser website keeps `public.css` (editorial paper + pastel collage); the Android app has its own design in `public/assets/css/android.css` — 56px top app bar, fixed bottom navigation (Today · Quest · Study · Community · Share · Menu), bottom-sheet “All pages” menu replacing the sidebar, flat Material-style cards, 48dp pill buttons, safe-area aware. `public/assets/js/design.js` (in `<head>`) picks the design before first paint: native WebView → android, `?design=android|browser` → that design (stored), installed Android PWA → android, otherwise browser. A small Browser | Android switcher appears bottom-right with `?design=` or inside the app.
- **Fixed Android icon ratio (1:1):** `scripts/android-assets.mjs` renders `logo-mark.svg` at every exact size — mipmap launcher 48/72/96/144/192, round launcher, adaptive foreground 108/162/216/324/432 (108dp plate, 66dp safe circle, fox 52dp), maskable 192/512 (80% safe zone), 1024 master, 11 splash canvases — and `--check` verifies all 31 PNG header sizes (also run in CI). `window.LIFEOS_ICON_RATIO` + `window.icon('app', size)` document and expose the contract in `icons.js`. Showcase + explanation on the landing `#android` section and `download.html#android`.
- **Android APK:** Capacitor 7.4.3 project at `android/` (appId `io.zefox.lifeos`, AGP 8.7.2, Gradle 8.11.1, compileSdk/targetSdk 35, minSdk 23, Java 21), customised native project (package, app name, version 2.3.0 / code 23, butter-paper theme, adaptive icon, splash, `ACCESS_NETWORK_STATE`; no `server.appStartPath` — see the fix note below). `.github/workflows/pages.yml` builds `npm ci → build → gallery → android:check → cap sync android → ./gradlew assembleDebug`, copies the APK + SHA-256 into `dist/downloads/`, uploads it as a workflow artifact and publishes `dist/` to gh-pages — website and APK ship from the same commit.
- **Browser download:** top-bar **Android app ↓** pill (≥1400px), hamburger **Download Android app** (<1000px), landing hero button + pill, landing `#android` section, `download.html#android` (APK card with live/building HEAD check, install steps, icon ratio row, APK + SHA-256 links), app sidebar **Get the Android app**, footer **Android APK download**, FAQ entries.
- **All features in the app:** the APK bundles the same `dist/` — Today, Timetable, Tasks, Study timer, Habits, Attendance, Budget, Insights, Second Brain Quest (17 modules), Study Communities, Share, offline shell.
- **Tests:** `npm run e2e:android` (`scripts/e2e-android-design-smoke.mjs`) 26/26; build 82 pages; audit 100/100; existing quest/community suites unchanged (23/23, 18/18, 111/111, 56/56). Docs: `docs/STEP23-ANDROID.md`; screenshots: `docs/screenshots/step23/`.
- **Fix (post-ship, 2026-12-17):** the first APK opened on “Web page not available — `https://localhostindex.html/`” because `server.appStartPath: "index.html"` was concatenated without a slash by Capacitor 7. Removed `server.appStartPath` from `capacitor.config.json` (the WebView serves `index.html` at `/`), re-synced the Android assets, and added a config guard in `scripts/android-assets.mjs --check` + 5 checks in `e2e:android` (31/31). Also: `site-config.js` and `community.js` now use the public site URL for shared/auth links when running at `localhost` / inside the app, so links shared from the Android app point at `https://p4rnt.github.io/zefox/` instead of `https://localhost/`.

### Step 24. Site map — website page + XML from one registry — DONE ✅
- **`sitemap.html`** (public design, footer linked on every page): 82 pages in 9 sections — Start here, Community & sharing, Planner app, Second Brain Quest, Modules · 21 (auto from `modules.json`, line icons + screen counts), Account & setup, Design & docs, Legal & trust, System pages. Sticky filter ("quest" → 10 of 82), section chips, empty state + Clear filter, `?q=` deep link, stats (82 / 9 / 21 / 152). Private `admin.html` is never listed.
- **One registry:** `src/data/sitemap.json` + `buildSitemapData()/buildSitemapPage()/buildSitemapXml()` in `src/pages/public-sitemap.mjs` generate both the HTML page and **`sitemap.xml` (76 URLs, priority + changefreq)**; `robots.txt` now disallows `/admin.html` + `/auth-done.html` and points at the sitemap. Styles `public/assets/css/sitemap.css` (browser cards / Android flat list), script `public/assets/js/sitemap.js`; SW cache `zefox-pwa-v8`.
- **Tests:** `npm run e2e:android` 45/45 (13 new: every page mapped 82/83, links resolve, no dupes, xml/robots, footer link on all 83 pages, filter + empty state + clear, no overflow, Android one-column). Build 83 pages, audit 100/100 (22/22), `android:check` OK, quest/community suites unchanged. Doc `docs/STEP24-SITEMAP.md`; shots `docs/screenshots/step24/`.

### Step 15. Try-first demo, honest pricing & one-goal onboarding — DONE ✅ (draft for review)
- **Sample app before signup:** `demo.html` — sample timetable (weekday-aware), visual-only focus timer, tickable habits and sample tasks. Persistent yellow banner: **“Sample data — ye aapka personal account nahi hai.”** Sample ticks/habits saved in `localStorage` (`zefox_demo_v1`) on your device only; CTA to `signup.html?from=demo`, habits migrate at onboarding (up to 5).
- **Homepage one promise:** “Apni classes, attendance aur study time — ek jagah.” Two CTAs — **Try demo — no account** + **Create free account**. No “152 screens” headline; honest floats (no fake reviews/streaks/numbers), Before/After + bento marked *Planned* for AI, “Beta testers wanted” empty state (`zefox_feedback` has 0 rows — we show no invented testimonials), FAQ offline/hosting wording rewritten.
- **Signup minimal:** name, email, password, DOB (used only for the age check — explained next to the field), terms/privacy checkboxes. No college, semester, contacts, location, notifications, payment. Social row is a disabled **Coming soon** chip.
- **Under-18:** existing guardian-consent route (`parental-consent.html`, Edge Function `guardian-consent`, email link + OTP, `docs/GUARDIAN-VERIFICATION.md`); onboarding success CTA points minors at parent consent first. Still flagged for a lawyer's review (`minors.html`, `children-privacy.html`).
- **After signup — one goal:** `onboarding.html` (rewritten): “Aap Zefox kis kaam ke liye use karna chahte ho?” → Timetable & attendance / Study timer / Habits / Tasks / Explore. Only that mini-setup is shown (first subject + day/time, or subject + 25/45/custom, or habit suggestion/custom, or task name + due). Every step has **Skip for now**. Success: “Ho gaya — tumhara pehla … save ho gaya.” + exactly **one** next action. Writes via Firebase ID token to `zefox_subjects`, `zefox_timetable_blocks`, `zefox_settings`, `zefox_habits`/`zefox_habit_logs`, `zefox_tasks`, `zefox_profiles.onboarding_completed_at`.
- **Old onboarding kept** as `onboarding-classic.html` (sidebar “Quick start” / “Edit setup”).
- **Skipped setup → helpful Today:** `.today-empty` card with one-tap buttons (class / timer / habit / task), no “100% setup” pressure.
- **Feedback & metrics:** sidebar “Beta feedback” sheet → `zefox_beta_feedback` (kind: problem / idea / review / waitlist; RLS: insert only as `new`, admin read). Funnel events in `zefox_funnel`: `demo_view`, `onboarding_view`, `signup_created` (anonymous, no PII; admin read). Plus waitlist intent from `pricing.html` → `signup.html?plus=1` → waitlist row at signup.
- **Pricing page:** Free tier detailed (Today, 1 active semester timetable, attendance %, unlimited basic sessions, 5 active habits, unlimited basic tasks, basic notes, planner, manual money, offline install, export/delete, AI ~10 read-only queries/month, ~2 devices — marked *planned/limits subject to change* where not yet enforced in code); **Plus — TBA, waitlist open** (₹79–129/mo, ₹599–899/yr as a testing range only); College — custom, no default access to personal notes/habits/finance/wellness. Trust rules listed. Phase plan: free beta → paid demand test → limited Plus.
- **Not done / open:** enforcement of Free limits in code is not built yet (the pricing page states this plainly); metrics dashboard is SQL/CSV in Supabase, no admin chart yet; AI assistant remains not implemented and is labelled *Planned*.


### Step 16. Admin panel — real data, full control, hardened gate — DONE ✅ (v1)

- **Step 16b (post-ship hardening):** public `admin.html` reduced to a neutral shell (no admin markup/tab names/"Admin" text in `dist/`); panel markup moved to admin-only RLS table `zefox_admin_ui` (gzipped, select only for uids in `zefox_admins`), fetched with the Firebase ID token after sign-in; `robots.txt` disallows `/admin.html`; sidebar label filled only for admins.
- **Step 17 — email-bound admin + TOTP 2FA:** admin identity is now bound to one email (`zefox_admins.email_hash = sha256(lower(email))`, unique partial index; Firebase token must carry `email_verified: true` with the same email; uid-only rows no longer pass). Pending rows `user_id='email:<hash>'` are claimed on first verified sign-in (`admin.claim` audit). Single admin for now: `xevronixtechnologiesprivatelim@gmail.com` → “Owner — Xevronix Technologies” (owner). `admin-api` v4 adds `mfa.status|setup|enable|verify` (self-built RFC 6238 TOTP, 160-bit base32 secret, 8 one-time backup codes stored as SHA-256, replay blocked via `last_step`, 8 failures/15 min lockout) and requires an 8-hour HMAC 2FA session token (`body.mfa`) for every non-MFA action. New table `zefox_admin_mfa` (RLS on, zero anon/authenticated grants). `admin.js` runs a 2FA gate (first-time setup view → 6-digit verify / backup code) before fetching the panel markup.
Plan + threat model: `docs/ADMIN-PANEL.md`. Build:
- **DB:** `zefox_admin_log` (append-only audit; admins SELECT only), `zefox_admin_config` (announcement / maintenance / feature_flags / beta_cap), `zefox_user_flags` (suspension; user can read own row only), `zefox_admins.role` (owner | support) + `last_seen_at`, `zefox_client_errors.status`. Revoked all anon/authenticated writes on `zefox_admins` — bank-grade: `has_table_privilege('authenticated', zefox_admins, 'INSERT') = false`.
- **Views:** `admin_users`, `admin_overview`, `admin_activity_daily`, `admin_funnel_daily`, `admin_funnel_totals`, `admin_errors`, `admin_beta_feedback`, `admin_guardians` (email masked, no phone), `admin_audit_log`, `admin_user_settings`, `admin_study_daily`. **Zero grants** to `anon`/`authenticated` except public `admin_public_config`. Views expose counts + metadata only — never free-form user content.
- **Edge Function `admin-api`** (v4 deployed, `verify_jwt: false`): verifies the Firebase ID token, checks `zefox_admins`, role check (support = read + triage), rate limit 120/5min, audit log on every action. Actions: `overview · users · user · feedback · beta · funnel · errors · guardians · audit · config · feedback.set · feedback.delete · beta.set · errors.set · user.suspend · user.unsuspend · user.revoke_guardians · user.send_reset · user.sign_out_all · user.delete · config.set · audit.record`.
- **`admin.html` rewritten** (`src/pages/public-app.mjs` `buildAdmin` + new `public/assets/js/admin.js`, loaded only on admin): tabs Overview / Users / Feedback / Beta / Funnel / Errors / Guardians / Config / Audit log; stat cards from real data; activity bar chart; funnel bars; user drawer (consents, masked guardian requests, settings, 14-day study minutes, counts) with owner actions + typed confirm for delete; support role sees destructive buttons disabled.
- **Suspend enforcement:** suspended user sees a "Account paused" screen in the app (`checkSuspended` in `app-lite.js`).
- **Announcement / maintenance banner:** public pages (`public.js`) + app pages (`app-lite.js`) read `admin_public_config`, dismissible per session. Maintenance is banner-only (no lockout).
- Old `initAdmin()` removed from `app-lite.js` (single source of truth = `admin.js`). Sidebar label now "Admin".
- **Tested (headless 390×844):** owner overview (10 stat cards, chart bars, funnel), users list → drawer (masked email shown, no phone), suspend requires reason → gate call, feedback approve → gate call, config prefill, support role destructive buttons disabled, non-admin → "Not authorised" + sidebar link hidden, public banner show + dismiss, suspended account screen.
- **Not in v1 (documented):** 2FA/TOTP for owners (needs Firebase MFA console setup), admin invite flow (SQL only on purpose), CSV aggregate export, admin charts beyond the 30-day activity/funnel.

### Step 19. Second Brain Quest — DONE ✅ (v1)

Cloned the Second Brain Quest demo (Syncoria) into the Zefox app as a native, DPDP-safe layer on top of the existing planner — same paper/ink/butter design language, ₹ + `hi-IN`, Hinglish microcopy, no third-party branding.

- **Pages (new, signed-in app shell + PWA):** `quest.html` (Quest home), `quests.html` (day timeline + Open quests by energy), `focus.html` (25:00 focus ring, 1 XP/min, distraction parking lot, weekly focus bars), `progress.html` (KPI tiles, XP 14-day, quests finished, done by energy, mood mix, 12 badges). `today.html` gets a mini quest strip; `habits.html` gets the 14-day grid, weekly results, energy & mood 14-day line, and a month heat grid.
- **Code:** `public/assets/js/quest-core.js` (UMD pure logic: `levelInfo`, `xpForEnergy`, `coinsFor`, `missionsFor`, `streakFromDays`, `lastNDays`, `weekStartISO`, `habitsWeek`, `badgesFor`, `dueLabel`, `fmtMinutes`, `monthLabel`), `public/assets/js/quest.js` (~64 KB IIFE, Supabase REST with the Firebase ID token), `src/pages/public-quest.mjs` (4 page shells), `public/assets/css/quest.css` (all `q-*` components, kept out of `public.css` so the 120 KB audit cap stays green), `scripts/test-quest-core.mjs` (23 assertions incl. `levelInfo(2255)` → level 7, 155/700).
- **DB (live, owner-RLS on every table + grants to anon/authenticated):** `zefox_quests`, `zefox_checkins` (unique `user_id,checkin_date`), `zefox_braindump`, `zefox_focus_sessions`, `zefox_focus_distractions`, `zefox_wins`, `zefox_reminders`, `zefox_vision` (one row per user), `zefox_xp_events` (unique `user_id,reason,ref_id`, no coins column — coins are derived `round(totalXp/10)`). `zefox_cleanup_user_rows()` + trigger on `zefox_profiles` delete keeps children tables tidy. `admin_overview` extended with `quests_done`, `quests_open`, `focus_minutes`, `wins_total`, `checkins_total`; the separate `admin_quest_overview` view was dropped.
- **XP rules (as coded):** quest 10/20/40 by energy · habit tick +5 (`ref_id = habitId:date`) · check-in +10 (`ref_id = date`) · focus +minutes (`ref_id = started_at ISO`) · first win of the day +5 · all 5 daily missions complete +50 (`reason=missions`, `ref_id = date`) · Emergency reset 0 XP. Streak = consecutive days with ≥1 XP event (today or yesterday counts). Level n spans `100*n` XP (2255 XP = L7, 155 into a 700 span). 12 client-side badges.
- **Data rights & admin:** account export in `app-lite.js` (`TABLES`) now covers all 9 quest tables + `zefox_xp_events`; account delete clears them and the local demo key; admin `user.delete` table list in `supabase/functions/admin-api/index.ts` extended the same way (deployed as `admin-api` v11). `admin.js` overview adds 2 stat cards (quests done/open + focus minutes; wins + check-ins).
- **Copy:** privacy policy lists the Quest data categories (and fixes a stray "discl" typo), terms add a "Free beta & XP" note (XP/coins/badges are motivational only, no monetary value, reset allowed), children's privacy adds a no-pressure-mechanics bullet (no public leaderboards/profiles/shared streaks/real-money rewards), data requests mentions self-serve export/delete of quest records, features/pricing/about/FAQ and landing hero/bento/numbers/how-it-works now describe the Quest (`UPD`/`EFF` already 16 December 2026). Demo page (`demo.html` + `demo.js`) gained an interactive sample Quest block (top-3 sample quests + XP + Wins jar, localStorage `zefox_demo_v1` only) — nothing leaves the browser.
- **Not done / open (documented):** demo page is still the general sample space (no hash-routed full Quest demo clone); no push/reminder notifications for bills; streak is XP-based, not per-habit; Plus limits not enforced in code.


### Step 20. Second Brain Quest 2.0 — gap fill + colour system (DONE ✅)

Filled every missing demo module from the 25-screen Second Brain Quest demo, applied the 60/30/10 three-colour layout rule with a unique colour per navigation icon, and documented each new feature on the public site. Full plan + gap matrix: `docs/QUEST-FEATURES-PLAN.md`.

- **New pages (11):** `calendar.html` (month/week/day/year views over quests + reminders + timetable), `goals.html` (goal cards with progress ring, steps, deadline countdown, Reached list, "send a step to Quests"), `vision.html` (word of the year + board tiles: words / picture / photo / goal / sticker), `meals.html` (4 slots × 7 days week plan, meals library, grocery list by 6 aisles, "add this week's ingredients"), `routines.html` (morning/afternoon/evening/night routines, weekday chips, step logs, +3 XP per step), `journal.html` (daily page: mood/energy, three good things, win, good/drain prompts, free writing or handwriting link, stickers, past pages search, +10 XP), `cleaning.html` (zones, `name | every N days` tasks, due/late badges, 15-minute reset timer with the top 5 overdue), `selfcare.html` (water glasses + 7-day strip, movement log, care checklist, optional cycle tracker with a clear "not medical advice" note), `toolkit.html` (Emergency Reset, "task too big" breakdown, copy-ready message scripts, 8-slice spin wheel, 4-column dopamine menu, reward shop, Wins jar), `reminders.html` (coming up / overdue / open KPIs, money going out over 4 weeks, repeating reminder form), `customize.html` (8 theme presets, corner style, 4 title fonts, 6 background patterns, banner icon, greeting, 18 section toggles, language choice, sound toggle, name, JSON backup download/copy + restore preview modal).
- **Budget extended:** money-in entries (`zefox_budget_income`), bills-due KPI, money calendar with per-day totals, category donut, last 6 months chart.
- **Colour system:** `tokens.css` gains the 60/15/15/10 role tokens (`--ratio-*`, `--c-base/secondary/tertiary/accent`) and the per-icon palette `--ic-1…8`; `quest2.css` maps 8 theme presets onto those roles and applies the split to cards, stat blocks, nav and charts. Sidebar is grouped (Today / Plan / Life / Focus & admin) and every nav item carries its own coloured icon tile.
- **App shell:** header chips (streak · coins · level · reminders due), XP toast + optional WebAudio blip, section toggles that hide disabled home blocks and sidebar links, theme applied on every signed-in page from `zefox_theme_settings` (local cache first, then cloud).
- **Code:** `public/assets/js/quest2.js` (shared helpers + theme/settings/backup), `public/assets/js/quest-modules.js` (all 12 page modules, no-ops when a page's root is missing), `src/pages/public-quest2.mjs` (11 page shells) + `budgetExtrasHTML()` in `public-app.mjs`, `public/assets/css/quest2.css`.
- **DB (live):** 23 new owner-RLS tables — `zefox_toolkit_boosts`, `zefox_toolkit_rewards`, `zefox_journal`, `zefox_meals`, `zefox_meal_plan`, `zefox_groceries`, `zefox_cleaning_zones`, `zefox_cleaning_tasks`, `zefox_routines`, `zefox_routine_steps`, `zefox_routine_logs`, `zefox_goals`, `zefox_goal_steps`, `zefox_selfcare_water`, `zefox_selfcare_movement`, `zefox_selfcare_care`, `zefox_selfcare_care_logs`, `zefox_cycle`, `zefox_cycle_settings`, `zefox_vision_tiles`, `zefox_budget_income`, `zefox_theme_settings`, `zefox_home_banner`. Migrations `quest_missing_modules_schema` + `quest_missing_modules_rls_grants_cleanup`; `zefox_cleanup_user_rows()` extended; account export (`app-lite.js` `TABLES`), admin delete list and backup list all cover the 23.
- **XP additions (idempotent, motivational only):** journal +10/day · routine step +3/day · goal step +5 · goal reached +20 · cleaning task +5 · week fully planned +15 · water goal +5 · movement ≥30 min +10 · 15-min reset +10 · reminder done +2.
- **Tests:** `test:quest` 23/23; `e2e:quest` now 111/111 (all 11 new pages + interactions per module); hardening audit 100/100 (22/22); `shoot-quest2.mjs` renders 17 screenshots into `docs/screenshots/step20/`.
- **Public site:** `features.html` lists all 17 Quest modules with one-line copy; `pricing.html` free list mentions the full module set + themes/backup; `faq.html` adds Toolkit, journal privacy, theme sync and "why ₹ only"; `privacy.html` enumerates the new data categories; `children-privacy.html` adds no-paid-upsell + no-sharing of journal/self-care/cycle records; landing hero + bento updated.
- **Deliberately not cloned:** "Get it −55 %" paid upsell banner (Zefox is free beta), real multi-currency (₹ only by design), and real translated UI (language choice is stored; copy says so).

### Step 21. Brand logo — calm fox mark (DONE ✅)

Replaced the placeholder "OS" letter tile with a proper brand mark in the same paper / butter / ink system.

- **Mark:** a calm fox (closed eyes, coral inner ears, ink outline) inside the butter rounded tile — 64×64 SVG (`public/assets/img/logo-mark.svg`), lockup `logo-lockup.svg` ("Personal Life OS / by Zefox"). It reads cleanly down to 16 px and on ink backgrounds.
- **Where it now lives:** public topbar + footer (`scripts/lib/html.mjs`), legacy design pages (`public/assets/js/site.js`), signed-in app sidebar brand row (`.app-side-brand`, `src/pages/public-app.mjs`), every page head (`favicon.svg` generated from the mark at build time, `apple-touch-icon.png`, `manifest.json` icons), service-worker precache (`zefox-pwa-v5`).
- **PNG icons regenerated** from the SVG: `pwa-192.png`, `pwa-512.png` (transparent corners), `pwa-maskable-512.png` (full-bleed butter, fox in the 80 % safe zone), `apple-touch-icon.png` (180 px, full-bleed butter).
- **Docs:** `docs/brand/README.md` (files, usage, do/don't), brand sheet `docs/brand/logo-sheet.png`, in-context shots `logo-in-nav.png`, `logo-in-app.png`, close-up `logo-nav-closeup.png`; README header shows the lockup; `docs/PWA-INSTALL.md` copy updated.
- **Kept untouched:** `screens` gallery renders, the audit score (100/100), and the 60/30/10 role tokens — the logo only uses existing tokens (`butter`, `coral`, `paper`, `ink`).

### Step 22. Study Communities + Share — local-first (DONE ✅)

Added two public pages that run entirely in the browser (no Supabase, no Firebase): `community.html`
(user-created study communities, add friends, join with an invite code, leaderboard ranked by study
hours, study-status feed) and `share.html` (WhatsApp share of the app link with a small animated video,
community invite helper).

- **Communities:** any visitor sets a local display name → creates a community (name, icon, optional
  group goal) → owner adds friends one by one or up to 10 at once → members join with a 6-character
  invite code (`community.html?join=CODE` pre-fills it). Owner-only remove/delete; members can leave;
  30 members / 20 owned communities caps.
- **Leaderboard:** ranked by the minutes members log to that community — This week (Mon start) / This
  month / All time tabs, ties share a rank (1,1,3), top 3 medals, relative bars, "you" row highlighted.
  "Import today's timer minutes" pulls from the Study timer's local log (`zefox_study_log_v1`, written by
  `app-lite.js saveSession`), idempotent per session id.
- **Study status:** per-community feed — text (≤140), minutes, subject, mood; own posts deletable; any
  post copyable as share text or sendable on WhatsApp.
- **Share system:** app link + message via `wa.me` (app, community invite, status, rank), copy-to-clipboard
  fallback, Web Share API v2 with the video file on phones. The 7 s / 640×360 / ~75 KB H.264 MP4
  (`public/assets/media/share-video.mp4`, silent, on-screen text) is precached by the service worker;
  the page states honestly that `wa.me` links cannot attach files and gives the download path.
- **Local-first runtime:** localStorage (`zefox_community_v1`) + a tiny local API in `scripts/dev.mjs`
  (`GET/PUT/POST /api/community/state`, `.local/community-state.json`, git-ignored, last-writer-wins by
  `rev`) so two browser profiles share one board on the local preview server. Works with the network cut.
- **Code:** `public/assets/js/community-core.js` (pure UMD logic), `public/assets/js/community.js` (UI),
  `public/assets/css/community.css`, `src/pages/public-community.mjs` (both shells), `scripts/dev.mjs`
  API, `public/sw.js` cache `zefox-pwa-v6`, sidebar foot links in `public-app.mjs`, public nav/footer
  links in `scripts/lib/html.mjs`.
- **Copy / legal:** FAQ entries (Study Communities, sharing), privacy adds a local-first community data
  bullet, terms add community conduct, children’s privacy clarifies a community is a self-chosen group
  (≤30) and never a public ranking.
- **Tests:** `test:community` 18/18; `e2e:community` 56/56 (real dev server + Chromium, three browser
  profiles, external requests blocked, offline mid-session, mobile 390 px no overflow); hardening audit
  still 100/100 (22/22, 82 pages); `test:quest` 23/23 and `e2e:quest` 111/111 unchanged.
  Plan + data model: `docs/STEP22-COMMUNITY-SHARE.md`; screenshots + storyboard in `docs/screenshots/step22/`.
- **Deliberately not done:** no cloud sync for communities (local-only by request), no auth-linked
  identity on the community page, no edit for statuses/community name, silent video (no voice track).

---

---

## Rules that stay true throughout
- Never put service keys in the frontend (`site-config.js` = public config only).
- RLS on every table: `user_id text` (Firebase UID), `auth.jwt()->>'sub'`, `to authenticated`.
- Public copy: "modules", never "21 modules"; no ads/tracking; Data Fiduciary: Zefox.
- Legal text stays plain-language and flagged as draft for lawyer review.
