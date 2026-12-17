/* Personal Life OS — Step 20: Quest 2.0 pages (calendar, goals, vision board, meals, routines,
   journal, cleaning, selfcare, toolkit, reminders, customize). Static markup only; logic in
   public/assets/js/quest2.js and public/assets/js/quest-modules.js. */
import { appShell } from './public-app.mjs';
import { esc } from '../../scripts/lib/html.mjs';

const head = (icon, title, sub, extra) => `
        <div class="app-card-head"><h3>${title}</h3><span class="app-count">${extra || ''}</span></div>
        <p class="q-sub">${sub}</p>`;

/* ====================================================================== */
/* CALENDAR                                                                */
/* ====================================================================== */
export function buildCalendar() {
  const body = `
      <section class="lite-card q-card" id="cal-card">
        <div class="cal-top">
          <div class="cal-nav">
            <button type="button" class="btn sm" id="cal-prev" aria-label="Previous">←</button>
            <span class="cal-month" id="cal-month">—</span>
            <button type="button" class="btn sm" id="cal-next" aria-label="Next">→</button>
            <button type="button" class="btn sm" id="cal-today">Today</button>
          </div>
          <div class="cal-modes" role="tablist" aria-label="Calendar view">
            <button type="button" role="tab" data-mode="month" class="on" aria-selected="true">Month</button>
            <button type="button" role="tab" data-mode="week" aria-selected="false">Week</button>
            <button type="button" role="tab" data-mode="day" aria-selected="false">Day</button>
            <button type="button" role="tab" data-mode="year" aria-selected="false">Year</button>
          </div>
        </div>
        <div class="cal-grid" id="cal-grid" aria-live="polite"></div>
        <div class="bg-legend" style="margin-top:10px">
          <span><i style="background:var(--lavender)"></i>Quests</span>
          <span><i style="background:var(--peach)"></i>Bills &amp; reminders</span>
          <span><i style="background:var(--sage)"></i>Classes</span>
        </div>
      </section>

      <div class="q-grid" style="margin-top:14px">
        <section class="lite-card q-card">
          <div class="app-card-head"><h3 id="cal-day-title">Selected day</h3><span class="app-count" id="cal-day-count"></span></div>
          <div class="cal-daylist" id="cal-day-list"></div>
          <p class="app-empty" id="cal-day-empty">Kuch bhi nahi hai is din — aaram karo ya ek chhota quest add karo.</p>
          <a class="btn sm" href="quests.html">Add a quest →</a>
        </section>
        <section class="lite-card q-card">
          <div class="app-card-head"><h3>This month</h3></div>
          <div class="m2-stats" style="margin-bottom:0">
            <div class="m2-stat"><b id="cal-k-quests">0</b><span>quests due</span></div>
            <div class="m2-stat"><b id="cal-k-done">0</b><span>quests done</span></div>
            <div class="m2-stat"><b id="cal-k-bills">0</b><span>bills &amp; reminders</span></div>
            <div class="m2-stat"><b id="cal-k-classes">0</b><span>classes / week</span></div>
          </div>
          <p class="auth2-fine" style="text-align:left">Calendar sirf padhta hai — quests, bills aur timetable se. Yahan se koi data change nahi hota.</p>
        </section>
      </div>`;
  return appShell({ title: 'Calendar', page: 'calendar', heading: 'Calendar', sub: 'Tumhara mahina, ek nazar me — quests, bills aur classes.', body, active: 'calendar' });
}

/* ====================================================================== */
/* GOALS                                                                   */
/* ====================================================================== */
export function buildGoals() {
  const body = `
      <div class="m2-stats">
        <div class="m2-stat"><b id="go-active">0</b><span>active goals</span></div>
        <div class="m2-stat"><b id="go-steps">0</b><span>steps done</span></div>
        <div class="m2-stat"><b id="go-reached">0</b><span>reached</span></div>
        <div class="m2-stat"><b id="go-next">—</b><span>next deadline</span><em id="go-next-sub"></em></div>
      </div>

      <div class="q-grid">
        <section class="lite-card q-card">
          ${head('', 'New goal', 'Ek line me likho — phir chhote steps me todo.', '+5 XP per step')}
          <form class="m2-form" id="go-form" novalidate>
            <label class="tt-lab">Goal <input class="auth2-input" id="go-title" maxlength="90" placeholder="e.g. Score 80% in Maths" required></label>
            <label class="tt-lab">Why does this matter? <small>(optional)</small> <input class="auth2-input" id="go-why" maxlength="160" placeholder="One line — helps on low days"></label>
            <div class="m2-inline">
              <label class="tt-lab">Area
                <select class="auth2-input" id="go-area">
                  <option value="study">Study</option><option value="health">Health</option><option value="money">Money</option>
                  <option value="mind">Mind</option><option value="home">Home</option><option value="work">Work</option><option value="fun">Fun</option>
                </select>
              </label>
              <label class="tt-lab">Deadline <input class="auth2-input" id="go-deadline" type="date"></label>
            </div>
            <button class="auth2-submit" type="submit">Create goal</button>
          </form>
          <p class="auth2-note" id="go-msg" role="status" aria-live="polite" hidden></p>
          <p class="auth2-fine" style="text-align:left">Tip: deadline flexible rakho — ek goal, do ya teen steps, phir woh chhote quests ban jaate hain.</p>
        </section>

        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Active goals</h3><span class="app-count" id="go-count"></span></div>
          <div class="m2-grid" id="go-list"></div>
          <p class="app-empty" id="go-empty">No goals yet. Ek goal add karo — exam, fitness, paisa, kuch bhi.</p>
        </section>
      </div>

      <section class="lite-card q-card" style="margin-top:14px">
        <div class="app-card-head"><h3>Reached goals</h3><span class="app-count" id="go-reached-count"></span></div>
        <div class="m2-grid" id="go-reached-list"></div>
        <p class="app-empty" id="go-reached-empty">Abhi koi goal reach nahi hua — pehla step se shuru karo.</p>
      </section>`;
  return appShell({ title: 'Goals', page: 'goals', heading: 'Goals', sub: 'Bade sapne, chhote steps — progress dikhta rahega.', body, active: 'goals' });
}

