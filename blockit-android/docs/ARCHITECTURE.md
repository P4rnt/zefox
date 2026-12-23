# BLOCKIT Architecture

## Runtime layers

```text
Compose UI
  ├── Home / Focus / Pomodoro
  ├── App picker / Allowlist / Blocklist
  ├── Routines / Habits
  ├── Insights / Progress
  └── Settings / Permission education
          │
          ▼
ViewModels and use cases
  ├── Start / end / recover focus session
  ├── Evaluate app blocking rules
  ├── Schedule / reconcile routines
  ├── Complete Pomodoro and habit events
  └── Aggregate usage and focus analytics
          │
          ▼
Repositories
  ├── Room: sessions, rules, routines, habits, achievements
  ├── DataStore: theme and preferences
  └── Android adapters: UsageStatsManager, AlarmManager,
      AccessibilityService, notifications, widgets
```

## Core data ownership

- **Room** is the source of truth for sessions, app rules, routines, habit events, and achievement records.
- **DataStore** stores non-relational user preferences such as theme and timer defaults.
- **AlarmManager** is a trigger mechanism, not the source of truth. Every trigger re-reads the persisted routine/session state.
- **AccessibilityService** evaluates the current package against local rules. It must not inspect text, view hierarchy content, or keystrokes.
- **UsageStatsManager** is queried only after the user grants Usage Access. Reports remain on-device.

## Session time model

Persist wall-clock timestamps for recovery and derive remaining duration from the end timestamp:

`remainingMs = max(0, endEpochMs - currentEpochMs)`

Never decrement and persist a counter every second. Reconcile expired sessions after process death, reboot, clock changes, or delayed alarms. Use monotonic elapsed time for in-process animation only.

## Blocking safety

- Exclude the BLOCKIT package itself, launcher/system UI, Settings, permission controllers, phone/emergency functions, and user-designated essential apps from blocking.
- Provide a visible and understandable emergency path.
- Do not use device-admin, VPN, root, overlay abuse, or hidden persistence to make blocking coercive.
- If AccessibilityService is disabled, show an honest degraded-state indicator; do not imply enforcement remains active.
- The service must have a clear user-facing disclosure and an explicit opt-in.

## Scheduling

Routines are stored as local time, weekday set, and time-zone policy. Cross-midnight ranges are represented explicitly. Alarm delivery is treated as best effort; exact alarms are used only when the platform grants the capability. Reconcile schedules on boot, time-zone change, wall-clock change, and app update.

## Privacy and security

No mandatory account, server, analytics SDK, or remote collection is required for core functionality. Exported data must be user-initiated. Any future cloud sync requires a separate design review, opt-in, transport security, deletion controls, and updated privacy disclosures.
