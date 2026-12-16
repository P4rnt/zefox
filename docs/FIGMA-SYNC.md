# Figma sync

The design system lives in `public/assets/css/tokens.css` (55 custom properties) and `src/data/modules.json` (21 modules, 152 screens).
`scripts/figma-sync.mjs` turns both into Figma-ready files, so the Figma file and the code never drift.

## Outputs (written to `dist/design/` on every `npm run build`)

| File | What it is |
| --- | --- |
| `figma-tokens.json` | **Tokens Studio** format (also readable as a Figma Variables import): `global.<group>.<token> = { $type, $value, $description }`. Groups: `color` (26), `font` (4), `font-size` (7), `radius` (4), `border` (1), `shadow` (2), `spacing` (8), `layout` (3). |
| `screens-manifest.json` | 152 frames: `frame: "NN. Module / Screen"`, `screen_id`, `module_slug`, `route`. |
| `naming-map.json` | CSS custom property → Figma variable path, e.g. `--ink → color/ink`, `--paper-deep → color/paper/deep`, `--fs-hero → font-size/hero`, `--sp-4 → spacing/4`. |

Commands: `npm run figma:sync` (write), `npm run figma:check` (exit 1 if `tokens.css` and the export disagree — the build also runs the check).

## How to put them into the Figma file

**Option A — Figma Variables import (Starter plan, built in)**
1. Open the design file → right sidebar → **Variables** → **Import** → pick `figma-tokens.json` (Vercel deploy: `https://<your-domain>/design/figma-tokens.json`, GitHub Pages: `https://p4rnt.github.io/zefox/design/figma-tokens.json`).
2. Figma reads `$type`/`$value` (W3C DTCG style) and creates variable collections per top-level group.
3. Rename the collections to `Life OS · Color`, `Life OS · Type`, `Life OS · Space` if you want, and publish the library.

**Option B — Tokens Studio plugin (free)**
1. Figma → Plugins → **Tokens Studio** → Settings → **Import** → paste `figma-tokens.json`.
2. Apply to the file; the plugin also keeps the `naming-map.json` paths for two-way sync with `tokens.css`.

**Frames**
- Create one frame per entry in `screens-manifest.json`, named exactly `frame` (e.g. `01. Onboarding / Splash Screen`) — the same order as `gallery.html`.

## Naming rules (kept by `figma:check`)

- CSS variable `--<name>` → Figma path from the group table in `scripts/figma-sync.mjs`.
- Stripped prefixes: `font-`, `fs-`, `radius-`, `shadow-`, `sp-` (so `--fs-h1 → font-size/h1`, `--sp-5 → spacing/5`).
- Add a new token to `tokens.css` → it is exported automatically on the next build; if it does not match any group the build check fails, so it cannot silently go missing.

## What was not possible from the agent

The connected Figma credential is a read-only personal access token (`figd_…`): team/library endpoints return permission errors and the repo has no Figma file key. Nothing was written into a Figma file. If you later connect a token with write scope and share the file key, the same JSON can be pushed without changes.