/* ====================================================================== */
/* VISION BOARD                                                            */
/* ====================================================================== */
export function buildVision() {
  const body = `
      <section class="lite-card q-card" id="vb-head-card">
        <div class="q-grid" style="align-items:center">
          <div>
            <span class="q-kicker">Word of the year <b id="vb-year">2027</b></span>
            <div class="vb-word" id="vb-word">—</div>
            <p class="q-sub" id="vb-line">Ek shabd jo is saal ka vibe set kare.</p>
            <form class="m2-inline" id="vb-word-form" novalidate>
              <label class="tt-lab">Word <input class="auth2-input" id="vb-word-in" maxlength="24" placeholder="e.g. Consistent"></label>
              <label class="tt-lab">One line <input class="auth2-input" id="vb-line-in" maxlength="90" placeholder="e.g. Roz thoda, har hafte zyada"></label>
              <button class="btn primary sm" type="submit" style="align-self:flex-end">Save</button>
            </form>
            <p class="auth2-note" id="vb-msg" role="status" aria-live="polite" hidden></p>
          </div>
          <div>
            <div class="m2-sect-head"><span class="m2-sect-ico i5">✦</span><h3>Board</h3></div>
            <p class="q-sub">Photos, pictures, words, goals aur stickers — apna board banao.</p>
            <p class="auth2-fine" style="text-align:left">Tiles private rehte hain (sirf tumhari login se dikhte hain). Picture links bhi tumhare hi browser se save hote hain.</p>
          </div>
        </div>
      </section>

      <section class="lite-card q-card" style="margin-top:14px">
        <div class="app-card-head"><h3>My board</h3><span class="app-count" id="vb-count"></span></div>
        <div class="vb-grid" id="vb-grid"></div>
      </section>

      <section class="lite-card q-card" style="margin-top:14px" id="vb-add-card">
        <div class="app-card-head"><h3>Add a tile</h3></div>
        <div class="m2-inline" style="margin-bottom:10px">
          <div><span class="tt-lab">Kind</span>
            <div class="cal-modes" id="vb-kind" role="tablist">
              <button type="button" data-kind="words" class="on">Words</button>
              <button type="button" data-kind="picture">Picture</button>
              <button type="button" data-kind="photo">Photo</button>
              <button type="button" data-kind="goal">Goal</button>
              <button type="button" data-kind="sticker">Sticker</button>
            </div>
          </div>
        </div>
        <form class="m2-form" id="vb-form" novalidate>
          <label class="tt-lab" id="vb-body-lab">Your words <input class="auth2-input" id="vb-body" maxlength="120" placeholder="e.g. I am calm before exams"></label>
          <label class="tt-lab" id="vb-img-lab" hidden>Image link (https://…) <input class="auth2-input" id="vb-img" type="url" placeholder="https://images.unsplash.com/…"></label>
          <label class="tt-lab" id="vb-goal-lab" hidden>Goal
            <select class="auth2-input" id="vb-goal"></select>
          </label>
          <div id="vb-sticker-lab" hidden>
            <span class="tt-lab">Sticker</span>
            <div class="jr-sticker-row" id="vb-sticker-row"></div>
          </div>
          <label class="tt-lab">Caption <small>(optional)</small> <input class="auth2-input" id="vb-cap" maxlength="60" placeholder="Short caption"></label>
          <button class="auth2-submit" type="submit">Add to board</button>
        </form>
      </section>`;
  return appShell({ title: 'Vision board', page: 'vision', heading: 'Vision board', sub: 'Jo chaho, dekho — roz. Ek board, saare sapne.', body, active: 'vision' });
}

/* ====================================================================== */
/* MEALS                                                                   */
/* ====================================================================== */
export function buildMeals() {
  const body = `
      <div class="m2-stats">
        <div class="m2-stat"><b id="ml-planned">0</b><span>meals planned this week</span></div>
        <div class="m2-stat"><b id="ml-groc">0</b><span>groceries to buy</span></div>
        <div class="m2-stat"><b id="ml-library">0</b><span>meals in library</span></div>
        <div class="m2-stat"><b id="ml-fav">0</b><span>favourites</span></div>
      </div>

      <section class="lite-card q-card">
        <div class="cal-top">
          <div class="cal-nav">
            <button type="button" class="btn sm" id="ml-prev" aria-label="Previous week">←</button>
            <span class="cal-month" id="ml-week">This week</span>
            <button type="button" class="btn sm" id="ml-next" aria-label="Next week">→</button>
          </div>
          <span class="app-count" id="ml-week-xp"></span>
        </div>
        <div class="ml-grid" id="ml-grid"></div>
        <p class="auth2-fine" style="text-align:left">Tap any cell to pick a meal from your library. Poora hafta plan hua to +15 XP (hafta me ek baar).</p>
      </section>

      <div class="q-grid" style="margin-top:14px">
        <section class="lite-card q-card" id="ml-pick-card" hidden>
          <div class="app-card-head"><h3 id="ml-pick-title">Pick a meal</h3><button type="button" class="btn sm" id="ml-pick-close">Close</button></div>
          <ul class="m2-list" id="ml-pick-list"></ul>
          <button type="button" class="btn sm" id="ml-pick-clear">Clear this slot</button>
        </section>

        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Meals library</h3><span class="app-count" id="ml-meals-count"></span></div>
          <form class="m2-form" id="ml-form" novalidate>
            <label class="tt-lab">Meal name <input class="auth2-input" id="ml-name" maxlength="60" placeholder="e.g. Dal chawal" required></label>
            <label class="tt-lab">Ingredients <small>(comma separated)</small> <input class="auth2-input" id="ml-ing" maxlength="200" placeholder="dal, rice, tomato, salt"></label>
            <button class="auth2-submit" type="submit">Add meal</button>
          </form>
          <p class="auth2-note" id="ml-msg" role="status" aria-live="polite" hidden></p>
          <ul class="m2-list" id="ml-meals" style="margin-top:10px"></ul>
          <p class="app-empty" id="ml-meals-empty">No meals yet — apna pehla add karo.</p>
        </section>

        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Grocery list</h3><span class="app-count" id="groc-count"></span></div>
          <div class="m2-inline">
            <button type="button" class="btn sm" id="groc-from-week">Add this week's ingredients</button>
            <button type="button" class="btn sm" id="groc-clear">Clear ticked</button>
          </div>
          <form class="m2-inline" id="groc-form" novalidate style="margin-top:8px">
            <label class="tt-lab">Item <input class="auth2-input" id="groc-name" maxlength="60" placeholder="e.g. Atta 5kg"></label>
            <label class="tt-lab">Aisle
              <select class="auth2-input" id="groc-aisle">
                <option value="vegetables">Vegetables &amp; fruits</option>
                <option value="dairy">Dairy &amp; eggs</option>
                <option value="grains">Grains &amp; pulses</option>
                <option value="spices">Spices &amp; oils</option>
                <option value="snacks">Snacks &amp; drinks</option>
                <option value="home">Household</option>
              </select>
            </label>
            <button class="btn primary sm" type="submit" style="align-self:flex-end">Add</button>
          </form>
          <div id="groc-list" style="margin-top:10px"></div>
        </section>
      </div>`;
  return appShell({ title: 'Meals', page: 'meals', heading: 'Meals', sub: 'Hafte ka khana soch lo — grocery list khud ban jaayegi.', body, active: 'meals' });
}

