# Zefox Phase 1 — Modern UX Foundation

**Status:** Planned; implementation not started  
**Base branch:** `main` (protected by workflow; do not commit Phase 1 implementation directly to it)  
**Working branch:** `planning/phase-1-ux-foundation`  
**Design decision:** Preserve the existing Zefox visual identity and all 152 screen concepts/IDs while improving usability.  
**Frontend decision:** Incremental modernization. Keep the current HTML/CSS/Vanilla JS build and introduce modular components/services only where they reduce duplication. No blanket React migration in this phase.  
**Offline decision:** Full local-first architecture is approved for a later dedicated phase. Phase 1 must not claim that full offline writes/synchronization already exist.

## 1. Phase 1 objective

Establish a consistent, accessible, responsive interaction foundation without replacing working features, changing existing user data, or discarding the existing 152-screen design inventory.

Phase 1 is a UX and frontend-foundation phase. It does not attempt to complete all product modules, introduce a new database, or implement the full offline-sync engine.

## 2. Non-negotiable safeguards

- Never commit implementation work directly to `main`; use a feature branch and pull request.
- Do not delete, rename, or renumber the 152 screen IDs.
- Do not replace existing database tables, migrations, authentication providers, or user records as part of visual work.
- Do not remove working Vanilla JS functionality merely to introduce a new framework.
- Do not change authentication, authorization, RLS, or account-consent behaviour without a separately reviewed security change.
- Do not expose Firebase secrets, service-role credentials, private keys, or database credentials in client-side code.
- Preserve the current public website, PWA, and Capacitor Android build paths.
- Keep existing design assets and brand marks unless a documented defect requires a change.
- Every UI change must retain loading, empty, error, success, and disabled states where applicable.
- Any migration must be additive, reversible, and tested against existing user data.

## 3. Work breakdown

### P1-01 — Establish a screen and route baseline

**Tasks**
- Export the current generated route list and map each route to its screen ID and module.
- Classify every screen as: functional, partially functional, UI-only, planned, or deprecated/duplicate.
- Record current route targets, navigation entry points, and known redirects.
- Identify duplicate navigation labels and orphaned screens.
- Capture baseline screenshots at 320px, 360px, 390px, 768px, 1024px, 1280px, and 1600px for representative screens.
- Record current build, smoke-test, and deployment results before UI changes.

**Acceptance criteria**
- All 152 screen IDs are accounted for exactly once in the inventory.
- No route is silently removed or redirected to an unrelated screen.
- Each classification includes evidence or a verification note.
- Baseline artifacts are stored under `docs/ux-baseline/` or linked from the implementation PR.

### P1-02 — Define the preserved modern design system

**Tasks**
- Audit existing CSS tokens, typography, colours, borders, shadows, radii, spacing, and breakpoints.
- Preserve Zefox's existing brand identity, logo, and recognizable visual language.
- Define semantic tokens for surface, text, muted text, border, accent, success, warning, danger, focus, and disabled states.
- Define a consistent spacing scale, typography scale, content widths, and responsive breakpoints.
- Specify light and dark theme behaviour only where both themes are already supported or can be added without breaking contrast.
- Document component usage and anti-patterns (decorative gradients, excessive card nesting, inconsistent spacing, inaccessible contrast).
- Avoid forcing identical layouts across distinct domains: finance, academics, analytics, journaling, and settings may use different component patterns while sharing tokens.

**Acceptance criteria**
- Tokens are centralized and documented; new screens do not introduce arbitrary one-off values without justification.
- Existing logo and core brand assets remain unchanged.
- Colour contrast meets WCAG 2.2 AA for normal text and interactive controls.
- Focus, hover, active, disabled, error, and success states are specified.
- Existing screens remain visually recognizable after token adoption.

### P1-03 — Create a reusable interaction/component foundation

**Tasks**
- Inventory existing repeated UI patterns before creating new components.
- Standardize buttons, links, icon buttons, inputs, selects, checkboxes, radio controls, dialogs, drawers, tabs, cards, badges, tables, and toast/inline alerts.
- Standardize field labels, help text, validation messages, and required/optional indicators.
- Add consistent loading skeletons/spinners, empty states, error states, retry actions, and success feedback.
- Ensure dialogs and drawers have predictable focus handling, Escape behaviour, close controls, and mobile presentation.
- Keep components compatible with the current build system and avoid adding a framework solely for component reuse.

**Acceptance criteria**
- Repeated patterns use shared components or documented shared styles rather than drifting copies.
- Controls are keyboard-operable and have accessible names.
- Form validation is announced accessibly and does not rely on colour alone.
- Existing CRUD actions continue to call their existing domain/data functions.
- No new component introduces a second competing source of truth for application state.

### P1-04 — Simplify navigation and information architecture

**Tasks**
- Define a primary navigation model for desktop and a separate mobile navigation model.
- Desktop: persistent/collapsible primary navigation with clear active, expanded, and focus states.
- Mobile: bottom navigation for the most-used destinations plus a clearly organized Systems/More entry for secondary modules.
- Keep the primary destinations focused on Today, Plan, Systems, Insights, and Profile (validate labels against existing route conventions before implementation).
- Group the 21 modules into understandable categories without hiding important functionality.
- Add breadcrumbs or contextual back navigation for deep module routes.
- Ensure global search, notifications, settings, and quick-add entry points are consistently placed.
- Preserve direct links and existing screen IDs.

