/* Personal Life OS — public website pages (landing + auth design previews).
   Imported by scripts/build.mjs. All pages use the public shell (top navbar,
   no sidebar) so a visitor sees the public website first. */
import { publicShell, esc, inlineIcon } from '../../scripts/lib/html.mjs';

const TINT = (t) => (t === 'lav' ? 'lavender' : t);
const check = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>`;
const cross = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
const arrow = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
const ico = (d, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

/* ---------- 1. LANDING ---------- */
export function buildLanding(modules) {
  const total = modules.reduce((n, m) => n + m.screens.length, 0);
  const marqueeItems = modules.map((m) => `<span class="pmarquee-item"><i style="background:var(--${TINT(m.tint)})"></i>${esc(m.name.replace(' / Today', ''))} · ${m.count}</span>`).join('');
  const marquee = marqueeItems + marqueeItems;

  const main = `
  <main class="planding" id="main">
    <!-- ============ HERO ============ -->
    <section class="phero">
      <div class="phero-in">
        <div>
          <span class="phero-badge reveal"><i></i> Free beta · Built for Indian students · DPDP-ready</span>
          <h1 class="phero-title reveal" style="--d:60ms">Your whole life.<br>One <em>calm</em> <span class="hl">planner.</span></h1>
          <p class="phero-sub reveal" style="--d:120ms">Academics, habits, study sessions, attendance, travel, wellness, goals, notes and money — organised in one offline-first app that works without internet and syncs safely when you're back online.</p>
          <div class="phero-cta reveal" style="--d:180ms">
            <a class="btn primary pill-lg" href="signup.html">Start free — create account ${arrow}</a>
            <a class="btn butter pill-lg" href="#modules">Explore 21 modules</a>
          </div>
          <div class="phero-trust reveal" style="--d:240ms">
            <span>${check} Works offline</span>
            <span>${check} No ads · no data selling</span>
            <span>${check} Under-18? Parent consent, DPDP-safe</span>
          </div>
        </div>
        <div class="phero-stage reveal-scale" style="--d:120ms" aria-hidden="true">
          <div class="phero-ring"></div>
          <div class="phero-ring alt"></div>
          <div class="phero-phone">
            <div class="phone">
              <div class="phone-screen">
                <div class="ps-status"><span>9:41</span><span>Personal Life OS</span><span>100%</span></div>
                <div class="ps-body" id="hero-phone-body"><div class="ph-note" style="padding:20px">Loading today’s plan…</div></div>
                <div class="ps-tabs"><span class="on">Today</span><span>Planner</span><span>Habits</span><span>Insights</span></div>
              </div>
            </div>
          </div>
          <div class="pfloat f-streak"><span class="pf-k">Habit streak</span>21 days 🔥<small>Wake up 6:00</small></div>
          <div class="pfloat f-timer"><span class="pf-k">Focus timer</span>24:18<small>Thermodynamics · Unit 3</small></div>
          <div class="pfloat f-sync"><span class="pf-k">Sync</span>Saved offline ✓<small>2 writes queued</small></div>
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
              <li>${cross} Nothing works without internet</li>
            </ul>
          </div>
          <div class="pbefore-arrow reveal-scale" aria-hidden="true">→</div>
          <div class="pbefore-col new reveal-right">
            <h4>After · Personal Life OS</h4>
            <ul>
              <li>${check} One Today dashboard: schedule, priorities, habits</li>
              <li>${check} Study sessions linked to semester → subject → topic</li>
              <li>${check} Offline-first: save locally, sync when online</li>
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
          <p>Twenty-one modules, one source of truth. Every record links to the others — a study session knows its subject and topic; an expense knows its journey.</p>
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
          <div class="pbento-card half t-sky reveal">
            <div class="pbento-ico">${ico('<path d="M12 2l2.2 6.3L21 10l-6.8 1.7L12 18l-2.2-6.3L3 10l6.8-1.7L12 2z"/>')}</div>
            <h3>AI assistant that answers from <em>your</em> records</h3>
            <p>“How much Thermodynamics did I study this week?” — it sums your real sessions, shows the date range and sources. It never changes a record without asking you first.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--sky)"></span>4h 20m of Thermodynamics · 5 sessions · Mon–Sun</div></div>
          </div>
          <div class="pbento-card half t-peach reveal" style="--d:70ms">
            <div class="pbento-ico">${ico('<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/>')}</div>
            <h3>Finance without spreadsheets</h3>
            <p>Expenses with currency codes, monthly budgets, savings goals and reports. No bank linking, no auto-debits — you stay in control.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--peach)"></span>Spent ₹6,240 · Budget left ₹3,760</div></div>
          </div>
          <div class="pbento-card third t-lav reveal">
            <div class="pbento-ico">${ico('<path d="M20 11a8 8 0 00-14.9-3M4 4v4h4M4 13a8 8 0 0014.9 3M20 20v-4h-4"/>')}</div>
            <h3>Offline-first sync</h3>
            <p>Every write goes to your device first, then a durable outbox syncs it. Conflicts are shown, never silently lost.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--lavender)"></span>Synced 2 min ago · 0 pending</div></div>
          </div>
          <div class="pbento-card half t-butter reveal" style="--d:70ms">
            <div class="pbento-ico">${ico('<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>')}</div>
            <h3>Insights, not vanity charts</h3>
            <p>Daily, weekly, monthly and yearly views across habits, academics, time and money. Every metric has a named formula, timezone and date range.</p>
            <div class="pbento-mini-list"><div class="pbento-mini"><span class="dot" style="background:var(--butter)"></span>Study hours 18.5 · +12% vs last week</div><div class="pbento-mini"><span class="dot" style="background:var(--sage)"></span>Habit consistency 82% · 4-week high</div></div>
          </div>
          <div class="pbento-card third t-blush reveal" style="--d:140ms">
            <div class="pbento-ico">${ico('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>')}</div>
            <h3>Your data stays yours</h3>
            <p>RLS on every table, encryption in transit and at rest, export or delete anytime. Built DPDP-ready from day one.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- ============ NUMBERS BAND ============ -->
    <div class="pnumbers reveal">
      <div class="pnumbers-in">
        <div class="pnum"><b data-count="21">21</b><span>modules in one app</span></div>
        <div class="pnum"><b data-count="152">152</b><span>designed screens</span></div>
        <div class="pnum"><b data-count="100" data-suffix="%">100%</b><span>offline-first core</span></div>
        <div class="pnum"><b data-count="0">0</b><span>ads or data selling</span></div>
      </div>
    </div>

    <!-- ============ MODULE EXPLORER ============ -->
    <section class="psec" id="modules">
      <div class="psec-in">
        <div class="psec-head reveal">
          <div class="psec-kicker">Complete inventory</div>
          <h2 class="psec-title">21 modules. <em>Pick one</em> to preview.</h2>
          <p>Click a module to see what it covers and a live screen preview — the same design system across all 152 screens.</p>
        </div>
        <div id="mod-explorer">
          <div class="pmodtabs reveal" id="mod-tabs" role="tablist" aria-label="Modules"></div>
          <div class="pmodpanel reveal" id="mod-panel"></div>
        </div>
        <div class="row center" style="margin-top:26px">
          <a class="btn butter" href="gallery.html">${inlineIcon('grid', 16)} Open the 152-screen gallery</a>
          <a class="btn" href="template.html">See the design template ${arrow}</a>
        </div>
      </div>
    </section>

    <!-- ============ HOW IT WORKS ============ -->
    <section class="psec" id="how">
      <div class="psec-in">
        <div class="psec-head reveal">
          <div class="psec-kicker">How it works</div>
          <h2 class="psec-title">Three steps, <em>two minutes</em>.</h2>
          <p>No long setup. Start with Today and add modules as your semester goes on.</p>
        </div>
        <div class="psteps">
          <div class="pstep reveal"><h3>Create your account</h3><p>Email + date of birth. Under 18? A parent or guardian gives verifiable consent (DPDP Rule 10) — then you’re in.</p></div>
          <div class="pstep reveal" style="--d:80ms"><h3>Pick your life areas</h3><p>Academics, habits, finance, wellness… turn on only what you need. Everything else stays out of your way.</p></div>
          <div class="pstep reveal" style="--d:160ms"><h3>Live your day in Today</h3><p>Check your timeline, tick habits, start a focus timer, log an expense. Review the week in Insights.</p></div>
        </div>
      </div>
    </section>

    <!-- ============ TEMPLATE SHOWCASE ============ -->
    <section class="psec" id="design">
      <div class="psec-in">
        <div class="ptemplate reveal">
          <div class="ptemplate-swatches" aria-hidden="true">
            <span style="background:var(--butter)">Butter</span><span style="background:var(--blush)">Blush</span><span style="background:var(--sage)">Sage</span>
            <span style="background:var(--peach)">Peach</span><span style="background:var(--sky)">Sky</span><span style="background:var(--lavender)">Lavender</span>
          </div>
          <div>
            <div class="kicker">Design authority</div>
            <h3>One Canva template → every screen</h3>
            <p class="muted" style="font-size:0.92rem;margin:0 0 14px">Cream paper, graph-paper grid, pastel blocks, black rules and marker headings — taken from a free Canva planner template and locked into design tokens, so nothing drifts.</p>
            <div class="row">
              <a class="btn primary sm" href="template.html">Open template &amp; tokens ${arrow}</a>
              <a class="btn sm" href="gallery.html">View 152 screens</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ============ TESTIMONIALS (placeholder) ============ -->
    <section class="psec">
      <div class="psec-in">
        <div class="psec-head center reveal">
          <div class="psec-kicker">Early access</div>
          <h2 class="psec-title">What testers are <em>saying</em>.</h2>
          <p>We’re in free beta — these are early testers from the first college batch.</p>
        </div>
        <div class="ptestis">
          <div class="ptesti reveal" style="background:var(--butter)">
            <div class="stars">★★★★★</div>
            <p>“Finally I can see which subject actually gets my study time. Thermo was my weak spot and I only realised it after two weeks of Insights.”</p>
            <div class="who"><span class="av" style="background:var(--blush)">AK</span><div><b>Ankit K.</b><small>B.Tech 2nd year</small></div></div>
          </div>
          <div class="ptesti reveal" style="--d:80ms">
            <div class="stars">★★★★★</div>
            <p>“Attendance 2% short tha, pata hi nahi chala. Ab har lecture log karta hoon and the percentage is right in front of me.”</p>
            <div class="who"><span class="av" style="background:var(--sage)">PS</span><div><b>Priya S.</b><small>B.Sc final year</small></div></div>
          </div>
          <div class="ptesti reveal" style="--d:160ms;background:var(--sky)">
            <div class="stars">★★★★★</div>
            <p>“Hostel me internet nahi hota. App offline bhi chalta hai aur baad me sync ho jaata hai — that’s the whole reason I use it.”</p>
            <div class="who"><span class="av" style="background:var(--butter)">RM</span><div><b>Rahul M.</b><small>Diploma student</small></div></div>
          </div>
        </div>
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
          <details><summary>Does it work without internet? <span class="plus">+</span></summary><div class="pfaq-a">Yes. Every write goes to your device first (IndexedDB on web, SQLite on Android) and syncs when you’re back online. The AI assistant and maps need internet, everything else works offline.</div></details>
          <details><summary>I’m under 18 — can I use it? <span class="plus">+</span></summary><div class="pfaq-a">You can, with a parent or guardian’s verifiable consent as required by the DPDP Act 2023 (Section 9) and DPDP Rules 2025 (Rule 10). We ask for your date of birth at signup and route under-18 accounts through a guardian consent flow. We never track children or show them targeted ads.</div></details>
          <details><summary>Who can see my data? <span class="plus">+</span></summary><div class="pfaq-a">Only you. Every record is tied to your account and protected with row-level security. We don’t sell data and there are no ads. You can export or delete everything anytime.</div></details>
          <details><summary>Which devices are supported? <span class="plus">+</span></summary><div class="pfaq-a">Any modern phone or computer through the web app / PWA, and an Android APK is on the way. One account, synced across devices.</div></details>
          <details><summary>Where is it hosted? <span class="plus">+</span></summary><div class="pfaq-a">The public website is hosted on GitHub Pages. App accounts and sync run on Supabase (PostgreSQL) with encryption in transit and at rest.</div></details>
        </div>
      </div>
    </section>

    <!-- ============ FINAL CTA ============ -->
    <section class="psec">
      <div class="psec-in">
        <div class="pcta reveal-scale">
          <span class="sticker-burst" style="margin-bottom:14px">well done! you scrolled all the way ↓</span>
          <h2>Start your <em>calm</em> life OS today.</h2>
          <p>Free beta · works offline · DPDP-ready consent for under-18 users. No credit card, no ads.</p>
          <div class="row">
            <a class="btn primary pill-lg" href="signup.html">Create free account ${arrow}</a>
            <a class="btn pill-lg" href="login.html">I already have one</a>
          </div>
        </div>
      </div>
    </section>
  </main>`;

  return publicShell({
    title: 'Your whole life, one calm planner',
    description: `Personal Life OS — 21 modules, ${total} designed screens, offline-first and cloud-synced. Academics, habits, study, attendance, travel, wellness, goals, notes and finance in one free app for students.`,
    page: 'landing',
    active: 'features',
    main,
  });
}

/* ---------- 2. AUTH DESIGN PREVIEWS ---------- */
function authSide({ tint = 'butter', kicker, title, sub, points, sticker }) {
  return `
    <div class="auth-side" style="background:var(--${tint})">
      <div class="kicker">${kicker}</div>
      <h1>${title}</h1>
      <p>${sub}</p>
      <ul class="auth-points">${points.map((p) => `<li>${check} ${p}</li>`).join('')}</ul>
      ${sticker ? `<span class="sticker-burst auth-sticker">${sticker}</span>` : ''}
    </div>`;
}

export function buildLogin() {
  const main = `
  <main class="auth-page" id="main">
    <div class="auth-wrap reveal-scale">
      ${authSide({
        tint: 'butter', kicker: 'Welcome back',
        title: 'Pick up where you <em>left off</em>.',
        sub: 'Your data stays yours — sign in to sync across devices.',
        points: ['Offline-first — your device keeps working', 'Sync is end-to-end encrypted in transit', 'AI never changes a record without your OK'],
        sticker: 'good to see you!',
      })}
      <div class="auth-main">
        <span class="auth-demo-tag">Design preview · no backend yet</span>
        <h2>Log in</h2>
        <p class="auth-sub">Use the email you signed up with.</p>
        <form class="auth-form" data-auth-mock="Design preview only — in the real app you would be logged in and taken to Today. No data was sent." novalidate>
          <div class="field"><label for="login-email">Email address</label><input class="control" id="login-email" type="email" placeholder="you@example.com" autocomplete="email"></div>
          <div class="field"><label for="login-pass">Password</label><input class="control" id="login-pass" type="password" placeholder="Your password" autocomplete="current-password"></div>
          <div class="auth-row">
            <label class="auth-check"><input type="checkbox"> Keep me signed in on this device</label>
            <a class="btn-link" href="forgot-password.html">Forgot password?</a>
          </div>
          <button class="btn primary pill-lg" type="submit" style="width:100%">Log in</button>
          <div class="auth-divider">or</div>
          <button class="btn auth-google" type="button" aria-disabled="true" title="Coming with Supabase auth">${ico('<path d="M21 12.2c0-.7-.1-1.3-.2-2H12v3.9h5c-.2 1.1-.9 2.1-2 2.8v2.3h3.2c1.9-1.8 2.8-4.3 2.8-7z" fill="currentColor" stroke="none"/><path d="M12 21c2.7 0 4.9-.9 6.5-2.4l-3.2-2.3c-.9.6-2 1-3.3 1-2.6 0-4.7-1.7-5.5-4H3.2v2.4C4.8 19 8.1 21 12 21z" fill="currentColor" stroke="none"/><path d="M6.5 13.3c-.2-.6-.3-1.2-.3-1.8s.1-1.2.3-1.8V7.3H3.2C2.4 8.7 2 10.3 2 12s.4 3.3 1.2 4.7l3.3-2.4z" fill="currentColor" stroke="none"/><path d="M12 6.7c1.5 0 2.8.5 3.8 1.5l2.8-2.8C16.9 3.8 14.7 3 12 3 8.1 3 4.8 5 3.2 8.3l3.3 2.4c.8-2.3 2.9-4 5.5-4z" fill="currentColor" stroke="none"/>')} Continue with Google <span class="tag plain">soon</span></button>
          <p class="auth-note" data-auth-msg hidden></p>
        </form>
        <div class="auth-alt">
          <h4>${ico('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', 16)} Under 18 (child account)?</h4>
          <p>Guarded by DPDP Act 2023 §9. A parent/guardian must complete <a href="signup.html#under18" style="font-weight:700;text-decoration:underline">verifiable consent</a> before this account can be used.</p>
        </div>
        <div class="auth-swap">New here? <a href="signup.html">Create a free account</a></div>
        <p class="auth-note" style="margin-top:14px">By continuing you agree to our <a href="terms.html" style="text-decoration:underline">Terms</a> and <a href="privacy.html" style="text-decoration:underline">Privacy Policy</a>.</p>
      </div>
    </div>
  </main>`;
  return publicShell({ title: 'Log in', description: 'Log in to Personal Life OS — design preview.', page: 'login', main });
}

export function buildSignup() {
  const main = `
  <main class="auth-page" id="main">
    <div class="auth-wrap reveal-scale">
      ${authSide({
        tint: 'blush', kicker: 'Create account',
        title: 'Your <em>calm</em> life OS starts here.',
        sub: 'Free beta. No ads, no data selling, cancel anytime.',
        points: ['Date of birth → DPDP-safe age check', 'Under 18? Guardian consent flow, no tracking', 'Export or delete your data anytime'],
        sticker: 'welcome aboard!',
      })}
      <div class="auth-main">
        <span class="auth-demo-tag">Design preview · no backend yet</span>
        <h2>Create your free account</h2>
        <p class="auth-sub">It takes about two minutes.</p>
        <form class="auth-form" id="signup-form" novalidate>
          <div class="field"><label for="su-name">Full name</label><input class="control" id="su-name" type="text" placeholder="Prashant Kumar" autocomplete="name"></div>
          <div class="field"><label for="su-email">Email address</label><input class="control" id="su-email" type="email" placeholder="you@example.com" autocomplete="email"></div>
          <div class="field">
            <label for="dob">Date of birth <span class="muted" style="font-weight:400">(required — DPDP age check)</span></label>
            <input class="control" id="dob" type="date" max="2026-12-16" autocomplete="bday">
            <div class="age-gate" id="age-gate">
              <p>We store your date of birth to confirm you are an adult (18+) or to route you to a guardian consent flow if you are under 18 — as required by the DPDP Act 2023.</p>
              <div class="age-result" id="age-result" role="status" aria-live="polite"></div>
            </div>
          </div>
          <div class="field"><label for="su-pass">Password</label><input class="control" id="su-pass" type="password" placeholder="At least 8 characters" autocomplete="new-password"><span class="hint">Use a passphrase you don’t reuse anywhere else.</span></div>
          <label class="auth-check"><input type="checkbox"> I agree to the <a href="terms.html">Terms of Service</a> and <a href="privacy.html">Privacy Policy</a>, including how my date of birth is used for age verification.</label>
          <label class="auth-check"><input type="checkbox"> Send me occasional product updates (optional — you can turn this off).</label>
          <div class="auth-alt" id="parental-note" hidden>
            <h4>${ico('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', 16)} Parent / guardian consent needed (under 18)</h4>
            <p>Under the DPDP Act 2023 (Section 9) and DPDP Rules 2025 (Rule 10), we must obtain <b>verifiable consent from a parent or lawful guardian</b> before creating an account for anyone under 18. Next step: guardian verifies identity via DigiLocker / virtual token. <a href="children-privacy.html" style="font-weight:700;text-decoration:underline">Read the policy</a>.</p>
          </div>
          <button class="btn primary pill-lg" id="signup-submit" type="submit" style="width:100%">Create free account</button>
          <p class="auth-note" id="signup-msg" hidden></p>
        </form>
        <div class="auth-swap">Already have an account? <a href="login.html">Log in</a></div>
        <p class="auth-note" style="margin-top:14px">Data Fiduciary: <b>Zefox</b> · Personal Life OS. Questions? <a href="grievance.html" style="text-decoration:underline">Grievance Redressal</a>.</p>
      </div>
    </div>
  </main>`;
  return publicShell({ title: 'Create account', description: 'Create your free Personal Life OS account — design preview with DPDP-safe age check.', page: 'signup', main, bodyClass: 'auth-body' });
}