/* ====================================================================== */
/* ROUTINES                                                                */
/* ====================================================================== */
export function buildRoutines() {
  const body = `
      <div class="m2-stats">
        <div class="m2-stat"><b id="rt-count">0</b><span>routines</span></div>
        <div class="m2-stat"><b id="rt-today">0</b><span>steps today</span></div>
        <div class="m2-stat"><b id="rt-done">0</b><span>done today</span></div>
        <div class="m2-stat"><b id="rt-min">0</b><span>minutes planned</span></div>
      </div>

      <div class="q-grid">
        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Today's routines</h3><span class="app-count" id="rt-today-count"></span></div>
          <div id="rt-list" class="m2-list"></div>
          <p class="app-empty" id="rt-empty">Koi routine nahi — ek add karo: subah, shaam ya raat ka.</p>
        </section>

        <section class="lite-card q-card">
          <div class="app-card-head"><h3>New routine</h3><span class="app-count">+3 XP per step</span></div>
          <form class="m2-form" id="rt-form" novalidate>
            <label class="tt-lab">Routine name <input class="auth2-input" id="rt-name" maxlength="60" placeholder="e.g. Morning reset" required></label>
            <label class="tt-lab">Time of day
              <select class="auth2-input" id="rt-time">
                <option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option><option value="night">Night</option>
              </select>
            </label>
            <div>
              <span class="tt-lab">Days</span>
              <div class="m2-inline" id="rt-days">
                ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => `<label class="thm-opt on" style="cursor:pointer"><input type="checkbox" value="${i + 1}" checked style="margin:0">${d}</label>`).join('')}
              </div>
            </div>
            <div>
              <div class="app-card-head" style="margin-bottom:6px"><span class="tt-lab" style="margin:0">Steps</span><button type="button" class="btn sm" id="rt-add-step">+ Add step</button></div>
              <div class="rt-builder" id="rt-builder"></div>
              <details class="rt-bulk" id="rt-bulk">
                <summary>Paste multiple steps at once</summary>
                <textarea class="jr-area" id="rt-steps" rows="3" placeholder="2 | Drink water&#10;5 | Wash face&#10;10 | Stretch" aria-label="Paste steps (minutes | name per line)"></textarea>
              </details>
            </div>
            <button class="auth2-submit" type="submit">Save routine</button>
          </form>
          <p class="auth2-note" id="rt-msg" role="status" aria-live="polite" hidden></p>
        </section>
      </div>`;
  return appShell({ title: 'Routines', page: 'routines', heading: 'Routines', sub: 'Chhote, repeat hone waale steps — dimaag ko sochna nahi padta.', body, active: 'routines' });
}

