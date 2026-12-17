/* Personal Life OS — signed-in pages: onboarding + app shell (Today). */
import { publicShell, esc } from '../../scripts/lib/html.mjs';

const SCRIPTS = ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js', 'assets/js/offline-db.js', 'assets/js/app-lite.js', 'assets/js/quest-core.js', 'assets/js/quest.js', 'assets/js/quest2.js', 'assets/js/quest-modules.js'];

/* Crisp 14x14 inline SVG glyphs for the sidebar & mobile sheet (never render OS-missing emoji boxes). */
const NAV_ICONS = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  quest: '<path d="M12 3l2.2 4.8L19 10l-4.8 2.2L12 17l-2.2-4.8L5 10l4.8-2.2L12 3z"/>',
  progress: '<path d="M4 19h16M7 15l3-4 3 2 4-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  quests: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 012-2h9"/>',
  goals: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  routines: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 01-4 4H3"/>',
  habits: '<path d="M12 22v-9"/><path d="M12 13C12 8 16 5 20 5c0 4-3 8-8 8z"/><path d="M12 15C12 11 8 8 4 8c0 4 3 7 8 7z"/>',
  timetable: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16M15 4v16"/>',
  tasks: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  budget: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14h2"/>',
  meals: '<path d="M4 11h16a8 8 0 01-16 0zM8 7v1M12 6v2M16 7v1"/>',
  cleaning: '<path d="M12 3v9M5 12h14l-1.5 9h-11L5 12z"/>',
  selfcare: '<path d="M12 21s-7-4.6-7-10a4 4 0 017-2.6A4 4 0 0119 11c0 5.4-7 10-7 10z"/>',
  journal: '<path d="M5 4h11a3 3 0 013 3v13H5a1 1 0 01-1-1V5a1 1 0 011-1z"/><path d="M8 4v16M11 9h5M11 13h4"/>',
  notes: '<path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  exams: '<path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 14l2 2 4-4"/>',
  projects: '<path d="M3 7a2 2 0 012-2h5l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/>',
  travel: '<path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  vision: '<rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="10" rx="1.5"/><rect x="3" y="13" width="8" height="7" rx="1.5"/><rect x="13" y="16" width="8" height="4" rx="1.5"/>',
  focus: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  study: '<path d="M2 6a2 2 0 012-2h6a3 3 0 013 3v12a2 2 0 00-2-2H4a2 2 0 01-2-2V6z"/><path d="M22 6a2 2 0 00-2-2h-6a3 3 0 00-3 3v12a2 2 0 012-2h7a2 2 0 002-2V6z"/>',
  attendance: '<path d="M2 10l10-5 10 5-10 5-10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
  insights: '<path d="M4 20V10M10 20V4M16 20v-7M22 20v-4"/>',
  assistant: '<path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/><path d="M12 7l.9 2.1L15 10l-2.1.9L12 13l-.9-2.1L9 10l2.1-.9L12 7z"/>',
  toolkit: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M8 8V6a2 2 0 012-2h4a2 2 0 012 2v2M3 13h18"/>',
  reminders: '<path d="M18 16v-5a6 6 0 10-12 0v5l-2 2h16l-2-2z"/><path d="M10 20a2 2 0 004 0"/>',
  customize: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.6 1.6 0 00-1-1.5 1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3a2 2 0 110-4h.1a1.6 1.6 0 001.5-1 1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3H9a1.6 1.6 0 001-1.5V3a2 2 0 114 0v.1a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V9c.2.6.8 1 1.5 1H21a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z"/>',
};
const navSvg = (key) => `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAV_ICONS[key] || NAV_ICONS.today}</svg>`;

/* Step 20: sidebar with per-icon colours (--ic-1..8) and labelled groups.
   `section` matches a toggle key in Customize (zefox_theme_settings.sections) — quest2.js hides disabled ones. */
const NAV_GROUPS = [
  { label: 'Today', items: [
    { key: 'today', href: 'today.html', label: 'Today', ic: 1 },
    { key: 'quest', href: 'quest.html', label: 'Quest home', ic: 6 },
    { key: 'progress', href: 'progress.html', label: 'Progress', ic: 3 },
  ] },
  { label: 'Plan', items: [
    { key: 'calendar', href: 'calendar.html', label: 'Calendar', ic: 2, section: 'nav_calendar' },
    { key: 'quests', href: 'quests.html', label: 'Quests', ic: 4 },
    { key: 'goals', href: 'goals.html', label: 'Goals', ic: 1, section: 'nav_goals' },
    { key: 'routines', href: 'routines.html', label: 'Routines', ic: 5, section: 'nav_routines' },
    { key: 'habits', href: 'habits.html', label: 'Habits', ic: 6 },
    { key: 'timetable', href: 'timetable.html', label: 'Timetable', ic: 7 },
    { key: 'tasks', href: 'tasks.html', label: 'Tasks', ic: 8 },
    { key: 'exams', href: 'exams.html', label: 'Exams', ic: 6, section: 'nav_exams' },
    { key: 'projects', href: 'projects.html', label: 'Projects', ic: 2, section: 'nav_projects' },
  ] },
  { label: 'Life', items: [
    { key: 'budget', href: 'budget.html', label: 'Budget', ic: 5 },
    { key: 'notes', href: 'notes.html', label: 'Notes', ic: 7, section: 'nav_notes' },
    { key: 'travel', href: 'travel.html', label: 'Travel', ic: 1, section: 'nav_travel' },
    { key: 'meals', href: 'meals.html', label: 'Meals', ic: 2, section: 'nav_meals' },
    { key: 'cleaning', href: 'cleaning.html', label: 'Cleaning', ic: 8, section: 'nav_cleaning' },
    { key: 'selfcare', href: 'selfcare.html', label: 'Self-care', ic: 4, section: 'nav_selfcare' },
    { key: 'journal', href: 'journal.html', label: 'Journal', ic: 3, section: 'nav_journal' },
    { key: 'vision', href: 'vision.html', label: 'Vision board', ic: 7, section: 'nav_vision' },
  ] },
  { label: 'Focus & admin', items: [
    { key: 'focus', href: 'focus.html', label: 'Focus timer', ic: 2 },
    { key: 'study', href: 'study.html', label: 'Study timer', ic: 6 },
    { key: 'attendance', href: 'attendance.html', label: 'Attendance', ic: 8 },
    { key: 'insights', href: 'insights.html', label: 'Insights', ic: 3 },
    { key: 'assistant', href: 'assistant.html', label: 'Assistant', ic: 7 },
    { key: 'toolkit', href: 'toolkit.html', label: 'Toolkit', ic: 1, section: 'nav_toolkit' },
    { key: 'reminders', href: 'reminders.html', label: 'Reminders', ic: 4 },
    { key: 'customize', href: 'customize.html', label: 'Customize', ic: 5 },
  ] },
];

