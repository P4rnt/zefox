# Step 23 — Android app + two separate designs

Personal Life OS now ships **two designs from one codebase** and a **real, downloadable Android APK**.

## 1. Two designs, one codebase

| | Browser design | Android design |
|---|---|---|
| Stylesheet | `public/assets/css/public.css` (+ quest / community / screen) | `public/assets/css/android.css` |
| Selected when | default on the web | inside the Capacitor Android app, an installed Android PWA, or `?design=android` |
| Navigation | top navbar with 8 links + hamburger, left 232px app rail for the signed-in shell | 56px top app bar + fixed bottom navigation (Today · Quest · Study · Community · Share · Menu), bottom-sheet "All pages" menu |
| Cards | ink borders + offset "sticker" shadows, paper grid background | flat white cards with soft Material elevation, flat paper background |
| Buttons | rectangular 1.5px-border buttons | 48dp pill CTAs, `:active` scale |
| Icons | 24×24 line glyphs | same 24×24 glyphs **plus** the fixed-ratio Android launcher set |

The switch is done before first paint by `public/assets/js/design.js` (in `<head>` of every page):

1. `window.androidBridge` / `Capacitor.getPlatform() === 'android'` → **android** (native app)
2. `?design=android` or `?design=browser` → that design (stored in `localStorage.zefox_design_v1`)
3. installed PWA on Android (standalone + Android UA) → **android**
4. otherwise → **browser**

When the Android design is active the script appends `assets/css/android.css` and swaps the favicon to
`assets/img/android/android-icon-192.png`; the browser design never loads `android.css`.

A small **Browser | Android** switcher appears bottom-right when `?design=` is in the URL or when the page
runs inside the real app, so both designs can be compared on any page.

## 2. Fixed Android icon ratio

Every Android bitmap is **1:1**, generated from one master (`public/assets/img/logo-mark.svg`) by
`scripts/android-assets.mjs` (Chromium renders the SVG at each exact pixel size — no resampling):

| Asset | Size | Safe area |
|---|---|---|
| `mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher.png` | 48 / 72 / 96 / 144 / 192 | legacy square, 1:1 |
| `…/ic_launcher_round.png` | same | legacy round, 1:1 |
| `…/ic_launcher_foreground.png` (adaptive) | 108 / 162 / 216 / 324 / 432 | 108dp plate, 66dp safe circle, fox 52dp |
| `public/assets/img/android/android-maskable-512.png` | 512 | 80% safe zone |
| `public/assets/img/android/android-mark-1024.png` | 1024 | transparent master |
| `public/assets/img/android/android-icon-192.png` | 192 | web-side launcher preview |
| `res/drawable*/splash.png` | 11 canvases (port + land, mdpi→xxxhdpi) | paper + 1:1 fox plate |

`npm run android:assets` regenerates them; `node scripts/android-assets.mjs --check` verifies every
file's PNG header size (also run by CI). `window.LIFEOS_ICON_RATIO` in `icons.js` documents the contract
and `window.icon('app', 48)` emits the butter fox plate at any square size.

## 3. Android APK

- **Capacitor 7.4.3** (AGP 8.7.2, Gradle 8.11.1, compileSdk/targetSdk 35, minSdk 23, Java 21) — project at `android/`
- `capacitor.config.json`: appId `io.zefox.lifeos`, appName "Personal Life OS", `webDir: dist`, `androidScheme: https`, `backgroundColor #fdf9f0`. **No `server.appStartPath` / `server.url`** — Capacitor 7 appends `appStartPath` to the local URL without a slash (`https://localhost` + `index.html` = `https://localhostindex.html/` → "Web page not available"), and the WebView already serves `index.html` at `/`. `node scripts/android-assets.mjs --check` guards against re-adding it.
- Native project customised: package `io.zefox.lifeos` (`MainActivity.java`), app name, version `2.3.0` (versionCode 23), butter/paper theme + light status bar, adaptive icon (butter background), splash canvases from the fox plate, `ACCESS_NETWORK_STATE` for offline hint
- Chrome-style APK build: `.github/workflows/pages.yml` runs `npm ci → npm run build → npm run gallery → node scripts/android-assets.mjs --check → npx cap sync android → ./gradlew assembleDebug`, copies the APK into `dist/downloads/personal-life-os-android.apk` (+ `.sha256`) and publishes `dist/` to gh-pages — the website and the APK therefore always ship from the same commit
- Served at: `https://p4rnt.github.io/zefox/downloads/personal-life-os-android.apk`
- The browser site's download UI (`androidDownloadCard()` in `scripts/lib/html.mjs`) does a `HEAD` check: the pill says **live · N MB** when the file exists, otherwise **building APK** (first CI run). The `<a download>` link is always present.
- Local build: not possible in the sandbox (no JDK/Android SDK); the APK is compiled on GitHub Actions (`ubuntu-latest`, temurin 21, android-actions/setup-android v3).
- The APK is **debug-signed** (standard Android debug keystore) because it is not distributed via Play Store — the download page says so.

## 4. Browser site download entry points

- Top bar: **Android app ↓** pill (≥1400px), hidden below that; the hamburger menu carries **Download Android app** below 1000px
- Landing hero: **Download Android app** button + `Android app · direct APK · Android 6.0+ · fixed 1:1 icons ↓` pill
- Landing new section `#android`: "A website *and* an Android app" — design differences + download card + icon ratio showcase
- `download.html#android`: APK card, fixed-ratio icon row, 4 install cards (Android APK / iOS / desktop / offline), install files links (APK, SHA-256, manifest, sw, 512 icon)
- Signed-in app sidebar: **Get the Android app**
- Footer Account column: **Android APK download**
- FAQ (landing + faq.html): "Is the Android app different from the website?", "Which devices are supported?"
- Share page message/app link unchanged (site link)

## 5. Android app features = everything shipped so far

The APK bundles `dist/` (the same build): Today, Timetable, Tasks, Study timer, Habits, Attendance, Budget, Insights, Second Brain Quest (17 modules), Study Communities (local-first, invite codes, leaderboard, statuses), Share (WhatsApp + animated video), offline shell. In the Android app the bottom navigation links Today / Quest / Study / Community / Share and the **Menu** bottom sheet lists all pages, account and log out.

## 6. Verification

- `npm run build` → 83 pages (82 + `sitemap.html`, Step 24)
- `node scripts/hardening-audit.mjs` → 100/100 (22/22)
- `node scripts/android-assets.mjs --check` → 31 assets on ratio
- no horizontal overflow on browser design (320→1600px) and Android design (320→1280px) across public, signed-in, community, share, gallery and module pages
- screenshots: `docs/screenshots/step23/` (landing, download, community, share, today in both designs)
