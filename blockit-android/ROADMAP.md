# BLOCKIT Delivery Roadmap

This roadmap is the source of truth for implementation status. A feature is not marked **Complete** until code review, automated tests, and the applicable device checks have evidence.

Status values: **Planned** · **In progress** · **Implemented** · **Verified** · **Blocked**

## Phase 1 — UI/UX Foundation

| Deliverable | Status | Acceptance criteria |
|---|---|---|
| Design system and tokens | In progress | Shared colour, type, spacing, shape, and component definitions |
| Dark and light themes | In progress (dark theme only) | System/default theme plus user override; contrast checked |
| Home screen | Implemented (initial shell) | Current focus state, timer, quick presets, next routine |
| Timer wheel | Planned (duration presets and slider exist; rotary wheel pending) | Accessible duration picker with keyboard/touch alternatives |
| Bottom navigation | Implemented (five destinations) | Home, Routines, Insights, Progress, Settings |
| Onboarding | Planned | Explains features, permission purpose, and privacy |
| App selection | In progress (blocklist picker; allowlist and safety UX pending) | Installed-app list, search, multi-select, block/allow groups |

## Phase 2 — Core Blocking Engine

| Deliverable | Status | Acceptance criteria |
|---|---|---|
| AccessibilityService | In progress (foreground event detection and overlay foundation; device verification pending) | User-enabled service detects foreground package changes only |
| Blocked and allowed apps | In progress (blocked package selection; allowlist pending) | Persistent allow/block rules; essential/system safety exclusions |
| Session manager | In progress (local end timestamp; lifecycle reconciliation pending) | Start, pause policy, finish, cancel, and recover session state |
| Countdown persistence | Implemented (end timestamp is persisted and remaining time is derived) | End timestamp survives process death and device restart |
| Blocking interface | In progress (basic accessibility overlay; emergency UX and device validation pending) | Clear reason, remaining time, accessible navigation and emergency access |
| Emergency exit | Planned (system-safe escape policy documented; user-facing parachute pending) | Explicit confirmation, configurable guardrails, auditable session event |

## Phase 3 — Automation

| Deliverable | Status | Acceptance criteria |
|---|---|---|
| Multiple routines | Planned | Create, edit, pause, delete, and prioritize routines |
| Weekly schedules | Planned | Weekday selection, time zones, cross-midnight ranges |
| AlarmManager | Planned (receiver foundation exists; scheduler pending) | Exact-alarm capability checked; graceful inexact fallback |
| Boot recovery | In progress (expired-session cleanup only; routine reconciliation pending) | Reconcile active session and next routine after reboot |
| Battery handling | Planned | OEM-neutral explanation; no coercive permission flow |
| Notifications | Planned | Session, routine, and break notifications with user controls |

## Phase 4 — Analytics and Gamification

| Deliverable | Status | Acceptance criteria |
|---|---|---|
| Statistics | Planned | Daily/weekly focus totals and completed sessions |
| Focus tower | Planned (initial placeholder screen only) | Deterministic visual progress derived from verified sessions |
| Streaks | In progress (domain calculation and unit coverage; UI integration pending) | Time-zone-aware, test-covered consecutive-day calculation |
| Achievements | Planned | Milestones with accessible labels |
| Screen-time reports | Planned (permission entry point only) | UsageStatsManager data with permission-state handling |
| Widgets | Planned | At-a-glance timer/status; refresh and stale-state handling |

| Pomodoro cycles | In progress (domain transition rules tested; automatic phase orchestration and break UI pending) |\n| Habit tracking | In progress (Room model/DAO and daily checklist UI foundation) |\n\n## Cross-phase quality requirements

- Offline-first operation; no mandatory sign-in or network dependency.
- Room migrations and data integrity tests.
- Unit tests for time calculations, schedules, streaks, and session recovery.
- Accessibility and contrast checks for all interactive screens.
- Automated debug build on pull requests.
- Release build, signing verification, checksum, and release notes for every published version.
- Physical-device checks on current Android and at least one OEM battery-management implementation.
- Privacy review of every permission and data field.

## Release gates

1. **Foundation preview:** UI navigation and design-system smoke tests pass.
2. **Blocking beta:** blocking and emergency paths pass on physical devices.
3. **Automation beta:** reboot, exact/inexact alarm, and battery restriction tests pass.
4. **Feature-complete candidate:** analytics, habits/Pomodoro, widget and regression suite pass.
5. **Stable release:** release signing, installation/upgrade tests, privacy review, and release notes are complete.

No phase is considered finished merely because its screen or placeholder exists.
