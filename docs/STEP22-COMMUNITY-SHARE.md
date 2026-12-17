# Step 22 — Study Communities + Share (local-first)

Two new public pages — `community.html` and `share.html` — that work **without any cloud account**.
Everything a user creates (communities, invite codes, friend names, study minutes, study statuses)
stays in their browser's `localStorage`, and is mirrored to a JSON file when the local preview server
is running. No Supabase, no Firebase, no network call is needed to see it work.

## 1. What the user asked for (decoded)

| Ask | How it is delivered |
| --- | --- |
| Any user can create their own community | `community.html` → "Create a community" (name, icon, optional group goal). Creator becomes the owner. |
| Add / invite friends | Owner-only "Add a friend" (name + optional email) and "Add several at once" (up to 10 names, one per line). Each member gets an "Invite on WhatsApp" message. |
| Join a community you did not create | 6-character invite code (readable alphabet, no I/L/O/0/1). "Join with a code" form, or a link `community.html?join=CODE` that pre-fills the code. |
| Leaderboard counting students' study hours | Ranked by `minutes` summed per member, in three periods (This week / This month / All time). Ties share a rank. Top 3 get 🥇🥈🥉, bars show relative volume, "you" row is highlighted. |
| Share system for everything | Share the app, a community invite, a study status or your leaderboard rank — each produces a ready WhatsApp `wa.me` message + copy-to-clipboard text. |
| App link on WhatsApp with a small animated video | `share.html`: the WhatsApp button opens `wa.me` with the app link and invite text. The 7-second 640×360 MP4 (`public/assets/media/share-video.mp4`, ~75 KB) is in-app; "Share video…" uses the Web Share API v2 (`navigator.canShare({files})`) to attach it on phones, or the user downloads it and drags it into the chat on a desktop. The page says plainly that `wa.me` links cannot attach files. |
| Post study as a status | Per-community status feed: text (≤140), minutes, subject, mood emoji. Own statuses can be deleted; any status can be copied as share text or sent on WhatsApp. |
| Everything must run locally | `localStorage` + `GET/PUT /api/community/state` on the local dev server (`scripts/dev.mjs`), persisted at `.local/community-state.json` (git-ignored). The e2e test blocks all external requests and cuts the network mid-session to prove it. |

## 2. Files

| File | Role |
| --- | --- |
| `public/assets/js/community-core.js` | Pure UMD logic (`window.ZefoxCommunityCore` / `module.exports`): state normalise, communities, membership, invite codes, study minutes, leaderboard ranking + periods, statuses, share text builders. No DOM, no network, no storage. |
| `public/assets/js/community.js` | UI + storage: localStorage + optional local API mirror, onboarding gate, list/detail rendering, forms, native share with fallback, timer-log import. |
| `public/assets/css/community.css` | All `cm-*` / `sh-*` components. Tokens only; 60/30/10 role split (paper base, pastel blocks, coral accent). |
| `src/pages/public-community.mjs` | `buildCommunity()` + `buildShare()` shells (public nav/footer, no sidebar, no login gate). |
| `scripts/dev.mjs` | Serves `dist/` **and** the tiny community API: `GET/PUT/POST /api/community/state`, `GET /api/community/ping`. Validates state shape, 512 KB cap, atomic temp-file write, last-writer-wins by `rev`. |
| `public/assets/media/share-video.mp4` | The animated share clip: 640×360, 24 fps, 7 s, H.264 baseline, no audio, ~75 KB. |
| `public/assets/media/share-video-poster.png` | Poster frame for the `<video>`. |
| `docs/screenshots/step22/` | `community-desktop.png`, `share-desktop.png`, `share-video-storyboard.png`. |
| `scripts/test-community-core.mjs` | 18 assertions (node:assert, no deps). |
| `scripts/e2e-community-smoke.mjs` | 56 checks, real dev server + Chromium, three browser profiles. |

Also touched: `src/pages/public-app.mjs` (sidebar foot links "Study community" + "Share & invite"),
`scripts/lib/html.mjs` (public nav + footer links), `scripts/build.mjs` (register both pages + sitemap),
`public/sw.js` (cache `zefox-pwa-v6`; precaches both pages, CSS/JS, video + poster; video/webm added to the
static-asset regex), `public/assets/js/app-lite.js` (`saveSession` keeps a 60-row local copy of the study
timer sessions in `zefox_study_log_v1` so the community page can import today's minutes with no cloud —
the timer also still records when offline), `package.json` (`test:community`, `e2e:community`),
`.gitignore` (`.local/`), README, FAQ, privacy/terms/children/privacy copy, `docs/HARDENING.md` limits.

## 3. Data model (local)

`localStorage['zefox_community_v1']` (also the JSON body of `/api/community/state`):

