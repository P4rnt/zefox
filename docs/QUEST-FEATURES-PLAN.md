# Second Brain Quest — demo gap plan (Step 20)

Source: 25 demo screenshots from the Second Brain Quest demo (Syncoria), reviewed screen by screen.
This is the **detailed plan** before implementation — what the demo has, what Zefox already has,
what is missing, and how each missing piece maps onto Zefox pages, tables and XP rules.

## 1. Colour system — 60 / 30 / 10 split + per-icon colours

Requested rule: every screen divides its colours **60 % base / 30 % supporting / 10 % accent**, and
**every icon gets its own colour** (no repeated hue next to another).

| Role | Share | Token | Used for |
|---|---|---|---|
| Base | 60 % | `--c-base` (`--paper`), `--c-base-2` (`--paper-deep`) | page canvas, cards, forms |
| Secondary | 15 % | `--c-secondary` (theme tint 1) | panels, hero cards, stat blocks |
| Tertiary | 15 % | `--c-tertiary` (theme tint 2) | chips, tags, secondary cards |
| Accent | 10 % | `--c-accent` + `--c-accent-ink` | active nav, primary buttons, badges, focus rings |

- `--ratio-base: 60%`, `--ratio-secondary: 15%`, `--ratio-tertiary: 15%`, `--ratio-accent: 10%` live in `tokens.css`.
- 8 theme presets (Lavender Cloud, Blossom, Powder Blue, Matcha, Butter, Mocha, Cherry, Grape Classic)
  live in `quest2.css` as `[data-theme="…"]` blocks; the Customize page switches them and stores the choice.
- Per-icon palette `--ic-1 … --ic-8` — every sidebar/tab/card icon gets its own hue.

## 2. Demo feature inventory → Zefox status

Legend: ✅ already shipped (Step 19) · 🔨 build now (Step 20) · ➖ deliberate difference (documented)

| # | Demo module | Zefox page | Status | Notes |
|---|---|---|---|---|
| 1 | Home (level hero, missions, check-in, Top 3, brain dump, XP week, vision, bills, wins) | `quest.html` | ✅ | Also gets: header chips (streak / coins / level), theme-aware hero. |
| 2 | Quests (day timeline, new quest form, filters, energy split) | `quests.html` | ✅ | + "Quest too big?" links to Toolkit breakdown helper. |
| 3 | Calendar (day / week / month / year, quests + bills + classes) | `calendar.html` | 🔨 | New page; aggregates `zefox_quests`, `zefox_reminders`, `zefox_timetable_blocks`. |
| 4 | Habits (today cards, 14-day grid, weekly %, mood line, month heat) | `habits.html` | ✅ | Unchanged. |
| 5 | Budget (money in, bills, spent, left, money calendar, category donut, 6-month bars) | `budget.html` | 🔨 | Extended: money-in (`zefox_budget_income`), bill overlay, month calendar, donut + 6-month chart. |
| 6 | Goals (areas, goal cards with steps, progress ring, deadlines, add step, reached) | `goals.html` | 🔨 | New page; `zefox_goals`, `zefox_goal_steps`; steps can be sent to Quests; +XP per step/goal. |
| 7 | Vision board (2027 word + line + tile grid: photo / picture / words / goal / sticker) | `vision.html` | 🔨 | New page; `zefox_vision_tiles` + existing `zefox_vision`. Quick-add from goals. |
| 8 | Meals (week plan 4 slots × 7 days, meals library, grocery list by aisle) | `meals.html` | 🔨 | New page; `zefox_meals`, `zefox_meal_plan`, `zefox_groceries`. |
| 9 | Routines (step routines per time of day, days of week, streak, minutes) | `routines.html` | 🔨 | New page; `zefox_routines`, `zefox_routine_steps`, `zefox_routine_logs`. |
| 10 | Journal (daily page, 3 good things, win, prompts, stickers, past pages, +10 XP) | `journal.html` | 🔨 | New page; `zefox_journal` (one row per day). |
| 11 | Cleaning (zones, tasks with every-N cadence, 15-min reset, due / late badges) | `cleaning.html` | 🔨 | New page; `zefox_cleaning_zones`, `zefox_cleaning_tasks`. |
| 12 | Self-care (water, movement, care menu, cycle tracker) | `selfcare.html` | 🔨 | New page; `zefox_selfcare_*`, `zefox_cycle`, `zefox_cycle_settings`. |
| 13 | Focus timer (ring, quest picker, distraction parking, weekly bars) | `focus.html` | ✅ | Unchanged. |
| 14 | Toolkit (Emergency Reset, task too big, avoiding a message, Spin the wheel, Dopamine menu, Reward shop, Wins jar) | `toolkit.html` | 🔨 | New page; `zefox_toolkit_boosts`, `zefox_toolkit_rewards`; spin/emergency are client-side. |
| 15 | Stats (KPI tiles, XP & quests charts, habits ring, done-by-energy, mood mix, 12 badges) | `progress.html` | ✅ | Unchanged (renamed "Progress" in nav). |
| 16 | Reminders (upcoming list, due counts, money going out 4 weeks, add form) | `reminders.html` | 🔨 | New page; reuses `zefox_reminders` with recurrence + 4-week money chart. |
| 17 | Customize (8 themes, style, title font, background pattern, banner icon, section toggles, language, currency, sound, name) | `customize.html` | 🔨 | New page; `zefox_theme_settings`, `zefox_home_banner`; theme applied globally via `data-theme`. |
| 18 | Settings (name, language, currency, theme, sound, backup download / copy / restore, clear demo, reload demo) | `customize.html` | 🔨 | Backup/restore is JSON export/import (local file + clipboard); "demo data" only exists on `demo.html`. |
| 19 | Sidebar (18+ items with coloured icons) | every app page | 🔨 | `appShell` nav extended with coloured icons + grouped links. |
| 20 | Header chips (streak, coins, level, search/help, notifications, theme) | every app page | 🔨 | Small chip row in the app header, filled by `quest2.js`. |
| 21 | XP toast on every action | every app page | 🔨 | Small "＋XP" toast helper in `quest2.js`. |
| 22 | Sound effects toggle | Customize | 🔨 | Tiny WebAudio blip on XP; respects the toggle + reduced motion. |
| 23 | Language switcher (EN / HI / FR / ES / DE) | Customize | 🔨 | Stores the choice; UI strings stay English/Hinglish (full translation out of scope — labelled honestly). |
| 24 | Currency symbol | Customize | ➖ | Zefox is ₹ (INR) only — no multi-currency, by design for Indian students. |
| 25 | "Get it −55 %" upsell banner | — | ➖ | Deliberately not cloned: Zefox is free beta, no paid upsell in the app. |
| 26 | Demo / nothing-is-saved footer | `demo.html` | ✅ | Present on the demo page only. |
| 27 | Passcode / lock screen | — | ➖ | Not in the demo screens reviewed; Zefox auth (Firebase) already gates the app. |

