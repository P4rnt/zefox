/* Personal Life OS — Second Brain Quest pages (signed-in): quest home, quests, focus, progress.
   All markup is static; public/assets/js/quest.js renders data from Supabase (RLS: owner only).
   XP / levels / coins are motivational only and have no monetary value. */
import { appShell } from './public-app.mjs';

const SCALES = {
  energy: { label: 'Energy', words: ['Drained', 'Low', 'Okay', 'Good', 'Charged'] },
  sleep: { label: 'Sleep', words: ['Rough', 'Light', 'Okay', 'Good', 'Deep'] },
  mood: { label: 'Mood', words: ['Rough', 'Meh', 'Okay', 'Good', 'Great'] },
};
const scaleRow = (key) => {
  const s = SCALES[key];
  return `<div class="q-scale-row" role="radiogroup" aria-label="${s.label} today (1 to 5)">
      <span class="q-scale-lab">${s.label}</span>
      <div class="q-scale" data-scale="${key}">
        ${s.words.map((w, i) => `<button type="button" class="q-scale-btn" data-val="${i + 1}" role="radio" aria-checked="false" aria-label="${s.label} ${i + 1} — ${w}" title="${w}">${i + 1}</button>`).join('')}
      </div>
      <span class="q-scale-word" id="q-${key}-word">—</span>
    </div>`;
};

