# Deploy to Vercel

The site is a static build: `npm run build` → `dist/` (65 files, ~10 MB, zero runtime dependencies).
`vercel.json` at the repo root already sets everything Vercel needs:

| Setting | Value |
| --- | --- |
| Install command | `npm ci --omit=dev --no-audit --no-fund` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Framework | none (static) |

## Option A — Dashboard (2 clicks, recommended)

1. Go to <https://vercel.com/new> and connect GitHub if asked.
2. Import the repository **`P4rnt/zefox`**.
3. Leave the defaults — Vercel reads `vercel.json` (build `npm run build`, output `dist`). Click **Deploy**.
4. After ~1 minute the site is live at `https://zefox-<something>.vercel.app`.
   (Project → Settings → Domains lets you add a custom domain later.)

## Option B — CLI

```bash
npm i -g vercel        # once
vercel login
vercel --prod          # first run asks to link the folder; accept the defaults
```

## After the first deploy — one-time allowlists

The app stays functional without these until a user actually gets an auth email; add them before real signups.

1. **Firebase → Authentication → Settings → Authorized domains**
   Add your Vercel domain, e.g. `zefox-xxxx.vercel.app`. (GitHub Pages `p4rnt.github.io` is already there.)
   Console: <https://console.firebase.google.com/project/zefox-1e193/authentication/settings>
2. **Supabase → Authentication → URL Configuration → Redirect URLs**
   Add `https://<your-vercel-domain>/auth-done.html` and `https://<your-vercel-domain>/**`.
3. **Auth email `continueUrl`s**
   Email templates are edited in the Firebase console (the Supabase-side template API is rejected by the provider). In each action template make sure the `continueUrl` uses the new domain — `<a href="{{linkWithContinueUrl}}">` style, or the static `https://<domain>/auth-done.html`.
4. `site-config.js` needs **no edit**: `siteUrl` is computed from `location` — `https://<host>/zefox/` on `github.io` and `https://<host>/` everywhere else. The fallback (SSR/no-`location`) value is the GitHub Pages URL.
5. **Edge Functions** are already CORS-open (`Access-Control-Allow-Origin: *`), so Vercel → Supabase calls work as-is.

## Keeping both deployments in sync

Both `main` on GitHub Pages and the Vercel project build from the same commit; every push to `main` re-deploys both. Nothing is Vercel-specific in `dist/`.

## Health check

After deploy open:

- `https://<domain>/` — landing
- `https://<domain>/login.html` — sign in (and `https://<domain>/today.html` → redirects to login when signed out)
- `https://<domain>/account.html` — data export / delete

## Rollback

Project → **Deployments** → pick the previous deployment → **… → Promote to Production**. Nothing in the database is touched.
