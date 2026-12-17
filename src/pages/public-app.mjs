/* Personal Life OS — signed-in pages: onboarding + app shell (Today). */
import { publicShell, esc } from '../../scripts/lib/html.mjs';

const SCRIPTS = ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js', 'assets/js/app-lite.js'];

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
            <div class="auth2-inputwrap"><input class="auth2-input" id="onb-dob" type="date" max="2026-12-16" aria-label="Date of birth"></div>
            <div class="age-result" id="onb-age-result" hidden role="status" aria-live="polite"></div>
            <label class="auth2-checkrow" id="onb-minor-row" hidden>
              <input type="checkbox" id="onb-minor-ack">
              <span>I am 13–17 years old and I confirm the <a href="minors.html">Under-18 Declaration</a> recorded at signup.</span>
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
function appShell({ title, page, heading, sub, body, active = 'today', extraScripts = [] }) {
  return publicShell({
    title, description: 'Personal Life OS — your space.', page, bodyClass: 'public-body app-mode',
    main: `
  <div class="app-wrap">
    <aside class="app-side" aria-label="App navigation">
      <div class="app-side-user">
        <span class="app-avatar" id="app-avatar" aria-hidden="true">OS</span>
        <div><b id="app-user-name">…</b><small id="app-user-email">…</small></div>
      </div>
      <div class="app-nav">
        <a href="today.html" data-nav="today" class="${active === 'today' ? 'on' : ''}">Today</a>
        <a href="timetable.html" data-nav="timetable" class="${active === 'timetable' ? 'on' : ''}">Timetable</a>
        <a href="tasks.html" data-nav="tasks" class="${active === 'tasks' ? 'on' : ''}">Tasks</a>
        <a href="study.html" data-nav="study" class="${active === 'study' ? 'on' : ''}">Study timer</a>
        <a href="habits.html" data-nav="habits" class="${active === 'habits' ? 'on' : ''}">Habits</a>
        <a href="attendance.html" data-nav="attendance" class="${active === 'attendance' ? 'on' : ''}">Attendance</a>
        <a href="budget.html" data-nav="budget" class="${active === 'budget' ? 'on' : ''}">Budget</a>
        <a href="insights.html" data-nav="insights" class="${active === 'insights' ? 'on' : ''}">Insights</a>
      </div>
      <div class="app-side-foot">
        <a href="onboarding.html?redo=1">Quick start</a>
        <a href="onboarding-classic.html?edit=1">Edit setup</a>
        <button type="button" id="side-feedback">Beta feedback</button>
        <a href="account.html" data-nav="account">Account &amp; data</a>
        <a href="admin.html" data-nav="admin" id="side-admin" hidden>Admin</a>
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
        <span class="app-date" id="today-date"></span>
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
            <p class="auth2-fine" style="text-align:left;margin-top:6px">A calendar view and drag-and-drop come in later steps. You can edit every block here today.</p>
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
          <div class="app-card-head"><h3>All tasks</h3><span class="app-count" id="tasks-count"></span></div>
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
          <h3>Journal calendar</h3>
          <div class="hb-cal-nav">
            <button type="button" class="hb-cal-btn" id="hb-prev" aria-label="Previous month">←</button>
            <span class="hb-cal-month" id="hb-month">—</span>
            <button type="button" class="hb-cal-btn" id="hb-next" aria-label="Next month">→</button>
          </div>
        </div>
        <div class="hb-cal-week"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
        <div class="hb-cal" id="hb-cal" aria-live="polite"></div>
        <div class="hb-legend"><span class="hb-leg"><b class="dot dot-done"></b>done</span><span class="hb-leg"><b class="dot dot-partial"></b>some</span><span class="hb-leg"><b class="dot dot-none"></b>nothing</span></div>
      </section>`;
  return appShell({
    title: 'Habits', page: 'habits', heading: 'Habits', sub: 'Small things, repeated — your journal calendar keeps the streak honest.', body, active: 'habits',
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
          <div class="app-card-head"><h3>Where it went</h3></div>
          <ul class="bg-bars" id="bg-bars"></ul>
          <p class="app-empty" id="bg-bars-empty">No spending to break down yet.</p>
        </section>
      </div>`;
  return appShell({
    title: 'Budget', page: 'budget', heading: 'Budget', sub: 'Monthly kharcha, simple — where the money went, and what is left.', body, active: 'budget',
  });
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
          <div class="app-card-head"><h3>Settings</h3></div>
          <form id="in-settings" novalidate>
            <label class="in-lab" for="in-weekstart">Week starts on</label>
            <select class="auth2-input" id="in-weekstart">
              <option value="1">Monday</option>
              <option value="0">Sunday</option>
            </select>
            <span class="in-lab">Modules I use</span>
            <div class="in-mods" id="in-mods">
              ${mods.map(([id, label]) => `<label class="in-mod"><input type="checkbox" value="${id}" checked><span>${label}</span></label>`).join('')}
            </div>
            <button class="auth2-submit" type="submit">Save settings</button>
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
          <p class="ac-lead">Get everything this account holds — profile, timetable, tasks, study sessions, habits, attendance, budget and consents — in one JSON file you can keep.</p>
          <ul class="ac-list">
            <li><b>Profile</b> — name, DOB, course, goal, focus areas</li>
            <li><b>Timetable, tasks, study sessions</b></li>
            <li><b>Habits, attendance, budget expenses</b></li>
            <li><b>Consents</b> — what you agreed to and when</li>
          </ul>
          <button class="auth2-submit" type="button" id="ac-export">Download my data (JSON)</button>
          <p class="auth2-note" id="ac-export-msg" role="status" aria-live="polite" hidden></p>
          <p class="auth2-fine" style="text-align:left">The file is created on your device from your own data — nothing is emailed anywhere.</p>
        </section>

        <section class="lite-card ac-card ac-danger">
          <div class="app-card-head"><h3>Delete my account</h3><span class="app-count">Irreversible</span></div>
          <p class="ac-lead">This deletes your account and every row of your data permanently. Download your data first if you want a copy.</p>
          <ul class="ac-list">
            <li>Profile, timetable, tasks, study sessions</li>
            <li>Habits + their history, attendance, budget</li>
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
  const body = `
      <section class="lite-card ad-card" id="ad-deny" hidden>
        <h3>Not authorised</h3>
        <p class="ac-lead">This area is only for Zefox operator accounts. If you think you should have access, check that you are signed in with the right email.</p>
        <a class="btn primary sm" href="today.html">Back to Today</a>
      </section>

      <section class="ad-wrap" id="ad-panel" hidden>
        <div class="ad-toolbar">
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <span class="tag butter" id="ad-role">Loading…</span>
            <span class="ad-fine">Har action <b>zefox_admin_log</b> me record hota hai. Personal content (tasks, habits, expenses) kabhi nahi dikhta.</span>
          </div>
          <button type="button" class="btn sm" id="ad-refresh">Refresh</button>
        </div>

        <nav class="ad-tabs ad-nav" id="ad-tabs" aria-label="Admin sections">
          <button type="button" data-ad-tab="overview" class="on">Overview</button>
          <button type="button" data-ad-tab="users">Users</button>
          <button type="button" data-ad-tab="feedback">Feedback</button>
          <button type="button" data-ad-tab="beta">Beta</button>
          <button type="button" data-ad-tab="funnel">Funnel</button>
          <button type="button" data-ad-tab="errors">Errors</button>
          <button type="button" data-ad-tab="guardians">Guardians</button>
          <button type="button" data-ad-tab="config">Config</button>
          <button type="button" data-ad-tab="audit">Audit log</button>
        </nav>

        <div class="ad-panel" data-ad-panel="overview">
          <div class="ad-stats" id="ad-stats"></div>
          <div class="ad-two">
            <section class="lite-card ad-card">
              <div class="app-card-head"><h3>Activity — last 30 days</h3><span class="app-count" id="ad-act-note"></span></div>
              <div class="ad-chart" id="ad-chart-activity" aria-label="Daily activity chart"></div>
              <p class="ad-fine">Bars = study minutes per day. Line = signups.</p>
            </section>
            <section class="lite-card ad-card">
              <div class="app-card-head"><h3>Funnel events</h3><span class="app-count">all time</span></div>
              <ul class="ad-ftot" id="ad-chart-funnel"></ul>
            </section>
          </div>
          <section class="lite-card ad-card">
            <div class="app-card-head"><h3>Latest admin actions</h3><span class="app-count">audit</span></div>
            <ul class="ad-list" id="ad-overview-audit"></ul>
            <p class="app-empty" id="ad-overview-audit-empty">No admin action yet.</p>
          </section>
        </div>

        <div class="ad-panel" data-ad-panel="users" hidden>
          <section class="lite-card ad-card">
            <div class="app-card-head"><h3>Users</h3><span class="app-count" id="ad-users-count"></span></div>
            <div class="ad-searchrow">
              <input class="auth2-input" id="ad-user-q" type="search" placeholder="Search by uid (exact 8+ chars)…" aria-label="Search users by uid" autocomplete="off">
              <button type="button" class="btn primary sm" id="ad-user-go">Search</button>
            </div>
            <div class="ad-tabs" id="ad-user-filter" role="tablist" aria-label="Filter users">
              <button type="button" data-ufilter="all" class="on">All</button>
              <button type="button" data-ufilter="minor">Under 18</button>
              <button type="button" data-ufilter="guardian_pending">Guardian pending</button>
              <button type="button" data-ufilter="onboarded">Onboarded</button>
              <button type="button" data-ufilter="suspended">Suspended</button>
            </div>
            <ul class="ad-ulist" id="ad-users-list"></ul>
            <p class="app-empty" id="ad-users-empty">No users match.</p>
            <p class="ad-fine">Email aur full name admin panel me nahi dikhte — sirf initial, age band, consent state aur activity counts (privacy rule).</p>
          </section>
        </div>

        <div class="ad-panel" data-ad-panel="feedback" hidden>
          <section class="lite-card ad-card">
            <div class="app-card-head"><h3>Public reviews</h3><span class="app-count" id="ad-counts"></span></div>
            <p class="ad-fine" style="margin-bottom:10px">Feedback arrives hidden (<b>pending</b>). Approve it to publish the review on the public site, or delete it.</p>
            <div class="ad-tabs" id="ad-filter" role="tablist" aria-label="Filter feedback">
              <button type="button" data-filter="pending" class="on">Pending <b id="ad-n-pending">0</b></button>
              <button type="button" data-filter="approved">Approved <b id="ad-n-approved">0</b></button>
              <button type="button" data-filter="all">All <b id="ad-n-all">0</b></button>
            </div>
            <ul class="ad-list" id="ad-list"></ul>
            <p class="app-empty" id="ad-empty">Nothing here yet.</p>
          </section>
        </div>

        <div class="ad-panel" data-ad-panel="beta" hidden>
          <section class="lite-card ad-card">
            <div class="app-card-head"><h3>Beta feedback</h3><span class="app-count" id="ad-beta-count"></span></div>
            <div class="ad-tabs" id="ad-beta-filter" role="tablist" aria-label="Filter beta feedback">
              <button type="button" data-bfilter="all" class="on">All</button>
              <button type="button" data-bfilter="problem">Problem</button>
              <button type="button" data-bfilter="idea">Idea</button>
              <button type="button" data-bfilter="review">Review</button>
              <button type="button" data-bfilter="waitlist">Plus waitlist</button>
            </div>
            <ul class="ad-list" id="ad-beta-list"></ul>
            <p class="app-empty" id="ad-beta-empty">No beta feedback yet.</p>
          </section>
        </div>

        <div class="ad-panel" data-ad-panel="funnel" hidden>
          <section class="lite-card ad-card">
            <div class="app-card-head"><h3>Funnel events</h3><span class="app-count">anonymous</span></div>
            <ul class="ad-ftot" id="ad-funnel-totals"></ul>
            <div class="table-scroll" style="margin-top:12px">
              <table class="ad-table">
                <thead><tr><th>Day</th><th>Event</th><th style="text-align:right">Count</th></tr></thead>
                <tbody id="ad-funnel-table"></tbody>
              </table>
            </div>
            <p class="app-empty" id="ad-funnel-empty">No funnel events yet.</p>
          </section>
        </div>

        <div class="ad-panel" data-ad-panel="errors" hidden>
          <section class="lite-card ad-card">
            <div class="app-card-head"><h3>Client errors</h3><span class="app-count" id="ad-err-count"></span></div>
            <ul class="ad-list" id="ad-err-list"></ul>
            <p class="app-empty" id="ad-err-empty">No errors reported. Good sign.</p>
          </section>
        </div>

        <div class="ad-panel" data-ad-panel="guardians" hidden>
          <section class="lite-card ad-card">
            <div class="app-card-head"><h3>Guardian consent requests</h3><span class="app-count" id="ad-g-count"></span></div>
            <ul class="ad-list" id="ad-g-list"></ul>
            <p class="app-empty" id="ad-g-empty">No guardian requests yet.</p>
            <p class="ad-fine">Emails masked, phone numbers never shown. Status lives in <b>zefox_guardians</b>.</p>
          </section>
        </div>

        <div class="ad-panel" data-ad-panel="config" hidden>
          <section class="lite-card ad-card">
            <div class="app-card-head"><h3>Announcement banner</h3><span class="app-count">public</span></div>
            <label class="ad-check"><input type="checkbox" id="ad-cfg-ann-on"> Show banner on public + app pages</label>
            <label class="tt-lab">Text (max 240 chars)
              <textarea class="auth2-input" id="ad-cfg-ann-text" rows="2" maxlength="240" placeholder="e.g. Beta update: study timer now has 45-min preset."></textarea>
            </label>
            <label class="tt-lab">Tone
              <select class="auth2-input" id="ad-cfg-ann-tone">
                <option value="butter">Butter</option><option value="sage">Sage</option><option value="blush">Blush</option><option value="sky">Sky</option>
              </select>
            </label>
            <button type="button" class="btn primary sm" id="ad-cfg-ann-save">Save announcement</button>
          </section>
          <section class="lite-card ad-card" style="margin-top:12px">
            <div class="app-card-head"><h3>Maintenance banner</h3><span class="app-count">banner only</span></div>
            <label class="ad-check"><input type="checkbox" id="ad-cfg-maint-on"> Show maintenance notice</label>
            <label class="tt-lab">Message
              <input class="auth2-input" id="ad-cfg-maint-msg" type="text" maxlength="240" placeholder="e.g. Sync is slow for 10 minutes while we update the database.">
            </label>
            <button type="button" class="btn primary sm" id="ad-cfg-maint-save">Save maintenance notice</button>
            <p class="ad-fine">Maintenance sirf notice dikhata hai — app lock nahi hota (free beta me lockout risk nahi lena).</p>
          </section>
          <section class="lite-card ad-card" style="margin-top:12px">
            <div class="app-card-head"><h3>Feature flags</h3><span class="app-count">owner only</span></div>
            <div class="chip-grid" id="ad-cfg-flags"></div>
            <button type="button" class="btn sm" id="ad-cfg-flags-save" style="margin-top:10px">Save flags</button>
          </section>
        </div>

        <div class="ad-panel" data-ad-panel="audit" hidden>
          <section class="lite-card ad-card">
            <div class="app-card-head"><h3>Admin audit log</h3><span class="app-count">append-only</span></div>
            <ul class="ad-list" id="ad-audit-list"></ul>
            <p class="app-empty" id="ad-audit-empty">No admin action yet.</p>
          </section>
        </div>
      </section>

      <div class="ad-drawer" id="ad-drawer" hidden>
        <div class="ad-drawer-in" role="dialog" aria-modal="true" aria-labelledby="ad-drawer-title">
          <button type="button" class="bf-x" id="ad-drawer-close" aria-label="Close user details">×</button>
          <div id="ad-drawer-title" class="ad-drawer-title">User</div>
          <div id="ad-drawer-body"></div>
          <hr class="ad-hr">
          <h4 class="ad-h4">Owner actions</h4>
          <p class="ad-fine" id="ad-drawer-role-note"></p>
          <label class="tt-lab">Reason (required for destructive actions)
            <input class="auth2-input" id="ad-drawer-reason" type="text" maxlength="200" placeholder="e.g. User asked us to remove the account by email">
          </label>
          <div class="ad-drawer-acts" id="ad-drawer-acts">
            <button type="button" class="btn sm" data-ad-act="user.sign_out_all">Sign out everywhere</button>
            <button type="button" class="btn sm" data-ad-act="user.send_reset">Send password reset email</button>
            <button type="button" class="btn sm" data-ad-act="user.suspend">Suspend</button>
            <button type="button" class="btn sm" data-ad-act="user.unsuspend">Unsuspend</button>
            <button type="button" class="btn sm ghost" data-ad-act="user.revoke_guardians">Revoke guardian consent</button>
          </div>
          <details class="ad-danger">
            <summary>Delete this account (permanent)</summary>
            <label class="tt-lab">Type <b id="ad-del-hint">DELETE xxxxxxxx</b> to confirm
              <input class="auth2-input" id="ad-drawer-confirm" type="text" autocomplete="off" placeholder="DELETE …">
            </label>
            <button type="button" class="btn sm ad-del" data-ad-act="user.delete">Delete account + all data</button>
          </details>
          <p class="auth2-note" id="ad-drawer-msg" role="status" aria-live="polite" hidden></p>
        </div>
      </div>

      <div class="ad-toast" id="ad-toast" role="status" aria-live="polite" hidden></div>`;
  return appShell({
    title: 'Admin', page: 'admin', heading: 'Admin panel', sub: 'Operators only — real data from Supabase, every action logged.', body, active: 'admin',
    extraScripts: ['assets/js/admin.js'],
  });
}
