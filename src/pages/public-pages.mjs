/* Personal Life OS — public website pages (landing + auth design previews).
   Imported by scripts/build.mjs. All pages use the public shell (top navbar,
   no sidebar) so a visitor sees the public website first. */
import { publicShell, esc, inlineIcon, androidDownloadCard, ANDROID } from '../../scripts/lib/html.mjs';
import { artStudy, artOffline, artShield, artAvatar } from './public-art.mjs';

const TINT = (t) => (t === 'lav' ? 'lavender' : t);
const check = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>`;
const cross = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
const arrow = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
const ico = (d, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

/* ---------- 1. LANDING ---------- */
export function buildLanding(modules) {
  const total = modules.reduce((n, m) => n + m.screens.length, 0);
  const FRIENDLY = { 'onboarding': 'Getting started', 'authentication': 'Your account', 'dashboard-today': 'Today', 'habit-management': 'Habits', 'academic-management': 'Academics', 'study-management': 'Study timer', 'college-management': 'College & attendance', 'examination-revision': 'Exams & revision', 'task-management': 'Tasks', 'calendar-time-management': 'Planner', 'travel-management': 'Travel', 'health-wellness': 'Health & wellness', 'goals-management': 'Goals', 'project-management': 'Projects', 'notes-knowledge': 'Notes', 'finance': 'Money', 'analytics-insights': 'Insights', 'ai-assistant': 'AI assistant', 'notifications': 'Reminders', 'settings-personalization': 'Settings', 'backup-synchronization': 'Backup & sync' };
  const marqueeItems = modules.map((m) => `<span class="pmarquee-item"><i style="background:var(--${TINT(m.tint)})"></i>${esc(FRIENDLY[m.slug] || m.name.replace(' / Today', ''))}</span>`).join('');
  const marquee = marqueeItems + marqueeItems;

  const main = `
  <main class="planding" id="main">
    <!-- ============ HERO ============ -->
    <section class="phero">
      <div class="phero-in">
        <div>
          <span class="phero-badge reveal"><i></i> Free beta · Built for Indian students · DPDP-ready · New: Second Brain Quest</span>
          <h1 class="phero-title reveal" style="--d:60ms">Apni classes, attendance aur study time — <em>ek jagah.</em></h1>
          <p class="phero-sub reveal" style="--d:120ms">Pehle apna timetable ya 25-minute study timer set karo — baaki (habits, budget, insights) baad me, jab zaroorat ho. Daily kaam ke liye naya <b>Second Brain Quest</b>: top 3 quests, focus ring, check-in, Wins jar — aur Calendar, Goals, Meals, Routines, Journal, Self-care, Toolkit ke saath. Chhote kadam, XP aur streak ke saath. Account banane se pehle sample space try karo.</p>
          <div class="phero-cta reveal" style="--d:180ms">
            <a class="btn primary pill-lg" href="demo.html">Try demo — no account ${arrow}</a>
            <a class="btn butter pill-lg" href="download.html#android">Download Android app</a>
            <a class="btn pill-lg" href="signup.html">Create free account</a>
          </div>
          <a class="and-pill reveal" style="--d:200ms;margin-top:12px" href="download.html#android">
            <img src="assets/img/android/android-icon-192.png" alt="" width="22" height="22" loading="eager" decoding="async">
            Android app · direct APK · Android ${ANDROID.minAndroid}+ · fixed ${ANDROID.iconRatio} icons ↓
          </a>
          <div class="phero-trust reveal" style="--d:240ms">
            <span>${check} Demo me sample data — kuch save nahi hota</span>
            <span>${check} 2 minute me pehla result</span>
            <span>${check} No ads · no data selling</span>
            <span>${check} Quest: 17 modules · XP, streak &amp; badges</span>
          </div>
          <p class="phero-note reveal" style="--d:280ms;font-size:.82rem;margin-top:10px">Already have an account? <a href="login.html" style="text-decoration:underline;font-weight:700">Log in</a> · Under 18? Parent consent, DPDP-safe.</p>
        </div>
        <div class="phero-stage reveal-scale" style="--d:120ms">
          <div class="phero-ring"></div>
          <div class="phero-ring alt"></div>
          <div class="phero-phone">
            <div class="phone">
              <div class="phone-screen">
                <div class="ps-status"><span>9:41</span><span>Personal Life OS</span><span>100%</span></div>
                <div class="ps-body" id="hero-phone-body"><div class="ph-note" style="padding:20px">Loading today’s plan…</div></div>
                <div class="ps-tabs" id="hero-phone-tabs"><span class="on">Today</span><span>Planner</span><span>Habits</span><span>Insights</span></div>
              </div>
            </div>
          </div>
          <span class="ptouch-hint" aria-hidden="true">${ico('<path d="M9 11V6a2 2 0 014 0v4"/><path d="M13 10V8a2 2 0 014 0v3"/><path d="M17 11v-1a2 2 0 014 0v6a6 6 0 01-6 6h-2a6 6 0 01-6-6v-3a2 2 0 014 0"/>', 14)} Tap the screen</span>
          <div class="pfloat f-streak"><span class="pf-k">Habit</span>14-day streak<small>Read 20 pages</small></div>
          <div class="pfloat f-timer"><span class="pf-k">Focus timer</span>24:18<small>Thermodynamics · Unit 3</small></div>
          <div class="pfloat f-sync"><span class="pf-k">Offline shell</span>Opens offline<small>App pages cached on your phone</small></div>
          <div class="pfloat f-badge"><span class="pf-k">Attendance</span>92%<small>Thermodynamics</small></div>
        </div>
      </div>
      <div class="phero-cue"><a href="#problem">Scroll ${ico('<path d="M12 5v14M6 13l6 6 6-6"/>', 20)}</a></div>
    </section>

    <!-- ============ MARQUEE ============ -->
    <div class="pmarquee" aria-hidden="true"><div class="pmarquee-track">${marquee}</div></div>

    <!-- ============ PROBLEM → SOLUTION ============ -->
    <section class="psec" id="problem">
      <div class="psec-in">
        <div class="psec-head reveal">
          <div class="psec-kicker">The problem</div>
          <h2 class="psec-title">Life is scattered across <em>six apps</em>.</h2>
          <p>Notes in one app, timetable in another, attendance in a register, expenses in your head. Nothing talks to each other — so you plan less and forget more.</p>
        </div>
        <div class="pps-grid">
          <div class="pps-card reveal" style="--d:0ms;background:var(--paper-deep)">
            <span class="pps-num">01</span>
            <span class="tag plain pps-tag">College</span>
            <h3>Timetable, attendance and assignments in different places</h3>
            <p>You miss a submission because the deadline lived in a WhatsApp chat, not your calendar.</p>
          </div>
          <div class="pps-card reveal" style="--d:80ms;background:var(--paper-deep)">
            <span class="pps-num">02</span>
            <span class="tag plain pps-tag">Study</span>
            <h3>No idea where your study time actually goes</h3>
            <p>“I studied a lot this week” — but which subject? How much? Which topic is still weak?</p>
          </div>
          <div class="pps-card reveal" style="--d:160ms;background:var(--paper-deep)">
            <span class="pps-num">03</span>
            <span class="tag plain pps-tag">Life</span>
            <h3>Habits, money, sleep and goals live in your head</h3>
            <p>Intentions without tracking fade in a week. And at the end of the month you can’t see what changed.</p>
          </div>
        </div>
        <div class="pps-vs reveal"><span>so we built one place</span></div>
        <div class="pbefore">
          <div class="pbefore-col old reveal-left">
            <h4>Before · 6 apps &amp; a register</h4>
            <ul>
              <li>${cross} Notes app, diary, timers, budget sheet…</li>
              <li>${cross} Data lost when you switch phones</li>
              <li>${cross} No link between a subject, its topics and your study time</li>
              <li>${cross} Nothing fits in one place</li>
            </ul>
          </div>
          <div class="pbefore-arrow reveal-scale" aria-hidden="true">→</div>
          <div class="pbefore-col new reveal-right">
            <h4>After · Personal Life OS</h4>
            <ul>
              <li>${check} One Today dashboard: schedule, priorities, habits</li>
              <li>${check} Study sessions linked to semester → subject → topic</li>
              <li>${check} Installs as an app (PWA) — app shell opens offline, data syncs with Supabase</li>
              <li>${check} Insights that actually explain your week</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- ============ FEATURES BENTO ============ -->
    <section class="psec" id="features">
      <div class="psec-in">
        <div class="psec-head reveal">
          <div class="psec-kicker">What’s inside</div>
          <h2 class="psec-title">Built for the way <em>students</em> actually study.</h2>
          <p>One connected system — not twenty separate apps. Every record links to the others: a study session knows its subject and topic, an expense knows its journey.</p>
        </div>
        <div class="pbento">
          <div class="pbento-card third t-butter reveal">
            <div class="pbento-ico">${ico('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>')}</div>
            <h3>Study timer with topics</h3>
            <p>Start a focus session linked to semester → subject → unit → topic. Planned vs actual time stays separate.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--butter)"></span>Thermodynamics · Unit 3 · 24:18</div></div>
          </div>
          <div class="pbento-card third t-blush reveal" style="--d:70ms">
            <div class="pbento-ico">${ico('<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 014-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 01-4 4H4"/>')}</div>
            <h3>Habits that never lose history</h3>
            <p>Miss a day? The streak breaks, but your logs stay. Multiple schedules, targets and categories.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--blush)"></span>Read 20 pages · 14-day streak</div></div>
          </div>
          <div class="pbento-card third t-sage reveal" style="--d:140ms">
            <div class="pbento-ico">${ico('<path d="M2 9l10-5 10 5-10 5L2 9z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/>')}</div>
            <h3>College timetable &amp; attendance</h3>
            <p>Lectures, lab records, assignments and attendance percentages — with an audit trail for every edit.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--sage)"></span>Attendance 92% · Physics lab record due Fri</div></div>
          </div>
          <div class="pbento-card half t-butter reveal">
            <div class="pbento-ico">${ico('<path d="M12 2l2.2 6.3L21 10l-6.8 1.7L12 18l-2.2-6.3L3 10l6.8-1.7L12 2z"/>')}</div>
            <h3>Second Brain Quest — <em>three small wins a day</em></h3>
            <p>Pick your Top 3, start a 25-minute focus ring, do a 40-second morning check-in, dump stray thoughts, save wins to the jar and keep a 2027 vision board. Plus Calendar, Goals, Meals, Routines, Journal, Cleaning, Self-care, Reminders, a hard-moment Toolkit and 8 colour themes. Every real action earns XP, level, streak and badges.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--butter)"></span>Level 7 · 155 / 700 XP · 4-day streak</div><div class="pbento-mini"><span class="dot" style="background:var(--sage)"></span>Wins jar · 12 wins saved</div></div>
          </div>
          <div class="pbento-card third t-sky reveal" style="--d:70ms">
            <div class="pbento-ico">${ico('<path d="M12 2l2.2 6.3L21 10l-6.8 1.7L12 18l-2.2-6.3L3 10l6.8-1.7L12 2z"/>')}</div>
            <h3>Planned — AI assistant from <em>your</em> records</h3>
            <p>Planned, not live yet: ask “How much Thermodynamics did I study this week?” and get a sum of your real sessions with the date range shown. It will never change a record without asking.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--sky)"></span>Planned for a later phase</div></div>
          </div>
          <div class="pbento-card half t-peach reveal" style="--d:70ms">
            <div class="pbento-ico">${ico('<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/>')}</div>
            <h3>Finance without spreadsheets</h3>
            <p>Manual expenses, monthly budget and a simple summary. No bank linking, no auto-debits — you stay in control.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--peach)"></span>Spent ₹6,240 · Budget left ₹3,760</div></div>
          </div>
          <div class="pbento-card third t-lav reveal">
            <div class="pbento-ico">${ico('<path d="M20 11a8 8 0 00-14.9-3M4 4v4h4M4 13a8 8 0 0014.9 3M20 20v-4h-4"/>')}</div>
            <h3>Installable app, cloud-synced</h3>
            <p>Install it on your phone (PWA). The app pages are cached so they open offline; your records are stored in Supabase under your account and load when you are online.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--lavender)"></span>App shell cached · data in your account</div></div>
          </div>
          <div class="pbento-card half t-butter reveal" style="--d:70ms">
            <div class="pbento-ico">${ico('<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>')}</div>
            <h3>Insights that explain your week</h3>
            <p>Study minutes per day, habit calendar and a simple weekly view you can actually read. Numbers come straight from what you logged.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--butter)"></span>Study minutes this week</div><div class="pbento-mini"><span class="dot" style="background:var(--sage)"></span>Habit days logged</div></div>
          </div>
          <div class="pbento-card third t-blush reveal" style="--d:140ms">
            <div class="pbento-ico">${ico('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>')}</div>
            <h3>Your data stays yours</h3>
            <p>Row-level security on every table, HTTPS in transit, export as JSON or delete your account any time from the app. No ads, no selling.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- ============ NUMBERS BAND ============ -->
    <div class="pnumbers reveal">
      <div class="pnumbers-in">
        <div class="pnum"><b data-count="21">21</b><span>modules live: timetable, tasks, timer, habits, attendance, budget, Quest + more</span></div>
        <div class="pnum"><b data-count="2">2</b><span>designs: browser website + Android app</span></div>
        <div class="pnum"><b data-count="0">0</b><span>ads or data selling</span></div>
        <div class="pnum"><b data-count="1">1</b><span>account — phone and laptop</span></div>
        <div class="pnum"><b data-count="3">3</b><span>top quests a day — plus XP, streak &amp; badges</span></div>
      </div>
    </div>

    <!-- ============ MODULE EXPLORER ============ -->
    <section class="psec" id="modules">
      <div class="psec-in">
        <div class="psec-head reveal">
          <div class="psec-kicker">Product tour</div>
          <h2 class="psec-title">Everything you need, <em>in one place</em>.</h2>
          <p>Tap the phone to explore the app — every screen is live and touchable. Or pick an area below to see what it does.</p>
        </div>
        <div class="pexp reveal" id="mod-explorer">
          <div class="pexp-phonecol">
            <div class="pexp-phonewrap">
              <div class="phone pexp-phone" id="exp-phone">
                <div class="phone-screen">
                  <div class="ps-status"><span>9:41</span><span>Personal Life OS</span><span>100%</span></div>
                  <div class="ps-body" id="exp-body"></div>
                  <div class="ps-tabs" id="exp-tabs"><span class="on">Today</span><span>Planner</span><span>Habits</span><span>Insights</span></div>
                </div>
              </div>
              <button class="pexp-arrow prev" id="exp-prev" type="button" aria-label="Previous screen">${ico('<path d="M15 5l-7 7 7 7"/>', 22)}</button>
              <button class="pexp-arrow next" id="exp-next" type="button" aria-label="Next screen">${ico('<path d="M9 5l7 7-7 7"/>', 22)}</button>
              <span class="pexp-toast" id="exp-toast" role="status" aria-live="polite">Tap inside to try it</span>
            </div>
            <div class="pexp-dots" id="exp-dots" aria-hidden="true"></div>
            <div class="pexp-caption"><b id="exp-cap-title"></b><span id="exp-cap-sub"></span></div>
          </div>
          <div class="pexp-info">
            <div class="pexp-areas" id="mod-tabs" role="tablist" aria-label="Life areas"></div>
            <div class="pmodpanel" id="mod-panel"></div>
          </div>
        </div>
        <div class="row center" style="margin-top:26px">
          <a class="btn primary" href="demo.html">Try the live demo ${arrow}</a>
          <a class="btn butter" href="gallery.html">${inlineIcon('grid', 16)} Design gallery (for reviewers)</a>
        </div>
      </div>
    </section>

    <!-- ============ HOW IT WORKS ============ -->
    <section class="psec" id="how">
      <div class="psec-in">
        <div class="psec-head reveal">
          <div class="psec-kicker">How it works</div>
          <h2 class="psec-title">Three steps, <em>two minutes</em>.</h2>
          <p>No long setup. Start with Today and turn on only what your semester needs.</p>
        </div>
        <div class="psteps">
          <div class="pstep reveal"><h3>Try demo or create an account</h3><p>Demo me sample space hai — kuch save nahi hota. Account ke liye email, password aur date of birth (age check ke liye). Under 18? Parent/guardian consent (DPDP Rule 10).</p></div>
          <div class="pstep reveal" style="--d:80ms"><h3>Pick ONE thing to start</h3><p>Timetable + attendance, study timer, habits ya tasks. Ya sirf Quest kholo aur aaj ke <b>top 3</b> likho — 30-second setup, baaki modules optional.</p></div>
          <div class="pstep reveal" style="--d:160ms"><h3>See your first result in Today</h3><p>Ek class, timer ya habit — turant Today page par. Pehla quest complete karte hi XP, streak aur Wins jar bhi start ho jate hain.</p></div>
        </div>
      </div>
    </section>

    <!-- ============ ANDROID APP (Step 23: browser page → Android download) ============ -->
    <section class="psec" id="android">
      <div class="psec-in">
        <div class="psec-head reveal">
          <div class="psec-kicker">Android app · two designs, one codebase</div>
          <h2 class="psec-title">A website <em>and</em> an Android app.</h2>
          <p>The browser site you are reading keeps its own editorial design. The Android app has a separate design — a bottom navigation bar, Material-style cards, pill buttons and one-hand reach — and every icon is locked to a fixed 1:1 Android ratio at mdpi → xxxhdpi. Download the APK right here from your browser.</p>
        </div>
        <div class="pan-grid reveal">
          <div class="pan-copy">
            <h3 class="pan-h">What the Android design changes</h3>
            <ul class="pan-list">
              <li><b>Bottom navigation</b> — Today, Quest, Study, Community, Share in reach of your thumb.</li>
              <li><b>Material-style cards</b> — flat white surfaces with soft elevation instead of ink borders.</li>
              <li><b>Fixed 1:1 icons</b> — launcher 48dp, adaptive foreground 108dp (66dp safe circle), maskable 80% safe zone. No squashing, ever.</li>
              <li><b>Safe areas</b> — status bar and gesture bar respected; 48dp minimum touch targets.</li>
              <li><b>All features included</b> — every module live today: Today, Timetable, Tasks, Study timer, Habits, Attendance, Budget, Insights, Second Brain Quest (17 modules), Study Communities and Share.</li>
            </ul>
            <a class="btn butter sm" href="?design=android">Preview the Android design on this browser</a>
          </div>
          <div class="pan-card">
            ${androidDownloadCard()}
            <div class="and-iconrow" style="margin-top:14px" aria-label="Android icons, all 1:1">
              <figure><img src="assets/img/android/android-icon-192.png" alt="Android launcher icon" width="64" height="64" loading="lazy" decoding="async"><figcaption>48dp</figcaption></figure>
              <figure><img src="assets/img/android/android-mark-512.png" alt="Android fox mark" width="64" height="64" loading="lazy" decoding="async"><figcaption>1:1 mark</figcaption></figure>
              <figure><img src="assets/img/android/android-maskable-512.png" alt="Android maskable icon" width="64" height="64" loading="lazy" decoding="async"><figcaption>maskable</figcaption></figure>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ============ DESIGN PREVIEW (friendly, no colour/token talk) ============ -->
    <section class="psec" id="design">
      <div class="psec-in">
        <div class="psec-head reveal">
          <div class="psec-kicker">Designed for real student days</div>
          <h2 class="psec-title">Every piece looks <em>just right</em>.</h2>
          <p>One clean design language across the whole app — so a timetable entry, a study session or an expense feels familiar the moment you see it.</p>
        </div>
        <div class="punit-grid">
          <article class="punit reveal">
            <span class="punit-tag" style="background:var(--butter)">Timetable</span>
            <h4>Tuesday · 09:00</h4>
            <p class="punit-title">Thermodynamics · Room 204</p>
            <div class="punit-meta"><span>Lecture 45 min</span><span>Attendance ✓</span></div>
          </article>
          <article class="punit reveal" style="--d:70ms">
            <span class="punit-tag" style="background:var(--blush)">Study session</span>
            <h4>24:18</h4>
            <p class="punit-title">Thermodynamics · Unit 3</p>
            <div class="punit-meta"><span>60 min planned</span><span>Focus timer</span></div>
          </article>
          <article class="punit reveal" style="--d:140ms">
            <span class="punit-tag" style="background:var(--sage)">Habit</span>
            <h4>Wake up 6:00</h4>
            <p class="punit-title">21-day streak</p>
            <div class="punit-meta"><span>Daily target</span><span>History kept</span></div>
          </article>
          <article class="punit reveal" style="--d:210ms">
            <span class="punit-tag" style="background:var(--sky)">Expense</span>
            <h4>₹240</h4>
            <p class="punit-title">Food · Hostel mess top-up</p>
            <div class="punit-meta"><span>Monthly budget</span><span>Category: Food</span></div>
          </article>
        </div>
        <div class="ptemplate reveal" style="margin-top:22px">
          <div>
            <div class="kicker">Made to feel effortless</div>
            <h3>Simple, warm and easy on the eyes.</h3>
            <p class="muted" style="font-size:0.92rem;margin:0 0 14px">Soft paper tones, clear headings and generous spacing. Nothing shouts at you, nothing hides — so you can open it between lectures and know exactly where you are.</p>
            <div class="row">
              <a class="btn primary sm" href="demo.html">Try the demo ${arrow}</a>
              <a class="btn sm" href="signup.html">Create free account</a>
            </div>
          </div>
          <div class="punit-mock" aria-hidden="true">
            <div class="punit-mock-row"><span class="dot" style="background:var(--butter)"></span><b>Today</b><em>Good morning, Prashant</em></div>
            <div class="punit-mock-row"><span class="dot" style="background:var(--sage)"></span><b>Next up</b><em>Thermodynamics · 09:00</em></div>
            <div class="punit-mock-row"><span class="dot" style="background:var(--blush)"></span><b>Habits</b><em>2 of 4 done</em></div>
            <div class="punit-mock-row"><span class="dot" style="background:var(--sky)"></span><b>This week</b><em>18.5 study hours</em></div>
          </div>
        </div>
      </div>
    </section>

    <!-- ============ BETA FEEDBACK (honest: no invented testimonials) ============ -->
    <section class="psec" id="reviews">
      <div class="psec-in">
        <div class="psec-head reveal">
          <div class="psec-kicker">Beta feedback</div>
          <h2 class="psec-title">Beta testers <em>wanted</em>.</h2>
          <p>We are a small free beta and we will not invent testimonials. Real reviews will appear here as soon as users send them — written by them, shown as written, nothing edited. Used the app? Tell us what worked and what broke.</p>
        </div>
        <div class="psec-head reveal" style="margin-top:6px">
          <div class="psec-kicker">Real reviews so far</div>
        </div>
        <div class="previews-wrap reveal">
          <button class="previews-nav prev" id="reviews-prev" type="button" aria-label="Previous reviews"></button>
          <div class="previews-track" id="reviews-track" tabindex="0" aria-label="User reviews, scrollable"></div>
          <button class="previews-nav next" id="reviews-next" type="button" aria-label="Next reviews"></button>
        </div>
        <div class="beta-empty" id="reviews-empty" hidden>
          <span class="sticker-burst">be the first</span>
          <h3>Abhi koi review nahi aaya.</h3>
          <p>Pehla review tumhara ho sakta hai — 30 second ka form. Sirf approved reviews yahan dikhte hain.</p>
        </div>
        <div class="preview-add reveal" id="review-add">
          <button class="btn butter" id="review-open" type="button">Share feedback</button>
          <span class="muted" style="font-size:0.82rem">2–3 minute ka chhota form — review, idea ya problem. Hum padhte hain, har ek ko.</span>
          <a class="btn sm ghost" href="contact.html">Report a problem</a>
        </div>
        <form class="preview-form" id="review-form" hidden novalidate>
          <div class="preview-form-row">
            <div class="field"><label for="rv-name">Your name</label><input class="control" id="rv-name" type="text" placeholder="e.g. Priya S." required></div>
            <div class="field"><label for="rv-role">You are</label><input class="control" id="rv-role" type="text" placeholder="e.g. B.Sc final year"></div>
          </div>
          <div class="field"><label for="rv-text">Your feedback</label><textarea class="control" id="rv-text" rows="3" placeholder="What do you like? What should we improve?" required></textarea></div>
          <div class="row">
            <button class="btn primary sm" type="submit">Send feedback</button>
            <button class="btn sm" type="button" id="review-cancel">Cancel</button>
            <span class="auth-note" id="review-note" hidden></span>
          </div>
          <p class="muted" style="font-size:0.76rem;margin:6px 0 0">We store your name, role and message in Supabase. Nothing else. Reviews appear only after a moderator approves them.</p>
        </form>
      </div>
    </section>

    <!-- ============ FAQ ============ -->
    <section class="psec" id="faq">
      <div class="psec-in">
        <div class="psec-head center reveal">
          <div class="psec-kicker">Questions</div>
          <h2 class="psec-title">Frequently <em>asked</em>.</h2>
        </div>
        <div class="pfaq reveal">
          <details open><summary>Is it really free? <span class="plus">+</span></summary><div class="pfaq-a">Yes — Personal Life OS is in free beta. Core tracking, offline use and sync are free. If a paid plan ever comes, the free plan stays free and nothing is hidden behind a surprise paywall.</div></details>
          <details><summary>Does it work without internet? <span class="plus">+</span></summary><div class="pfaq-a">Partly, and we are honest about it: once installed (PWA), the app pages open offline from your phone's cache. Your records live in Supabase under your account, so saving and loading data needs a connection. Full offline writes and sync are on the roadmap.</div></details>
          <details><summary>I’m under 18 — can I use it? <span class="plus">+</span></summary><div class="pfaq-a">You can, with a parent or guardian’s verifiable consent as required by the DPDP Act 2023 (Section 9) and DPDP Rules 2025 (Rule 10). We ask for your date of birth at signup and route under-18 accounts through a guardian consent flow. We never track children or show them targeted ads.</div></details>
          <details><summary>Who can see my data? <span class="plus">+</span></summary><div class="pfaq-a">Only you. Every record is tied to your account and protected with row-level security. We don’t sell data and there are no ads. You can export or delete everything anytime.</div></details>
          <details><summary>Is the Android app different from the website? <span class="plus">+</span></summary><div class="pfaq-a">Yes — the Android app uses its own design (a bottom navigation bar, Material-style cards, pill buttons, 1:1 fixed-ratio icons) built for one-hand phone use, while the browser site keeps the editorial paper-and-pastel design. Same features, same account. You can compare both with <span class="mono">?design=android</span> on any page.</div></details>
          <details><summary>Which devices are supported? <span class="plus">+</span></summary><div class="pfaq-a">Any modern phone or computer through the web app / PWA — plus a direct Android APK (Android ${ANDROID.minAndroid}+) you can download from the <a href="download.html#android">download page</a>. One account, synced across devices.</div></details>
          <details><summary>Where is it hosted? <span class="plus">+</span></summary><div class="pfaq-a">The public website is on GitHub Pages. Sign-in runs on Firebase Authentication (Google) and your records are stored in Supabase (PostgreSQL) with row-level security. Traffic is HTTPS; Supabase encrypts data at rest.</div></details>
        </div>
      </div>
    </section>

    <!-- ============ FINAL CTA ============ -->
    <section class="psec">
      <div class="psec-in">
        <div class="pcta reveal-scale">
          <span class="sticker-burst" style="margin-bottom:14px">well done! you scrolled all the way ↓</span>
          <h2>Pehle <em>try</em> karo, phir account banao.</h2>
          <p>Free beta · sample demo bina account · DPDP-ready consent for under-18 users. No credit card, no ads.</p>
          <div class="row">
            <a class="btn primary pill-lg" href="demo.html">Try demo ${arrow}</a>
            <a class="btn butter pill-lg" href="signup.html">Create free account</a>
            <a class="btn pill-lg" href="login.html">I already have one</a>
          </div>
        </div>
      </div>
    </section>
  </main>`;

  return publicShell({
    title: 'Your whole life, one calm planner',
    description: 'Personal Life OS — apni classes, attendance aur study time ek jagah. Timetable, tasks, study timer, habits aur budget. Free beta, no account needed to try the demo.',
    page: 'landing',
    active: 'features',
    main,
  });
}

/* ---------- 2. AUTH DESIGN PREVIEWS (friendly split-card, Tuga-style reference) ---------- */
const EYE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>`;
const GOOGLE = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.2c0-.7-.1-1.3-.2-2H12v3.9h5c-.2 1.1-.9 2.1-2 2.8v2.3h3.2c1.9-1.8 2.8-4.3 2.8-7z" fill="currentColor"/><path d="M12 21c2.7 0 4.9-.9 6.5-2.4l-3.2-2.3c-.9.6-2 1-3.3 1-2.6 0-4.7-1.7-5.5-4H3.2v2.4C4.8 19 8.1 21 12 21z" fill="currentColor"/><path d="M6.5 13.3c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.3H3.2C2.4 8.7 2 10.3 2 12s.4 3.3 1.2 4.7l3.3-2.4z" fill="currentColor"/><path d="M12 6.7c1.5 0 2.8.5 3.8 1.5l2.8-2.8C16.9 3.8 14.7 3 12 3 8.1 3 4.8 5 3.2 8.3l3.3 2.4c.8-2.3 2.9-4 5.5-4z" fill="currentColor"/></svg>`;
const APPLE = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 12.6c0-2 1.6-3 1.7-3.1-1-1.4-2.4-1.6-2.9-1.6-1.3-.1-2.4.7-3 .7-.7 0-1.6-.7-2.7-.7-1.4 0-2.7.8-3.4 2.1-1.5 2.5-.4 6.3 1 8.4.7 1 1.5 2.2 2.6 2.1 1-.04 1.4-.7 2.7-.7 1.2 0 1.6.7 2.7.7 1.1 0 1.8-1 2.5-2 .8-1.2 1.1-2.3 1.1-2.4-.02-.01-2.3-.9-2.3-3.5zM14.6 6.5c.6-.7 1-1.7.9-2.7-.9.04-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 2-.5 2.5-1.2z" fill="currentColor"/></svg>`;
const FACEBOOK = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3.1h-3.1V7.9c0-.9.3-1.5 1.6-1.5h1.6V3.6c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.4H7.8V13h2.7v8h3z" fill="currentColor"/></svg>`;