/* ---------- QUEST HOME (Second Brain Quest) ---------- */
export function buildQuest() {
  const body = `
      <section class="q-hero lite-card" id="q-hero" aria-live="polite">
        <div class="q-hero-top">
          <div>
            <span class="q-hero-ico" id="q-hero-ico" aria-hidden="true">🌙</span>
            <span class="q-kicker">Level <b id="q-level-num">1</b></span>
            <h2 class="q-level-title" id="q-level-title">First Step</h2>
          </div>
          <div class="q-hero-stats">
            <div class="q-stat"><b id="q-streak">0</b><span>day streak</span></div>
            <div class="q-stat"><b id="q-coins">0</b><span>coins</span></div>
            <div class="q-stat"><b id="q-today-n">0</b><span>today</span></div>
          </div>
        </div>
        <div class="q-xp-bar" id="q-xp-bar" role="progressbar" aria-label="XP progress to next level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="q-xp-fill"></i></div>
        <div class="q-xp-foot">
          <p class="q-xp-line" id="q-xp-line">Loading your progress…</p>
          <button type="button" class="btn sm" id="q-reset" title="30-second breathing pause — does not delete any data">Calm pause (30s)</button>
        </div>
        <p class="q-tiny">XP, coins, streaks aur badges sirf motivation ke liye hain — inki koi money value nahi hai.</p>
      </section>

      <div class="q-grid">
        <section class="lite-card q-card" id="q-missions-card" data-sec="home_missions">
          <div class="app-card-head"><h3>Daily missions</h3><span class="app-count" id="q-missions-count"></span></div>
          <p class="q-sub">Finish all 5 for a +50 XP bonus.</p>
          <ul class="q-missions" id="q-missions"></ul>
        </section>

        <section class="lite-card q-card" id="q-checkin-card" data-sec="home_checkin">
          <div class="app-card-head"><h3>Morning check-in</h3><span class="app-count" id="q-checkin-state"></span></div>
          <p class="q-sub">Energy, sleep, mood. Ten seconds, +10 XP.</p>
          <form id="q-checkin-form" class="q-checkin-form" novalidate>
            ${scaleRow('energy')}
            ${scaleRow('sleep')}
            ${scaleRow('mood')}
            <button class="auth2-submit" type="submit" id="q-checkin-save">Save check-in (+10 XP)</button>
            <p class="auth2-fine" style="text-align:left">Optional aur private — sirf tumhe apne trends dikhane ke liye. Export me aa sakta hai, kabhi share nahi hota.</p>
          </form>
          <p class="auth2-note" id="q-checkin-msg" role="status" aria-live="polite" hidden></p>
        </section>

        <section class="lite-card q-card q-span-2" id="q-top3-card" data-sec="home_top3">
          <div class="app-card-head"><h3>Today's Top 3</h3><a class="app-count link" href="quests.html">All quests</a></div>
          <p class="q-sub">Three things, each with its first tiny step. Everything else can wait.</p>
          <ul class="q-top3-list" id="q-top3"></ul>
          <p class="app-empty" id="q-top3-empty">Top 3 khaali hai — ek chhota kaam likho aur uska pehla step. Everything else can wait.</p>
          <details class="q-more" id="q-top3-add">
            <summary>Add to Top 3</summary>
            <form id="q-top3-form" class="q-form" novalidate>
              <label class="tt-lab">Quest <input class="auth2-input" id="q-top3-title" type="text" maxlength="120" placeholder="e.g. Reply to the email" autocomplete="off"></label>
              <label class="tt-lab">First tiny step <small>(makes starting easy)</small> <input class="auth2-input" id="q-top3-step" type="text" maxlength="140" placeholder="e.g. Open the email and write one sentence" autocomplete="off"></label>
              <div class="q-form-row">
                <label class="tt-lab">Energy
                  <select class="auth2-input" id="q-top3-energy">
                    <option value="low">Low — 10 XP</option>
                    <option value="medium" selected>Medium — 20 XP</option>
                    <option value="high">High — 40 XP</option>
                  </select>
                </label>
                <label class="tt-lab">Time <small>(optional)</small> <input class="auth2-input" id="q-top3-time" type="time" step="300"></label>
                <label class="tt-lab">Minutes <input class="auth2-input" id="q-top3-min" type="number" min="5" max="240" step="5" value="15"></label>
              </div>
              <button class="auth2-submit" type="submit">Add to Top 3</button>
            </form>
          </details>
          <p class="auth2-note" id="q-top3-msg" role="status" aria-live="polite" hidden></p>
        </section>

        <section class="lite-card q-card" id="q-brain-card" data-sec="home_braindump">
          <div class="app-card-head"><h3>Brain dump</h3><span class="app-count" id="q-brain-count"></span></div>
          <p class="q-sub">Type whatever is in your head. Don't sort now.</p>
          <form id="q-brain-form" novalidate>
            <div class="q-kinds" id="q-brain-kind" role="radiogroup" aria-label="Note type">
              <button type="button" class="chip-pick on" data-kind="note" role="radio" aria-checked="true">Note</button>
              <button type="button" class="chip-pick" data-kind="idea" role="radio" aria-checked="false">Idea</button>
              <button type="button" class="chip-pick" data-kind="worry" role="radio" aria-checked="false">Worry</button>
              <button type="button" class="chip-pick" data-kind="todo" role="radio" aria-checked="false">To-do</button>
              <button type="button" class="chip-pick" data-kind="cancel" role="radio" aria-checked="false" title="Something to drop or not worry about">Let go</button>
            </div>
            <div class="app-add">
              <input class="auth2-input" id="q-brain-input" type="text" maxlength="240" placeholder="e.g. Idea: weekly meal-prep Sunday" aria-label="Brain dump note" autocomplete="off">
              <button class="btn primary sm" type="submit">Add</button>
            </div>
          </form>
          <ul class="q-pill-list" id="q-brain-list"></ul>
          <p class="app-empty" id="q-brain-empty">Head empty — nice. Jo bhi aaye, yahan likh do.</p>
        </section>

        <section class="lite-card q-card" id="q-wins-card" data-sec="home_wins">
          <div class="app-card-head"><h3>Wins jar</h3><span class="app-count" id="q-wins-count"></span></div>
          <p class="q-sub">Proof you get things done.</p>
          <blockquote class="q-win-quote" id="q-win-quote">Abhi koi win nahi — pehli jeet aaj likho.</blockquote>
          <form id="q-wins-form" class="app-add" novalidate>
            <input class="auth2-input" id="q-win-input" type="text" maxlength="160" placeholder="e.g. Answered the 3 emails I was avoiding" aria-label="Your win" autocomplete="off">
            <button class="btn primary sm" type="submit">Save win</button>
          </form>
          <ul class="q-pill-list" id="q-wins-list"></ul>
        </section>

        <section class="lite-card q-card" id="q-plan-card" data-sec="home_plan">
          <div class="app-card-head"><h3>Today's plan</h3><div class="row" style="gap:10px;align-items:baseline"><span class="app-count" id="q-plan-count"></span><a class="app-count link" href="timetable.html">Timetable →</a></div></div>
          <ul class="q-plan-list" id="q-plan-list"></ul>
          <p class="app-empty" id="q-plan-empty">Aaj kuch schedule nahi — Top 3 me time add karo ya timetable bharo.</p>
        </section>

        <section class="lite-card q-card" id="q-week-card" data-sec="home_xp">
          <div class="app-card-head"><h3>XP this week</h3><span class="app-count" id="q-week-total"></span></div>
          <div class="q-bars" id="q-week-bars" aria-label="XP earned in the last 7 days"></div>
        </section>

        <section class="lite-card q-card q-vision" id="q-vision-card" data-sec="home_vision">
          <div class="app-card-head"><h3>Your <span id="q-vision-year">2027</span> vision</h3><span class="app-count" id="q-vision-state"></span></div>
          <div class="q-vision-preview">
            <p class="q-vision-word" id="q-vision-word">—</p>
            <p class="q-vision-line" id="q-vision-line">Ek line likho — yaad dilane ke liye.</p>
          </div>
          <ul class="q-vision-imgs" id="q-vision-imgs"></ul>
          <form id="q-vision-form" class="q-form" novalidate>
            <div class="q-form-row">
              <label class="tt-lab">One word for the year <input class="auth2-input" id="q-vision-word-in" type="text" maxlength="24" placeholder="e.g. Gentle" autocomplete="off"></label>
              <label class="tt-lab">Reminder line <input class="auth2-input" id="q-vision-line-in" type="text" maxlength="120" placeholder="e.g. Done is better than perfect" autocomplete="off"></label>
            </div>
            <button class="auth2-submit" type="submit">Save vision</button>
          </form>
          <details class="q-more">
            <summary>Add an image link</summary>
            <form id="q-vision-img-form" class="app-add" novalidate>
              <input class="auth2-input" id="q-vision-img-in" type="url" maxlength="500" placeholder="https://… image link" aria-label="Image link" autocomplete="off">
              <button class="btn sm" type="submit">Add</button>
            </form>
            <p class="q-tiny">Sirf https image links — koi upload nahi hota.</p>
          </details>
          <p class="auth2-note" id="q-vision-msg" role="status" aria-live="polite" hidden></p>
        </section>

        <section class="lite-card q-card" id="q-remind-card" data-sec="home_reminders">
          <div class="app-card-head"><h3>Don't forget</h3><span class="app-count" id="q-remind-count"></span></div>
          <p class="q-sub">Bills and appointments coming up.</p>
          <ul class="q-reminders" id="q-remind-list"></ul>
          <p class="app-empty" id="q-remind-empty">Koi bill ya appointment nahi — add karo taaki bhoolo na.</p>
          <details class="q-more">
            <summary>Add a bill or appointment</summary>
            <form id="q-remind-form" class="q-form" novalidate>
              <label class="tt-lab">What is it? <input class="auth2-input" id="q-remind-title" type="text" maxlength="80" placeholder="e.g. Phone plan" autocomplete="off"></label>
              <div class="q-form-row">
                <label class="tt-lab">Type
                  <select class="auth2-input" id="q-remind-kind">
                    <option value="bill">Bill</option>
                    <option value="appointment">Appointment</option>
                  </select>
                </label>
                <label class="tt-lab">Date <input class="auth2-input" id="q-remind-date" type="date"></label>
              </div>
              <div class="q-form-row">
                <label class="tt-lab">Amount ₹ <small>(optional)</small> <input class="auth2-input" id="q-remind-amount" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></label>
                <label class="tt-lab">Repeats
                  <select class="auth2-input" id="q-remind-rec">
                    <option value="none">One time</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </label>
              </div>
              <button class="auth2-submit" type="submit">Add reminder</button>
            </form>
          </details>
          <p class="auth2-note" id="q-remind-msg" role="status" aria-live="polite" hidden></p>
        </section>
      </div>`;
  return appShell({
    title: 'Second Brain Quest', page: 'quest',
    heading: 'Second Brain Quest',
    sub: 'Chhote steps, asli XP — aaj ke 3 kaam, baaki sab baad me.',
    body, active: 'quest',
  });
}