/* ---------- ONBOARDING (post-login, one-time) ---------- */
export function buildOnboardingClassic() {
  const main = `
  <main class="auth-page" id="main">
    <div class="auth2-card onb-card reveal-scale">
      <div class="auth2-left onb-left">
        <span class="tag butter" style="align-self:flex-start;margin-bottom:8px">Getting started</span>
        <div class="onb-progress" id="onb-progress" aria-hidden="true">
          <span class="on" data-dot="1"></span><span data-dot="2"></span><span data-dot="3"></span><span data-dot="4"></span>
        </div>
        <h1 id="onb-title">First, what should we call you?</h1>
        <p class="auth2-sub" id="onb-sub">Pick the name you want to see on your Today page. You can change it later in settings.</p>

        <form class="auth2-form" id="onb-form" novalidate>
          <!-- step 1: name -->
          <div class="onb-step on" data-step="1">
            <div class="auth2-inputwrap"><input class="auth2-input" id="onb-name" type="text" placeholder="Your name" autocomplete="name" aria-label="Your name"></div>
          </div>

          <!-- step 2: date of birth -->
          <div class="onb-step" data-step="2">
            <div class="auth2-inputwrap"><input class="auth2-input" id="onb-dob" type="date" aria-label="Date of birth"></div>
            <div class="age-result" id="onb-age-result" hidden role="status" aria-live="polite"></div>
            <label class="auth2-checkrow" id="onb-minor-row" hidden>
              <input type="checkbox" id="onb-minor-ack">
              <span>I am 13–17 years old and I confirm the <a href="minors.html">Under-18 Declaration</a> (no tracking, no ads, no paid features; parent/guardian consent required under DPDP §9).</span>
            </label>
            <label class="auth2-checkrow" id="onb-terms-row" hidden>
              <input type="checkbox" id="onb-terms">
              <span>I agree to the <a href="terms.html">Terms of Service</a> and <a href="privacy.html">Privacy Policy</a>, including how my date of birth is used for the age check.</span>
            </label>
          </div>

          <!-- step 3: course + goal -->
          <div class="onb-step" data-step="3">
            <div class="auth2-inputwrap"><input class="auth2-input" id="onb-course" type="text" placeholder="What are you studying? (e.g. B.Sc 1st year, Class 12 PCM)" aria-label="Course or class"></div>
            <div class="auth2-inputwrap">
              <select class="auth2-input" id="onb-goal" aria-label="Main goal this term">
                <option value="">Main goal — pick one</option>
                <option value="Semester / board exams">Semester / board exams</option>
                <option value="Entrance exam">Entrance exam (NEET / JEE / CUET / others)</option>
                <option value="Daily consistency">Daily consistency</option>
                <option value="Attendance fix">Get attendance back on track</option>
                <option value="Just organising my week">Just organising my week</option>
              </select>
            </div>
          </div>

          <!-- step 4: life areas -->
          <div class="onb-step" data-step="4">
            <div class="chip-grid" id="onb-areas">
              <label class="chip-check"><input type="checkbox" value="timetable" checked><span>Timetable</span></label>
              <label class="chip-check"><input type="checkbox" value="study" checked><span>Study timer</span></label>
              <label class="chip-check"><input type="checkbox" value="habits"><span>Habits</span></label>
              <label class="chip-check"><input type="checkbox" value="attendance"><span>Attendance</span></label>
              <label class="chip-check"><input type="checkbox" value="budget"><span>Budget</span></label>
              <label class="chip-check"><input type="checkbox" value="exams"><span>Exams &amp; revision</span></label>
            </div>
            <p class="auth2-fine" style="text-align:left;margin-top:4px">Only the areas you tick will show on your Today page. You can add more anytime.</p>
          </div>

          <p class="auth2-note" id="onb-msg" role="status" aria-live="polite" hidden></p>
          <div class="onb-actions">
            <button class="btn" type="button" id="onb-back" hidden>Back</button>
            <button class="auth2-submit" type="submit" id="onb-next" style="flex:1">Continue</button>
          </div>
        </form>
        <p class="auth2-fine">Step <span id="onb-stepnum">1</span> of 4 · takes about a minute · you can change this later in <a href="onboarding.html?edit=1">setup</a></p>
        <p class="auth2-bottom" id="onb-editback" hidden style="margin-top:4px"><a href="today.html">← Back to your Today page</a></p>
      </div>
      <aside class="auth2-right" style="background:var(--sage)">
        <div class="auth2-slide on" style="display:flex;flex-direction:column;align-items:center;gap:14px">
          <div class="onb-art" aria-hidden="true">
            <div class="onb-row"><span class="k">Today</span><span class="v">Your day</span></div>
            <div class="onb-line"></div><div class="onb-line w70"></div>
            <div class="onb-row" style="margin-top:10px"><span class="k">Study timer</span><span class="v">25 min</span></div>
            <div class="onb-line"></div><div class="onb-line w50"></div>
          </div>
          <p>Your answers set up your <b>Today page</b> — nothing is shared, nothing is tracked.</p>
        </div>
        <div class="auth2-dots"><button type="button" class="on" aria-label="Slide 1"></button></div>
      </aside>
      <span class="auth2-toast" id="auth-toast" role="status" aria-live="polite"></span>
    </div>
  </main>`;
  return publicShell({
    title: 'Set up your space', description: 'Set up your Personal Life OS space — name, course, goal and the areas you want on your Today page.',
    page: 'onboarding', bodyClass: 'auth-body', main, scripts: SCRIPTS.slice(0, 4),
  });
}

