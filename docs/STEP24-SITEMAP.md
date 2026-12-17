# Step 24 — Site map (website + XML from one registry)

`https://p4rnt.github.io/zefox/sitemap.html` is the human-readable map of the whole website.
It is generated from the same registry as `sitemap.xml`, so a page can never appear in one and be
missing from the other.

## Files

| File | Role |
|---|---|
| `src/data/sitemap.json` | **Single source of truth** — 9 sections with label, kicker, description, tint, robots priority/changefreq, and every page (`href`, `label`, `desc`, optional `noindex`). The `modules` section has `"dynamic": "modules"` and is filled from `src/data/modules.json` (21 pages). `private: ["admin.html"]` lists pages that are deliberately not on the map. |
| `src/pages/public-sitemap.mjs` | `buildSitemapData()` (merges the registry + modules), `buildSitemapPage()` (the `sitemap.html` markup in `publicShell`), `buildSitemapXml()` (the XML). |
| `public/assets/css/sitemap.css` | Page styles, loaded only on `sitemap.html`. Browser design = two-column editorial cards with ink borders + offset shadows; Android design (`html.design-android`) = flat one-column Material list, 64px rows, no shadows. |
| `public/assets/js/sitemap.js` | Draws the 21 module line icons via `window.icon()`, live filter (AND over words, matches label + description + URL + module number, 70ms debounce, updates the count `N of 82`), empty state + Clear filter, `?q=` deep link via `history.replaceState`, Escape clears. |
| `scripts/build.mjs` §8 | Writes `sitemap.html` + `sitemap.xml` from `buildSitemapData()`, and `robots.txt` from the same `SITEURL`. |
| `scripts/lib/html.mjs`, `public/assets/js/site.js` | Footer **Site map** link on every page (public footer *Company* column + bottom line; internal design-space footer via `site.js`). |
| `public/sw.js` | `CACHE = zefox-pwa-v8`; `sitemap.html`, `assets/css/sitemap.css`, `assets/js/sitemap.js` added to the precache. |

## What the page contains

82 pages in 9 sections (`admin.html` is intentionally excluded — it is a private, `Disallow`ed page):

1. **Start here** (8) — index, features, download, pricing, about, faq, contact, demo
2. **Community & sharing** (2) — community, share
3. **Planner app** (9, *Signed in* badge) — today, timetable, tasks, study, habits, attendance, budget, insights, account
4. **Second Brain Quest** (15, *Signed in*) — quest, quests, focus, progress, calendar, goals, vision, meals, routines, journal, cleaning, selfcare, toolkit, reminders, customize
5. **Modules · 21** (21) — `module-<slug>.html` for every module, with its line icon, module number and screen count
6. **Account & setup** (10) — signup, login, verify, forgot/reset password, onboarding (×2), parental/guardian consent, auth-done (`noindex` chips on token pages)
7. **Design & docs** (6) — template, gallery, app, database, docs, sitemap (this page)
8. **Legal & trust** (9) — privacy, terms, cookies, children-privacy, minors, data-requests, security, grievance, disclaimer
9. **System pages** (2) — offline, 404

Plus a *For search engines* block linking `sitemap.xml` and `robots.txt`.

## XML + robots

- `sitemap.xml` lists every item of every section with `xml !== false` and no `noindex` → **76 URLs**
  (82 mapped − 6 `noindex` token/system pages). Each entry has `<loc>`, `<lastmod>`, `<changefreq>`
  and `<priority>` from the registry (index `1.0`, download `0.9`, start/community `0.8`, modules `0.7`,
  design/docs `0.6`, planner/quest `0.5`, account/legal `0.4`).
- `robots.txt`:
  ```
  User-agent: *
  Allow: /
  Disallow: /admin.html
  Disallow: /auth-done.html

  Sitemap: https://p4rnt.github.io/zefox/sitemap.xml
  ```

## Tests

`npm run e2e:android` (`scripts/e2e-android-design-smoke.mjs`) now runs **45 checks**, 13 of them for the
site map:

- every built page (except `admin.html`) is on the map — 82 mapped / 83 built
- no duplicate links; every `href` exists as a file in `dist/`
- `sitemap.xml` has ≥ 60 `<url>` entries and never lists `admin.html`
- `robots.txt` disallows `admin.html` and points at the sitemap
- the Site map link is on every page (HTML footer, or the `site.js` footer which also renders it — DOM-checked on `app.html`)
- the page renders 82 cards in 9 sections, 9 chips, 21 drawn module icons, one `<h1>`
- filter `quest` → 10 shown / `10 of 82`; a nonsense query shows the empty state; Clear filter restores 82
- no horizontal overflow in the browser design; Android design is a one-column list with the bottom nav and no overflow

Other suites unchanged: `npm run build` → 83 pages (82 + sitemap.html), `hardening-audit` 100/100 (22/22),
`android:check` 31 assets + config OK, `test:quest` 23, `test:community` 18.

## Adding a page later

1. Add the page to `src/data/sitemap.json` (or, for a module, it is picked up automatically from `modules.json`).
2. `npm run build` — `sitemap.html` and `sitemap.xml` both update; the e2e check fails if a built page is missing from the map.

Screenshots: `docs/screenshots/step24/` (browser full page, browser filter, module cards, Android top + list, footer link).