/* ====================================================================== */
/* JOURNAL                                                                 */
/* ====================================================================== */
export function buildJournal() {
  const stickers = ['☀️', '🌙', '🌱', '💪', '📚', '🎧', '🔥', '🧘', '🙂', '✨', '❤️', '🎯'];
  const body = `
      <div class="m2-stats">
        <div class="m2-stat"><b id="jr-streak">0</b><span>day journal streak</span></div>
        <div class="m2-stat"><b id="jr-entries">0</b><span>pages written</span></div>
        <div class="m2-stat"><b id="jr-avg-mood">—</b><span>avg mood (30d)</span></div>
        <div class="m2-stat"><b id="jr-today-state">—</b><span>today</span></div>
      </div>

      <section class="lite-card q-card">
        <div class="cal-top">
          <div class="cal-nav">
            <button type="button" class="btn sm" id="jr-prev" aria-label="Previous day">←</button>
            <span class="cal-month" id="jr-date">—</span>
            <button type="button" class="btn sm" id="jr-next" aria-label="Next day">→</button>
            <button type="button" class="btn sm" id="jr-today">Today</button>
          </div>
          <div class="cal-modes" id="jr-mode" role="tablist">
            <button type="button" data-mode="type" class="on">Type</button>
            <button type="button" data-mode="hand">Handwriting</button>
          </div>
        </div>
        <div class="m2-inline" style="margin-bottom:10px">
          <div><span class="tt-lab">Mood today</span><div class="cal-modes" id="jr-mood" role="radiogroup" aria-label="Mood">
            ${['Rough', 'Meh', 'Okay', 'Good', 'Great'].map((w, i) => `<button type="button" role="radio" aria-checked="false" data-val="${i + 1}">${w}</button>`).join('')}
          </div></div>
          <div><span class="tt-lab">Energy</span><div class="cal-modes" id="jr-energy" role="radiogroup" aria-label="Energy">
            ${['Drained', 'Low', 'Okay', 'Good', 'Charged'].map((w, i) => `<button type="button" role="radio" aria-checked="false" data-val="${i + 1}">${w}</button>`).join('')}
          </div></div>
        </div>

        <div class="jr-grid">
          <div class="m2-form">
            <label class="tt-lab">Three good things
              <input class="auth2-input" id="jr-good1" maxlength="120" placeholder="1 — e.g. Woke up on time">
              <input class="auth2-input" id="jr-good2" maxlength="120" placeholder="2 — e.g. Finished one chapter" style="margin-top:6px">
              <input class="auth2-input" id="jr-good3" maxlength="120" placeholder="3 — e.g. Called a friend" style="margin-top:6px">
            </label>
            <label class="tt-lab">One win today <input class="auth2-input" id="jr-win" maxlength="140" placeholder="Kuch bhi — chhota bhi chalega"></label>
            <div class="m2-inline">
              <label class="tt-lab">Good — what helped? <input class="auth2-input" id="jr-good-q" maxlength="140" placeholder="e.g. Morning walk"></label>
              <label class="tt-lab">Drain — what pulled me? <input class="auth2-input" id="jr-drain-q" maxlength="140" placeholder="e.g. Late-night phone"></label>
            </div>
            <label class="tt-lab">Free writing <small>(type mode — or upload a handwriting photo)</small>
              <textarea class="jr-area" id="jr-free" rows="5" placeholder="Kuch bhi likho…"></textarea>
            </label>
            <label class="tt-lab" id="jr-hand-lab" hidden>Handwriting photo <input class="auth2-input" id="jr-hand-img" type="url" placeholder="Paste an image link (https://…)"></label>
            <div>
              <span class="tt-lab">Stickers</span>
              <div class="jr-sticker-row" id="jr-sticker-row">${stickers.map((s) => `<button type="button" class="jr-sticker" data-s="${s}" aria-pressed="false">${s}</button>`).join('')}</div>
            </div>
            <button class="auth2-submit" type="button" id="jr-save">Save page (+10 XP)</button>
            <p class="auth2-note" id="jr-msg" role="status" aria-live="polite" hidden></p>
          </div>

          <div>
            <div class="m2-sect-head"><span class="m2-sect-ico i3">✎</span><h3>Prompts</h3></div>
            <ul class="m2-list" id="jr-prompts"></ul>
            <div class="m2-sect-head" style="margin-top:14px"><span class="m2-sect-ico i4">📅</span><h3>Last 14 days</h3></div>
            <div class="jr-heat" id="jr-heat"></div>
            <div class="m2-sect-head" style="margin-top:14px"><span class="m2-sect-ico i1">🗂</span><h3>Past pages</h3></div>
            <label class="tt-lab">Search <input class="auth2-input" id="jr-search" type="search" placeholder="Search your pages…"></label>
            <div class="jr-past" id="jr-past" style="margin-top:8px"></div>
            <p class="app-empty" id="jr-past-empty">Abhi koi page nahi — pehla aaj likho.</p>
          </div>
        </div>
      </section>`;
  return appShell({ title: 'Journal', page: 'journal', heading: 'Journal', sub: 'Din ke teen acche, ek jeet, aur jo mann me hai — sab private.', body, active: 'journal' });
}

/* ====================================================================== */
/* CLEANING                                                                */
/* ====================================================================== */
export function buildCleaning() {
  const body = `
      <div class="m2-stats">
        <div class="m2-stat"><b id="cl-zones">0</b><span>zones</span></div>
        <div class="m2-stat"><b id="cl-due">0</b><span>due / late today</span></div>
        <div class="m2-stat"><b id="cl-pct">0%</b><span>home in order</span></div>
        <div class="m2-stat"><b id="cl-done-week">0</b><span>done this week</span></div>
      </div>

      <div class="q-grid">
        <section class="lite-card q-card" id="cl-reset-card">
          <div class="app-card-head"><h3>15-minute reset</h3><span class="app-count" id="cl-timer">15:00</span></div>
          <p class="q-sub">Top 5 tasks jo sabse pehle due hain — ek timer chalao, bas itna karo.</p>
          <ul class="m2-list" id="cl-reset-list"></ul>
          <p class="app-empty" id="cl-reset-empty">Sab kuch theek hai — aaj koi task due nahi.</p>
          <div class="m2-inline" style="margin-top:8px">
            <button type="button" class="btn primary sm" id="cl-timer-start">Start 15 min</button>
            <button type="button" class="btn sm" id="cl-timer-stop" hidden>Stop</button>
          </div>
          <p class="auth2-fine" style="text-align:left">Reset complete karne par +5 XP (din me ek baar).</p>
        </section>

        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Add a zone</h3></div>
          <form class="m2-form" id="cl-zone-form" novalidate>
            <label class="tt-lab">Zone name <input class="auth2-input" id="cl-zone-name" maxlength="50" placeholder="e.g. Study desk" required></label>
            <div class="m2-inline">
              <label class="tt-lab">Icon
                <select class="auth2-input" id="cl-zone-icon">
                  <option value="🛏">🛏 Bedroom</option><option value="🍳">🍳 Kitchen</option><option value="🚿">🚿 Bathroom</option>
                  <option value="📚">📚 Study</option><option value="🛋">🛋 Living room</option><option value="🧺">🧺 Laundry</option><option value="🚪">🚪 Entry</option>
                </select>
              </label>
              <button class="auth2-submit" type="submit" style="align-self:flex-end">Add zone</button>
            </div>
          </form>
          <p class="auth2-note" id="cl-msg" role="status" aria-live="polite" hidden></p>
          <p class="auth2-fine" style="text-align:left">Task format: <b>name | every N days</b> — e.g. "Change bedsheet | 7".</p>
        </section>
      </div>

      <section class="lite-card q-card" style="margin-top:14px">
        <div class="app-card-head"><h3>Zones</h3><span class="app-count" id="cl-zone-count"></span></div>
        <div class="m2-grid" id="cl-zones-list"></div>
        <p class="app-empty" id="cl-empty">Koi zone nahi — pehle ek add karo (Study desk, Kitchen…).</p>
      </section>`;
  return appShell({ title: 'Cleaning', page: 'cleaning', heading: 'Cleaning', sub: 'Ghar ka kaam — zones me bato, due hone par yaad dilayenge.', body, active: 'cleaning' });
}

