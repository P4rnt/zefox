/* Personal Life OS — Step 15: first-run onboarding that starts from ONE job.
   Flow: goal → mini-setup (one item) → first useful action → success.
   Name/course/DOB are already known (signup → verify → profile), so nothing here asks for them again.
   Every step has "Skip for now". Nothing is mandatory except picking one goal (or "explore"). */
import { publicShell, esc } from '../../scripts/lib/html.mjs';

export function buildOnboarding() {
  const main = `
  <main class="auth-page" id="main">
    <div class="auth2-card onb-card onb2-card reveal-scale">
      <div class="auth2-left onb-left onb2-left">
        <span class="tag butter" id="onb2-tag" style="align-self:flex-start;margin-bottom:8px">Pehla step</span>
        <div class="onb-progress" id="onb-progress" aria-hidden="true">
          <span class="on" data-dot="1"></span><span data-dot="2"></span><span data-dot="3"></span>
        </div>

        <!-- ============ STEP 1: pick ONE primary goal ============ -->
        <section class="onb2-step on" data-step="1">
          <h1 id="onb2-h1">Aap Zefox kis kaam ke liye use karna chahte ho?</h1>
          <p class="auth2-sub">Ek choose karo — hum sirf usi ka chhota setup dikhayenge. Baaki modules baad me, jab man kare.</p>
          <div class="goal-grid" role="radiogroup" aria-label="Primary goal">
            <button type="button" class="goal-card on" data-goal="timetable" role="radio" aria-checked="true">
              <span class="goal-ico" style="background:var(--butter)">▦</span>
              <b>Timetable aur attendance</b>
              <small>Classes schedule karo, attendance track karo</small>
            </button>
            <button type="button" class="goal-card" data-goal="study" role="radio" aria-checked="false">
              <span class="goal-ico" style="background:var(--blush)">◷</span>
              <b>Study timer</b>
              <small>25-minute focus session, bina distraction</small>
            </button>
            <button type="button" class="goal-card" data-goal="habits" role="radio" aria-checked="false">
              <span class="goal-ico" style="background:var(--sage)">✓</span>
              <b>Habits</b>
              <small>Roz ki aadat, calendar me dots ke saath</small>
            </button>
            <button type="button" class="goal-card" data-goal="tasks" role="radio" aria-checked="false">
              <span class="goal-ico" style="background:var(--sky)">✎</span>
              <b>Tasks / assignments</b>
              <small>Due dates aur Today list</small>
            </button>
            <button type="button" class="goal-card" data-goal="explore" role="radio" aria-checked="false">
              <span class="goal-ico" style="background:var(--lavender)">⌂</span>
              <b>Abhi explore karna hai</b>
              <small>Pehle dekh lo, setup baad me</small>
            </button>
          </div>
          <div class="onb-actions">
            <button type="button" class="auth2-submit" id="onb2-go" style="flex:1">Aage badho</button>
          </div>
          <p class="auth2-fine" style="text-align:left">Sirf ek goal — baaki sab optional. Baad me kabhi bhi badal sakte ho.</p>
        </section>

        <!-- ============ STEP 2A: timetable mini-setup ============ -->
        <section class="onb2-step" data-step="2" data-for="timetable" hidden>
          <h2 class="onb2-h1">Apna pehla class add karo</h2>
          <p class="auth2-sub">Bas naam, din aur time — 30 second ka kaam. Baaki classes baad me.</p>
          <form class="auth2-form" id="onb2-tt-form" novalidate>
            <div class="auth2-inputwrap"><input class="auth2-input" id="onb2-tt-title" type="text" maxlength="80" placeholder="Subject ka naam — e.g. Thermodynamics" aria-label="Subject name" autocomplete="off"></div>
            <div class="auth2-inputwrap"><input class="auth2-input" id="onb2-tt-room" type="text" maxlength="60" placeholder="Room / teacher (optional)" aria-label="Room or teacher" autocomplete="off"></div>
            <div class="tt-times">
              <label class="tt-lab">Din
                <select class="auth2-input" id="onb2-tt-day">
                  <option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option>
                  <option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option><option value="7">Sunday</option>
                </select>
              </label>
              <label class="tt-lab">Kab se <input class="auth2-input" id="onb2-tt-start" type="time" step="300" value="09:00"></label>
            </div>
            <p class="auth2-note" id="onb2-tt-msg" role="status" aria-live="polite" hidden></p>
            <div class="onb-actions">
              <button class="auth2-submit" type="submit" id="onb2-tt-save" style="flex:1">Save class</button>
              <button class="btn" type="button" data-skip>Skip for now</button>
            </div>
          </form>
        </section>

        <!-- ============ STEP 2B: study timer mini-setup ============ -->
        <section class="onb2-step" data-step="2" data-for="study" hidden>
          <h2 class="onb2-h1">Pehla 25-minute focus session</h2>
          <p class="auth2-sub">Subject optional hai. Timer start hone ke baad lock mode me chalta hai.</p>
          <form class="auth2-form" id="onb2-st-form" novalidate>
            <div class="auth2-inputwrap"><input class="auth2-input" id="onb2-st-label" type="text" maxlength="60" placeholder="Kya padhna hai? (optional) — e.g. Thermo unit 3" aria-label="What to study" autocomplete="off"></div>
            <div class="st-presets" id="onb2-st-presets" role="group" aria-label="Session length">
              <button type="button" data-preset="15">15 min</button>
              <button type="button" data-preset="25" class="on">25 min</button>
              <button type="button" data-preset="45">45 min</button>
            </div>
            <p class="auth2-note" id="onb2-st-msg" role="status" aria-live="polite" hidden></p>
            <div class="onb-actions">
              <button class="auth2-submit" type="submit" id="onb2-st-save" style="flex:1">Start focus session</button>
              <button class="btn" type="button" data-skip>Skip for now</button>
            </div>
          </form>
        </section>

        <!-- ============ STEP 2C: habits mini-setup ============ -->
        <section class="onb2-step" data-step="2" data-for="habits" hidden>
          <h2 class="onb2-h1">Aaj se ek habit shuru karo</h2>
          <p class="auth2-sub">Ek chhoti aadat jo roz ho sake. Kal se calendar me sticker dots dikhenge.</p>
          <form class="auth2-form" id="onb2-hb-form" novalidate>
            <div class="chip-grid" id="onb2-hb-sug" aria-label="Suggested habits">
              <button type="button" class="chip-pick" data-habit="Read 20 pages">Read 20 pages</button>
              <button type="button" class="chip-pick" data-habit="Revise 1 topic">Revise 1 topic</button>
              <button type="button" class="chip-pick" data-habit="Sleep by 11">Sleep by 11</button>
              <button type="button" class="chip-pick" data-habit="Drink 8 glasses water">Drink 8 glasses water</button>
            </div>
            <div class="auth2-inputwrap"><input class="auth2-input" id="onb2-hb-name" type="text" maxlength="60" placeholder="Ya apni habit likho…" aria-label="Habit name" autocomplete="off"></div>
            <p class="auth2-note" id="onb2-hb-msg" role="status" aria-live="polite" hidden></p>
            <div class="onb-actions">
              <button class="auth2-submit" type="submit" id="onb2-hb-save" style="flex:1">Habit add karo</button>
              <button class="btn" type="button" data-skip>Skip for now</button>
            </div>
          </form>
        </section>

        <!-- ============ STEP 2D: tasks mini-setup ============ -->
        <section class="onb2-step" data-step="2" data-for="tasks" hidden>
          <h2 class="onb2-h1">Pehla assignment ya task likho</h2>
          <p class="auth2-sub">Due date optional — aaj ke Today page par turant dikhega.</p>
          <form class="auth2-form" id="onb2-tk-form" novalidate>
            <div class="auth2-inputwrap"><input class="auth2-input" id="onb2-tk-title" type="text" maxlength="160" placeholder="Task ka naam — e.g. Maths problem set 4" aria-label="Task title" autocomplete="off"></div>
            <div class="auth2-inputwrap"><input class="auth2-input" id="onb2-tk-due" type="date" aria-label="Due date (optional)"></div>
            <p class="auth2-note" id="onb2-tk-msg" role="status" aria-live="polite" hidden></p>
            <div class="onb-actions">
              <button class="auth2-submit" type="submit" id="onb2-tk-save" style="flex:1">Save task</button>
              <button class="btn" type="button" data-skip>Skip for now</button>
            </div>
          </form>
        </section>

        <!-- ============ STEP 2E: explore ============ -->
        <section class="onb2-step" data-step="2" data-for="explore" hidden>
          <h2 class="onb2-h1">Koi jaldi nahi</h2>
          <p class="auth2-sub">Aapke Today page par sab kuch ready hai — jab chaho timetable, timer ya habit add karna. Neeche se seedha apna space kholo.</p>
          <div class="onb-actions">
            <button type="button" class="auth2-submit" id="onb2-explore-go" style="flex:1">Today kholo</button>
            <a class="btn" href="demo.html">Demo dekho</a>
          </div>
        </section>

        <!-- ============ STEP 3: success + ONE next step ============ -->
        <section class="onb2-step" data-step="3" hidden>
          <div class="onb2-done-ico" aria-hidden="true">✓</div>
          <h2 class="onb2-h1" id="onb2-done-title">Ho gaya!</h2>
          <p class="auth2-sub" id="onb2-done-sub">Tumhara pehla kaam save ho gaya. Zefox ab agla step dikhayega.</p>
          <div class="onb2-next" id="onb2-next"></div>
          <p class="auth2-fine" style="text-align:left">
            Baaki modules baad me — sidebar se kabhi bhi.
            <button type="button" id="onb2-another" class="onb2-again">Ek aur setup karo (optional)</button>
          </p>
        </section>

        <p class="auth2-bottom" id="onb-editback" hidden style="margin-top:4px">
          <a href="today.html">← Back to your Today page</a>
          <a href="onboarding-classic.html?edit=1" style="margin-left:10px;font-size:.78rem">Full profile edit</a>
        </p>
      </div>
      <span class="auth2-toast" id="auth-toast" role="status" aria-live="polite"></span>
      <aside class="auth2-right onb2-right" style="background:var(--sage)">
        <div class="auth2-slide on" style="display:flex;flex-direction:column;align-items:center;gap:14px">
          <span class="sticker-burst">3 minute</span>
          <div class="onb2-side-card">
            <span class="demo-chip">Pehla result</span>
            <b>Ek class, ek timer, ek habit — bas itna hi.</b>
            <p>Baaki 10 modules baad me, jab zaroorat ho. Setup 100% ka koi pressure nahi.</p>
          </div>
          <div class="onb2-side-mini">
            <span><i style="background:var(--butter)"></i> Timetable</span>
            <span><i style="background:var(--blush)"></i> Study timer</span>
            <span><i style="background:var(--sky)"></i> Tasks</span>
          </div>
        </div>
      </aside>
    </div>
  </main>`;

  return publicShell({
    title: 'Get started', description: 'Ek chhota setup — apna pehla class, timer ya habit add karo. 2 minute.',
    page: 'onboarding', bodyClass: 'auth-body', main,
    scripts: ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js', 'assets/js/onboarding-v2.js'],
  });
}

/* The classic "edit profile" wizard lives at onboarding-classic.html (name, DOB, course, goal, areas).
   Kept as a separate page so the first-run flow stays tiny while the profile editor still exists. */
export function buildOnboardingClassic(classicMain) {
  return publicShell({
    title: 'Edit setup', description: 'Edit your name, course, goal and focus areas.',
    page: 'onboarding-classic', bodyClass: 'auth-body', main: classicMain,
    scripts: ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js'],
  });
}
