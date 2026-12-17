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
          <span class="phero-badge reveal"><i></i> Free beta · Built for Indian students</span>
          <h1 class="phero-title reveal" style="--d:60ms">Apni classes, attendance aur study time — <em>ek jagah.</em></h1>
          <p class="phero-sub reveal" style="--d:120ms">Timetable, study timer, habits aur budget — ek shaant app me. Shuru karo sirf ek cheez se, aur <b>Second Brain Quest</b> ke saath daily top 3 poore karo.</p>
          <div class="phero-cta reveal" style="--d:180ms">
            <a class="btn primary pill-lg" href="demo.html">Try demo — no account ${arrow}</a>
            <a class="btn butter pill-lg" href="signup.html">Create free account</a>
          </div>
          <a class="phero-dl-link reveal" style="--d:210ms" href="download.html#android">
            <img src="assets/img/android/android-icon-192.png" alt="" width="20" height="20" loading="eager" decoding="async">
            <span>Download Android Beta APK</span>
            <small>Android ${ANDROID.minAndroid}+ →</small>
          </a>
          <div class="phero-trust reveal" style="--d:240ms">
            <span>${check} Free during beta</span>
            <span>${check} No ads · no data selling</span>
            <span>${check} Sample demo — no signup needed</span>
          </div>
          <p class="phero-note reveal" style="--d:280ms;font-size:.82rem;margin-top:10px">Already have an account? <a href="login.html" style="text-decoration:underline;font-weight:700">Log in</a></p>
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
            <p>Pick your Top 3, run a 25-minute focus ring, do a quick morning check-in, dump stray thoughts and save wins to the jar. Includes a calm Toolkit and 9 colour themes — every real action earns XP, level and streaks.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--butter)"></span>Level 7 · 155 / 700 XP · 4-day streak</div><div class="pbento-mini"><span class="dot" style="background:var(--sage)"></span>Wins jar · 12 wins saved</div></div>
          </div>
          <div class="pbento-card half t-sky reveal" style="--d:70ms">
            <div class="pbento-ico">${ico('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>')}</div>
            <h3>Calendar, goals &amp; <em>daily routines</em></h3>
            <p>See your timetable, quests and upcoming bills on one calendar (day, week, month or year). Break big goals into steps, write in a private journal and build repeatable morning or night routines.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--sky)"></span>Classes, quests &amp; reminders in one view</div><div class="pbento-mini"><span class="dot" style="background:var(--lavender)"></span>Private journal · step-by-step routines</div></div>
          </div>
          <div class="pbento-card third t-peach reveal">
            <div class="pbento-ico">${ico('<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/>')}</div>
            <h3>Finance without spreadsheets</h3>
            <p>Manual expenses, monthly budget and category breakdowns. No bank linking, no auto-debits — you stay in control.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--peach)"></span>Spent ₹6,240 · Budget left ₹3,760</div></div>
          </div>
          <div class="pbento-card third t-lav reveal" style="--d:70ms">
            <div class="pbento-ico">${ico('<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>')}</div>
            <h3>Insights that explain your week</h3>
            <p>Study minutes per day, habit calendar and a calm weekly summary — numbers come straight from what you logged.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--lavender)"></span>Study minutes &amp; habit days logged</div></div>
          </div>
          <div class="pbento-card third t-blush reveal" style="--d:140ms">
            <div class="pbento-ico">${ico('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>')}</div>
            <h3>Private, installable &amp; yours</h3>
            <p>Install as a phone app (cached shell opens offline; records sync with your account). Export JSON or delete your account anytime. No ads, no selling.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--blush)"></span>Row-level security · HTTPS · JSON export</div></div>
          </div>
        </div>
      </div>
    </section>

    <!-- ============ NUMBERS BAND ============ -->
    <div class="pnumbers reveal">
      <div class="pnumbers-in">
        <div class="pnum"><b data-count="3">3</b><span>top quests a day — plus XP &amp; streaks</span></div>
        <div class="pnum"><b data-count="2">2</b><span>views — auto-adapts to Android &amp; desktop</span></div>
        <div class="pnum"><b data-count="1">1</b><span>account — phone, tablet &amp; laptop</span></div>
        <div class="pnum"><b data-count="0">0</b><span>ads, trackers or data selling</span></div>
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
          <div class="pstep reveal"><h3>Try demo or create an account</h3><p>Demo me sample space hai — changes sirf is browser me local rehti hain (max 5 habits signup par transfer ho sakti hain). Account ke liye bas naam, email, password aur date of birth.</p></div>
          <div class="pstep reveal" style="--d:80ms"><h3>Pick ONE thing to start</h3><p>Timetable + attendance, study timer, habits ya tasks. Ya sirf Quest kholo aur aaj ke <b>top 3</b> likho — 30-second setup, baaki modules optional.</p></div>
          <div class="pstep reveal" style="--d:160ms"><h3>See your first result in Today</h3><p>Ek class, timer ya habit — turant Today page par. Pehla quest complete karte hi XP, streak aur Wins jar bhi start ho jate hain.</p></div>
        </div>
      </div>
    </section>

    <!-- ============ ANDROID APP (Step 23: browser page → Android download) ============ -->
    <section class="psec" id="android">
      <div class="psec-in">
        <div class="psec-head reveal">
          <div class="psec-kicker">Android app · Free Beta</div>
          <h2 class="psec-title">Feels right at home <em>on Android</em>.</h2>
          <p>Open Zefox on an Android phone and it automatically switches to a thumb-friendly layout with bottom navigation and clean cards — or download the direct Beta APK right here, no Play Store needed.</p>
        </div>
        <div class="pan-grid reveal">
          <div class="pan-copy">
            <h3 class="pan-h">Made for one-hand phone use</h3>
            <ul class="pan-list">
              <li><b>Automatic layout</b> — opens in the Android look on phones and the desktop layout on laptops, zero setup.</li>
              <li><b>Bottom navigation</b> — Today, Quest, Study, Community and your full menu right under your thumb.</li>
              <li><b>Clean, calm cards</b> — soft paper surfaces, clear typography and comfortable tap spacing.</li>
              <li><b>Every feature included</b> — Today, Timetable, Tasks, Study timer, Habits, Attendance, Budget, Insights, Second Brain Quest and Study Communities, all synced to one account.</li>
            </ul>
            <a class="btn butter sm" href="?design=android">Preview Android layout here</a>
          </div>
          <div class="pan-card">
            ${androidDownloadCard()}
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
            <div class="punit-mock-row"><span class="dot" style="background:var(--butter)"></span><b>Today</b><em>Good morning, Aarav</em></div>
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
        <div class="psec-head center reveal">
          <div class="psec-kicker">Beta feedback</div>
          <h2 class="psec-title">Built with early <em>beta testers</em>.</h2>
          <p>We never invent testimonials. Real, unedited reviews from students appear here once approved.</p>
        </div>
        <div class="previews-wrap reveal" hidden>
          <button class="previews-nav prev" id="reviews-prev" type="button" aria-label="Previous reviews"></button>
          <div class="previews-track" id="reviews-track" tabindex="0" aria-label="User reviews, scrollable"></div>
          <button class="previews-nav next" id="reviews-next" type="button" aria-label="Next reviews"></button>
        </div>
        <div class="beta-empty reveal" id="reviews-empty">
          <span class="sticker-burst">be the first</span>
          <h3>Abhi koi review nahi — pehla tum likho.</h3>
          <p>App use kiya? 30 second me batao kya accha laga ya kya fix karna chahiye.</p>
        </div>
        <div class="preview-add reveal" id="review-add">
          <button class="btn primary" id="review-open" type="button">Share feedback</button>
          <a class="btn sm ghost" href="contact.html">Report a bug</a>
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
          <details open><summary>Is it really free? <span class="plus">+</span></summary><div class="pfaq-a">Yes — Personal Life OS is in free beta. Core tracking and cloud sync are free (cached pages open offline; saving changes needs internet). If a paid plan ever comes, core tracking stays free with no surprise paywall.</div></details>
          <details><summary>Does it work without internet? <span class="plus">+</span></summary><div class="pfaq-a">Partly, and we are honest about it: once installed (PWA), the app pages open offline from your phone's cache. Your records live in Supabase under your account, so saving and loading data needs a connection. Full offline writes and sync are on the roadmap.</div></details>
          <details><summary>I’m under 18 — can I use it? <span class="plus">+</span></summary><div class="pfaq-a">You can, with a parent or guardian’s verifiable consent as required by the DPDP Act 2023 (Section 9) and DPDP Rules 2025 (Rule 10). We ask for your date of birth at signup and route under-18 accounts through a guardian consent flow. We never track children or show them targeted ads.</div></details>
          <details><summary>Who can see my data? <span class="plus">+</span></summary><div class="pfaq-a">Only you. Every record is tied to your account and protected with row-level security. We don’t sell data and there are no ads. You can export or delete everything anytime.</div></details>
          <details><summary>Is the Android app different from the website? <span class="plus">+</span></summary><div class="pfaq-a">Yes — when you open Zefox on an Android phone (or install the Beta APK), it automatically switches to a thumb-friendly Android layout with bottom navigation and Material-style cards, while laptops get the full desktop layout. Same features, same account, no manual setup.</div></details>
          <details><summary>Which devices are supported? <span class="plus">+</span></summary><div class="pfaq-a">Any modern phone, tablet or computer through the web app / PWA — plus a direct Android Beta APK (Android ${ANDROID.minAndroid}+) on the <a href="download.html#android">download page</a>. One account, synced across devices.</div></details>
          <details><summary>Where is it hosted? <span class="plus">+</span></summary><div class="pfaq-a">The public website is on GitHub Pages. Sign-in runs on Firebase Authentication (Google) and your records are stored in Supabase (PostgreSQL) with row-level security. Traffic is HTTPS; Supabase encrypts data at rest.</div></details>
        </div>
      </div>
    </section>

    <!-- ============ FINAL CTA ============ -->
    <section class="psec">
      <div class="psec-in">
        <div class="pcta reveal-scale">
          <span class="sticker-burst" style="margin-bottom:14px">free beta · start in 2 min</span>
          <h2>Pehle <em>try</em> karo, phir account banao.</h2>
          <p>Sample demo bina account · no credit card · no ads.</p>
          <div class="row">
            <a class="btn primary pill-lg" href="demo.html">Try demo ${arrow}</a>
            <a class="btn butter pill-lg" href="signup.html">Create free account</a>
          </div>
          <p class="phero-note" style="margin:14px auto 0;font-size:.84rem;text-align:center">Already have an account? <a href="login.html" style="text-decoration:underline;font-weight:700">Log in</a></p>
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
const GOOGLE_G = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"/><path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3c-1.07.72-2.45 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.25 14.27A7.2 7.2 0 0 1 4.87 12c0-.79.14-1.56.38-2.27V6.63H1.25A12 12 0 0 0 0 12c0 1.94.46 3.77 1.25 5.37l4-3.1z"/><path fill="#EA4335" d="M12 4.76c1.76 0 3.35.61 4.6 1.8l3.45-3.45C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.25 6.63l4 3.1C6.2 6.88 8.86 4.76 12 4.76z"/></svg>`;
function authRight({ slides, tone = 'sage', floats = '' }) {
  return `
    <aside class="auth2-right" style="background:var(--${tone})">
      ${floats}
      ${slides.map((s, i) => `<div class="auth2-slide ${i === 0 ? 'on' : ''}">${s.art}<p>${s.text}</p></div>`).join('')}
      <div class="auth2-dots">${slides.map((_, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" aria-label="Slide ${i + 1}"></button>`).join('')}</div>
    </aside>`;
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
          <div class="auth2-or" id="passkey-row"><span>or</span></div>
          <button class="auth2-submit auth2-google" id="login-google" type="button" data-google-auth="login">${GOOGLE_G}<span>Continue with Google</span></button>
          <button class="auth2-submit auth2-passkey" id="login-passkey" type="button" hidden>Log in with a passkey</button>
          <p class="auth2-note" id="login-msg" role="status" aria-live="polite" hidden></p>
        </form>
        <p class="auth2-social-plain">First time with Google? You’ll confirm your date of birth &amp; Terms next (DPDP age check).</p>
        <p class="auth2-bottom">Not a member? <a href="signup.html">Create free account</a> · <a href="demo.html" style="font-weight:700">Try demo</a></p>
        <p class="auth2-fine"><a href="terms.html">Terms</a> · <a href="privacy.html">Privacy</a> · <a href="contact.html">Need help?</a></p>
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
            <div style="margin-top:6px"><input class="auth2-input" id="dob" type="date" autocomplete="bday" aria-label="Date of birth"></div>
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
          <div class="auth2-or"><span>or</span></div>
          <button class="auth2-submit auth2-google" id="signup-google" type="button" data-google-auth="signup">${GOOGLE_G}<span>Continue with Google</span></button>
          <p class="auth2-note" id="signup-msg" role="status" aria-live="polite" hidden></p>
        </form>
        <p class="auth2-social-plain">Google sign-up asks for your date of birth &amp; Terms confirmation on the next screen (under-18 rules still apply).</p>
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