/* ====================================================================== */
/* SELF-CARE                                                               */
/* ====================================================================== */
export function buildSelfcare() {
  const moves = ['Walk', 'Yoga', 'Dance', 'Stretch', 'Bike', 'Gym'];
  const body = `
      <div class="q-grid">
        <section class="lite-card q-card">
          <div class="m2-sect-head"><span class="m2-sect-ico i2" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6C12 2.6 5.5 10 5.5 14.8a6.5 6.5 0 0013 0C18.5 10 12 2.6 12 2.6z"/></svg></span><h3>Water today</h3></div>
          <p class="q-sub">Tap a glass or use the buttons — +5 XP jab goal poora ho.</p>
          <div class="wt-stepper" aria-label="Adjust water glasses">
            <button type="button" class="btn sm" id="sc-water-dec" aria-label="Remove one glass">− 1</button>
            <span class="wt-readout"><b id="sc-water-n">0</b> / <span id="sc-water-goal">8</span> <small>glasses</small></span>
            <button type="button" class="btn primary sm" id="sc-water-inc" aria-label="Add one glass">+ 1 glass</button>
          </div>
          <div class="wt-grid" id="sc-water-grid"></div>
          <div class="m2-inline">
            <label class="tt-lab" style="max-width:130px">Goal <input class="auth2-input" id="sc-water-goal-in" type="number" min="1" max="20" step="1" value="8"></label>
            <button type="button" class="btn sm" id="sc-water-save" style="align-self:flex-end">Save goal</button>
          </div>
          <div class="sl-grid" id="sc-water-week" style="margin-top:10px"></div>
          <p class="auth2-fine" style="text-align:left">Last 7 days</p>
        </section>

        <section class="lite-card q-card">
          <div class="m2-sect-head"><span class="m2-sect-ico i4">🏃</span><h3>Movement today</h3></div>
          <p class="q-sub">30 min ya zyada = +10 XP (din me ek baar).</p>
          <div class="m2-inline" id="sc-move-chips" style="margin-bottom:8px">
            ${moves.map((m) => `<button type="button" class="thm-opt" data-kind="${m}">${m}</button>`).join('')}
          </div>
          <form class="m2-inline" id="sc-move-form" novalidate>
            <label class="tt-lab">Custom kind <input class="auth2-input" id="sc-move-kind" maxlength="30" placeholder="e.g. Badminton"></label>
            <label class="tt-lab">Minutes <input class="auth2-input" id="sc-move-min" type="number" min="1" max="300" step="1" placeholder="20" required></label>
            <button class="auth2-submit" type="submit" style="align-self:flex-end">Log</button>
          </form>
          <p class="auth2-note" id="sc-move-msg" role="status" aria-live="polite" hidden></p>
          <ul class="m2-list" id="sc-move-list" style="margin-top:10px"></ul>
        </section>
      </div>

      <div class="q-grid" style="margin-top:14px">
        <section class="lite-card q-card">
          <div class="m2-sect-head"><span class="m2-sect-ico i6">🌿</span><h3>Care checklist</h3></div>
          <p class="q-sub">Chhoti cheezein jo mood theek karti hain. Tick karo jab karo.</p>
          <ul class="m2-list" id="sc-care-list"></ul>
          <form class="m2-inline" id="sc-care-form" novalidate style="margin-top:8px">
            <label class="tt-lab">Add an item <input class="auth2-input" id="sc-care-in" maxlength="50" placeholder="e.g. 10 min sunlight"></label>
            <button class="btn primary sm" type="submit" style="align-self:flex-end">Add</button>
          </form>
        </section>

        <section class="lite-card q-card">
          <div class="m2-sect-head"><span class="m2-sect-ico i1">🌙</span><h3>Cycle tracker</h3></div>
          <p class="q-sub">Optional — sirf tumhare liye. Kabhi share nahi hota.</p>
          <div class="m2-inline" style="margin-bottom:8px">
            <label class="tt-lab">Cycle length (days) <input class="auth2-input" id="cy-len" type="number" min="18" max="60" value="28"></label>
            <label class="tt-lab">Period length (days) <input class="auth2-input" id="cy-plen" type="number" min="1" max="12" value="5"></label>
            <label class="tt-lab">Last start <input class="auth2-input" id="cy-last" type="date"></label>
            <button type="button" class="btn sm" id="cy-save" style="align-self:flex-end">Save</button>
          </div>
          <div class="cy-grid" id="cy-grid"></div>
          <div class="cal-modes" id="cy-flow" role="radiogroup" aria-label="Flow" style="margin-top:10px">
            <button type="button" data-flow="light">Light</button>
            <button type="button" data-flow="medium">Medium</button>
            <button type="button" data-flow="heavy">Heavy</button>
          </div>
          <p class="q-sub" style="margin-top:6px">Tap a day to mark period / flow. Dashed = predicted.</p>
          <p class="auth2-fine" style="text-align:left">Ye tracker sirf yaad rakhne ke liye hai — medical advice nahi. Periods irregular ho ya takleef ho to doctor se baat karo.</p>
        </section>
      </div>`;
  return appShell({ title: 'Self-care', page: 'selfcare', heading: 'Self-care', sub: 'Paani, thoda movement, care — chhoti aadatein, bada farak.', body, active: 'selfcare' });
}

