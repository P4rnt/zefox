/* Personal Life OS — info pages: features, pricing, about, download, faq */
import { publicShell, esc, androidDownloadCard, ANDROID } from '../../scripts/lib/html.mjs';

const check = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>`;
const arrow = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
const ico = (d, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TINT = (t) => (t === 'lav' ? 'lavender' : t);

/* ---------- FEATURES ---------- */
export function buildFeatures(modules) {
  const modCards = modules.map((m, i) => `
    <div class="pfeat-card reveal" style="--d:${(i % 3) * 60}ms">
      <div class="pfeat-ico" style="background:var(--${TINT(m.tint)})">${ico('<path d="M4 7h16M4 12h16M4 17h10"/>')}</div>
      <h3>${esc(m.name.replace(' / Today', ''))}</h3>
      <p>${esc(m.desc)}</p>
      <a class="btn-link" href="module-${m.slug}.html" style="display:inline-block;margin-top:10px;font-size:0.82rem;font-weight:700;text-decoration:underline">${m.count} screens →</a>
    </div>`).join('');

  const main = `
  <main id="main">
    <section class="pinfo-hero">
      <div class="kicker reveal">Features</div>
      <h1 class="reveal" style="--d:60ms">Everything a student needs, <em>in one calm place</em>.</h1>
      <p class="reveal" style="--d:120ms">Personal Life OS brings your timetable, attendance, study time, tasks, habits and budget into one calm place — installable as a phone app, private by design, DPDP-ready. Naya: <b>Second Brain Quest</b> — top-3 quests, focus timer, daily check-in, brain dump, wins jar aur 2027 vision board, sab XP, streak aur badges ke saath. Plus <b>Study Communities</b> (invite-code groups with a study-hours leaderboard) aur <b>Share</b> — app link + chhota animated video WhatsApp par. Ab <b>Android APK</b> bhi: browser se seedha download karo. Baaki areas (travel, wellness, AI assistant) phases me ship honge.</p>
      <div class="row reveal" style="--d:180ms">
        <a class="btn primary pill-lg" href="demo.html">Try demo — no account ${arrow}</a>
        <a class="btn butter pill-lg" href="download.html#android">Download Android app</a>
      </div>
    </section>
    <section class="pinfo-body">
      <div class="pfeat-grid">
        <div class="pfeat-card reveal" style="background:var(--paper-deep)">
          <div class="pfeat-ico" style="background:var(--butter)">${ico('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>')}</div>
          <h3>Installable, works offline</h3>
          <p>Install it on your phone (PWA). The app pages are cached and open without internet; your records sync when you are online.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:60ms;background:var(--paper-deep)">
          <div class="pfeat-ico" style="background:var(--blush)">${ico('<path d="M20 11a8 8 0 00-14.9-3M4 4v4h4M4 13a8 8 0 0014.9 3M20 20v-4h-4"/>')}</div>
          <h3>One account, phone + laptop</h3>
          <p>Log in on both with the same account. Your timetable, tasks, habits and sessions load from your account everywhere.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:120ms;background:var(--paper-deep)">
          <div class="pfeat-ico" style="background:var(--sage)">${ico('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>')}</div>
          <h3>DPDP-ready &amp; age-safe</h3>
          <p>Date of birth is checked at signup. Under 18? Verifiable parental consent (DPDP Rule 10), and never any tracking or targeted ads.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:180ms;background:var(--paper-deep)">
          <div class="pfeat-ico" style="background:var(--butter)">${ico('<path d="M12 2l2.2 6.3L21 10l-6.8 1.7L12 18l-2.2-6.3L3 10l6.8-1.7L12 2z"/>')}</div>
          <h3>Second Brain Quest</h3>
          <p>Turn a heavy day into three small wins. Daily missions, an energy check-in, a 25-minute focus ring, a brain dump, a Wins jar and a 2027 vision board — with XP, streaks and badges that stay private to you.</p>
          <a class="btn-link" href="quest.html" style="display:inline-block;margin-top:10px;font-size:0.82rem;font-weight:700;text-decoration:underline">Open the Quest →</a>
        </div>
      </div>
      <div class="psec-head reveal" style="margin:44px 0 6px">
        <div class="psec-kicker">Second Brain Quest — every module</div>
        <h2 class="psec-title" style="font-size:clamp(1.6rem,3.2vw,2.2rem)">Seventeen screens, <em>one calm system</em>.</h2>
        <p class="psec-sub">Har module apna kaam karta hai, aur sab ek hi account me jud jaate hain — quests Calendar me dikhte hain, goals Vision board par, grocery list Meals ke plan se. XP, coins aur badges sirf motivation ke liye hain — inki koi money value nahi hai.</p>
      </div>
      <div class="pfeat-grid">
        <div class="pfeat-card reveal" style="--d:0ms">
          <div class="pfeat-ico" style="background:var(--butter)" aria-hidden="true"><span style="font-size:1.15rem">&#11088;</span></div>
          <h3>Home</h3>
          <p>Level hero, daily missions, morning check-in, Top 3 quests, brain dump, today’s plan, XP week, vision tile, upcoming bills, Wins jar.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:60ms">
          <div class="pfeat-ico" style="background:var(--sage)" aria-hidden="true"><span style="font-size:1.15rem">&#9989;</span></div>
          <h3>Quests</h3>
          <p>Every task is a quest. Energy-based XP (10 / 20 / 40), a day timeline, filters and a one-step breakdown helper.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:120ms">
          <div class="pfeat-ico" style="background:var(--sky)" aria-hidden="true"><span style="font-size:1.15rem">&#128197;</span></div>
          <h3>Calendar</h3>
          <p>One month grid with quests, bills and classes — day, week, month and year views. Read-only, pulls from Quests + Reminders + Timetable.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:0ms">
          <div class="pfeat-ico" style="background:var(--lavender)" aria-hidden="true"><span style="font-size:1.15rem">&#9201;&#65039;</span></div>
          <h3>Focus timer</h3>
          <p>25-minute focus ring, a quest picker, distraction parking and weekly bars. Focus minutes add straight to XP.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:60ms">
          <div class="pfeat-ico" style="background:var(--sage)" aria-hidden="true"><span style="font-size:1.15rem">&#127793;</span></div>
          <h3>Habits</h3>
          <p>Today cards, a 14-day grid, weekly bars, mood line and a month heat grid for mood, energy and sleep.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:120ms">
          <div class="pfeat-ico" style="background:var(--peach)" aria-hidden="true"><span style="font-size:1.15rem">&#128176;</span></div>
          <h3>Budget</h3>
          <p>Money in, bills due, spent and left. Money calendar, category donut and last 6 months chart.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:0ms">
          <div class="pfeat-ico" style="background:var(--coral)" aria-hidden="true"><span style="font-size:1.15rem">&#127919;</span></div>
          <h3>Goals</h3>
          <p>Goal cards with progress ring, deadline countdown and step checklist. Steps give XP, and finished steps move the goal to Reached.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:60ms">
          <div class="pfeat-ico" style="background:var(--lavender)" aria-hidden="true"><span style="font-size:1.15rem">&#127752;</span></div>
          <h3>Vision board</h3>
          <p>Word of the year plus tiles: words, picture, photo, goal and stickers. Private to your login.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:120ms">
          <div class="pfeat-ico" style="background:var(--butter)" aria-hidden="true"><span style="font-size:1.15rem">&#127858;</span></div>
          <h3>Meals</h3>
          <p>Week plan (breakfast, lunch, snack, dinner × 7 days), a meals library and a grocery list sorted by aisle.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:0ms">
          <div class="pfeat-ico" style="background:var(--sky)" aria-hidden="true"><span style="font-size:1.15rem">&#128260;</span></div>
          <h3>Routines</h3>
          <p>Morning / afternoon / evening / night routines with steps and minutes, weekday chips and daily progress.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:60ms">
          <div class="pfeat-ico" style="background:var(--blush)" aria-hidden="true"><span style="font-size:1.15rem">&#128212;</span></div>
          <h3>Journal</h3>
          <p>One page per day: mood, energy, three good things, a win, what helped or drained, free writing and stickers. Private; +10 XP a day.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:120ms">
          <div class="pfeat-ico" style="background:var(--peach)" aria-hidden="true"><span style="font-size:1.15rem">&#129529;</span></div>
          <h3>Cleaning</h3>
          <p>Zones and cadence tasks (“every 7 days”), due and late badges, plus a 15-minute reset timer that picks your top 5 overdue tasks.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:0ms">
          <div class="pfeat-ico" style="background:var(--sage)" aria-hidden="true"><span style="font-size:1.15rem">&#127807;</span></div>
          <h3>Self-care</h3>
          <p>Water tracker with a 7-day strip, movement log, a care checklist and an optional cycle tracker with a clear “not medical advice” note.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:60ms">
          <div class="pfeat-ico" style="background:var(--coral)" aria-hidden="true"><span style="font-size:1.15rem">&#129520;</span></div>
          <h3>Toolkit</h3>
          <p>Emergency Reset (5 steps), “this task is too big” breakdown, ready scripts for messages you are avoiding, a spin-the-wheel break picker, a dopamine menu, a reward shop and the Wins jar.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:120ms">
          <div class="pfeat-ico" style="background:var(--lavender)" aria-hidden="true"><span style="font-size:1.15rem">&#128200;</span></div>
          <h3>Progress (Stats)</h3>
          <p>Six KPI tiles, XP and quests charts, a habits ring, done-by-energy split, mood mix and 12 badges.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:0ms">
          <div class="pfeat-ico" style="background:var(--butter)" aria-hidden="true"><span style="font-size:1.15rem">&#128276;</span></div>
          <h3>Reminders</h3>
          <p>Coming up, overdue, open reminders, money going out over the next 4 weeks, and a repeating reminder form.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:60ms">
          <div class="pfeat-ico" style="background:var(--sky)" aria-hidden="true"><span style="font-size:1.15rem">&#127912;</span></div>
          <h3>Customize</h3>
          <p>8 theme presets that keep a 60 / 15 / 15 / 10 colour split, corner style, title font, background pattern, banner icon, section toggles, sound and settings.</p>
        </div>
      </div>
      <div class="psec-head reveal" style="margin:44px 0 6px">
        <div class="psec-kicker">What’s inside</div>
        <h2 class="psec-title" style="font-size:clamp(1.6rem,3.2vw,2.2rem)">Every area of student life, <em>linked together</em>.</h2>
      </div>
      <div class="pfeat-grid">${modCards}</div>
    </section>
  </main>`;
  return publicShell({ title: 'Features', description: 'Features of Personal Life OS — timetable, attendance, study timer, habits, tasks and budget in one app. Installable PWA, DPDP-ready age safety.', page: 'features', main });
}

/* ---------- PRICING ---------- */
export function buildPricing() {
  const main = `
  <main id="main">
    <section class="pinfo-hero">
      <div class="kicker reveal">Pricing</div>
      <h1 class="reveal" style="--d:60ms">Free for the daily stuff. <em>Plus</em> only if you want more.</h1>
      <p class="reveal" style="--d:120ms">Students ka apna data, timetable, attendance, study timer aur habits hamesha free rahenge. Paid plan optional convenience ke liye hai — basic productivity ko hostage nahi banayenge.</p>
    </section>
    <section class="pinfo-body">
      <div class="ppricing-grid">
        <div class="pplan featured reveal">
          <div class="row" style="justify-content:space-between"><h3>Free</h3><span class="tag sage">Available now</span></div>
          <div class="price">₹0 <small>forever</small></div>
          <p class="plan-sub">Roz ke kaam ke liye poora product. No card, no ads.</p>
          <ul>
            <li>${check} <b>Today</b> — aaj ka schedule, tasks aur habits</li>
            <li>${check} <b>Timetable</b> — weekly classes aur study blocks</li>
            <li>${check} <b>Attendance</b> — subject-wise % (manual, target ke saath)</li>
            <li>${check} <b>Study timer</b> — unlimited focus sessions, lock mode</li>
            <li>${check} <b>Habits</b> — calendar, sticker dots, history</li>
            <li>${check} <b>Tasks</b> — due dates, Today list</li>
            <li>${check} <b>Budget (light)</b> — manual expenses + monthly summary</li>
            <li>${check} <b>Insights</b> — study minutes, habit days</li>
            <li>${check} <b>Second Brain Quest</b> — home, quests, calendar, focus timer, habits, budget, goals, vision board, meals, routines, journal, cleaning, self-care, toolkit, progress, reminders, customize — with XP, streak and 12 badges</li>
            <li>${check} <b>Themes &amp; backup</b> — 8 colour themes, background patterns, section toggles, JSON backup + restore</li>
            <li>${check} <b>Install as app (PWA)</b> — app pages open offline</li>
            <li>${check} <b>Your data</b> — JSON export aur account delete, anytime</li>
          </ul>
          <a class="btn primary" href="signup.html">Start free ${arrow}</a>
          <p class="plan-fine">Free me core cheezein kabhi paywall ke peeche nahi jayengi. Limits sirf un cheezon par lagengi jo cost badhati hain (jaise AI queries, extra devices) — basic tracking par nahi.</p>
        </div>
        <div class="pplan reveal" style="--d:70ms">
          <div class="row" style="justify-content:space-between"><h3>Plus</h3><span class="tag plain">Planned — waitlist open</span></div>
          <div class="price">TBA <small>not decided</small></div>
          <p class="plan-sub">Un students ke liye jo roz use karte hain aur zyada analysis chahte hain.</p>
          <ul>
            <li>${check} Higher AI allowance (planned)</li>
            <li>${check} Advanced insights — subject/topic trends, planned vs actual (planned)</li>
            <li>${check} Longer history + restore accidental changes (planned)</li>
            <li>${check} Extra devices sync (planned)</li>
            <li>${check} PDF/CSV exports (planned)</li>
            <li>${check} Extra themes / layouts (planned)</li>
            <li>${check} Priority support (planned)</li>
          </ul>
          <p class="plan-fine">Plus launch nahi hua hai — koi price confirm nahi. Jo interested hain, waitlist join karein; hum poochhenge kis feature ke liye pay karenge.</p>
          <a class="btn butter" href="signup.html?plus=1">Join Plus waitlist ${arrow}</a>
        </div>
        <div class="pplan reveal" style="--d:140ms">
          <div class="row" style="justify-content:space-between"><h3>Colleges &amp; coaching</h3><span class="tag plain">Talk to us</span></div>
          <div class="price">Custom</div>
          <p class="plan-sub">Batches aur departments ke liye — students ki private life ka access nahi.</p>
          <ul>
            <li>${check} Bulk onboarding aur semester setup</li>
            <li>${check} Institution ke liye admin tools</li>
            <li>${check} Support, training aur implementation</li>
            <li>${check} Data Processing Agreement</li>
            <li>${check} Students ke notes, habits, finances ya wellness records <b>default se nahi dikhte</b></li>
          </ul>
          <a class="btn" href="contact.html">Contact us</a>
        </div>
      </div>

      <div class="card sticker reveal" style="margin-top:24px;padding:20px">
        <div class="kicker">Pricing ke rules — jo bhi ho, yeh nahi badlenge</div>
        <ul class="plain-list" style="margin-top:8px">
          <li>${check} Free plan ki boundaries saaf likhi hain — koi surprise paywall nahi.</li>
          <li>${check} No surprise billing — trial khatam hote hi automatic payment nahi, jab tak tum approve na karo.</li>
          <li>${check} Cancel karna easy — cancel ke baad data turant delete/lock nahi hota.</li>
          <li>${check} Free users ko bhi export aur delete milta hai.</li>
          <li>${check} Under-18 users ke liye payment aur consent alag-alag clear — parent ka consent purchase permission nahi maana jayega.</li>
          <li>${check} Essential reminders aur core records kabhi paid-only nahi honge.</li>
          <li>${check} Quest ke XP, coins aur badges sirf motivation ke liye hain — koi paisa nahi, koi purchase nahi, kabhi paid-only nahi.</li>
          <li>${check} Price badle to pehle se subscribers ko advance notice.</li>
        </ul>
      </div>

      <div class="card sticker reveal" style="margin-top:18px;padding:20px">
        <div class="kicker">Honest status</div>
        <p class="muted" style="font-size:.88rem;margin:6px 0 0">Abhi sirf <b>Free beta</b> live hai. Price range (₹79–₹129/month, ₹599–₹899/year) hum sirf test kar rahe hain — ye final nahi hai. Jo price confirm hoga woh pricing page par clearly likha jayega.</p>
      </div>
    </section>
  </main>`;
  return publicShell({ title: 'Pricing', description: 'Personal Life OS pricing — free forever for daily planning, planned Plus waitlist and college plans.', page: 'pricing', main });
}

/* ---------- ABOUT ---------- */
export function buildAbout() {
  const main = `
  <main id="main">
    <section class="pinfo-hero">
      <div class="kicker reveal">About</div>
      <h1 class="reveal" style="--d:60ms">Built in India, for students who <em>juggle everything</em>.</h1>
      <p class="reveal" style="--d:120ms">Personal Life OS started from a simple frustration: college life is spread across six apps and a paper register. We’re building one calm planner that respects your time and your data.</p>
    </section>
    <section class="pinfo-body">
      <div class="pabout-grid">
        <div class="pabout-para reveal">
          <h2>Why we’re building this</h2>
          <p>Between lectures, attendance, assignments, habits, money and health, students carry a lot in their heads. Most apps solve one slice and ignore the rest. Personal Life OS ties them together — a study session knows its subject and topic, a habit knows its streak, a week becomes an insight instead of a guess.</p>
          <h2>Offline-first, private by design</h2>
          <p>Indian campuses don’t always have reliable internet. So the app saves everything on your device first and syncs when it can. There are no ads, no trackers and no data selling. Your data stays yours, and you can export or delete it anytime.</p>
          <h2>DPDP-ready from day one</h2>
          <p>We follow the Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025. That means a real age check at signup, verifiable parental consent for anyone under 18, and no tracking or targeted advertising for child accounts.</p>
          <h2>Where we’re headed</h2>
          <p>Today the live app covers today's timetable, tasks, study timer, habits, attendance, budget and insights — plus the <b>Second Brain Quest</b>: a gentle, game-like layer with three daily quests, a focus timer, check-ins, a brain dump, a Wins jar and a 2027 vision board that all feed one XP and streak system. Everything installs as an app on your phone — and the Android APK is now available for direct download from the browser site. Travel, wellness and the AI assistant are planned next.</p>
        </div>
        <aside class="pabout-side reveal" style="--d:100ms">
          <h3>At a glance</h3>
          <div class="kv"><span>Product</span><span>Personal Life OS</span></div>
          <div class="kv"><span>Data Fiduciary</span><span>Zefox</span></div>
          <div class="kv"><span>Based in</span><span>India 🇮🇳</span></div>
          <div class="kv"><span>Status</span><span>Free beta</span></div>
          <div class="kv"><span>Coverage</span><span>Every part of student life</span></div>
          <div class="kv"><span>Screens designed</span><span>152</span></div>
          <div class="kv"><span>Platforms</span><span>Web / PWA · Android APK</span></div>
          <div class="row" style="margin-top:14px">
            <a class="btn primary sm" href="signup.html">Join the beta</a>
            <a class="btn sm" href="contact.html">Say hello</a>
          </div>
        </aside>
      </div>
    </section>
  </main>`;
  return publicShell({ title: 'About', description: 'About Personal Life OS by Zefox — a calm, installable, DPDP-ready life planner for Indian students.', page: 'about', main });
}

/* ---------- DOWNLOAD ---------- */
export function buildDownload() {
  const main = `
  <main id="main">
    <section class="pinfo-hero">
      <div class="kicker reveal">Download app</div>
      <h1 class="reveal" style="--d:60ms">Install Personal Life OS <em>on your phone</em>.</h1>
      <p class="reveal" style="--d:120ms">Two ways to install — both free: the <b>Android APK</b> (direct download, Android ${ANDROID.minAndroid}+, no Play Store needed) or the <b>PWA</b> for iPhone, iPad and desktop. The app is the same everywhere; the <b>Android design</b> is its own layout (bottom navigation, Material-style cards) built for one-hand use.</p>
      <div class="row reveal" style="--d:180ms;margin-top:18px">
        <a class="btn primary pill-lg" href="#android">Download Android APK <span aria-hidden="true">↓</span></a>
        <button class="btn butter pill-lg" type="button" data-pwa-install>Install as web app</button>
        <a class="btn pill-lg" href="signup.html">Create free account</a>
      </div>
      <div class="reveal pwa-direct" style="--d:240ms;margin-top:14px">
        <p style="margin:0 0 8px;font-size:0.84rem">App link: <a href="./" id="pwa-app-link"><b id="pwa-app-url">this site</b></a></p>
        <div class="row" style="gap:8px;margin-bottom:6px">
          <button type="button" class="btn sm ghost" id="pwa-copy-link">Copy link</button>
          <span class="muted" style="font-size:0.78rem">Open the link on your phone, then tap <b>Install app</b>.</span>
        </div>
      </div>
      <script>(function(){var u=location.origin+location.pathname.replace(/download[.]html$/, '');var t=document.getElementById('pwa-app-url');if(t)t.textContent=u.split('://').pop();var c=document.getElementById('pwa-copy-link');if(c)c.addEventListener('click',function(){var done=function(){c.textContent='Copied';setTimeout(function(){c.textContent='Copy link';},1800);};if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(u).then(done).catch(function(){window.prompt('Copy this link:',u);});}else{window.prompt('Copy this link:',u);}});})();</script>
    </section>
    <section class="pinfo-body">
      <!-- ============ ANDROID APK (Step 23) ============ -->
      <div class="psec-head reveal" id="android" style="max-width:none;margin-bottom:14px;scroll-margin-top:90px">
        <div class="psec-kicker">Android app · direct APK</div>
        <h2 class="psec-title" style="font-size:clamp(1.6rem,3.2vw,2.2rem)">The Android build, <em>one tap away</em>.</h2>
        <p class="psec-sub">Built from the same codebase with Capacitor, signed with the standard Android debug key and published on every release. Download the APK from your phone browser, open it, allow “Install unknown apps” once, and the fox icon lands in your app drawer.</p>
      </div>
      ${androidDownloadCard()}
      <div class="and-ratio-note reveal">
        <b>Fixed Android icon ratio (${ANDROID.iconRatio}).</b> ${ANDROID.iconRatioNote} Every launcher density (mdpi 48dp → xxxhdpi 192dp) is generated from one square master, so the fox mark never looks squashed or cropped. <a href="assets/img/android/android-mark-1024.png" target="_blank" rel="noopener">Open the 1024px master</a>.
      </div>
      <div class="and-iconrow reveal" style="margin-top:14px" aria-label="Android icon set, all 1:1">
        <figure><img src="assets/img/android/android-icon-192.png" alt="Android launcher icon 192 pixels" width="64" height="64" loading="lazy" decoding="async"><figcaption>Launcher · 48dp</figcaption></figure>
        <figure><img src="assets/img/android/android-maskable-192.png" alt="Android maskable icon 192 pixels" width="64" height="64" loading="lazy" decoding="async"><figcaption>Maskable · 80%</figcaption></figure>
        <figure><img src="assets/img/android/android-maskable-512.png" alt="Android maskable icon 512 pixels" width="64" height="64" loading="lazy" decoding="async"><figcaption>Adaptive · 108dp</figcaption></figure>
        <figure><img src="assets/img/android/android-mark-512.png" alt="Android mark on transparent square" width="64" height="64" loading="lazy" decoding="async"><figcaption>Mark · 1:1</figcaption></figure>
      </div>

      <div class="pwa-device-grid" style="margin-top:24px">
        <div class="pdownload-card reveal">
          <span class="tag sage">Android</span>
          <h3>Install the APK</h3>
          <ol class="pwa-steps">
            <li>Tap <b>Download APK</b> above on your Android phone (Chrome, Firefox, Edge or Samsung Internet).</li>
            <li>Open the downloaded <span class="mono">${ANDROID.apkFile}</span> from the notification or <b>Files → Downloads</b>.</li>
            <li>Android asks to allow installs from this app once → <b>Allow</b> → <b>Install</b>.</li>
            <li>Open <b>Personal Life OS</b> — it runs its own Android design and works offline for everything stored on your device.</li>
          </ol>
          <p class="muted" style="font-size:0.8rem;margin-top:9px">Requires Android ${ANDROID.minAndroid}+ (minSdk ${ANDROID.minSdk}). Package: <span class="mono">${ANDROID.appId}</span> · Version ${ANDROID.versionName}. If Play Protect warns about an unknown app, choose <b>Install anyway</b> — the APK is debug-signed because it does not go through the Play Store.</p>
        </div>
        <div class="pdownload-card reveal" style="--d:70ms">
          <span class="tag blush">iPhone / iPad</span>
          <h3>Safari on iOS</h3>
          <ol class="pwa-steps">
            <li>Open this page in <b>Safari</b> (not Chrome — Chrome on iOS cannot install PWAs).</li>
            <li>Tap the <b>Share</b> button in the toolbar.</li>
            <li>Scroll down → <b>Add to Home Screen</b> → <b>Add</b>.</li>
          </ol>
          <p class="muted" style="font-size:0.8rem;margin-top:9px">iOS has no APK — the PWA install gives you the same app with its own icon on the home screen.</p>
        </div>
        <div class="pdownload-card reveal" style="--d:140ms">
          <span class="tag butter">Desktop</span>
          <h3>Chrome / Edge on laptop</h3>
          <ol class="pwa-steps">
            <li>Click the <b>Install</b> icon at the right end of the address bar.</li>
            <li>Or use the <b>Install</b> button in the top bar.</li>
            <li>It opens in its own window with a desktop shortcut.</li>
          </ol>
        </div>
        <div class="pdownload-card reveal" style="--d:210ms">
          <span class="tag plain">Offline</span>
          <h3>What works without internet</h3>
          <p>The app shell (Today, Timetable, Tasks, Study timer, Habits, Attendance, Budget, Insights, Quest, Study Community, Share) is cached on your device, so the pages open offline. Your records live in Supabase under your account, so saving and loading data needs a connection; sign-in and guardian consent need internet too. Study Communities and the Share page work fully offline in the browser.</p>
        </div>
      </div>

      <div class="pcta reveal" style="margin-top:26px">
        <h2 style="font-size:1.35rem">Already installed?</h2>
        <p>Open the OS icon from your home screen — or use the direct link on your phone.</p>
        <div class="row">
          <button class="btn primary sm" type="button" data-pwa-install>Install web app</button>
          <a class="btn sm butter" href="#android">Android APK</a>
          <a class="btn sm" href="today.html">Open Today</a>
        </div>
      </div>

      <div class="card sticker reveal" style="margin-top:22px;padding:18px">
        <div class="kicker">For reviewers &amp; designers</div>
        <p class="muted" style="font-size:0.86rem;margin:6px 0 12px">Explore the 152 designed screens, the template and tokens, and the database blueprint — all from the design workspace.</p>
        <div class="row">
          <a class="btn sm" href="gallery.html">Open gallery</a>
          <a class="btn sm" href="template.html">Template</a>
          <a class="btn sm" href="app.html">App design space</a>
        </div>
      </div>

      <div class="card sticker reveal" style="margin-top:18px;padding:18px">
        <div class="kicker">Install files</div>
        <p class="muted" style="font-size:0.86rem;margin:6px 0 12px">Everything the install uses is served from this site — you can self-check it from the browser.</p>
        <div class="row">
          <a class="btn sm" href="${ANDROID.apkPath}" download="${ANDROID.apkFile}">Android APK</a>
          <a class="btn sm" href="${ANDROID.sha256Path}">APK SHA-256</a>
          <a class="btn sm" href="manifest.json">manifest.json</a>
          <a class="btn sm" href="sw.js">sw.js (service worker)</a>
          <a class="btn sm" href="assets/img/pwa-512.png">512px icon</a>
        </div>
      </div>
    </section>
  </main>`;
  return publicShell({ title: 'Download app', description: 'Download Personal Life OS for Android (direct APK, Android 6.0+, fixed 1:1 icons) or install the PWA on iPhone and desktop. Free, offline-first.', page: 'download', main });
}

/* ---------- FAQ ---------- */
const FAQS = [
  ['Is Personal Life OS free?', 'Yes — free beta. Today, timetable, tasks, study timer, habits, attendance, budget and insights are free. If a Plus plan launches later, these core features stay free.'],
  ['Does it work offline?', 'Partly — and honestly so. Once installed (PWA), the app pages open offline from your phone cache. Your records are stored in Supabase under your account, so saving/loading needs a connection. Full offline writes and sync are on the roadmap.'],
  ['I am under 18 — can I use it?', 'Yes, with a parent or lawful guardian’s verifiable consent, as required by the DPDP Act 2023 (Section 9) and DPDP Rules 2025 (Rule 10). We ask for your date of birth at signup and route under-18 accounts through the guardian consent flow.'],
  ['What happens to my date of birth?', 'It is stored securely and used only to confirm your age and apply child protections if you are under 18. It is never shown publicly or used for profiling.'],
  ['Who can see my data?', 'Only you. Every record is protected by row-level security. We do not sell data and there are no ads.'],
  ['Can I export or delete my data?', 'Yes — anytime, from the app or through the Data Requests page. See our Data Requests guide for timelines.'],
  ['Which devices are supported?', 'Any modern phone or computer via the web app / PWA — installable on Android, iPhone and desktop. On Android you can also download the APK directly from the download page (Android 6.0+, no Play Store needed). The Android app has its own design — bottom navigation and Material-style cards — separate from the browser design.'],
  ['What is the Toolkit?', 'A set of small free tools for hard moments: a 5-step Emergency Reset, a “this task is too big” breakdown helper, ready scripts for messages you are avoiding (teacher, friend, parent, group project), a spin-the-wheel break picker, a 4-column dopamine menu, a reward shop for the coins you earn from XP, and the Wins jar. Nothing in the Toolkit costs money or needs a purchase.'],
  ['Is my journal private?', 'Yes. Every journal page, routine, goal, meal plan, self-care log and cycle entry is stored under your own account and protected by row-level security — only your login can read it. You can download it in your backup JSON or delete it anytime.'],
  ['Do themes and settings sync across devices?', 'Yes — your theme, style, title font, background, banner icon, section toggles, language choice, sound setting and display name are saved to your account, so a phone and a laptop show the same look. The UI copy is English / Hinglish for now; the language choice is stored for when translations ship.'],
  ['Why is there no currency picker?', 'Zefox is built for Indian students, so all amounts are in ₹ (INR). Keeping one currency keeps budget, bills and reminders simple and avoids conversion mistakes.'],
  ['Is there an AI assistant?', 'Not yet — it is planned for a later phase. When it ships it will read only your own records, show the date range, and never change a record without your confirmation.'],
  ['What is the Second Brain Quest?', 'It is the planning layer of the app: pick your top three quests for today, start a focus session, do a quick morning check-in (energy, sleep, mood), dump stray thoughts in the brain dump, save small wins to the Wins jar and keep a 2027 vision board. You earn XP for real actions — completing a quest, ticking a habit, checking in, focusing — and levels, streaks and badges follow. Everything is private to your account; there are no public leaderboards. You can optionally start a small Study Community (up to 30 friends, invite code only) where the group leaderboard counts study minutes members choose to log, and post a study status.'],
  ['Do XP, coins or badges cost money?', 'No. XP, levels, coins, streaks and badges are motivational only — they cannot be bought, sold or transferred, and they have no monetary value. You can reset your quest progress at any time.'],
  ['What are Study Communities?', 'They are small study groups any user can create. The owner gets a 6-character invite code (and can add friends by name), and anyone with the code can join a community they did not create. Each community has a leaderboard ranked by study hours — the minutes members log to that community — plus a short study-status feed. Everything is local-first: it lives in the browser (and in a JSON file if you run the local preview server), with no cloud account needed.'],
  ['How does sharing work?', 'Open the Share page: the WhatsApp button opens WhatsApp with the app link and message ready to send. Attach the small animated intro video (7 seconds, ships with the app) using “Share video…” on a phone, or download it and drag it into the chat on a laptop. wa.me links cannot attach files themselves, so the page is honest about that and gives you the one extra tap.'],
  ['Is there an Android app?', 'Yes — a real APK built from the same codebase with Capacitor. Download it from download.html#android; it installs like any app (Android 6.0+), runs its own Android design, and the icons are locked to a fixed 1:1 Android ratio at every density. Updates ship with each website release.'],
  ['Where is the website hosted?', 'The public website is hosted on GitHub Pages. Sign-in runs on Firebase Authentication (Google) and app data lives in Supabase (PostgreSQL). Both are HTTPS-only services; we do not claim any extra encryption beyond what the providers offer by default.'],
  ['Is there a site map?', 'Yes — sitemap.html lists every page on the website in 9 sections (82 pages) with a live search box. It is linked from the footer of every page, and the same list generates sitemap.xml for search engines.'],
  ['How do I contact you or raise a grievance?', 'Use the contact page (opens your mail app) or the Grievance Redressal page.'],
];

export function buildFaq() {
  const items = FAQS.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(q)} <span class="plus">+</span></summary><div class="pfaq-a">${esc(a)}</div></details>`).join('');
  const main = `
  <main id="main">
    <section class="pinfo-hero">
      <div class="kicker reveal">FAQ</div>
      <h1 class="reveal" style="--d:60ms">Questions, <em>answered</em>.</h1>
      <p class="reveal" style="--d:120ms">Everything about the app, your data, and how we handle under-18 users.</p>
    </section>
    <section class="pinfo-body" style="max-width:840px">
      <div class="pfaq reveal">${items}</div>
      <div class="pcta reveal" style="margin-top:32px">
        <h2 style="font-size:1.4rem">Still have a question?</h2>
        <p>We read every message.</p>
        <div class="row"><a class="btn primary" href="contact.html">Contact us ${arrow}</a></div>
      </div>
    </section>
  </main>`;
  return publicShell({ title: 'FAQ', description: 'Frequently asked questions about Personal Life OS — free beta, offline use, DPDP age safety, data and devices.', page: 'faq', main });
}