/* ---------- QUESTS PAGE ---------- */
export function buildQuests() {
  const body = `
      <section class="lite-card q-card" id="qs-timeline-card">
        <div class="app-card-head"><h3>Day timeline</h3><span class="app-count" id="qs-tl-count"></span></div>
        <p class="q-sub">Every task is a quest. Tap a bar to complete it.</p>
        <div class="q-timeline" id="qs-timeline" aria-label="Today's scheduled quests by hour"></div>
        <p class="app-empty" id="qs-tl-empty">Aaj koi quest time ke saath schedule nahi — neeche time ke saath ek add karo.</p>
      </section>

      <div class="q-grid">
        <section class="lite-card q-card" id="qs-form-card">
          <div class="app-card-head"><h3>New quest</h3><span class="app-count" id="qs-xp-guide">10 / 20 / 40 XP</span></div>
          <p class="q-sub">Pick by energy and time. Do only the first tiny step.</p>
          <form id="qs-form" class="q-form" novalidate>
            <label class="tt-lab">Quest <input class="auth2-input" id="qs-title" type="text" maxlength="120" placeholder="e.g. Book dentist appointment" autocomplete="off"></label>
            <label class="tt-lab">First tiny step <input class="auth2-input" id="qs-step" type="text" maxlength="140" placeholder="e.g. Find the clinic number" autocomplete="off"></label>
            <div class="q-form-row">
              <label class="tt-lab">Energy
                <select class="auth2-input" id="qs-energy">
                  <option value="low">Low — 10 XP</option>
                  <option value="medium" selected>Medium — 20 XP</option>
                  <option value="high">High — 40 XP</option>
                </select>
              </label>
              <label class="tt-lab">Time <small>(optional)</small> <input class="auth2-input" id="qs-time" type="time" step="300"></label>
            </div>
            <div class="q-form-row">
              <label class="tt-lab">Minutes <input class="auth2-input" id="qs-min" type="number" min="5" max="240" step="5" value="15"></label>
              <label class="tt-lab">Due date <small>(optional)</small> <input class="auth2-input" id="qs-due" type="date"></label>
            </div>
            <label class="auth2-checkrow"><input type="checkbox" id="qs-top3"><span>Put it in today's <b>Top 3</b></span></label>
            <button class="auth2-submit" type="submit">Add quest</button>
          </form>
          <p class="auth2-note" id="qs-msg" role="status" aria-live="polite" hidden></p>
        </section>

        <aside class="q-side">
          <section class="lite-card q-card" id="qs-energy-card">
            <div class="app-card-head"><h3>Open quests by energy</h3><span class="app-count" id="qs-open-count"></span></div>
            <div class="q-energy-split" id="qs-energy-split"></div>
          </section>
          <section class="lite-card q-card q-tip-card">
            <span class="sticker-burst" style="margin-bottom:6px">stuck?</span>
            <h3>Quest too big?</h3>
            <p class="q-sub">Break it into steps that each take 10 minutes. Sirf pehla step aaj karo — baaki baad me.</p>
          </section>
        </aside>
      </div>

      <section class="lite-card q-card" id="qs-list-card">
        <div class="app-card-head"><h3>All quests</h3><span class="app-count" id="qs-list-count"></span></div>
        <div class="q-filters" id="qs-filter" role="group" aria-label="Filter quests">
          <button type="button" class="chip-pick on" data-filter="open">Open</button>
          <button type="button" class="chip-pick" data-filter="today">Today</button>
          <button type="button" class="chip-pick" data-filter="overdue">Overdue</button>
          <button type="button" class="chip-pick" data-filter="done">Done</button>
        </div>
        <ul class="q-quest-list" id="qs-list"></ul>
        <p class="app-empty" id="qs-empty">Koi quest nahi — upar se pehla quest add karo.</p>
      </section>`;
  return appShell({
    title: 'Quests', page: 'quests',
    heading: 'Quests', sub: 'Every task is a quest. Small steps, real XP.',
    body, active: 'quests',
  });
}

