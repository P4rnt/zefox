/* Personal Life OS — Step 15: "Try demo" (no account needed) + live first-run onboarding.
   The demo is a self-contained, in-memory sample space:
   - a sample timetable for TODAY (uses the real weekday so it feels like your day)
   - a working 25-min focus timer (visual only, nothing leaves the browser)
   - a habit list you can tick (saved in localStorage under zefox_demo_v1 — your browser only)
   - a sample task list + attendance card
   Clearly labelled "Sample data — not your account" everywhere, with a "Save this to my account" CTA. */
import { publicShell, esc } from '../../scripts/lib/html.mjs';

const ico = (d, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export function buildDemo() {
  const main = `
  <main class="demo-page" id="main">
    <noscript><div class="demo-banner" role="alert"><b>JavaScript band hai.</b> Interactive demo (timetable, timer, habits) chalane ke liye browser me JavaScript ON karo.</div></noscript>
    <div class="demo-banner" role="note">
      <span class="tag butter">Sample data</span>
      <b>Yeh aapka personal account nahi hai.</b> Aapki changes sirf is device ke browser me locally save hoti hain (cloud par kuch nahi jata). Account banane par sirf aapki sample habits (max 5) transfer ho sakti hain.
    </div>

    <header class="demo-head">
      <div>
        <div class="kicker">Try demo · no account needed</div>
        <h1>Ek chhota <em>sample space</em>.</h1>
        <p>Ye wahi Today page hai jo account banane ke baad milta hai — sample timetable, ek focus timer, aur habit tracker. Khul ke try karo; saari changes sirf is browser me local rehti hain.</p>
      </div>
      <div class="demo-head-actions">
        <a class="btn primary sm" href="signup.html?from=demo">Create free account</a>
        <a class="btn sm ghost" href="index.html">← Home</a>
      </div>
    </header>

    <div class="demo-grid">
      <!-- TODAY'S SAMPLE TIMETABLE -->
      <section class="demo-card" aria-labelledby="demo-tt-t">
        <div class="demo-card-head">
          <h2 id="demo-tt-t">Aaj ka timetable <small>sample</small></h2>
          <span class="demo-chip" id="demo-day">Today</span>
        </div>
        <ul class="block-list" id="demo-blocks"></ul>
        <p class="app-empty" id="demo-blocks-empty" hidden>Sample classes load nahi hue — page refresh karo.</p>
      </section>

      <!-- FOCUS TIMER -->
      <section class="demo-card demo-timer" aria-labelledby="demo-tm-t">
        <div class="demo-card-head">
          <h2 id="demo-tm-t">Focus timer <small>sample</small></h2>
          <span class="demo-chip" id="demo-tm-state">Ready</span>
        </div>
        <div class="demo-ring-wrap">
          <svg class="st-ring" viewBox="0 0 220 220" aria-hidden="true">
            <circle class="st-ring-bg" cx="110" cy="110" r="96"></circle>
            <circle class="st-ring-fg" id="demo-ring" cx="110" cy="110" r="96"></circle>
          </svg>
          <div class="demo-time" id="demo-time" aria-live="polite">25:00</div>
        </div>
        <div class="demo-timer-btns">
          <button type="button" class="demo-preset on" data-min="25">25 min</button>
          <button type="button" class="demo-preset" data-min="15">15 min</button>
          <button type="button" class="demo-preset" data-min="45">45 min</button>
        </div>
        <div class="row" style="gap:8px;margin-top:10px">
          <button type="button" class="btn primary sm" id="demo-start">Start timer</button>
          <button type="button" class="btn sm" id="demo-pause" hidden>Pause</button>
          <button type="button" class="btn sm" id="demo-reset" hidden>Reset</button>
        </div>
        <p class="demo-note">Sample timer — minutes save nahi hote. Asli timer lock mode, session history aur weekly chart ke saath aata hai.</p>
      </section>

      <!-- HABIT TRACKER -->
      <section class="demo-card" aria-labelledby="demo-hb-t">
        <div class="demo-card-head">
          <h2 id="demo-hb-t">Habit tracker <small>sample</small></h2>
          <span class="demo-chip" id="demo-hb-count">0 of 3</span>
        </div>
        <ul class="task-list" id="demo-habits"></ul>
        <form class="app-add" id="demo-habit-form" novalidate style="margin-top:10px">
          <input class="auth2-input" id="demo-habit-name" type="text" maxlength="48" placeholder="Apni ek habit add karo…" aria-label="Sample habit name" autocomplete="off">
          <button class="btn sm" type="submit">+ Add</button>
        </form>
        <p class="demo-note">Is browser me yaad rehta hai (sample only) — account banaoge to yahi habits migrate ho jayengi.</p>
      </section>

      <!-- TASKS -->
      <section class="demo-card" aria-labelledby="demo-tk-t">
        <div class="demo-card-head">
          <h2 id="demo-tk-t">Assignments <small>sample</small></h2>
          <span class="demo-chip" id="demo-tk-count">0 done</span>
        </div>
        <ul class="task-list" id="demo-tasks"></ul>
        <p class="demo-note">Sample tasks — tick karke dekh sakte ho, delete kar sakte ho.</p>
      </section>

      <!-- ATTENDANCE -->
      <section class="demo-card" aria-labelledby="demo-at-t">
        <div class="demo-card-head">
          <h2 id="demo-at-t">Attendance <small>sample</small></h2>
          <span class="demo-chip">Target 75%</span>
        </div>
        <ul class="demo-att" id="demo-att"></ul>
        <p class="demo-note">Asli app me har lecture log karke percentage apne aap update hota hai.</p>
      </section>

      <!-- SECOND BRAIN QUEST -->
      <section class="demo-card" aria-labelledby="demo-q-t">
        <div class="demo-card-head">
          <h2 id="demo-q-t">Second Brain Quest <small>sample</small></h2>
          <span class="demo-chip" id="demo-q-xp">Level 2 · 0 / 200 XP</span>
        </div>
        <p class="demo-note" style="margin-top:0">Aaj ke top 3 quests — ek tap me complete karo, XP live badhta hai. Sab sample hai — sirf is browser me local rehta hai (cloud me save nahi hota).</p>
        <ul class="task-list" id="demo-quests"></ul>
        <div class="demo-q-meta" id="demo-q-meta"></div>
        <div class="demo-q-wins">
          <div class="demo-q-wins-head"><b>Wins jar</b><span id="demo-q-wins-count">0 wins saved</span></div>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <input class="auth2-input" id="demo-q-win-in" type="text" maxlength="80" placeholder="Ek chhoti jeet likho…" aria-label="Sample win" autocomplete="off" style="flex:1;min-width:150px">
            <button type="button" class="btn sm" id="demo-q-win-add">+ Save win</button>
          </div>
          <ul class="q-pill-list" id="demo-q-wins"></ul>
        </div>
        <p class="demo-note">Asli Quest me mission bonus, streak, badges, focus ring, brain dump aur 2027 vision board bhi — is browser me sample only.</p>
      </section>
    </div>

    <div class="demo-cta">
      <div>
        <h2>Maza aaya? Apna space banāo — 2 minute me.</h2>
        <p>Email + DOB (age check ke liye), phir pehla class ya timer. Demo ki sirf sample habits (max 5) account me transfer ho sakti hain — timetable, timer aur tasks transfer nahi hote.</p>
      </div>
      <div class="row">
        <a class="btn primary pill-lg" href="signup.html?from=demo">Create free account</a>
        <a class="btn pill-lg" href="login.html">I have an account</a>
      </div>
    </div>
  </main>`;

  return publicShell({
    title: 'Try demo — no account needed',
    description: 'Personal Life OS demo — sample timetable, focus timer, habits and attendance. Try the app before creating an account.',
    page: 'demo', bodyClass: 'demo-body',
    main,
    scripts: ['assets/js/demo.js'],
  });
}
