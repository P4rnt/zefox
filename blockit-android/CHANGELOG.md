# Changelog

All notable changes to BLOCKIT are documented here. Entries follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

> Newest entries are always at the top. A version is listed as released only after its Git tag and GitHub Release have been published.

## [Unreleased]

### Added
- Dedicated native Android project directory within the Zefox repository, isolated from the existing Personal Life OS app.
- Professional README, architecture, roadmap, QA matrix, contribution guide, release register, and release policy.
- Initial Kotlin/Jetpack Compose application shell with five-tab navigation, focus duration presets, persistent countdown timestamp, and installed-app blocklist picker.
- AccessibilityService foreground-package detection and a basic blocking overlay foundation.
- Room entities and DAO for focus sessions, app rules, routines, habits, and habit completions.
- Daily habit checklist UI foundation backed by Room.
- Deterministic countdown, Pomodoro transition, streak, and routine-time domain functions with unit tests.
- Boot/time-change and routine-alarm receiver foundations.
- GitHub Actions workflows for Android CI and tagged debug-beta APK releases.

### Fixed
- Replaced deprecated/nonexistent Android SDK package installation with explicit sdkmanager installation in CI.

### Planned
- Native Compose navigation and design system.
- Focus timer, app selection, app blocking, Pomodoro, habits, routines, analytics, and widget implementation.

### Validation
- No APK release is associated with this unreleased entry.
- CI and physical-device validation are pending.

<!-- Released versions are inserted below this line, newest first. -->
