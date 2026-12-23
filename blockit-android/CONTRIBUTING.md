# Contributing to BLOCKIT

## Branching

- Do not commit feature work directly to `main`.
- Use focused branches: `feature/<scope>`, `fix/<scope>`, `docs/<scope>`, or `release/<version>`.
- Keep pull requests reviewable and include a concise problem statement, implementation notes, tests, screenshots for UI changes, and known limitations.
- Do not merge a pull request with failing required checks.

## Commit messages

Use Conventional Commits:

```text
feat(timer): persist focus session end timestamp
fix(blocking): avoid overlaying essential system packages
docs(release): document v0.2.0 beta
test(routines): cover cross-midnight schedules
```

## Engineering standards

- Kotlin-first, small cohesive classes, explicit dependency boundaries.
- Keep Android framework code out of pure domain calculations where practical.
- Use immutable UI state and lifecycle-aware collection.
- Use Room for structured local data and DataStore for preferences.
- Never log package usage, user-selected app lists, or personal activity unnecessarily.
- Treat accessibility events and installed-app metadata as sensitive local data.
- Explain every permission in the UI and in the privacy documentation.
- Add unit tests for date/time logic, schedule overlap, session recovery, and streaks.
- Handle Android API-level differences explicitly; do not assume OEM background behaviour.

## Pull request checklist

- [ ] Scope and acceptance criteria are clear.
- [ ] No secrets, keystores, or signing passwords are committed.
- [ ] Unit tests added or updated.
- [ ] Build and lint checks pass.
- [ ] Permission and privacy implications reviewed.
- [ ] Accessibility, contrast, and touch-target behaviour checked.
- [ ] Screenshots or recording attached for UI changes.
- [ ] Changelog updated when user-visible behaviour changes.
- [ ] Documentation and release notes updated where needed.
