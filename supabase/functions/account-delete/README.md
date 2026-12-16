# account-delete (Supabase Edge Function)

Deletes a signed-in user's account: all of their `zefox_*` rows and their Firebase Auth user.

- Deployed slug: `account-delete` (project `gbrmeyndliitmxhhqydj`)
- Auth: `verify_jwt: false`; the function verifies the Firebase ID token itself against Google's `securetoken` JWKS.
- Secrets: `FIREBASE_SERVICE_ACCOUNT` (set); `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` come from the Edge runtime.
- Called from `account.html` → "Delete my account".
- Source of truth: Supabase dashboard → Edge Functions → `account-delete`. Mirrored in `docs/firebase/setup.md`.
