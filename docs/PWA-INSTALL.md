# PWA install (Step 14) + Android APK (Step 23)

> **Update (Step 23):** there **is** an Android APK now — a real Capacitor build published by CI at
> `downloads/personal-life-os-android.apk` and linked from `download.html#android`, the landing page, the
> top bar and the app sidebar. See `docs/STEP23-ANDROID.md`. The PWA install below still works for
> iPhone, iPad, desktop and for Android users who prefer the browser install.

Personal Life OS is also a **Progressive Web App**: the site ships a web app manifest, a service worker
and install UI so the phone browser can put the app on the home screen with its own icon.

## What was added

| File | Purpose |
| --- | --- |
| `dist/manifest.json` (built in `scripts/build.mjs`) | `name`, `short_name: Life OS`, `start_url: ./today.html?source=pwa`, `scope: ./`, `display: standalone`, theme/background `#fdf9f0`, 4 icons incl. maskable, 4 app shortcuts (Today, Timer, Habits, Timetable), categories, `lang: en-IN` |
| `public/sw.js` | Service worker — precaches 20 app-shell pages + 24 core assets; navigations network-first → cached page → `offline.html`; static assets stale-while-revalidate; **never caches auth/API** (`supabase.co`, `googleapis.com`, `/rest/v1/`, `/functions/v1/`, `/auth/`) |
| `public/assets/js/pwa.js` | Registers `sw.js`, captures `beforeinstallprompt`, wires every `[data-pwa-install]` button, shows the iOS "Share → Add to Home Screen" sheet, hides buttons when already installed/standalone, offline pill, toast |
| `public/assets/img/pwa-192.png`, `pwa-512.png`, `pwa-maskable-512.png`, `apple-touch-icon.png` | Icons rendered from the calm-fox mark (`logo-mark.svg`; see `docs/brand/README.md`) |
| `dist/offline.html` | Friendly offline fallback with a retry button |
| `download.html` (rebuilt) | Install landing page: big **Install app** button, Android / iOS / desktop steps, "what works offline", app link + **Copy link** button, PWA file links (manifest, sw.js, icon) |
| Head block in `scripts/lib/html.mjs` | `rel="manifest"`, `apple-touch-icon`, PNG favicons 192/512, `theme-color`, iOS `apple-mobile-web-app-*` meta — on **every** generated page |
| Top navbar | **Download app** button (hidden on phones ≤720px where the download page + iOS sheet carry install; hidden once installed) |

## User flow ("phone ma kasha download kru")

1. Phone browser me kholo: **https://p4rnt.github.io/zefox/download.html**
2. **Install app** dabao (ya top bar me **Download app**).
3. Android/Chrome: native "Install Personal Life OS" prompt → **Install**.
   iPhone/Safari: sheet batata hai Share → **Add to Home Screen** → **Add**.
4. Home screen pe **OS** icon aa jayega; app standalone (bina browser bar) kholega.
5. Offline bhi kholega — app shell cached hai; data reconnect pe sync hota hai.

Direct share link: `https://p4rnt.github.io/zefox/` (download page pe "Copy link" button se copy hota hai).

## Service worker strategy (why it is safe)

- **Precache** (install): pages + CSS/JS/fonts/icons. Individual `cache.add()` calls are best-effort so one missing file never breaks install.
- **Navigate**: network-first so fresh HTML always wins online; on failure cached copy, then `offline.html`.
- **Assets**: stale-while-revalidate (instant paint, background refresh).
- **Writes / API**: `req.method !== 'GET'` → untouched; Supabase/Firebase/Edge Function URLs → network-only. Auth, guardian consent and data never come from cache.
- **Cache name `zefox-pwa-v1`** — bump it in `sw.js` whenever the precache list or strategy changes; old `zefox-*` caches are deleted on activate.
- Icons are PNG (not SVG) for the manifest because Android's install prompt requires 192/512 **PNG** + a `maskable` icon; the SVG favicon is still served for browsers.

## Testing (done in this step, headless Playwright at 390×844)

- Service worker registers, activates, scope = site root, 63 cache entries after first load.
- `manifest.json` parses: name, 4 icons, `display: standalone`, `start_url` present.
- Simulated `beforeinstallprompt`: click on the top-bar button calls `prompt()`, accepted choice hides the buttons and shows the "Installed" toast.
- iPhone UA: clicking install opens the sheet with 3 steps (`Share → Add to Home Screen → Add`), screenshot verified.
- Real offline test (local static server stopped + worker controlling the page): cached page opens with full content; an uncached page shows `offline.html` ("No internet, no problem.").
- Zero horizontal overflow on `download.html` at 390px; hardening audit now has **6 PWA checks** → 22/22.

## Not done / limits

- **No Play Store listing** — the APK is a direct download (debug-signed); a Play Store release needs a Play Console account and an upload key. See `docs/STEP23-ANDROID.md`.
- iOS install is manual (Apple does not expose `beforeinstallprompt`); our sheet explains it.
- Push notifications are not implemented (would need a push service + VAPID keys).
- Service worker only registers on HTTPS or localhost (GitHub Pages and Vercel are HTTPS).
- Cache-first HTML is deliberately avoided so a new deploy is picked up on the next online load.

## Docs / roadmap

- `docs/ROADMAP.md` → **Step 14. PWA install** (this step).
- `docs/HARDENING.md` → audit list now 22 checks (16 + 6 PWA).