/* ---------- FOCUS PAGE ---------- */
export function buildFocus() {
  const body = `
      <div class="q-focus-layout">
        <section class="lite-card q-card q-focus-stage" id="q-focus-card">
          <div class="st-ring-wrap">
            <svg class="st-ring" viewBox="0 0 220 220" aria-hidden="true">
              <circle class="st-ring-bg" cx="110" cy="110" r="96"></circle>
              <circle class="st-ring-fg" id="fc-ring-fg" cx="110" cy="110" r="96"></circle>
            </svg>
            <div class="st-readout">
              <div class="st-time" id="fc-time">25:00</div>
              <div class="st-state" id="fc-state">Ready to focus</div>
            </div>
          </div>
          <p class="q-focus-line" id="fc-quest-line">Focusing on —</p>
          <label class="tt-lab">Quest
            <select class="auth2-input" id="fc-quest"><option value="">No quest — just focus</option></select>
          </label>
          <div class="st-presets" id="fc-presets" role="group" aria-label="Session length">
            <button type="button" data-min="15">15 min</button>
            <button type="button" data-min="25" class="on">25 min</button>
            <button type="button" data-min="45">45 min</button>
            <button type="button" data-min="60">60 min</button>
          </div>
          <p class="q-sub">One timer, one quest. Every focus minute = 1 XP. Finish a session to log it.</p>
          <div class="row q-focus-actions">
            <button type="button" class="btn primary" id="fc-start">Start focus</button>
            <button type="button" class="btn" id="fc-pause" hidden>Pause</button>
            <button type="button" class="btn" id="fc-stop" hidden>Stop</button>
          </div>
          <p class="auth2-note" id="fc-msg" role="status" aria-live="polite" hidden></p>
        </section>

        <aside class="q-focus-side">
          <section class="lite-card q-card" id="fc-park-card">
            <div class="app-card-head"><h3>Distraction parking lot</h3><span class="app-count" id="fc-park-count"></span></div>
            <p class="q-sub">Park distractions so they stop tapping your shoulder.</p>
            <form id="fc-park-form" class="app-add" novalidate>
              <input class="auth2-input" id="fc-park-input" type="text" maxlength="160" placeholder="e.g. Look up concert tickets" aria-label="Park a distraction" autocomplete="off">
              <button class="btn primary sm" type="submit">Park it</button>
            </form>
            <ul class="q-park-list" id="fc-park-list"></ul>
            <p class="app-empty" id="fc-park-empty">Nothing parked. Good.</p>
          </section>

          <section class="lite-card q-card" id="fc-week-card">
            <div class="app-card-head"><h3>Focus minutes</h3><span class="app-count" id="fc-week-total"></span></div>
            <div class="q-bars" id="fc-week-bars" aria-label="Focus minutes in the last 7 days"></div>
          </section>
        </aside>
      </div>`;
  return appShell({
    title: 'Focus timer', page: 'focus',
    heading: 'Focus timer',
    sub: 'One timer, one quest. Park distractions so they stop tapping your shoulder.',
    body, active: 'focus',
  });
}