/* ---------- APP SHELL (signed-in area) ---------- */
const BOTTOM_TAB_MAP = {
  today: 'today',
  quest: 'quest', quests: 'quest', progress: 'quest',
  study: 'study', focus: 'study',
  community: 'community',
};
export function appShell({ title, page, heading, sub, body, active = 'today', extraScripts = [], extraHead = '' }) {
  const bottomActive = BOTTOM_TAB_MAP[active] || 'menu';
  return publicShell({
    title, description: 'Personal Life OS — your space.', page, bodyClass: 'public-body app-mode',
    active: bottomActive, appMode: true, extraHead,
    main: `
  <div class="and-appbar" id="and-appbar">
    <a class="and-appbar-brand" href="today.html" aria-label="Personal Life OS Today">
      <img src="assets/img/android/android-icon-192.png" alt="" width="30" height="30" loading="eager" decoding="async">
      <span class="and-appbar-title" id="and-appbar-title">${esc(title)}</span>
    </a>
    <div class="and-appbar-actions">
      <a class="and-appbar-av" id="and-appbar-av" href="account.html" aria-label="Account and data">OS</a>
      <button type="button" class="and-appbar-menu" id="and-appbar-menu" aria-label="Open all pages" aria-haspopup="dialog" aria-expanded="false">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      </button>
    </div>
  </div>
  <div class="app-side-scrim" id="app-side-scrim" hidden></div>
  <div class="app-wrap">
    <aside class="app-side" aria-label="App navigation">
      <a class="app-side-brand" href="index.html" aria-label="Personal Life OS home">
        <img src="assets/img/logo-mark.svg" alt="" width="32" height="32" loading="eager" decoding="async">
        <span><b>Personal Life OS</b><em>by Zefox</em></span>
      </a>
      <div class="app-side-user">
        <span class="app-avatar" id="app-avatar" aria-hidden="true">OS</span>
        <div><b id="app-user-name">…</b><small id="app-user-email">…</small></div>
      </div>
      <div class="app-nav">
        ${NAV_GROUPS.map((g) => `<span class="nav-group">${g.label}</span>
        ${g.items.map((it) => `<a href="${it.href}" data-nav="${it.key}"${it.section ? ` data-section="${it.section}"` : ''} class="${active === it.key ? 'on' : ''}"><span class="nav-ico i${it.ic}" aria-hidden="true">${navSvg(it.key)}</span><span class="nav-txt">${it.label}</span></a>`).join('\n        ')}`).join('\n        ')}
      </div>
      <div class="app-side-foot">
        <a href="community.html">Study community</a>
        <a href="share.html">Share &amp; invite</a>
        <a href="download.html#android" class="app-side-android" data-android-download><img src="assets/img/android/android-icon-192.png" alt="" width="18" height="18" loading="lazy" decoding="async">Get the Android app</a>
        <a href="onboarding.html?redo=1">Quick start</a>
        <a href="onboarding-classic.html?edit=1">Edit setup</a>
        <button type="button" id="side-feedback">Beta feedback</button>
        <a href="account.html" data-nav="account">Account &amp; data</a>
        <a href="admin.html" data-nav="admin" id="side-admin" hidden></a>
        <a href="index.html">Public site</a>
        <button type="button" id="today-logout">Log out</button>
      </div>
    </aside>
    <main class="app-main" id="main">
      <header class="app-head">
        <div>
          <span class="tag sage" id="today-tag">Loading…</span>
          <h1 id="today-hello">${esc(heading)}</h1>
          <p class="app-sub" id="today-sub">${esc(sub)}</p>
        </div>
        <div class="app-head-side">
          <span class="app-date" id="today-date"></span>
          <div class="app-head-chips" id="app-chips" aria-label="Your quick stats"></div>
        </div>
      </header>
      ${body}
      <div class="lite-card setup-bar" id="today-setup" hidden style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <span>Your profile is not finished yet — add your course and goal (optional).</span>
        <a class="btn butter" href="onboarding-classic.html?edit=1">Finish setup</a>
      </div>
    </main>
  </div>
  <p class="app-lite-note" id="today-guest" hidden>You are not logged in. <a href="login.html?next=today.html">Log in</a> to open your space.</p>`,
    scripts: SCRIPTS.concat(extraScripts),
  });
}

/* ---------- TODAY ---------- */
export function buildToday() {
  const body = `
      <div class="lite-card q-mini" id="today-quest" hidden>
        <span class="q-mini-tag">Second Brain Quest</span>
        <b id="today-quest-line">Level 1</b>
        <a class="btn primary sm" href="quest.html">Open Quest home</a>
      </div>

      <div class="lite-card focus-bar" id="card-areas" hidden style="margin-bottom:16px">
        <span class="focus-label">Focus areas</span>
        <div class="chip-grid" id="today-areas"></div>
        <a class="focus-edit" href="onboarding.html?edit=1">Change</a>
      </div>

      <div class="app-grid">
        <section class="lite-card app-card" id="card-tasks">
          <div class="app-card-head"><h3>Today's tasks</h3><span class="app-count" id="tasks-count"></span></div>
          <form class="app-add" id="task-form" novalidate>
            <input class="auth2-input" id="task-title" type="text" placeholder="Add a task — e.g. Revise Thermo unit 3" maxlength="200" aria-label="Task title" autocomplete="off">
            <button class="btn primary sm" type="submit">Add</button>
          </form>
          <ul class="task-list" id="task-list"></ul>
          <p class="app-empty" id="task-empty">No tasks for today yet. Add your first one above.</p>
          <p class="auth2-note" id="task-msg" role="status" aria-live="polite" hidden></p>
        </section>

        <section class="lite-card app-card" id="card-study" hidden>
          <div class="app-card-head"><h3>Study timer</h3><span class="app-count" id="today-study-total"></span></div>
          <p class="app-empty" id="today-study-empty">Start a locked focus session and your minutes land here.</p>
          <ul class="block-list" id="today-study-list"></ul>
          <a class="btn butter sm" href="study.html" style="margin-top:10px;display:inline-flex">Open study timer</a>
        </section>

        <section class="lite-card app-card" id="card-blocks">
          <div class="app-card-head"><h3>Today's timetable</h3><span class="app-count" id="blocks-count"></span></div>
          <ul class="block-list" id="block-list"></ul>
          <p class="app-empty" id="block-empty">No classes for today yet — add them in your <a href=\"timetable.html\">weekly timetable</a>.</p>
        </section>

        <section class="lite-card app-card" id="card-profile">
          <div class="app-card-head"><h3>Your profile</h3><a class="app-count link" href="onboarding.html?edit=1">Edit</a></div>
          <dl class="lite-dl">
            <dt>Name</dt><dd id="today-name">—</dd>
            <dt>Email</dt><dd id="today-email">—</dd>
            <dt>Course</dt><dd id="today-course">—</dd>
            <dt>Goal</dt><dd id="today-goal">—</dd>
          </dl>
        </section>
      </div>`;
  return appShell({ title: 'Today', page: 'today', heading: 'One moment…', sub: 'Your space is loading.', body, active: 'today' });
}