## 3. XP rules for the new modules (all idempotent via `zefox_xp_events` unique key)

| Action | XP | `reason` | `ref_id` |
|---|---|---|---|
| Journal page saved (once/day) | +10 | `journal` | `YYYY-MM-DD` |
| Routine step ticked (once/day/step) | +3 | `routine` | `<stepId>:<date>` |
| Goal step done | +5 | `goal-step` | `<stepId>` |
| Goal reached | +20 | `goal` | `<goalId>` |
| Cleaning task done | +5 | `clean` | `<taskId>:<date>` |
| Meals: week fully planned (once/week) | +15 | `meals-week` | week start ISO |
| Self-care: water goal met (once/day) | +5 | `water` | `YYYY-MM-DD` |
| Self-care: movement ≥ 30 min (once/day) | +10 | `move` | `YYYY-MM-DD` |
| Toolkit: Emergency Reset completed | +10 | `reset-tool` | `YYYY-MM-DD` (max 1/day) |
| Reminder marked done | +2 | `reminder` | `<id>:<date>` |

XP stays motivational only (no money value, no purchase, no public sharing).

## 4. Data model (new tables, all owner-RLS `user_id = auth.jwt()->>'sub'`)

`zefox_toolkit_boosts`, `zefox_toolkit_rewards`, `zefox_journal`, `zefox_meals`, `zefox_meal_plan`,
`zefox_groceries`, `zefox_cleaning_zones`, `zefox_cleaning_tasks`, `zefox_routines`, `zefox_routine_steps`,
`zefox_routine_logs`, `zefox_goals`, `zefox_goal_steps`, `zefox_selfcare_water`, `zefox_selfcare_movement`,
`zefox_selfcare_care`, `zefox_selfcare_care_logs`, `zefox_cycle`, `zefox_cycle_settings`,
`zefox_vision_tiles`, `zefox_budget_income`, `zefox_theme_settings`, `zefox_home_banner`.
`zefox_cleanup_user_rows()` extended to all 23 so account deletion cascades. Export + admin delete lists extended.

## 5. Public website updates (step by step, as requested)

1. `features.html` — new "Second Brain Quest" group listing every module (Home, Quests, Calendar, Focus,
   Habits, Budget, Goals, Vision board, Meals, Routines, Journal, Cleaning, Self-care, Toolkit, Stats,
   Reminders, Customize) with one-line copy.
2. `index.html` landing — bento cards updated for the new modules + numbers band.
3. `pricing.html` — free list mentions the full toolkit (still no paid upsell).
4. `faq.html` — new entries: what is the Toolkit, is my journal private, does the theme sync.
5. `privacy.html` / `children-privacy.html` — data list + no-pressure rule updated for journal, cycle, routines.
6. `docs/ROADMAP.md` — Step 20 entry.

## 6. Build order

1. Tokens (60/30/10 + icon palette) + `quest2.css` themes.
2. DB migration — done (23 tables + RLS + grants + cleanup).
3. `public-quest2.mjs` shells + `quest2.js` logic.
4. `appShell` sidebar + header chips + toast.
5. Budget extension (money in, calendar, donut, 6-month bars).
6. Build → audit → unit/E2E → public copy → PR.

## 7. Deliberately not cloned

- "Get it −55 %" paid upsell banner (Zefox is free beta).
- Multi-currency / language switching that actually translates (UI copy is English/Hinglish; the
  preference is stored, and the page says so).
- 8-colour gradient theme presets use Zefox's own tokens (no Syncoria branding or palette copy).