/* ====================================================================== */
/* TOOLKIT                                                                 */
/* ====================================================================== */
export function buildToolkit() {
  const slices = ['Walk 5 min', 'Drink water', 'Deep breaths ×5', 'Stretch', 'Music 1 song', 'Call a friend', 'Tidy 3 things', 'Step outside'];
  const body = `
      <p class="q-sub">Jab dimaag hang ho jaaye — pehle ek chhota tool chalao. Koi bhi tool free hai, koi purchase nahi.</p>

      <div class="tk-tools">
        <button type="button" class="tk-tool t1" data-tool="reset"><span style="display:inline-grid;place-items:center;width:32px;height:32px;margin-bottom:4px" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 7c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></svg></span><h3>Calm reset</h3><p>5-step breathing sheet — 60 seconds me wapas calm (no data deleted).</p></button>
        <button type="button" class="tk-tool t2" data-tool="break"><span style="font-size:1.5rem">🧩</span><h3>This task is too big</h3><p>Ek bada kaam ko chhote step me todo.</p></button>
        <button type="button" class="tk-tool t3" data-tool="msg"><span style="font-size:1.5rem">💬</span><h3>Avoiding a message?</h3><p>Ready-made scripts — copy karo, bhej do.</p></button>
      </div>

      <div id="tk-sheet" hidden>
        <section class="lite-card q-card">
          <div class="app-card-head"><h3 id="tk-sheet-title">Tool</h3><button type="button" class="btn sm" id="tk-sheet-close">Close</button></div>
          <div id="tk-sheet-body"></div>
          <p class="auth2-note" id="tk-sheet-msg" role="status" aria-live="polite" hidden></p>
        </section>
      </div>

      <div class="q-grid" style="margin-top:14px">
        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Spin the wheel</h3><span class="app-count" id="tk-wheel-count"></span></div>
          <p class="q-sub">8 chhote breaks — jo aaye, wohi 5 min karo.</p>
          <div class="tk-wheel-wrap">
            <div style="position:relative">
              <span class="tk-wheel-pointer" aria-hidden="true">▼</span>
              <div class="tk-wheel" id="tk-wheel" aria-hidden="true"></div>
            </div>
            <div>
              <button type="button" class="btn primary sm" id="tk-spin">Spin</button>
              <p class="tk-wheel-lab" id="tk-wheel-lab" role="status" aria-live="polite">Tap Spin</p>
            </div>
          </div>
        </section>

        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Reward shop</h3><span class="app-count" id="tk-coins">0 coins</span></div>
          <p class="q-sub">XP se jo coins bante hain, unse chhoti rewards lo — sab free, sab tumhare.</p>
          <form class="m2-inline" id="tk-reward-form" novalidate style="margin-bottom:8px">
            <label class="tt-lab">Reward <input class="auth2-input" id="tk-reward-title" maxlength="50" placeholder="e.g. 30 min gaming"></label>
            <label class="tt-lab" style="max-width:110px">Coins <input class="auth2-input" id="tk-reward-coins" type="number" min="1" max="9999" placeholder="20" required></label>
            <button class="auth2-submit" type="submit" style="align-self:flex-end">Add</button>
          </form>
          <div class="tk-rewards" id="tk-rewards"></div>
          <p class="app-empty" id="tk-rewards-empty">No rewards yet — apna pehla add karo.</p>
          <p class="auth2-fine" style="text-align:left">Coins sirf motivation hain — koi money value nahi, koi purchase nahi.</p>
        </section>
      </div>

      <section class="lite-card q-card" style="margin-top:14px">
        <div class="app-card-head"><h3>Dopamine menu</h3><span class="app-count">pick one when bored</span></div>
        <p class="q-sub">Chaar tarah ke breaks. Jo suit kare, wohi chuno.</p>
        <div class="tk-menu">
          <div class="tk-menu-col c1"><h4>🍎 Starters <small style="display:inline;font-weight:600">— 2 min</small></h4><small>Bilkul chhota, energy chalu</small><div id="tk-m-starters"></div><form class="m2-inline" data-boost="starters"><input class="auth2-input" maxlength="60" placeholder="Add a starter"></form></div>
          <div class="tk-menu-col c2"><h4>🍛 Mains <small style="display:inline;font-weight:600">— 15 min</small></h4><small>Thoda lambe, mann lage</small><div id="tk-m-mains"></div><form class="m2-inline" data-boost="mains"><input class="auth2-input" maxlength="60" placeholder="Add a main"></form></div>
          <div class="tk-menu-col c3"><h4>🥗 Sides <small style="display:inline;font-weight:600">— 5–10 min</small></h4><small>Study ke saath chal sakne waale</small><div id="tk-m-sides"></div><form class="m2-inline" data-boost="sides"><input class="auth2-input" maxlength="60" placeholder="Add a side"></form></div>
          <div class="tk-menu-col c4"><h4>🍰 Desserts <small style="display:inline;font-weight:600">— treat</small></h4><small>Thoda special, ek baar</small><div id="tk-m-desserts"></div><form class="m2-inline" data-boost="desserts"><input class="auth2-input" maxlength="60" placeholder="Add a dessert"></form></div>
        </div>
      </section>

      <section class="lite-card q-card" style="margin-top:14px">
        <div class="app-card-head"><h3>Wins jar</h3><span class="app-count" id="tk-wins-count"></span></div>
        <form class="m2-inline" id="tk-win-form" novalidate>
          <label class="tt-lab">One win <input class="auth2-input" id="tk-win-in" maxlength="120" placeholder="Kuch bhi — chhota bhi chalega"></label>
          <button class="auth2-submit" type="submit" style="align-self:flex-end">Drop in jar</button>
        </form>
        <ul class="m2-list" id="tk-wins" style="margin-top:10px"></ul>
        <p class="app-empty" id="tk-wins-empty">Jar khali hai — aaj ki pehli jeet daalo.</p>
      </section>`;
  return appShell({ title: 'Toolkit', page: 'toolkit', heading: 'Toolkit', sub: 'Mushkil moment ke tools — jab kuch bhi na ho raha ho.', body, active: 'toolkit' });
}

