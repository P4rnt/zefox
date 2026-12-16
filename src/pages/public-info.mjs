/* Personal Life OS — info pages: features, pricing, about, download, faq */
import { publicShell, esc } from '../../scripts/lib/html.mjs';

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
      <p class="reveal" style="--d:120ms">Personal Life OS brings your academics, habits, study, health, travel, goals and money into one place — offline-first, private by design and DPDP-ready.</p>
      <div class="row reveal" style="--d:180ms">
        <a class="btn primary pill-lg" href="signup.html">Create free account ${arrow}</a>
        <a class="btn pill-lg" href="gallery.html">See all 152 screens</a>
      </div>
    </section>
    <section class="pinfo-body">
      <div class="pfeat-grid">
        <div class="pfeat-card reveal" style="background:var(--paper-deep)">
          <div class="pfeat-ico" style="background:var(--butter)">${ico('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>')}</div>
          <h3>Offline-first by default</h3>
          <p>Every write saves to your device first, then syncs. Study in a hostel with no signal — your data is still there.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:60ms;background:var(--paper-deep)">
          <div class="pfeat-ico" style="background:var(--blush)">${ico('<path d="M20 11a8 8 0 00-14.9-3M4 4v4h4M4 13a8 8 0 0014.9 3M20 20v-4h-4"/>')}</div>
          <h3>Safe sync across devices</h3>
          <p>Log into your phone and laptop with one account. A durable outbox syncs changes and shows conflicts instead of losing them.</p>
        </div>
        <div class="pfeat-card reveal" style="--d:120ms;background:var(--paper-deep)">
          <div class="pfeat-ico" style="background:var(--sage)">${ico('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>')}</div>
          <h3>DPDP-ready &amp; age-safe</h3>
          <p>Date of birth is checked at signup. Under 18? Verifiable parental consent (DPDP Rule 10), and never any tracking or targeted ads.</p>
        </div>
      </div>
      <div class="psec-head reveal" style="margin:44px 0 6px">
        <div class="psec-kicker">What’s inside</div>
        <h2 class="psec-title" style="font-size:clamp(1.6rem,3.2vw,2.2rem)">Every area of student life, <em>linked together</em>.</h2>
      </div>
      <div class="pfeat-grid">${modCards}</div>
    </section>
  </main>`;
  return publicShell({ title: 'Features', description: 'Features of Personal Life OS — every part of student life in one app, offline-first sync, DPDP-ready age safety and AI assistant.', page: 'features', main });
}

/* ---------- PRICING ---------- */
export function buildPricing() {
  const main = `
  <main id="main">
    <section class="pinfo-hero">
      <div class="kicker reveal">Pricing</div>
      <h1 class="reveal" style="--d:60ms">Free to start. <em>Honest</em> about what comes next.</h1>
      <p class="reveal" style="--d:120ms">The core app is free during beta. No hidden paywalls, no ads and no data selling — ever.</p>
    </section>
    <section class="pinfo-body">
      <div class="ppricing-grid">
        <div class="pplan featured reveal">
          <div class="row" style="justify-content:space-between"><h3>Free beta</h3><span class="tag plain">Current</span></div>
          <div class="price">₹0 <small>forever</small></div>
          <p class="plan-sub">Everything you need to run your day.</p>
          <ul>
            <li>${check} Every feature, included</li>
            <li>${check} Offline-first use &amp; cloud sync</li>
            <li>${check} AI assistant (fair-use limits)</li>
            <li>${check} Under-18 guardian consent flow</li>
            <li>${check} Export or delete your data anytime</li>
            <li>${check} No ads, no data selling</li>
          </ul>
          <a class="btn primary" href="signup.html">Start free ${arrow}</a>
        </div>
        <div class="pplan reveal" style="--d:70ms">
          <div class="row" style="justify-content:space-between"><h3>Plus</h3><span class="tag plain">Planned</span></div>
          <div class="price">TBA <small>later</small></div>
          <p class="plan-sub">For students who want more power.</p>
          <ul>
            <li>${check} Higher AI assistant limits</li>
            <li>${check} More devices &amp; version history</li>
            <li>${check} Extra export formats (PDF, CSV)</li>
            <li>${check} Priority support</li>
          </ul>
          <a class="btn" href="signup.html">Join the beta</a>
        </div>
        <div class="pplan reveal" style="--d:140ms">
          <div class="row" style="justify-content:space-between"><h3>Colleges &amp; institutions</h3><span class="tag plain">Talk to us</span></div>
          <div class="price">Custom</div>
          <p class="plan-sub">For batches and departments.</p>
          <ul>
            <li>${check} Bulk onboarding for students</li>
            <li>${check} Admin &amp; consent management</li>
            <li>${check} Data Processing Agreement</li>
            <li>${check} On-prem / region options</li>
          </ul>
          <a class="btn" href="contact.html">Contact us</a>
        </div>
      </div>
      <p class="auth-note reveal" style="margin-top:20px;max-width:70ch">Prices shown are placeholders while the app is in free beta. If paid plans arrive, the free plan keeps its core features and we will announce pricing clearly in advance.</p>
    </section>
  </main>`;
  return publicShell({ title: 'Pricing', description: 'Personal Life OS pricing — free beta, planned Plus plan and college plans.', page: 'pricing', main });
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
          <p>The design blueprint now covers every part of student life across 152 screens. Next up: shipping the live app, sync and an Android APK — while this public website stays the front door.</p>
        </div>
        <aside class="pabout-side reveal" style="--d:100ms">
          <h3>At a glance</h3>
          <div class="kv"><span>Product</span><span>Personal Life OS</span></div>
          <div class="kv"><span>Data Fiduciary</span><span>Zefox</span></div>
          <div class="kv"><span>Based in</span><span>India 🇮🇳</span></div>
          <div class="kv"><span>Status</span><span>Free beta</span></div>
          <div class="kv"><span>Coverage</span><span>Every part of student life</span></div>
          <div class="kv"><span>Screens designed</span><span>152</span></div>
          <div class="kv"><span>Platforms</span><span>Web / PWA · Android APK (soon)</span></div>
          <div class="row" style="margin-top:14px">
            <a class="btn primary sm" href="signup.html">Join the beta</a>
            <a class="btn sm" href="contact.html">Say hello</a>
          </div>
        </aside>
      </div>
    </section>
  </main>`;
  return publicShell({ title: 'About', description: 'About Personal Life OS by Zefox — why we are building a calm, offline-first, DPDP-ready life planner for Indian students.', page: 'about', main });
}