function authRight({ slides, tone = 'sage', floats = '' }) {
  return `
    <aside class="auth2-right" style="background:var(--${tone})">
      ${floats}
      ${slides.map((s, i) => `<div class="auth2-slide ${i === 0 ? 'on' : ''}">${s.art}<p>${s.text}</p></div>`).join('')}
      <div class="auth2-dots">${slides.map((_, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" aria-label="Slide ${i + 1}"></button>`).join('')}</div>
    </aside>`;
}

function socialRow() {
  return `
    <div class="auth2-or"><span>or continue with</span></div>
    <div class="auth2-social">
      <button type="button" data-social="Google" aria-label="Continue with Google (coming soon)" title="Continue with Google — coming soon">${GOOGLE}</button>
      <button type="button" data-social="Apple" aria-label="Continue with Apple (coming soon)" title="Continue with Apple — coming soon">${APPLE}</button>
      <button type="button" data-social="Facebook" aria-label="Continue with Facebook (coming soon)" title="Continue with Facebook — coming soon">${FACEBOOK}</button>
    </div>
    <p class="auth2-social-note">Email + password only during beta — no social login yet.</p>`;
}

export function buildLogin() {
  const main = `
  <main class="auth-page" id="main">
    <div class="auth2-card reveal-scale">
      <div class="auth2-left">
        <h1>Welcome back!</h1>
        <p class="auth2-sub">Your timetable, study timer, habits and budget are right where you left them.</p>
        <form class="auth2-form" id="login-form" novalidate>
          <div class="auth2-inputwrap"><input class="auth2-input" id="login-email" type="email" placeholder="Email address" autocomplete="email" aria-label="Email address"></div>
          <div class="auth2-inputwrap">
            <input class="auth2-input has-eye" id="login-pass" type="password" placeholder="Password" autocomplete="current-password" aria-label="Password">
            <button class="auth2-eye" type="button" aria-label="Show password">${EYE}</button>
          </div>
          <a class="auth2-forgot" href="forgot-password.html">Forgot password?</a>
          <button class="auth2-submit" id="login-submit" type="submit">Log in</button>
          <div class="auth2-or" id="passkey-row" hidden><span>or</span></div>
          <button class="auth2-submit auth2-passkey" id="login-passkey" type="button" hidden>Log in with a passkey</button>
          <p class="auth2-note" id="login-msg" role="status" aria-live="polite" hidden></p>
        </form>
        <p class="auth2-bottom">Not a member? <a href="signup.html">Register now</a> · <a href="demo.html" style="font-weight:700">Try demo</a></p>
        <p class="auth2-fine">Under 18? A parent or guardian must complete <a href="signup.html#under18">verifiable consent</a> (DPDP Act §9). · <a href="terms.html">Terms</a> · <a href="privacy.html">Privacy</a></p>
      </div>
      <span class="auth2-toast" id="auth-toast" role="status" aria-live="polite"></span>
      ${authRight({
        tone: 'sage',
        floats: `<span class="auth2-avatar a1">${artAvatar('a')}</span><span class="auth2-avatar a2">${artAvatar('b')}</span>
          <span class="auth2-float f1">Today<small>classes + tasks, ek jagah</small></span>
          <span class="auth2-float f2">Focus timer<small>25-minute sessions</small></span>`,
        slides: [
          { art: artStudy(), text: 'Make your day easier and more organised with <b>Personal Life OS</b>' },
          { art: artOffline(), text: 'Install as an app (PWA) — <b>app pages open offline</b>, records sync with your account' },
          { art: artShield(), text: 'Your data stays <b>yours</b> — no ads, no tracking, DPDP-ready' },
        ],
      })}
    </div>
  </main>`;
  return publicShell({ title: 'Log in', description: 'Log in to Personal Life OS — your timetable, study timer, habits and budget in one calm place.', page: 'login', bodyClass: 'auth-body', main, scripts: ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js'] });
}

export function buildSignup() {
  const main = `
  <main class="auth-page" id="main">
    <div class="auth2-card reveal-scale">
      <div class="auth2-left">
        <h1>Hello there!</h1>
        <p class="auth2-sub">One free account for your timetable, study timer, habits and budget.</p>
        <div class="signup-trust" role="note">
          <b>Signup me sirf 4 cheezein:</b> naam, email, password aur date of birth. Course, goal ya baaki modules baad me — signup ke baad sab optional.
        </div>
        <p class="signup-intent" id="signup-intent" hidden role="status" style="font-size:.8rem;margin:0 0 8px"></p>
        <script>(function(){var q=new URLSearchParams(location.search),el=document.getElementById('signup-intent');if(!el)return;var t='';if(q.get('plus')==='1')t='Plus waitlist: account bante hi hum aapka naam waitlist me add kar denge — koi payment nahi.';else if(q.get('from')==='demo')t='Demo se aa rahe ho? Demo me add ki hui habits account banne ke baad onboarding me migrate ho jayengi.';if(t){el.hidden=false;el.textContent=t;}})();</script>
        <form class="auth2-form" id="signup-form" novalidate>
          <div class="auth2-inputwrap"><input class="auth2-input" id="su-name" type="text" placeholder="Full name" autocomplete="name" aria-label="Full name"></div>
          <div class="auth2-inputwrap"><input class="auth2-input" id="su-email" type="email" placeholder="Email address" autocomplete="email" aria-label="Email address"></div>
          <div class="auth2-agebox" id="age-gate">
            <label class="auth2-agelabel" for="dob"><b>Date of birth</b></label>
            <div style="margin-top:6px"><input class="auth2-input" id="dob" type="date" max="2026-12-16" autocomplete="bday" aria-label="Date of birth"></div>
            <p class="auth2-agewhy">Kyun chahiye: sirf umar check karne ke liye (18+ ya under-18), aur under-18 hone par parent/guardian consent process dikhane ke liye. Iske alawa kisi aur kaam me use nahi hota — <a href="privacy.html">Privacy Policy</a>.</p>
            <div class="age-result" id="age-result" hidden role="status" aria-live="polite"></div>
          </div>
          <div class="auth2-inputwrap">
            <input class="auth2-input has-eye" id="su-pass" type="password" placeholder="Password (at least 8 characters)" autocomplete="new-password" aria-label="Password">
            <button class="auth2-eye" type="button" aria-label="Show password">${EYE}</button>
          </div>
          <label class="auth2-checkrow"><input type="checkbox"> I agree to the <a href="terms.html">Terms of Service</a> and <a href="privacy.html">Privacy Policy</a>, including how my date of birth is used for the age check.</label>
          <div class="auth2-consent-note" id="parental-note" hidden>
            <b>Under-18 accounts — please read and confirm</b><br>
            Under the DPDP Act 2023 (Section 9), a child’s data may be processed only with verifiable parental consent. We do not contact your parent by default — you confirm the statements below yourself. If you are below 13, or your parent does not agree, please do not create an account. <a href="minors.html" style="font-weight:700;text-decoration:underline">Read the full statement</a> · <a href="children-privacy.html" style="font-weight:700;text-decoration:underline">Children’s Privacy</a>
            <label class="auth2-checkrow" id="minor-consent-row" style="margin-top:8px">
              <input type="checkbox" id="minor-ack">
              <span>I am between 13 and 17 years old. I am creating this account with the knowledge of my parent or guardian, and I confirm the <a href="minors.html">Under-18 Declaration</a> (no tracking, no ads, no paid features, I can delete my account anytime).</span>
            </label>
            <label class="auth2-checkrow" id="minor-13-row" style="margin-top:6px">
              <input type="checkbox" id="minor-under13-check">
              <span>I am <b>not</b> under 13 years of age.</span>
            </label>
          </div>
          <button class="auth2-submit" id="signup-submit" type="submit">Create free account</button>
          <p class="auth2-note" id="signup-msg" role="status" aria-live="polite" hidden></p>
        </form>
        <div class="social-soon" aria-label="Social sign-in coming soon">
          <span class="social-soon-label">Google / Apple / Facebook</span>
          <button type="button" class="social-soon-btn" disabled title="Social sign-in is not available during beta">Coming soon</button>
        </div>
        <p class="auth2-bottom">Already have an account? <a href="login.html">Log in</a> · <a href="demo.html" style="font-weight:700">Pehle demo try karo</a></p>
        <p class="auth2-fine">Data Fiduciary: <b>Zefox</b> · Personal Life OS · <a href="grievance.html">Grievance Redressal</a></p>
      </div>
      <span class="auth2-toast" id="auth-toast" role="status" aria-live="polite"></span>
      ${authRight({
        tone: 'blush',
        floats: `<span class="auth2-avatar a1">${artAvatar('b')}</span><span class="auth2-avatar a2">${artAvatar('a')}</span>
          <span class="auth2-float f1">Free beta<small>no card needed</small></span>
          <span class="auth2-float f2">Installable app<small>app pages open offline</small></span>`,
        slides: [
          { art: artOffline(), text: 'Use it on your phone or laptop with <b>one account</b> — installable as an app' },
          { art: artStudy(), text: 'Your timetable, study sessions and habits — <b>together at last</b>' },
          { art: artShield(), text: 'No ads, no data selling — <b>built for students, not advertisers</b>' },
        ],
      })}
    </div>
  </main>`;
  return publicShell({ title: 'Create account', description: 'Create your free Personal Life OS account with a DPDP-safe date-of-birth age check.', page: 'signup', bodyClass: 'auth-body', main, scripts: ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js'] });
}