/* ---------- TIMETABLE (weekly schedule builder) ---------- */
export function buildTimetable() {
  const body = `
      <p class="tt-lead">Your week at a glance — add your classes and study blocks once, and they show up on your Today page automatically.</p>
      <div class="tt-layout">
        <section class="tt-week" id="tt-week" aria-live="polite"></section>
        <aside class="tt-side">
          <section class="lite-card tt-form-card">
            <div class="app-card-head"><h3 id="tt-form-title">Add a block</h3><span class="app-count" id="tt-count"></span></div>
            <form class="tt-form" id="tt-form" novalidate>
              <input type="hidden" id="tt-id">
              <label class="tt-lab">Day
                <select class="auth2-input" id="tt-day">
                  <option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option>
                  <option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option><option value="7">Sunday</option>
                </select>
              </label>
              <div class="tt-times">
                <label class="tt-lab">From <input class="auth2-input" id="tt-start" type="time" step="300" value="09:00"></label>
                <label class="tt-lab">To <input class="auth2-input" id="tt-end" type="time" step="300" value="10:00"></label>
              </div>
              <label class="tt-lab">What is it?
                <input class="auth2-input" id="tt-title" type="text" maxlength="120" placeholder="e.g. Thermodynamics class" autocomplete="off">
              </label>
              <label class="tt-lab">Subject / room <small>(optional)</small>
                <input class="auth2-input" id="tt-subject" type="text" maxlength="80" placeholder="e.g. ME-201 · Room 204" autocomplete="off">
              </label>
              <div class="tt-lab">Colour
                <div class="tt-tints" id="tt-tint" role="radiogroup" aria-label="Block colour">
                  <button type="button" data-tint="sage" class="on" aria-label="Sage"></button>
                  <button type="button" data-tint="butter" aria-label="Butter"></button>
                  <button type="button" data-tint="blush" aria-label="Blush"></button>
                  <button type="button" data-tint="sky" aria-label="Sky"></button>
                  <button type="button" data-tint="peach" aria-label="Peach"></button>
                  <button type="button" data-tint="lavender" aria-label="Lavender"></button>
                </div>
              </div>
              <p class="auth2-note" id="tt-msg" role="status" aria-live="polite" hidden></p>
              <div class="onb-actions">
                <button class="auth2-submit" type="submit" id="tt-save">Add to week</button>
                <button class="btn" type="button" id="tt-cancel" hidden>Cancel</button>
              </div>
            </form>
          </section>
          <section class="lite-card tt-goals">
            <div class="app-card-head"><h3>Goals this week</h3><a class="app-count link" href="onboarding.html?edit=1">Edit goal</a></div>
            <p class="tt-goal-line" id="tt-goal">—</p>
            <p class="auth2-fine" style="text-align:left;margin-top:6px">These blocks appear automatically in <a href="today.html">Today</a> and <a href="calendar.html">Calendar</a> alongside your quests and bills. Edit or remove any block here.</p>
          </section>
        </aside>
      </div>`;
  return appShell({
    title: 'Weekly timetable', page: 'timetable',
    heading: 'Weekly schedule', sub: 'Classes and study blocks for the whole week.', body, active: 'timetable',
  });
}

/* ---------- TASKS (full list) ---------- */
export function buildTasks() {
  const body = `
      <div class="app-grid">
        <section class="lite-card app-card" id="card-tasks">
          <div class="app-card-head"><h3>All tasks</h3><div class="row" style="gap:10px;align-items:baseline"><span class="app-count" id="tasks-count"></span><a class="app-count link" href="quests.html">Quest Top 3 →</a></div></div>
          <form class="app-add" id="task-form" novalidate>
            <input class="auth2-input" id="task-title" type="text" placeholder="Add a task — e.g. Revise Thermo unit 3" maxlength="200" aria-label="Task title" autocomplete="off">
            <input class="auth2-input t-date" id="task-due" type="date" aria-label="Due date">
            <button class="btn primary sm" type="submit">Add</button>
          </form>
          <ul class="task-list" id="task-list"></ul>
          <p class="app-empty" id="task-empty">No tasks yet. Add your first one above.</p>
          <p class="auth2-note" id="task-msg" role="status" aria-live="polite" hidden></p>
        </section>
      </div>`;
  return appShell({ title: 'Tasks', page: 'tasks', heading: 'Tasks', sub: 'Everything you need to get done.', body, active: 'tasks' });
}