/* ====================================================================== */
/* REMINDERS                                                               */
/* ====================================================================== */
export function buildReminders() {
  const body = `
      <div class="m2-stats">
        <div class="m2-stat"><b id="rm-week">0</b><span>coming up (7 days)</span></div>
        <div class="m2-stat"><b id="rm-overdue">0</b><span>already due</span></div>
        <div class="m2-stat"><b id="rm-month-amt">₹0</b><span>money going out (30d)</span></div>
        <div class="m2-stat"><b id="rm-open">0</b><span>open reminders</span></div>
      </div>

      <div class="q-grid">
        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Coming up</h3><span class="app-count" id="rm-list-count"></span></div>
          <div class="rm-list" id="rm-list"></div>
          <p class="app-empty" id="rm-empty">No reminders — bijli, fees, appointment sab yahan add karo.</p>
        </section>

        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Add a reminder</h3></div>
          <form class="m2-form" id="rm-form" novalidate>
            <label class="tt-lab">What <input class="auth2-input" id="rm-title" maxlength="80" placeholder="e.g. Hostel fees" required></label>
            <div class="m2-inline">
              <label class="tt-lab">Kind
                <select class="auth2-input" id="rm-kind"><option value="bill">Bill</option><option value="appointment">Appointment</option><option value="other">Other</option></select>
              </label>
              <label class="tt-lab">Date <input class="auth2-input" id="rm-date" type="date" required></label>
            </div>
            <div class="m2-inline">
              <label class="tt-lab">Amount ₹ <small>(optional)</small> <input class="auth2-input" id="rm-amount" type="number" min="0" step="0.01" placeholder="0"></label>
              <label class="tt-lab">Repeats
                <select class="auth2-input" id="rm-rec"><option value="none">One time</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select>
              </label>
            </div>
            <button class="auth2-submit" type="submit">Add reminder</button>
          </form>
          <p class="auth2-note" id="rm-msg" role="status" aria-live="polite" hidden></p>
        </section>
      </div>

      <section class="lite-card q-card" style="margin-top:14px">
        <div class="app-card-head"><h3>Money going out</h3><span class="app-count">next 4 weeks</span></div>
        <div class="rm-chart" id="rm-chart"></div>
        <p class="app-empty" id="rm-chart-empty">No bills with amounts yet — amount ke saath ek bill add karo.</p>
      </section>`;
  return appShell({ title: 'Reminders', page: 'reminders', heading: 'Reminders', sub: 'Bills, fees, appointments — bhoolna band.', body, active: 'reminders' });
}

