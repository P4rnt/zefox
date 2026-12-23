# BLOCKIT Quality Assurance Matrix

## Automated checks

| Area | Required check |
|---|---|
| Build | Debug and release variants compile |
| Domain | Session expiry, remaining-time, Pomodoro cycle, streak, and schedule calculations |
| Persistence | Room CRUD, migration, and recovery tests |
| UI | Navigation smoke tests, empty/loading/error states, theme coverage |
| Static quality | Kotlin lint/format and dependency vulnerability review |
| Packaging | APK metadata, application ID, version code/name, signing certificate |

## Device test matrix

Test on emulator and physical devices. Record Android version, manufacturer, model, battery mode, and result.

| Scenario | Expected result |
|---|---|
| Start a 25-minute focus session | End timestamp saved and countdown begins |
| Force-stop/relaunch app process | Remaining time recalculated from persisted timestamp |
| Reboot during active session | State reconciled; no duplicate session |
| Open a blocked app | Blocking UI appears without trapping essential system flows |
| Open an allowed app | App remains usable |
| Revoke Accessibility permission | App reports blocking is inactive and guides user to settings |
| Disable Usage Access | Reports show permission-required state, not fabricated zero usage |
| Exact alarms unavailable | Routine uses documented fallback and indicates possible delay |
| Battery saver / OEM optimization | Reliability measured; user receives accurate guidance |
| Cross-midnight routine | Start/end and weekday boundaries are correct |
| Emergency exit | Works, records interruption, and leaves emergency/system apps accessible |
| Light/dark theme | Contrast and status indicators remain readable |
| Widget stale state | Widget refreshes or clearly indicates stale status |

## Release evidence

Every release record must include:
- CI workflow URL and successful job summary.
- APK/AAB file name, version, size, and SHA-256 checksum.
- Signing type (debug or production).
- Automated test summary.
- Device test summary and known limitations.
- Upgrade/install instructions and rollback notes.

Do not label an artifact stable or production-ready when physical-device validation is outstanding.