```json
{
  "v": 1,
  "rev": 12,
  "users": { "u_…": { "id": "u_…", "name": "Aarav", "emoji": "🦊", "created_at": "…" } },
  "communities": [{ "id": "c_…", "name": "Thermo Squad", "emoji": "📚", "code": "THERMO",
                    "owner_id": "u_…", "goal_minutes": 600, "created_at": "…" }],
  "members": [{ "community_id": "c_…", "user_id": "u_…", "role": "owner|member", "joined_at": "…" }],
  "study": [{ "id": "st_…", "community_id": "c_…", "user_id": "u_…", "date": "2026-12-16",
              "minutes": 50, "subject": "Thermodynamics", "created_at": "…" }],
  "statuses": [{ "id": "ps_…", "community_id": "c_…", "user_id": "u_…", "text": "…",
                 "minutes": 45, "subject": null, "mood": "🔥", "date": "2026-12-16", "created_at": "…" }]
}
```

Other keys: `zefox_community_active_v1` (last opened community), `sessionStorage zefox_community_user_v1`
(the local profile for this tab), `zefox_study_log_v1` (last 60 study-timer sessions).

Limits (enforced in `community-core.js`, all returned as friendly errors):

| Limit | Value |
| --- | --- |
| Community name | 2–40 chars |
| Members per community | 30 |
| Communities owned per user | 20 |
| Study entry | 1–720 minutes |
| Study rows kept per community | 400 (oldest dropped) |
| Statuses kept per community | 120 (oldest dropped); text 2–140 chars |
| State JSON body (POST/PUT) | 512 KB |

## 4. Rules worth knowing

- **Owner vs member.** Only the owner sees "Add a friend" / "Add several" / Remove / Delete. Members join
  with the code and can leave. The owner cannot leave (delete instead). Adding an existing member name
  again is treated as "send the invite again" — no duplicate.
- **Leaderboard = study minutes only.** `rankLeaderboard` sums `study.minutes` per member inside the
  chosen period (`week` starts Monday; `month` starts the 1st; `all` is everything). Zero-minute members
  stay visible. Tie rule: equal minutes share a rank (1,1,3).
- **Import from the Study timer.** "Import today's timer minutes" reads `zefox_study_log_v1`, keeps only
  today's rows, and maps each session to a study row with id `t_<sessionId>` so a second import is a
  no-op (idempotent by id, checked in `addStudy`).
- **Local sync rule.** The higher `rev` wins. On load: remote newer → adopt; local newer → push.
  `visibilitychange` refreshes from the API when the tab becomes visible. When the API is unreachable
  (GitHub Pages, file://, offline) the page silently stays localStorage-only.
- **Video sharing honesty.** `https://wa.me/?text=` only accepts text (WhatsApp's own limitation); files
  have to go through the OS share sheet. So phones get "Share video…" (Web Share API v2), desktops get a
  download link, and the copy says exactly that.

## 5. Nightly-safety / privacy notes

- No analytics, no external requests: the e2e test **aborts every non-local request** and asserts zero
  page errors and zero console errors.
- The local profile is a display name + emoji only. No email is required; the optional "email" field on
  "Add a friend" is only used inside the copied invite message — it is not stored.
- `.local/community-state.json` is git-ignored; delete it to reset the shared local board.
- `docs/HARDENING.md` records the local API's limits: it is a **local preview server**, no auth, binds
  to the network interface you start it on — do not expose it to the public internet.

## 6. Verification

```bash
npm run build            # 82 pages built
node scripts/hardening-audit.mjs   # 100/100 (22/22) — new pages pass every hygiene check
npm run test:quest       # 23/23 (unchanged)
npm run test:community   # 18/18
LD_LIBRARY_PATH=/tmp/al2023libs/lib npm run e2e:quest      # 111/111 (unchanged)
LD_LIBRARY_PATH=/tmp/al2023libs/lib npm run e2e:community  # 56/56
```

## 7. Not done / open

- **No cloud sync for communities.** This step is deliberately local-first; a real multi-device version
  would need Supabase tables + RLS (community owner, members, study, statuses) and an invite-by-link
  edge function. Not started — the local model is the honest scope of "runs locally".
- **Using a logged-in identity.** The community page uses its own local display name rather than the
  signed-in account's name; wiring the two together would need an auth-aware community page.
- **Native share on desktop browsers.** Chromium desktop on Windows supports `navigator.share` with
  files; macOS/Linux Chrome/Firefox generally do not — those users download the video instead (stated
  in the UI).
- **Editing a sent status / renaming a community.** Only delete is provided for statuses; community
  name/icon/goal are fixed after create.
- **Audio in the video.** The clip is silent (on-screen text only) so it plays muted in every chat.