/* ---------- STUDY TIMER (Step 4) ---------- */
export function buildStudy() {
  const body = `
      <div class="st-layout">
        <section class="st-stage lite-card" aria-live="polite">
          <div class="st-ring-wrap">
            <svg class="st-ring" viewBox="0 0 220 220" aria-hidden="true">
              <circle class="st-ring-bg" cx="110" cy="110" r="96"></circle>
              <circle class="st-ring-fg" id="st-ring-fg" cx="110" cy="110" r="96"></circle>
            </svg>
            <div class="st-readout">
              <div class="st-time" id="st-time">25:00</div>
              <div class="st-state" id="st-state">Ready to focus</div>
              <div class="st-lock" id="st-lock">LOCKED</div>
            </div>
          </div>

          <div class="st-setup" id="st-setup">
            <div class="st-presets" id="st-presets" role="group" aria-label="Session length">
              <button type="button" data-preset="15">15 min</button>
              <button type="button" data-preset="25" class="on">25 min</button>
              <button type="button" data-preset="45">45 min</button>
              <button type="button" data-preset="60">1 hour</button>
              <button type="button" data-preset="custom">Custom</button>
            </div>
            <div class="st-custom" id="st-custom" hidden>
              <label class="tt-lab">Minutes <input class="auth2-input" id="st-custom-min" type="number" min="5" max="180" step="5" value="30"></label>
            </div>
            <div class="st-fields">
              <label class="tt-lab">What are you studying? <small>(optional)</small>
                <input class="auth2-input" id="st-label" type="text" maxlength="60" placeholder="e.g. Thermodynamics — unit 3" autocomplete="off">
              </label>
              <label class="tt-lab">Subject <small>(optional)</small>
                <input class="auth2-input" id="st-subject" type="text" maxlength="40" placeholder="e.g. Physics" autocomplete="off">
              </label>
            </div>
            <label class="auth2-checkrow st-strict">
              <input type="checkbox" id="st-strict">
              <span><b>Strict mode (lock)</b> — once you start, the only way out is to finish. No pause, no cancel. Until then the timer stays locked to this tab.</span>
            </label>
            <button class="auth2-submit st-start" type="button" id="st-start">Start focus lock</button>
            <p class="auth2-fine" style="text-align:left">Keep this tab open during a session. If you switch away or close it, the session ends and is saved as unfinished in strict mode.</p>
          </div>

          <div class="st-running" id="st-running" hidden>
            <div class="st-run-actions">
              <button class="btn" type="button" id="st-pause">Pause</button>
              <button class="btn" type="button" id="st-giveup" hidden>End session</button>
              <button class="btn butter" type="button" id="st-add5">+5 min</button>
            </div>
            <p class="st-strict-note" id="st-strict-note" hidden>Strict lock is on — you can only add time, not reduce it. Ending early marks the session as incomplete.</p>
            <button class="auth2-submit st-start" type="button" id="st-stop" hidden>Stop &amp; save session</button>
          </div>
          <p class="auth2-note" id="st-msg" role="status" aria-live="polite" hidden></p>
        </section>

        <aside class="st-side">
          <section class="lite-card app-card">
            <div class="app-card-head"><h3>This week</h3><span class="app-count" id="st-week-total"></span></div>
            <div class="st-week-chart" id="st-week-chart" aria-hidden="true"></div>
            <p class="app-empty" id="st-week-empty">Finish a session and your week appears here.</p>
          </section>
          <section class="lite-card app-card">
            <div class="app-card-head"><h3>Recent sessions</h3><span class="app-count" id="st-session-count"></span></div>
            <ul class="block-list" id="st-sessions"></ul>
            <p class="app-empty" id="st-sessions-empty">No sessions yet.</p>
          </section>
        </aside>
      </div>`;
  return appShell({
    title: 'Study timer', page: 'study', heading: 'Study timer', sub: 'A focus session that stays locked until the clock says so.', body, active: 'study',
  });
}


/* ---------- HABITS (bullet-journal calendar style) ---------- */
export function buildHabits() {
  const body = `
      <div class="hb-top">
        <section class="lite-card hb-card">
          <div class="app-card-head"><h3>My habits</h3><span class="app-count" id="hb-count"></span></div>
          <form class="app-add hb-add" id="hb-form" novalidate>
            <input class="auth2-input" id="hb-name" type="text" maxlength="60" placeholder="Add a habit — e.g. Read 20 pages" aria-label="Habit name" autocomplete="off">
            <button class="btn primary sm" type="submit">Add</button>
          </form>
          <div class="hb-tints" id="hb-tint" role="radiogroup" aria-label="Sticker colour">
            <button type="button" data-tint="butter" class="on" aria-label="Butter"></button>
            <button type="button" data-tint="blush" aria-label="Blush"></button>
            <button type="button" data-tint="sage" aria-label="Sage"></button>
            <button type="button" data-tint="sky" aria-label="Sky"></button>
            <button type="button" data-tint="peach" aria-label="Peach"></button>
            <button type="button" data-tint="lavender" aria-label="Lavender"></button>
            <span class="hb-tints-lab">Sticker colour</span>
          </div>
          <ul class="hb-list" id="hb-list"></ul>
          <p class="app-empty" id="hb-empty">No habits yet. Add one above — a habit is a small thing you repeat.</p>
          <p class="auth2-note" id="hb-msg" role="status" aria-live="polite" hidden></p>
        </section>

        <section class="lite-card hb-card">
          <div class="app-card-head"><h3 id="hb-sum-title">Today</h3><span class="app-count" id="hb-today-count"></span></div>
          <ul class="hb-today" id="hb-today"></ul>
          <p class="app-empty" id="hb-today-empty">Add a habit first — then it shows up here each day.</p>
        </section>
      </div>

      <section class="lite-card hb-cal-card">
        <div class="hb-cal-head">
          <h3>Habit calendar</h3>
          <div class="hb-cal-nav">
            <button type="button" class="hb-cal-btn" id="hb-prev" aria-label="Previous month">←</button>
            <span class="hb-cal-month" id="hb-month">—</span>
            <button type="button" class="hb-cal-btn" id="hb-next" aria-label="Next month">→</button>
          </div>
        </div>
        <div class="hb-cal-week"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
        <div class="hb-cal" id="hb-cal" aria-live="polite"></div>
        <div class="hb-legend"><span class="hb-leg"><b class="dot dot-done"></b>done</span><span class="hb-leg"><b class="dot dot-partial"></b>some</span><span class="hb-leg"><b class="dot dot-none"></b>nothing</span></div>
      </section>

      <section class="lite-card hb-cal-card q-card" id="hb14-card">
        <div class="app-card-head"><h3>Last 14 days</h3><span class="app-count" id="hb14-count"></span></div>
        <p class="q-sub">Tap any square to fix a day. Missed a day? Skip it — the weekly average still works.</p>
        <div class="q-h14" id="hb14-grid" aria-live="polite"></div>
        <p class="app-empty" id="hb14-empty">Add a habit and it shows up here as a row.</p>
        <p class="auth2-note" id="hb14-msg" role="status" aria-live="polite" hidden></p>
      </section>

      <div class="in-grid" style="margin-top:16px">
        <section class="lite-card in-card q-card" id="hb14-weeks-card">
          <div class="app-card-head"><h3>Weekly results</h3><span class="app-count" id="hb14-weeks-count"></span></div>
          <div class="q-bars" id="hb14-weeks" aria-label="Percentage of habits done each week"></div>
          <p class="app-empty" id="hb14-weeks-empty">Tick a few habits and your weeks show up here.</p>
        </section>

        <section class="lite-card in-card q-card" id="hb14-mood-card">
          <div class="app-card-head"><h3>Energy &amp; mood</h3><span class="app-count">Last 14 days</span></div>
          <div class="q-lines" id="hb14-mood" aria-label="Energy, sleep and mood from your check-ins"></div>
          <p class="app-empty" id="hb14-mood-empty">No check-ins yet — do the morning check-in on <a href="quest.html">Quest home</a>.</p>
        </section>

        <section class="lite-card in-card q-card in-wide" id="hb14-month-card">
          <div class="app-card-head"><h3 id="hb14-month-title">This month in colour</h3><span class="app-count" id="hb14-month-count"></span></div>
          <div class="q-mheat" id="hb14-month" aria-live="polite"></div>
          <div class="hb-legend q-mlegend"><span class="q-mleg"><i class="q-sw s1"></i>1 Rough</span><span class="q-mleg"><i class="q-sw s2"></i>2 Meh</span><span class="q-mleg"><i class="q-sw s3"></i>3 Okay</span><span class="q-mleg"><i class="q-sw s4"></i>4 Good</span><span class="q-mleg"><i class="q-sw s5"></i>5 Great</span></div>
          <p class="q-tiny">Colour = mood from your check-ins. Spot the days that drain you.</p>
        </section>
      </div>`;
  return appShell({
    title: 'Habits', page: 'habits', heading: 'Habits', sub: 'No streak shame. Missed a day? Skip it, the weekly average still works.', body, active: 'habits',
  });
}

