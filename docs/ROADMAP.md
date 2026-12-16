# Personal Life OS — Roadmap (after auth is live)

Status as of 16 Dec 2026: public site + auth (Firebase) + DB layer (Supabase) are live.
This list is what remains. Work top to bottom; each step is shippable on its own.

## Done so far
- Public website (landing, info, legal, modules, gallery, 152 screens, docs)
- Auth: Firebase email/password signup, verify link, login, reset password, session page
- DB: `zefox_profiles`, `zefox_consents`, `zefox_feedback` in Supabase with Firebase-JWT RLS
- Edge Function `firebase-role-claim` (sets role:authenticated on Firebase tokens)
- Under-18 declaration (13–17 self-declaration recorded; under-13 blocked)
- Branded email templates (ready to paste in Firebase console)

---

## Phase A — After login: the real app begins

### Step 1. Onboarding + app gate  ← *next*
- `onboarding.html`: 4 short steps after first login — name, date of birth (age check again), course/class + exam goal, which life areas to start with.
- Saved to `zefox_profiles` (`course`, `exam_goal`, `life_areas`, `onboarding_completed_at`).
- After verification/login: if onboarding is not complete → `onboarding.html`, else → `app.html`.
- `app.html` becomes a **signed-in only** page: no session → redirect to `login.html?next=app.html`.
- `login.html?next=…` returns the user to the page they wanted after login.

### Step 2. App shell + Today page (real data)
- Real signed-in app shell (sidebar, top bar with user name, sign out) at `app.html`.
- **Today** page: today's timetable blocks, habits, study target — read/write from Supabase tables.
- Empty states with "add your first task / block" buttons.

### Step 3. Timetable + Tasks (CRUD)
- Tables: `zefox_timetable_blocks`, `zefox_tasks` (each with `user_id text default auth.jwt()->>'sub'` + owner RLS).
- Weekly timetable grid + today list; add / edit / complete / delete.

### Step 4. Study timer + sessions log
- `zefox_study_sessions` (subject, minutes, started_at, ended_at).
- Pomodoro-style timer on Today + weekly total on a small stats card.

### Step 5. Habits + Attendance
- `zefox_habits`, `zefox_habit_logs`; `zefox_subjects`, `zefox_attendance`.
- Streaks, 7-day grid, attendance %.

### Step 6. Budget (light)
- `zefox_expenses` (amount, category, note, date) + monthly total. Keep it simple.

### Step 7. Dashboard / Insights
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

### Step 11. Figma sync
- Export the design tokens + key screens into the Figma file; keep names in sync with `tokens.css`.

### Step 12. Guardian verification (DPDP hard requirement)
- Real verifiable parental consent for 13–17: guardian email confirmation + DigiLocker / virtual token.
- Replaces the self-declaration as the primary route; declaration stays as a fallback record.
- Legal review with an Indian lawyer (all legal pages are plain-language drafts).

### Step 13. Hardening
- Rate limits / abuse checks on signup + feedback endpoint.
- Backups check, error monitoring, accessibility pass, Lighthouse pass.

---

## Rules that stay true throughout
- Never put service keys in the frontend (`site-config.js` = public config only).
- RLS on every table: `user_id text` (Firebase UID), `auth.jwt()->>'sub'`, `to authenticated`.
- Public copy: "modules", never "21 modules"; no ads/tracking; Data Fiduciary: Zefox.
- Legal text stays plain-language and flagged as draft for lawyer review.