/* ---------- DOWNLOAD ---------- */
export function buildDownload() {
  const main = `
  <main id="main">
    <section class="pinfo-hero">
      <div class="kicker reveal">Download app</div>
      <h1 class="reveal" style="--d:60ms">Install Personal Life OS <em>on your phone</em>.</h1>
      <p class="reveal" style="--d:120ms">It is a PWA (Progressive Web App) — no Play Store, no APK file, no storage bloat. Tap the install button, and the OS icon lands on your home screen like any app. Works on Android, iPhone, iPad and desktop.</p>
      <div class="row reveal" style="--d:180ms;margin-top:18px">
        <button class="btn primary pill-lg" type="button" data-pwa-install>Install app <span aria-hidden="true">↓</span></button>
        <a class="btn pill-lg" href="signup.html">Create free account</a>
        <a class="btn pill-lg" href="today.html">Open the app</a>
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
      <div class="pwa-device-grid">
        <div class="pdownload-card reveal">
          <span class="tag sage">Android</span>
          <h3>Chrome on Android</h3>
          <ol class="pwa-steps">
            <li>Open this page on your phone and tap <b>Install app</b> (or the <b>Download app</b> button in the top bar).</li>
            <li>Chrome shows a small “Install Personal Life OS” prompt — tap <b>Install</b>.</li>
            <li>The <b>OS</b> icon appears on your home screen and in your app drawer.</li>
          </ol>
          <p class="muted" style="font-size:0.8rem;margin-top:9px">No install button? Chrome menu (⋮) → <b>Install app</b> / <b>Add to Home screen</b>. Works the same in Edge, Brave, Samsung Internet and Firefox.</p>
        </div>
        <div class="pdownload-card reveal" style="--d:70ms">
          <span class="tag blush">iPhone / iPad</span>
          <h3>Safari on iOS</h3>
          <ol class="pwa-steps">
            <li>Open this page in <b>Safari</b> (not Chrome — Chrome on iOS cannot install PWAs).</li>
            <li>Tap the <b>Share</b> button in the toolbar.</li>
            <li>Scroll down → <b>Add to Home Screen</b> → <b>Add</b>.</li>
          </ol>
          <p class="muted" style="font-size:0.8rem;margin-top:9px">The <b>Install app</b> button on this page also shows these steps on iPhone.</p>
        </div>
        <div class="pdownload-card reveal" style="--d:140ms">
          <span class="tag butter">Desktop</span>
          <h3>Chrome / Edge on laptop</h3>
          <ol class="pwa-steps">
            <li>Click the <b>Install</b> icon at the right end of the address bar.</li>
            <li>Or use the <b>Download app</b> button in the top bar.</li>
            <li>It opens in its own window with a desktop shortcut.</li>
          </ol>
        </div>
        <div class="pdownload-card reveal" style="--d:210ms">
          <span class="tag plain">Offline</span>
          <h3>What works without internet</h3>
          <p>The app shell (Today, Timetable, Tasks, Study timer, Habits, Attendance, Budget, Insights) is cached on your device, so it opens offline. Changes sync to Supabase when you reconnect. Sign-in, guardian consent and the AI assistant need a connection.</p>
        </div>
      </div>

      <div class="pcta reveal" style="margin-top:26px">
        <h2 style="font-size:1.35rem">Already installed?</h2>
        <p>Open the OS icon from your home screen — or use the direct link on your phone.</p>
        <div class="row">
          <button class="btn primary sm" type="button" data-pwa-install>Install app</button>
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
        <div class="kicker">PWA files</div>
        <p class="muted" style="font-size:0.86rem;margin:6px 0 12px">Everything the install uses is served from this site — you can self-check it from the browser.</p>
        <div class="row">
          <a class="btn sm" href="manifest.json">manifest.json</a>
          <a class="btn sm" href="sw.js">sw.js (service worker)</a>
          <a class="btn sm" href="assets/img/pwa-512.png">512px icon</a>
        </div>
      </div>
    </section>
  </main>`;
  return publicShell({ title: 'Download app', description: 'Install Personal Life OS on your phone — PWA install for Android, iPhone and desktop. Free, offline-first, no APK needed.', page: 'download', main });
}