/* ---------- ATTENDANCE ---------- */
export function buildAttendance() {
  const body = `
      <div class="at-layout">
        <section class="lite-card at-card">
          <div class="app-card-head"><h3>Subjects</h3><span class="app-count" id="at-count"></span></div>
          <form class="app-add" id="at-form" novalidate>
            <input class="auth2-input" id="at-subject" type="text" maxlength="60" placeholder="Add a subject — e.g. Thermodynamics" aria-label="Subject" autocomplete="off">
            <input class="auth2-input at-target" id="at-target" type="number" min="1" max="100" value="75" aria-label="Attendance target percent" title="Target % (default 75%)">
            <button class="btn primary sm" type="submit">Add</button>
          </form>
          <p class="auth2-fine" style="text-align:left;margin-top:-4px">Target % — usually 75% (many colleges require it).</p>
          <ul class="hb-list" id="at-list"></ul>
          <p class="app-empty" id="at-empty">No subjects yet. Add the ones you need to track.</p>
          <p class="auth2-note" id="at-msg" role="status" aria-live="polite" hidden></p>
        </section>

        <section class="lite-card at-card" id="at-mark-card" hidden>
          <div class="app-card-head"><h3>Mark attendance</h3><span class="app-count" id="at-mark-subject"></span></div>
          <p class="at-date-lab" id="at-mark-date"></p>
          <div class="at-status" id="at-status" role="group" aria-label="Attendance status">
            <button type="button" data-status="present" class="on">Present</button>
            <button type="button" data-status="absent">Absent</button>
            <button type="button" data-status="cancelled">Class cancelled</button>
          </div>
          <button class="auth2-submit" type="button" id="at-save">Save today’s attendance</button>
          <p class="auth2-fine" style="text-align:left">One entry per subject per day — saving again updates today’s entry.</p>
        </section>
      </div>`;
  return appShell({
    title: 'Attendance', page: 'attendance', heading: 'Attendance', sub: 'Present, absent or cancelled — with the percentage and how many classes you can miss.', body, active: 'attendance',
  });
}


/* ---------- BUDGET (Step 6, light) ---------- */
export function buildBudget() {
  const cats = [
    ['food', 'Food'], ['travel', 'Travel'], ['stationery', 'Stationery'], ['recharge', 'Recharge'],
    ['fun', 'Fun'], ['health', 'Health'], ['other', 'Other'],
  ];
  const body = `
      <div class="bg-top">
        <section class="lite-card bg-card">
          <div class="hb-cal-head">
            <h3>This month</h3>
            <div class="hb-cal-nav">
              <button type="button" class="hb-cal-btn" id="bg-prev" aria-label="Previous month">←</button>
              <span class="hb-cal-month" id="bg-month">—</span>
              <button type="button" class="hb-cal-btn" id="bg-next" aria-label="Next month">→</button>
            </div>
          </div>
          <div class="bg-total"><span class="bg-total-lab">Spent</span><span class="bg-total-amt" id="bg-spent">₹0</span></div>
          <div class="bg-meter"><i id="bg-meter-fill"></i></div>
          <p class="bg-meter-line" id="bg-budget-line">Set a monthly budget to see how much is left.</p>
          <form class="app-add bg-budget-row" id="bg-budget-form" novalidate>
            <input class="auth2-input" id="bg-budget" type="number" inputmode="numeric" min="0" step="1" placeholder="Monthly budget (₹)" aria-label="Monthly budget in rupees">
            <button class="btn primary sm" type="submit">Save</button>
          </form>
          <div class="bg-stats">
            <div><b id="bg-avg">₹0</b><span>daily average</span></div>
            <div><b id="bg-count">0</b><span>entries</span></div>
            <div><b id="bg-top-cat">—</b><span>top category</span></div>
          </div>
        </section>

        <section class="lite-card bg-card">
          <div class="app-card-head"><h3>Add an expense</h3></div>
          <form id="bg-form" novalidate>
            <div class="bg-form-row">
              <label class="bg-amt-wrap"><span>₹</span><input id="bg-amt" type="number" inputmode="decimal" step="0.01" min="0.01" placeholder="0" aria-label="Amount in rupees" required></label>
              <input class="auth2-input" id="bg-date" type="date" aria-label="Date">
            </div>
            <div class="bg-cats" id="bg-cats" role="radiogroup" aria-label="Category">
              ${cats.map(([id, label], i) => `<button type="button" data-cat="${id}" class="bg-cat tint-${id}${i === 0 ? ' on' : ''}"><i class="dot tint-${id}"></i>${label}</button>`).join('')}
            </div>
            <input class="auth2-input" id="bg-note" type="text" maxlength="80" placeholder="Note (optional) — e.g. canteen lunch" aria-label="Note" autocomplete="off">
            <button class="auth2-submit" type="submit">Add expense</button>
          </form>
          <p class="auth2-note" id="bg-msg" role="status" aria-live="polite" hidden></p>
        </section>
      </div>

      <div class="bg-bottom">
        <section class="lite-card bg-card">
          <div class="app-card-head"><h3>Money out</h3><span class="app-count" id="bg-list-count"></span></div>
          <ul class="bg-list" id="bg-list"></ul>
          <p class="app-empty" id="bg-empty">No expenses in this month yet. Add your first one — even ₹20 chai counts.</p>
        </section>

        <section class="lite-card bg-card">
          <div class="app-card-head"><h3>By category</h3></div>
          <ul class="bg-bars" id="bg-bars"></ul>
          <p class="app-empty" id="bg-bars-empty">No spending to break down yet.</p>
        </section>
      </div>
${budgetExtrasHTML()}`;
  return appShell({
    title: 'Budget', page: 'budget', heading: 'Budget', sub: 'Monthly kharcha, simple — where the money went, and what is left.', body, active: 'budget',
  });
}