**Acceptance criteria**
- A user can reach every existing module from a predictable navigation path.
- Active route state is correct on refresh and direct URL entry.
- Browser back/forward works.
- Mobile navigation does not cover content or device safe areas.
- No route requires users to return to the homepage to navigate elsewhere.

### P1-05 — Improve the Today dashboard and first-use experience

**Tasks**
- Audit the existing dashboard before changing its data dependencies.
- Prioritize today's schedule, next action, tasks, routines/habits, and a concise progress summary.
- Reduce decorative or redundant cards; allow users to understand what to do next at a glance.
- Provide useful first-run empty states and a short setup path.
- Keep optional module setup deferrable; do not force users to configure all 21 modules.
- Provide clear quick-add actions for the existing supported entity types.
- Explain demo/local-only persistence accurately; do not imply cloud account migration for data that is not migrated.

**Acceptance criteria**
- A new user can identify the next recommended action without a tutorial.
- Dashboard values are derived from existing records and do not use invented sample values in authenticated mode.
- Empty, loading, offline, and error states are distinct.
- Existing task, habit, timetable, and study-session actions continue to work.
- Demo copy accurately explains what is saved locally and what can be transferred.

### P1-06 — Standardize forms, feedback, and destructive actions

**Tasks**
- Audit forms across tasks, habits, timetable, academics, finance, notes, and settings.
- Standardize field spacing, validation, date/time controls, currency entry, and save/cancel placement.
- Prevent duplicate submissions while requests are pending.
- Provide retry behaviour for recoverable network errors.
- Require clear confirmation for destructive or irreversible actions.
- Preserve user-entered values when validation or network errors occur.
- Ensure success messages correspond to confirmed persistence, not merely button clicks.

**Acceptance criteria**
- No silent form failure.
- No duplicate record from repeated taps or Enter key submission.
- Destructive actions clearly identify the affected record.
- Network errors do not erase unsaved user input.
- Date/time and currency formatting are consistent and timezone-aware.

### P1-07 — Responsive and accessibility pass

**Tasks**
- Validate representative public, authenticated, demo, and module screens at the baseline widths.
- Fix horizontal overflow, clipped controls, unreadable text, and overlapping fixed navigation.
- Verify Android safe-area insets and keyboard behaviour in the existing Capacitor WebView.
- Check touch targets (aim for at least 44×44 CSS px where practical).
- Test keyboard navigation, visible focus, headings, landmarks, labels, and dialog focus.
- Respect reduced-motion preferences.
- Verify zoom/reflow at 200% and text scaling where supported.

**Acceptance criteria**
- No unintended horizontal page scrolling at supported viewport widths.
- Core tasks can be completed using keyboard only.
- Interactive controls have accessible names and visible focus.
- Fixed mobile navigation does not obscure focused fields or page content.
- No critical WCAG 2.2 AA violations in the tested core flows.

### P1-08 — Regression and release safeguards

**Tasks**
- Add/extend automated tests for the routes and core interactions changed in Phase 1.
- Run the existing build, inventory, hardening, demo, and Android asset checks.
- Verify GitHub Pages and Vercel deployment behaviour without publishing unreviewed work.
- Verify the Capacitor bundle still launches using the existing app start configuration.
- Check browser console and network errors in core workflows.
- Attach before/after screenshots and test results to the pull request.
- Confirm no database migration or user-data mutation was introduced by UX-only changes.

**Acceptance criteria**
- Existing test suite passes, or all failures are explained and triaged.
- No regression in authentication, demo, tasks, habits, timetable, study, or Quest flows.
- No new client-side secrets or unsafe data access.
- The pull request is reviewed before merging.
- `main` remains unchanged until an explicitly approved merge.

## 4. Suggested implementation order

1. P1-01 route/screen baseline (blocks reliable scope decisions).
2. P1-02 design tokens and UX rules.
3. P1-03 shared interaction components.
4. P1-04 navigation.
5. P1-05 Today dashboard and onboarding.
6. P1-06 forms and feedback.
7. P1-07 responsive/accessibility pass.
8. P1-08 regression and release safeguards.

## 5. Out of scope for Phase 1

These are deliberately deferred to later phases:

- Full IndexedDB local-first persistence and offline mutation queue.
- Conflict-aware background synchronization.
- Full completion of all 152 screens and all 21 modules.
- AI assistant implementation.
- Wholesale React + TypeScript + Vite migration.
- Database provider replacement or schema redesign.
- New analytics pipelines or predictive features.
- Play Store publication and release signing.

Phase 1 may add only the small UI hooks needed to expose accurate connectivity/sync status; it must not claim full offline support until the dedicated offline phase passes its acceptance tests.

## 6. Required PR evidence

Every Phase 1 implementation PR must include:

- Scope and affected screen IDs/routes.
- Before/after screenshots at desktop and mobile sizes.
- List of existing features preserved.
- Tests executed and results.
- Accessibility checks performed.
- Database/authentication impact statement.
- Offline behaviour statement (what works and what does not).
- Deployment/rollback notes.

## 7. Definition of done

Phase 1 is complete only when the navigation, design foundation, shared controls, Today dashboard, forms, and responsive behaviour meet their acceptance criteria; existing core workflows pass regression tests; the 152-screen inventory is preserved; and the reviewed changes are merged through a pull request.

**No implementation code is included in this planning document.**
