# BLOCKIT — Focus & Digital Wellbeing for Android

> A local-first Android application for intentional app blocking, focused work sessions, Pomodoro cycles, routines, and usage insights.

**Project status:** Foundation in progress  
**Android application:** Native Kotlin + Jetpack Compose  
**Storage:** On-device Room database and DataStore; no account or cloud service required for core functionality.

---

## Product goals

BLOCKIT helps users decide when distracting apps should be unavailable, protect time for study or work, and review their progress without collecting personal usage data on a remote server.

### Product principles

- **User-controlled:** permissions are requested in context and can be revoked at any time.
- **Local-first:** focus sessions, routines, app rules, habits, and reports stay on the device by default.
- **Safety-first:** emergency calling, system settings, accessibility controls, and essential apps must not be trapped behind a blocking screen.
- **Honest enforcement:** Android restrictions and OEM battery policies are documented; the app never claims to be impossible to bypass.
- **Testable:** every release is built by CI and must pass automated checks before publication.

## Feature scope

| Area | Planned capabilities |
|---|---|
| Focus | Countdown sessions, custom durations, persistent end timestamps, session history |
| App blocking | Installed-app picker, block rules, allowlist, accessibility-based foreground detection, blocking screen |
| Pomodoro | Work/break cycles, configurable intervals, long breaks, cycle completion |
| Routines | Weekly schedules, cross-midnight support, exact-alarm fallback, boot recovery |
| Habits | Daily habits, completion history, streak calculation |
| Insights | Screen-time summaries, app usage ranking, focus totals, weekly reports |
| Progress | Focus milestones, streaks, achievements, tower visualization |
| Experience | Dark/light theme, onboarding, bottom navigation, haptics, home-screen widget |
| Privacy | Local database, permission explanations, data export/import, no mandatory account |

## Design system

The visual direction is restrained industrial minimalism inspired by the supplied reference:

- Deep black: `#111111`
- Surface charcoal: `#202020`
- Warm white: `#F5F3EE`
- Signal orange: `#FF5A1F`
- Muted grey: `#929292`
- Success green: `#6DAA82`

Typography: Inter for interface text and Roboto Mono for timers and numerical data. The interface uses clear hierarchy, generous spacing, accessible contrast, and 48 dp minimum touch targets.

## Repository layout

```text
blockit-android/
├── app/
│   └── src/main/
│       ├── java/app/blockit/focus/
│       └── res/
├── docs/
│   ├── ARCHITECTURE.md
│   ├── QA.md
│   └── RELEASES.md
├── CHANGELOG.md
├── CONTRIBUTING.md
├── ROADMAP.md
├── settings.gradle.kts
├── build.gradle.kts
└── gradle.properties
```

This is a dedicated native Android project inside the existing Zefox repository. It does not replace or alter the existing Zefox Personal Life OS application.

## Build locally

Requirements:
- JDK 17
- Android SDK with API 35 platform and build tools
- Gradle 8.9 or compatible wrapper installation

From this directory:

```bash
gradle :app:assembleDebug
gradle :app:testDebugUnitTest
```

The debug APK is generated at:

```text
app/build/outputs/apk/debug/app-debug.apk
```

## Permissions and Android behaviour

App blocking relies on an explicitly enabled Android AccessibilityService to observe foreground-window changes and enforce the user's selected app rules. Usage reports use Usage Access (UsageStatsManager). Scheduled routines may use AlarmManager and Android's exact-alarm permission where available.

These permissions are not silently enabled. The onboarding flow must explain why each permission is needed and link to the relevant system settings screen. OEM battery management may affect background reliability and must be tested on physical devices.

BLOCKIT does not read message contents, passwords, typed text, or page content. It does not intercept calls or prevent access to emergency services. Blocking is best-effort on consumer Android devices and is not a device-owner kiosk.

## Release policy

- Releases use Semantic Versioning: `MAJOR.MINOR.PATCH`.
- Every release must have a matching Git tag (`vX.Y.Z`), GitHub Release, changelog entry, build artifact, and test summary.
- Newest release entries appear first in [CHANGELOG.md](CHANGELOG.md) and [docs/RELEASES.md](docs/RELEASES.md).
- Debug builds are labelled **debug / testing** and must never be described as Play Store-ready.
- Production signing keys and passwords are supplied only through protected GitHub Actions secrets. They must never be committed.

## Project status

See [ROADMAP.md](ROADMAP.md) for phase-level progress, [QA.md](docs/QA.md) for release gates, and [RELEASES.md](docs/RELEASES.md) for published builds.

## License

The BLOCKIT subproject follows the license in the repository root unless a separate license is added.