/* ====================================================================== */
/* BUDGET EXTRAS (appended to the existing Budget page body)               */
/* ====================================================================== */
function budgetExtrasHTML() {
  const cats = [['food', 'Food', '#e8896b'], ['travel', 'Travel', '#6f9ceb'], ['stationery', 'Stationery', '#9b86e8'], ['recharge', 'Recharge', '#4fb383'], ['fun', 'Fun', '#e7b23c'], ['health', 'Health', '#d9739a'], ['other', 'Other', '#4aa8b8']];
  return `
      <div class="m2-stats" id="bgx-stats">
        <div class="m2-stat"><b id="bgx-in">₹0</b><span>money in (this month)</span></div>
        <a class="m2-stat" href="reminders.html" style="text-decoration:none;color:inherit"><b id="bgx-bills">₹0</b><span>bills due · view reminders →</span></a>
        <div class="m2-stat"><b id="bgx-spent">₹0</b><span>spent (this month)</span></div>
        <div class="m2-stat"><b id="bgx-left">₹0</b><span>left (in − out)</span></div>
      </div>

      <div class="m2-inline" style="max-width:640px">
        <label class="tt-lab">Money in — amount ₹ <input class="auth2-input" id="bgx-in-amt" type="number" min="0.01" step="0.01" placeholder="e.g. 8000"></label>
        <label class="tt-lab">On <input class="auth2-input" id="bgx-in-date" type="date"></label>
        <label class="tt-lab">Note <input class="auth2-input" id="bgx-in-note" maxlength="60" placeholder="e.g. Pocket money"></label>
        <button type="button" class="btn primary sm" id="bgx-in-save" style="align-self:flex-end">Add money in</button>
      </div>
      <p class="auth2-note" id="bgx-msg" role="status" aria-live="polite" hidden></p>

      <div class="bg-x" style="margin-top:14px">
        <section class="lite-card bg-card">
          <div class="app-card-head"><h3>Money calendar</h3><span class="app-count" id="bgx-cal-month"></span></div>
          <p class="q-sub">Har din kitna kharch hua — tap karke us din ka detail dekho.</p>
          <div class="bg-cal" id="bgx-cal"></div>
          <div class="bg-legend" id="bgx-cal-legend"></div>
          <p class="app-empty" id="bgx-cal-empty">Is mahine koi kharche nahi — pehla expense add karo.</p>
        </section>

        <section class="lite-card bg-card">
          <div class="app-card-head"><h3>Spending share</h3><span class="app-count" id="bgx-donut-count"></span></div>
          <div class="bg-donut" id="bgx-donut"><span><b id="bgx-donut-total">₹0</b><small>spent</small></span></div>
          <div id="bgx-donut-cats"></div>
          <div class="bg-legend" id="bgx-donut-legend"></div>
        </section>

        <section class="lite-card bg-card" style="grid-column:1 / -1">
          <div class="app-card-head"><h3>Last 6 months</h3><span class="app-count" id="bgx-m6-count"></span></div>
          <p class="q-sub">Spent har mahine — pattern dikhta hai?</p>
          <div class="rm-chart" id="bgx-months"></div>
          <p class="app-empty" id="bgx-m6-empty">Abhi chart ke liye data nahi.</p>
        </section>
      </div>`;
}