/* ---------- FAQ ---------- */
const FAQS = [
  ['Is Personal Life OS free?', 'Yes — it is in free beta. Core tracking, offline use and sync are free. If a paid plan is introduced later, the free plan keeps its core features.'],
  ['Does it work offline?', 'Yes. Every write goes to your device first (IndexedDB on web, SQLite on Android) and syncs when you are back online. Only the AI assistant and maps need internet.'],
  ['I am under 18 — can I use it?', 'Yes, with a parent or lawful guardian’s verifiable consent, as required by the DPDP Act 2023 (Section 9) and DPDP Rules 2025 (Rule 10). We ask for your date of birth at signup and route under-18 accounts through the guardian consent flow.'],
  ['What happens to my date of birth?', 'It is stored securely and used only to confirm your age and apply child protections if you are under 18. It is never shown publicly or used for profiling.'],
  ['Who can see my data?', 'Only you. Every record is protected by row-level security. We do not sell data and there are no ads.'],
  ['Can I export or delete my data?', 'Yes — anytime, from the app or through the Data Requests page. See our Data Requests guide for timelines.'],
  ['Which devices are supported?', 'Any modern phone or computer via the web app / PWA. An Android APK is coming soon, published on GitHub Releases.'],
  ['Is there an AI assistant?', 'Yes — it answers questions from your own records, shows the date range and sources, and never changes a record without your confirmation.'],
  ['Where is the website hosted?', 'The public website is hosted on GitHub Pages. Sign-in runs on Firebase Authentication (Google) and app data runs on Supabase (PostgreSQL), with encryption in transit and at rest.'],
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
