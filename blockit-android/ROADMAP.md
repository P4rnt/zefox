# BLOCKIT Delivery Roadmap

This roadmap is the source of truth for implementation status. A feature is not marked **Complete** until code review, automated tests, and the applicable device checks have evidence.

Status values: **Planned** · **In progress** · **Implemented** · **Verified** · **Blocked**

## Phase 1 — UI/UX Foundation

| Deliverable | Status | Acceptance criteria |
|---|---|---|
| Design system and tokens | Planned | Shared colour, type, spacing, shape, and component definitions |
| Dark and light themes | Planned | System/default theme plus user override; contrast checked |
| Home screen | Planned | Current focus state, timer, quick presets, next routine |
| Timer wheel | Planned | Accessible duration picker with keyboard/touch alternatives |
| Bottom navigation | Planned | Home, Routines, Insights, Progress, Settings |
| Onboarding | Planned | Explains features, permission purpose, and privacy |
| App selection | Planned | Installed-app list, search, multi-select, block/allow groups |

## Phase 2 — Core Blocking Engine

| Deliverable | Status | Acceptance criteria |
|---|---|---|
| AccessibilityService | Planned | User-enabled service detects foreground package changes only |
| Blocked and allowed apps | Planned | Persistent allow/block rules; essential/system safety exclusions |
| Session manager | Planned | Start, pause policy, finish, cancel, and recover session state |
| Countdown persistence | Planned | End timestamp survives process death and device restart |
| Blocking interface | Planned | Clear reason, remaining time, accessible navigation and emergency access |
| Emergency exit | Planned | Explicit confirmation, configurable guardrails, auditable session event |

## Phase 3 — Automation

| Deliverable | Status | Acceptance criteria |
|---|---|---|
| Multiple routines | Planned | Create, edit, pause, delete, and prioritize routines |
| Weekly schedules | Planned | Weekday selection, time zones, cross-midnight ranges |
| AlarmManager | Planned | Exact-alarm capability checked; graceful inexact fallback |
| Boot recovery | Planned | Reconcile active session and next routine after reboot |
| Battery handling | Planned | OEM-neutral explanation; no coercive permission flow |
| Notifications | Planned | Session, routine, and break notifications with user controls |

## Phase 4 — Analytics and Gamification

| Deliverable | Status | Acceptance criteria |
|---|---|---|
| Statistics | Planned | Daily/weekly focus totals and completed sessions |
| Focus tower | Planned | Deterministic visual progress derived from verified sessions |
| Streaks | Planned | Time-zone-aware, test-covered consecutive-day calculation |
| Achievements | Planned | Milestones with accessible labels |
| Screen-time reports | Planned | UsageStatsManager data with permission-state handling |
| Widgets | Planned | At-a-glance timer/status; refresh and stale-state handling |

## Cross-phase quality requirements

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