/* ---------- INSIGHTS / DASHBOARD (Step 7) ---------- */
export function buildInsights() {
  const mods = [
    ['timetable', 'Timetable'], ['tasks', 'Tasks'], ['study', 'Study timer'],
    ['habits', 'Habits'], ['attendance', 'Attendance'], ['budget', 'Budget'],
  ];
  const body = `
      <div class="in-sums" id="in-sums">
        <a class="in-sum lite-card" href="tasks.html"><span class="in-sum-lab">Tasks done this week</span><b id="in-sum-tasks">—</b><em id="in-sum-tasks-sub">pending: —</em></a>
        <a class="in-sum lite-card" href="study.html"><span class="in-sum-lab">Study this week</span><b id="in-sum-study">—</b><em id="in-sum-study-sub">today: —</em></a>
        <a class="in-sum lite-card" href="habits.html"><span class="in-sum-lab">Habits this week</span><b id="in-sum-habits">—</b><em id="in-sum-habits-sub">best streak: —</em></a>
        <a class="in-sum lite-card" href="attendance.html"><span class="in-sum-lab">Attendance</span><b id="in-sum-att">—</b><em id="in-sum-att-sub">—</em></a>
        <a class="in-sum lite-card" href="budget.html"><span class="in-sum-lab">Spent this month</span><b id="in-sum-spend">—</b><em id="in-sum-spend-sub">—</em></a>
      </div>

      <div class="in-grid">
        <section class="lite-card in-card in-wide">
          <div class="hb-cal-head">
            <h3>Study minutes — last 14 days</h3>
            <span class="app-count" id="in-study-total"></span>
          </div>
          <div class="in-chart" id="in-study-chart" aria-label="Study minutes per day chart"></div>
          <p class="app-empty" id="in-study-empty">No study sessions yet. Run the timer once and this chart fills up.</p>
        </section>

        <section class="lite-card in-card">
          <div class="app-card-head"><h3>Habit streaks</h3><span class="app-count" id="in-habit-count"></span></div>
          <ul class="in-habits" id="in-habit-list"></ul>
          <p class="app-empty" id="in-habit-empty">No habits yet. Add one on the Habits page.</p>
        </section>

        <section class="lite-card in-card">
          <div class="app-card-head"><h3>Attendance — last 30 days</h3><span class="app-count" id="in-att-count"></span></div>
          <ul class="in-att" id="in-att-list"></ul>
          <p class="app-empty" id="in-att-empty">No attendance marked yet. Mark a class on the Attendance page.</p>
        </section>

        <section class="lite-card in-card">
          <div class="app-card-head"><h3>Tasks — last 7 days</h3><span class="app-count" id="in-task-total"></span></div>
          <div class="in-chart in-chart-sm" id="in-task-chart"></div>
          <p class="app-empty" id="in-task-empty">No tasks completed in the last 7 days.</p>
        </section>

        <section class="lite-card in-card">
          <div class="app-card-head"><h3>Week &amp; report preferences</h3><a class="app-count link" href="customize.html">Customize app →</a></div>
          <form id="in-settings" novalidate>
            <label class="in-lab" for="in-weekstart">Week starts on</label>
            <select class="auth2-input" id="in-weekstart">
              <option value="1">Monday</option>
              <option value="0">Sunday</option>
            </select>
            <span class="in-lab">Areas shown in summary</span>
            <div class="in-mods" id="in-mods">
              ${mods.map(([id, label]) => `<label class="in-mod"><input type="checkbox" value="${id}" checked><span>${label}</span></label>`).join('')}
            </div>
            <button class="auth2-submit" type="submit">Save preferences</button>
          </form>
          <p class="auth2-note" id="in-msg" role="status" aria-live="polite" hidden></p>
        </section>
      </div>`;
  return appShell({
    title: 'Insights', page: 'insights', heading: 'Insights', sub: 'Your week at a glance — study, habits, attendance, tasks and kharcha.', body, active: 'insights',
  });
}


/* ---------- ACCOUNT & DATA (Step 8, DPDP) ---------- */
export function buildAccount() {
  const body = `
      <div class="ac-grid">
        <section class="lite-card ac-card">
          <div class="app-card-head"><h3>Download my data</h3><span class="app-count">JSON</span></div>
          <p class="ac-lead">Get everything this account holds — profile, timetable, tasks, study sessions, habits, attendance, budget, Second Brain Quest records (quests, check-ins, brain dump, focus sessions, wins, reminders, vision, XP history) and consents — in one JSON file you can keep.</p>
          <ul class="ac-list">
            <li><b>Profile</b> — name, DOB, course, goal, focus areas</li>
            <li><b>Timetable, tasks, study sessions</b></li>
            <li><b>Habits, attendance, budget expenses</b></li>
            <li><b>Second Brain Quest</b> — quests, check-ins (energy, sleep, mood), brain dump notes, focus sessions, parked distractions, wins, reminders, vision, XP history</li>
            <li><b>Consents</b> — what you agreed to and when</li>
          </ul>
          <button class="auth2-submit" type="button" id="ac-export">Download my data (JSON)</button>
          <p class="bk-warn" role="note"><b>Plain-text file:</b> this export is not encrypted and contains your private profile, journal and budget entries. Store it safely and do not share it publicly.</p>
          <p class="auth2-note" id="ac-export-msg" role="status" aria-live="polite" hidden></p>
          <p class="auth2-fine" style="text-align:left">The file is created on your device from your own data — nothing is emailed anywhere.</p>
        </section>

        <section class="lite-card ac-card ac-danger">
          <div class="app-card-head"><h3>Delete my account</h3><span class="app-count">Irreversible</span></div>
          <p class="ac-lead">This deletes your account and every row of your data permanently. Download your data first if you want a copy.</p>
          <ul class="ac-list">
            <li>Profile, timetable, tasks, study sessions</li>
            <li>Habits + their history, attendance, budget</li>
            <li>Second Brain Quest records — quests, check-ins, brain dump, focus sessions, wins, reminders, vision, XP history</li>
            <li>Consents, settings and your sign-in account</li>
          </ul>
          <label class="ac-check" for="ac-confirm"><input type="checkbox" id="ac-confirm">
            <span>I understand this is permanent and cannot be undone.</span></label>
          <label class="in-lab" for="ac-type">Type <b>DELETE</b> to confirm</label>
          <input class="auth2-input" id="ac-type" type="text" maxlength="10" placeholder="DELETE" autocomplete="off" autocapitalize="characters">
          <button class="auth2-submit ac-del-btn" type="button" id="ac-delete" disabled>Delete my account permanently</button>
          <p class="auth2-note" id="ac-del-msg" role="status" aria-live="polite" hidden></p>
          <p class="auth2-fine" style="text-align:left">Takes effect immediately — no waiting for an email. You will be signed out and your data is gone.</p>
        </section>
      </div>

      <section class="lite-card ac-card ac-foot">
        <p>Prefer email? You can also use the <a href="data-requests.html">Data Requests</a> page for access, correction, erasure or to withdraw consent — we respond within the timelines under the DPDP Act, 2023.</p>
      </section>`;
  return appShell({
    title: 'Account & data', page: 'account', heading: 'Account & data', sub: 'Take a copy of your data, or delete your account — your call, under DPDP.', body, active: 'account',
  });
}


/* ---------- ADMIN: operator panel (Step 16) — all data via the admin-api Edge Function ---------- */
export function buildAdmin() {
  /* Neutral shell only. The operator markup is NOT in this page (or anywhere in dist/): admin.js fetches it
     from public.zefox_admin_ui, whose RLS policy returns the row only when the caller's Firebase uid is in
     zefox_admins. Every server call goes through admin-api, which verifies the token + admin row again. */
  const body = `
      <section class="lite-card" id="ad-shell">
        <h3>Account tools</h3>
        <p class="ac-lead">Checking your access…</p>
      </section>`;
  return appShell({
    title: 'Account', page: 'account', heading: 'Account', sub: 'Your account tools.', body, active: 'account',
    extraScripts: ['assets/js/admin.js'],
  });
}
