/* Personal Life OS — signed-in pages: onboarding + today (app entry). */
import { publicShell } from '../../scripts/lib/html.mjs';

const SCRIPTS = ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js'];

/* ---------- ONBOARDING (post-login, one-time) ---------- */
export function buildOnboarding() {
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
    page: 'onboarding', bodyClass: 'auth-body', main, scripts: SCRIPTS,
  });
}

/* ---------- TODAY (app entry after onboarding) ---------- */
export function buildToday() {
  const main = `
  <main class="app-lite" id="main">
    <div class="app-lite-head">
      <div>
        <span class="tag sage" id="today-tag">Loading…</span>
        <h1 id="today-hello">One moment…</h1>
        <p class="auth2-sub" id="today-sub" style="margin-left:0">Your space is loading.</p>
      </div>
      <div class="row" style="align-items:center">
        <a class="btn" href="onboarding.html?edit=1">Edit setup</a>
        <a class="btn" href="index.html">Home</a>
        <button class="btn" id="today-logout" type="button" hidden>Log out</button>
      </div>
    </div>
    <div class="app-lite-grid" id="today-grid" hidden>
      <section class="lite-card" id="card-areas">
        <h3>Your focus areas</h3>
        <div class="chip-grid" id="today-areas"></div>
      </section>
      <section class="lite-card" id="card-today">
        <h3>Today's plan</h3>
        <p class="auth2-fine" style="text-align:left">Nothing here yet — the Today page build is the next step. Your profile is saved and ready for it.</p>
      </section>
      <section class="lite-card" id="card-profile">
        <h3>Your profile</h3>
        <dl class="lite-dl">
          <dt>Name</dt><dd id="today-name">—</dd>
          <dt>Email</dt><dd id="today-email">—</dd>
          <dt>Course</dt><dd id="today-course">—</dd>
          <dt>Goal</dt><dd id="today-goal">—</dd>
        </dl>
      </section>
    </div>
    <div class="lite-card setup-bar" id="today-setup" hidden style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
      <span>Your space setup is not finished yet — add your course, goal and focus areas.</span>
      <a class="btn butter" href="onboarding.html?edit=1">Finish setup</a>
    </div>
    <p class="app-lite-note" id="today-guest" hidden>You are not logged in. <a href="login.html?next=today.html">Log in</a> to open your space.</p>
  </main>`;
  return publicShell({
    title: 'Today', description: 'Your Personal Life OS space — focus areas, today\'s plan and profile.',
    page: 'today', bodyClass: 'public-body', main, scripts: SCRIPTS,
  });
}