/* ---------- PROGRESS / STATS PAGE ---------- */
export function buildProgress() {
  const body = `
      <div class="q-stat-grid" id="pg-cards">
        <div class="q-big-stat lite-card"><b id="pg-level">—</b><span id="pg-level-title">Level</span><em>level</em></div>
        <div class="q-big-stat lite-card"><b id="pg-xp">—</b><span>Total XP</span><em id="pg-xp-sub">all time</em></div>
        <div class="q-big-stat lite-card"><b id="pg-quests">—</b><span>Quests done</span><em id="pg-quests-sub">—</em></div>
        <div class="q-big-stat lite-card"><b id="pg-focus">—</b><span>Focus time</span><em id="pg-focus-sub">—</em></div>
        <div class="q-big-stat lite-card"><b id="pg-habits">—</b><span>Habits this week</span><em id="pg-habits-sub">—</em></div>
        <div class="q-big-stat lite-card"><b id="pg-streak">—</b><span>Day streak</span><em id="pg-streak-sub">—</em></div>
      </div>

      <div class="q-grid">
        <section class="lite-card q-card q-span-2">
          <div class="app-card-head"><h3>XP earned</h3><span class="app-count">Last 14 days</span></div>
          <div class="q-bars q-bars-14" id="pg-xp-bars" aria-label="XP earned per day, last 14 days"></div>
        </section>

        <section class="lite-card q-card q-span-2">
          <div class="app-card-head"><h3>Quests finished</h3><span class="app-count">Last 14 days</span></div>
          <div class="q-bars q-bars-14" id="pg-quest-bars" aria-label="Quests finished per day, last 14 days"></div>
        </section>

        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Habits this week</h3><span class="app-count" id="pg-habits-count"></span></div>
          <div class="q-meter"><i id="pg-habits-fill"></i></div>
          <p class="q-sub" id="pg-habits-line">—</p>
        </section>

        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Done by energy</h3><span class="app-count" id="pg-energy-count"></span></div>
          <ul class="q-hbars" id="pg-energy-bars"></ul>
        </section>

        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Mood mix</h3><span class="app-count" id="pg-mood-count"></span></div>
          <ul class="q-hbars" id="pg-mood-bars"></ul>
        </section>

        <section class="lite-card q-card q-span-2">
          <div class="app-card-head"><h3>Badges</h3><span class="app-count" id="pg-badge-count"></span></div>
          <ul class="q-badges" id="pg-badges"></ul>
        </section>
      </div>`;
  return appShell({
    title: 'Progress', page: 'progress',
    heading: 'Progress',
    sub: 'Your progress, in colour — XP, quests, habit streaks and badges.',
    body, active: 'progress',
  });
}
