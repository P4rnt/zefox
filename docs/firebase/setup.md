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