/* ====================================================================== */
/* CUSTOMIZE + SETTINGS                                                    */
/* ====================================================================== */
export function buildCustomize() {
  const themes = [
    ['zefox-clean', 'Zefox Clean', 'Warm cream, ink & butter (default)', ['#fbe9a6', '#f6efdf', '#141414']],
    ['lavender-cloud', 'Lavender Cloud', 'Soft purple + sky', ['#e5e0fb', '#dce9fb', '#7c66e0']],
    ['blossom', 'Blossom', 'Blush pink + rose', ['#f9d0e2', '#f9d9e1', '#d9558f']],
    ['powder-blue', 'Powder Blue', 'Calm blue + ink', ['#cfe2fb', '#e3f0ff', '#3f7dd9']],
    ['matcha', 'Matcha', 'Green tea + sage', ['#d2ead8', '#e3f1e4', '#3f8f5f']],
    ['butter', 'Butter', 'Warm yellow + peach', ['#fbe9a6', '#fbe0c6', '#c98a12']],
    ['mocha', 'Mocha', 'Coffee + cream', ['#e2cfbd', '#eeded1', '#8a5a3c']],
    ['cherry', 'Cherry', 'Red + soft rose', ['#fbd2d2', '#fde3e3', '#d43c3c']],
    ['grape-classic', 'Grape Classic', 'Deep grape + lilac', ['#d9d3fb', '#e8ddff', '#6c4ad6']],
  ];
  const homeSections = [
    ['home_missions', 'Daily missions'], ['home_checkin', 'Morning check-in'], ['home_top3', 'Top 3 quests'],
    ['home_braindump', 'Brain dump'], ['home_plan', 'Plan timeline'], ['home_xp', 'XP week'],
    ['home_vision', 'Vision tile'], ['home_reminders', 'Upcoming bills'], ['home_wins', 'Wins jar'],
  ];
  const navSections = [
    ['nav_calendar', 'Calendar'], ['nav_goals', 'Goals'], ['nav_routines', 'Routines'],
    ['nav_journal', 'Journal'], ['nav_toolkit', 'Toolkit'], ['nav_notes', 'Notes'],
    ['nav_exams', 'Exams'], ['nav_projects', 'Projects'], ['nav_travel', 'Travel'],
    ['nav_meals', 'Meals'], ['nav_cleaning', 'Cleaning'], ['nav_selfcare', 'Self-care'], ['nav_vision', 'Vision board'],
  ];
  const toggleRow = ([key, label]) => `<div class="thm-toggle"><div><b>${label}</b></div><button type="button" class="thm-switch on" data-section="${key}" role="switch" aria-checked="true" aria-label="${label}"></button></div>`;
  const body = `
      <section class="lite-card q-card">
        <div class="app-card-head"><h3>Theme</h3><span class="app-count">60 / 15 / 15 / 10 colour split</span></div>
        <p class="q-sub">Har theme base, card tint aur accent roles set karti hai. Har icon ka apna colour rehta hai.</p>
        <div class="thm-grid" id="thm-grid">
          ${themes.map(([id, name, sub, sw]) => `<button type="button" class="thm-card" data-theme="${id}">
            <div class="thm-preview">
              <b style="background:${sw[0]}">${name}</b>
              <b style="background:${sw[1]}">Card tint</b>
            </div>
            <div class="thm-strips"><i style="background:${sw[0]}"></i><i style="background:${sw[1]}"></i><i style="background:${sw[2]}"></i><i style="background:#fdf9f0"></i></div>
            <div class="thm-name" style="margin-top:6px">${name}</div>
            <div class="thm-sub">${sub}</div>
          </button>`).join('')}
        </div>
        <p class="auth2-note" id="thm-msg" role="status" aria-live="polite" hidden></p>
      </section>

      <div class="q-grid" style="margin-top:14px">
        <section class="lite-card q-card">
          <div class="app-card-head"><h3>Style &amp; font</h3></div>
          <div class="thm-grid-2">
            <div>
              <span class="tt-lab">Corner style</span>
              <div class="thm-opt-row" id="thm-style">
                <button type="button" class="thm-opt on" data-style="soft">Soft</button>
                <button type="button" class="thm-opt" data-style="bold">Bold</button>
              </div>
              <span class="tt-lab">Title font</span>
              <div class="thm-opt-row" id="thm-title-font">
                <button type="button" class="thm-opt on" data-font="display">Archivo Black</button>
                <button type="button" class="thm-opt" data-font="serif">Serif</button>
                <button type="button" class="thm-opt" data-font="sans">System sans</button>
                <button type="button" class="thm-opt" data-font="mono">Mono</button>
              </div>
            </div>
            <div>
              <span class="tt-lab">Background</span>
              <div class="thm-swatches" id="thm-bg">
                ${[['plain', '⬜'], ['dots', '⋯'], ['grid', '▦'], ['lines', '☰'], ['stars', '✦'], ['clouds', '☁']].map(([id, ic], i) => `<button type="button" class="thm-swatch${i === 0 ? ' on' : ''}" data-bg="${id}" aria-label="Background ${id}">${ic}</button>`).join('')}
              </div>
              <span class="tt-lab" style="display:block;margin-top:10px">Home banner icon</span>
              <div class="thm-banners" id="thm-banner">
                ${['🌙', '☀️', '🌱', '⭐', '🧠', '🔥', '☁️', '💎'].map((e, i) => `<button type="button" class="thm-banner-ico${i === 0 ? ' on' : ''}" data-icon="${e}" aria-label="Banner icon ${e}">${e}</button>`).join('')}
              </div>
              <label class="tt-lab" style="display:block;margin-top:10px">Greeting line <input class="auth2-input" id="thm-greeting" maxlength="60" placeholder="e.g. Ek kadam aur, chalte raho"></label>
            </div>
          </div>
        </section>

        <section class="lite-card q-card">
          <div class="app-card-head">
            <h3>Sections on home &amp; nav</h3>
            <div class="row" style="gap:6px;align-items:center">
              <span class="app-count" id="thm-section-count"></span>
              <button type="button" class="btn sm" id="thm-sec-min" title="Keep core student pages on">Minimal</button>
              <button type="button" class="btn sm" id="thm-sec-all" title="Turn on every page and card">Show all</button>
            </div>
          </div>
          <p class="q-sub">Jo nahi chahiye, band kar do — home aur sidebar turant halka ho jaayega.</p>
          <div id="thm-sections">
            <span class="tt-lab thm-sec-sub">Quest home cards</span>
            <div class="m2-grid">${homeSections.map(toggleRow).join('')}</div>
            <span class="tt-lab thm-sec-sub" style="margin-top:12px">Optional sidebar pages</span>
            <div class="m2-grid">${navSections.map(toggleRow).join('')}</div>
          </div>
        </section>
      </div>

      <section class="lite-card q-card" style="margin-top:14px">
        <div class="app-card-head"><h3>Settings</h3></div>
        <div class="thm-grid-2">
          <div class="m2-form">
            <label class="tt-lab">Your name <input class="auth2-input" id="set-name" maxlength="40" placeholder="What should we call you?" autocomplete="name"></label>
            <label class="tt-lab">Language
              <select class="auth2-input" id="set-lang">
                <option value="en">English</option><option value="hi">हिन्दी (Hindi)</option><option value="hinglish">Hinglish (default)</option>
                <option value="fr">Français</option><option value="es">Español</option><option value="de">Deutsch</option>
              </select>
            </label>
            <p class="auth2-fine" style="text-align:left">UI copy abhi English/Hinglish me hai — baaki languages ki choice save hoti hai, translation baad me aayegi.</p>
            <label class="tt-lab">Currency <input class="auth2-input" id="set-currency" value="₹ INR (Indian Rupee)" readonly aria-readonly="true"></label>
            <p class="auth2-fine" style="text-align:left">Zefox ₹ me hi chalta hai — Indian students ke liye banaya gaya hai.</p>
            <div class="thm-toggle"><div><b>Sound effects</b><small>Chhota XP blip — band bhi kar sakte ho</small></div><button type="button" class="thm-switch on" id="set-sound" role="switch" aria-checked="true" aria-label="Sound effects"></button></div>
            <div class="thm-toggle"><div><b>Appearance</b><small>Warm paper light is active. Dark mode is planned for a future update.</small></div><span class="tag plain" id="set-appearance-state">Light</span></div>
            <button type="button" class="auth2-submit" id="set-save">Save settings</button>
            <p class="auth2-note" id="set-msg" role="status" aria-live="polite" hidden></p>
          </div>

          <div class="m2-form">
            <div class="m2-sect-head"><span class="m2-sect-ico i7" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg></span><h3>Backup &amp; restore</h3></div>
            <p class="q-sub">Apna data JSON me download karo, ya purana backup wapas load karo.</p>
            <p class="bk-warn" role="note"><b>Plain-text warning:</b> backup JSON files are not encrypted and include your private journal, budget and profile data. Keep them private and never share publicly.</p>
            <button type="button" class="btn primary sm" id="bk-download">Download backup</button>
            <button type="button" class="btn sm" id="bk-copy">Copy backup JSON</button>
            <label class="tt-lab">Restore from a backup file <input class="auth2-input" id="bk-file" type="file" accept="application/json,.json"></label>
            <p class="auth2-note" id="bk-msg" role="status" aria-live="polite" hidden></p>
            <p class="auth2-fine" style="text-align:left">Restore sirf naye rows add karta hai (same id overwrite nahi hota). Pehle backup download kar lo.</p>

            <div class="m2-sect-head" style="margin-top:14px"><span class="m2-sect-ico i1">🧹</span><h3>Start over</h3></div>
            <p class="q-sub">Poora data delete karna ho to Account &amp; data page use karo (DPDP delete). Yahan sirf onboarding reset hota hai.</p>
            <a class="btn sm" href="account.html">Account &amp; data →</a>
            <a class="btn sm" href="onboarding-classic.html?edit=1">Edit setup</a>
          </div>
        </div>
      </section>

      <div class="m2-modal" id="bk-modal" hidden role="dialog" aria-modal="true" aria-labelledby="bk-modal-title">
        <div class="m2-modal-card">
          <div class="app-card-head"><h3 id="bk-modal-title">Restore preview</h3><button type="button" class="btn sm" id="bk-modal-x" aria-label="Close" onclick="document.getElementById('bk-modal').hidden=true">Close</button></div>
          <div id="bk-modal-body"></div>
          <div class="m2-inline" style="margin-top:10px">
            <button type="button" class="btn primary sm" id="bk-confirm-restore">Restore now</button>
            <button type="button" class="btn sm" onclick="document.getElementById('bk-modal').hidden=true">Cancel</button>
          </div>
        </div>
      </div>`;
  return appShell({ title: 'Customize', page: 'customize', heading: 'Customize', sub: 'Apna app, apne rang — theme, layout aur settings.', body, active: 'customize' });
}
