# Personal Life OS — brand assets

**Mark:** calm fox in a butter rounded tile (paper `#fdf9f0`, butter `#fbe9a6`, coral `#f39284`, ink `#141414`).
The fox = *Zefox*; closed eyes + soft curve = the "calm" promise of the product.

| File | Use |
|------|-----|
| `public/assets/img/logo-mark.svg` | master square mark (source of truth; 64×64 viewBox) |
| `public/assets/img/logo-lockup.svg` | horizontal lockup: mark + "Personal Life OS / by Zefox" |
| `public/assets/img/favicon.svg` | generated at build time from `logo-mark.svg` |
| `public/assets/img/pwa-192.png`, `pwa-512.png` | transparent-corner app icons (manifest `any`) |
| `public/assets/img/pwa-maskable-512.png` | full-bleed butter, fox inside the 80 % safe zone |
| `public/assets/img/apple-touch-icon.png` | 180 px, full-bleed butter (iOS rounds it) |
| `docs/brand/logo-sheet.png` | brand sheet: mark, lockup on paper/ink, sizes, palette |
| `docs/brand/logo-in-nav.png`, `logo-in-app.png` | logo in the public navbar / app sidebar |

**Where it is used:** public topbar + footer (`scripts/lib/html.mjs`), the legacy design pages (`public/assets/js/site.js`),
the signed-in app sidebar (`src/pages/public-app.mjs` → `.app-side-brand`), every page head (`rel="icon"` → `favicon.svg`,
`apple-touch-icon`, `manifest.json` icons), and the service-worker precache.

**Do:** keep the ink outline, keep the butter tile, keep the fox's closed eyes.
**Don't:** recolor the fox solid red/orange (reads as a warning), stretch it, place it on a busy photo, or drop the tile
outside the maskable icon.

**Regenerate PNGs** (needs `playwright-core` + a Chromium binary via `CHROMIUM_PATH`, e.g. `/tmp/chromium`):

```js
// render logo-mark.svg at 192/512, maskable at 512, apple-touch at 180 with deviceScaleFactor 1
```
