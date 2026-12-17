/* Personal Life OS — remaining auth previews + legal/info pages. */
import { publicShell, esc } from '../../scripts/lib/html.mjs';
import { artStudy, artOffline, artShield, artAvatar } from './public-art.mjs';

const check = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>`;
const arrow = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
const ico = (d, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const DEMO = `<span class="auth-demo-tag">Design preview · no backend yet</span>`;

const EYE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>`;

function authSplit({ left, rightSlides, tone = 'sage', floats = '' }) {
  return `
  <main class="auth-page" id="main">
    <div class="auth2-card reveal-scale">
      <div class="auth2-left">${left}</div>
      <aside class="auth2-right" style="background:var(--${tone})">
        ${floats}
        ${rightSlides.map((s, i) => `<div class="auth2-slide ${i === 0 ? 'on' : ''}">${s.art}<p>${s.text}</p></div>`).join('')}
        <div class="auth2-dots">${rightSlides.map((_, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" aria-label="Slide ${i + 1}"></button>`).join('')}</div>
      </aside>
      <span class="auth2-toast" id="auth-toast" role="status" aria-live="polite"></span>
    </div>
  </main>`;
}

/* ---------- VERIFY EMAIL ---------- */
export function buildVerify() {
  return publicShell({
    title: 'Verify your email',
    description: 'Verify your email address to finish creating your Personal Life OS account.',
    page: 'verify', bodyClass: 'auth-body',
    scripts: ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js'],
    main: authSplit({
      tone: 'sage',
      left: `
        <h1>Almost there!</h1>
        <p class="auth2-sub">We emailed a verification link to <b id="verify-email">your inbox</b>. Open the link on this device, then tap the button below.</p>
        <form class="auth2-form" id="verify-form" novalidate>
          <ol class="auth2-steps">
            <li class="auth2-step done">Open the email from Firebase / Personal Life OS</li>
            <li class="auth2-step">Tap the verification link — this page will confirm it</li>
            <li class="auth2-step">Come back and tap the button below</li>
          </ol>
          <a class="auth2-forgot" id="verify-resend" href="#resend">Didn’t get it? Resend email</a>
          <button class="auth2-submit" id="verify-check" type="button">I’ve clicked the link</button>
          <p class="auth2-note" id="verify-msg" role="status" aria-live="polite" hidden></p>
        </form>
        <p class="auth2-bottom">Wrong email? <a href="signup.html">Start again</a></p>
        <p class="auth2-fine">Link expires in 1 hour · No account is active until verified · Open the link on the same device you signed up on.</p>`,
      rightSlides: [
        { art: artOffline(), text: 'One last step — then everything is <b>saved and synced</b>' },
        { art: artStudy(), text: 'Next you’ll pick your life areas — <b>only what you need</b>' },
      ],
    }),
  });
}

/* ---------- FORGOT PASSWORD ---------- */
export function buildForgot() {
  return publicShell({
    title: 'Forgot password',
    description: 'Reset your Personal Life OS password.',
    page: 'forgot', bodyClass: 'auth-body',
    scripts: ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js'],
    main: authSplit({
      tone: 'peach',
      left: `
        <h1>Forgot password?</h1>
        <p class="auth2-sub">No stress — happens to everyone. We’ll email you a secure link to set a new one.</p>
        <form class="auth2-form" id="forgot-form" novalidate>
          <div class="auth2-inputwrap"><input class="auth2-input" id="fp-email" type="email" placeholder="Email address" autocomplete="email" aria-label="Email address"></div>
          <button class="auth2-submit" id="forgot-submit" type="submit">Send reset link</button>
          <p class="auth2-note" id="forgot-msg" role="status" aria-live="polite" hidden></p>
        </form>
        <p class="auth2-bottom">Remembered it? <a href="login.html">Back to log in</a></p>
        <p class="auth2-fine">Link expires in 1 hour · We never email your password · <a href="grievance.html">Need help?</a></p>`,
      rightSlides: [
        { art: artShield(), text: 'A one-time link keeps your account <b>safe</b>' },
        { art: artOffline(), text: 'Your data stays right where it was — <b>nothing is lost</b>' },
      ],
    }),
  });
}

/* ---------- PARENTAL CONSENT (child side — start guardian verification) ---------- */
export const GUARDIAN_STATEMENT_VERSION = '1.0';
export const GUARDIAN_STATEMENT_HASH = 'guardian-consent-v1-2026-12-16';

export function buildParentalConsent() {
  const left = `
    <span class="tag butter" style="margin-bottom:10px;align-self:flex-start">DPDP Act 2023 · Section 9 · Rule 10</span>
    <h1>Parent consent</h1>
    <p class="auth2-sub">If you are 13–17, your account stays on hold until a parent or guardian confirms by email. Enter their details and we’ll send them a secure link and a one-time code.</p>
    <div class="auth2-steps">
      <div class="auth2-step"><span class="n">1</span><span class="tx"><b>You send the request</b>Your guardian gets a link valid for 7 days + a 6-digit code valid for 15 minutes.</span></div>
      <div class="auth2-step"><span class="n">2</span><span class="tx"><b>Guardian confirms</b>They open the link, read what they are agreeing to, enter the code and confirm.</span></div>
      <div class="auth2-step"><span class="n">3</span><span class="tx"><b>Consent recorded</b>We store who agreed, when, and the exact statement — your account opens right after.</span></div>
    </div>
    <div class="auth2-consent-note" style="margin-bottom:12px"><b>Never for child accounts:</b> behavioural tracking, targeted ads, or anything that could harm the child (Section 9(2)–(3)).</div>
    <form class="auth2-form" id="pc-form" novalidate>
      <div class="auth2-inputwrap"><input class="auth2-input" id="pc-name" type="text" maxlength="80" placeholder="Parent / guardian full name" autocomplete="name" aria-label="Parent or guardian full name"></div>
      <div class="auth2-inputwrap"><input class="auth2-input" id="pc-email" type="email" maxlength="160" placeholder="Parent / guardian email" autocomplete="email" aria-label="Parent or guardian email"></div>
      <div class="auth2-inputwrap"><input class="auth2-input" id="pc-phone" type="tel" maxlength="24" placeholder="Parent / guardian phone (optional)" autocomplete="tel" aria-label="Parent or guardian phone"></div>
      <div class="auth2-inputwrap"><input class="auth2-input" id="pc-rel" type="text" maxlength="40" placeholder="Relationship (e.g. Mother, Father)" aria-label="Relationship"></div>
      <button class="auth2-submit" id="pc-send" type="submit">Send consent request to guardian</button>
      <p class="auth2-note" id="pc-msg" role="status" aria-live="polite" hidden></p>
    </form>
    <div class="pc-pending" id="pc-pending" hidden>
      <p class="auth2-sub" style="margin:0 0 8px"><b>Waiting for your guardian.</b> We sent the request to <b id="pc-pending-email">their email</b>. Ask them to open the link (valid 7 days) and enter the 6-digit code.</p>
      <p class="auth2-fine" style="text-align:left">No email? Choose “I’ll share the link myself” below — the link and code are shown once.</p>
      <div class="pc-share" id="pc-share" hidden>
        <b>Share with your guardian (shown once):</b>
        <div class="pc-share-row"><code id="pc-share-link"></code><button type="button" class="btn sm ghost" id="pc-copy-link">Copy link</button></div>
        <div class="pc-share-row"><code id="pc-share-code" class="pc-share-code"></code><button type="button" class="btn sm ghost" id="pc-copy-code">Copy code</button></div>
        <span class="pc-share-note">The link works for 7 days; the code for 15 minutes.</span>
      </div>
      <div class="pc-pending-acts">
        <button class="btn sm ghost" type="button" id="pc-reshow">Send request again</button>
        <a class="btn sm ghost" href="today.html">Check status</a>
      </div>
    </div>
    <p class="auth2-fine"><a href="children-privacy.html">Children’s Privacy Policy</a> · <a href="minors.html">Under-18 Declaration</a> · <a href="grievance.html">Grievance Officer</a></p>`;
  return publicShell({
    title: 'Parent consent',
    description: 'Verifiable parental consent for under-18 users — guardian email link + one-time code (DPDP Act 2023 §9).',
    page: 'parental-consent', bodyClass: 'auth-body',
    scripts: ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js'],
    main: authSplit({
      tone: 'blush',
      floats: `<span class="auth2-avatar a1">${artAvatar('a')}</span>`,
      left,
      rightSlides: [
        { art: artShield(), text: 'Child accounts are <b>private and protected</b> — always' },
        { art: artStudy(), text: 'Learning tools <b>without the tracking</b>' },
      ],
    }),
  });
}

/* ---------- GUARDIAN CONSENT (guardian-facing page, opened from the emailed link: ?t=<token>) ---------- */
export function buildGuardianConsent() {
  const left = `
    <span class="tag butter" style="margin-bottom:10px;align-self:flex-start">Guardian step · DPDP Act 2023 §9</span>
    <h1 id="gc-title">Confirm parental consent</h1>
    <p class="auth2-sub" id="gc-intro">A student has asked you to confirm that you are their parent or guardian so their Personal Life OS account can open. This takes about a minute.</p>

    <div class="gc-state" id="gc-loading"><p class="auth2-sub">Checking this link…</p></div>

    <div class="gc-state" id="gc-bad" hidden>
      <p class="auth2-sub" id="gc-bad-text">This link is not valid any more.</p>
      <a class="btn primary sm" href="index.html">Go to Personal Life OS</a>
    </div>

    <div class="gc-state" id="gc-ok" hidden>
      <div class="auth2-consent-note" style="margin-bottom:10px"><b>Request:</b> <span id="gc-who"></span></div>
      <p class="auth2-fine" style="text-align:left;margin-bottom:10px" id="gc-exp"></p>
    </div>

    <form class="auth2-form" id="gc-form" novalidate hidden>
      <label class="auth2-checkrow" for="gc-confirm"><input type="checkbox" id="gc-confirm"> <span id="gc-confirm-text">I am the parent or lawful guardian of this student, and I give verifiable consent for them to use Personal Life OS under the <a href="children-privacy.html">Children’s Privacy Policy</a>. I understand there is no behavioural tracking, no targeted ads, and I can withdraw this consent at any time.</span></label>
      <div class="auth2-inputwrap"><input class="auth2-input gc-otp" id="gc-otp" type="text" inputmode="numeric" maxlength="6" placeholder="6-digit one-time code" autocomplete="one-time-code" aria-label="6-digit one-time code"></div>
      <button class="auth2-submit" id="gc-submit" type="submit">Confirm consent</button>
      <button class="auth2-forgot gc-resend" id="gc-resend" type="button">Didn’t get the code? Send a new one</button>
      <button class="auth2-forgot gc-decline" id="gc-decline" type="button">I am not this student’s guardian — decline this request</button>
      <p class="auth2-note" id="gc-msg" role="status" aria-live="polite" hidden></p>
    </form>

    <div class="gc-state" id="gc-done" hidden>
      <div class="auth2-consent-note" style="margin-bottom:12px"><b>Consent recorded.</b> Thank you — the student’s account can open now. We saved what you agreed to, the date and time, and the method (email link + one-time code). You can withdraw consent at any time from the student’s Account page or by contacting us.</div>
      <a class="btn primary sm" href="index.html">Done</a>
    </div>

    <div class="gc-state" id="gc-declined" hidden>
      <div class="auth2-consent-note" style="margin-bottom:12px"><b>Request declined.</b> We did not record any consent and the student’s account stays on hold. Nothing else is shared.</div>
      <a class="btn primary sm" href="index.html">Close</a>
    </div>

    <p class="auth2-fine"><a href="children-privacy.html">Children’s Privacy Policy</a> · <a href="grievance.html">Grievance Officer</a></p>`;
  return publicShell({
    title: 'Guardian consent',
    description: 'Confirm parental consent for a Personal Life OS under-18 account (DPDP Act 2023 §9).',
    page: 'guardian-consent', bodyClass: 'auth-body',
    scripts: ['assets/js/site-config.js', 'assets/js/auth.js'],
    main: authSplit({
      tone: 'sage',
      left,
      rightSlides: [
        { art: artShield(), text: 'Your consent is recorded with a <b>timestamp and the exact statement</b>' },
        { art: artOffline(), text: 'No ads, no tracking, <b>no behavioural profiling</b> for child accounts' },
      ],
    }),
  });
}

/* ---------- RESET PASSWORD (arrive from the email link) ---------- */
export function buildResetPassword() {
  return publicShell({
    title: 'Choose a new password',
    description: 'Choose a new password for your Personal Life OS account.',
    page: 'reset-password', bodyClass: 'auth-body',
    scripts: ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js'],
    main: authSplit({
      tone: 'sky',
      left: `
        <h1>New password</h1>
        <p class="auth2-sub">Pick something you don’t use anywhere else — at least 8 characters.</p>
        <p class="auth2-fine" style="margin-top:-6px">Resetting the password for <b id="reset-email"></b></p>
        <form class="auth2-form" id="reset-form" novalidate>
          <div class="auth2-inputwrap">
            <input class="auth2-input has-eye" id="rp-pass" type="password" placeholder="New password (at least 8 characters)" autocomplete="new-password" aria-label="New password">
            <button class="auth2-eye" type="button" aria-label="Show password">${EYE}</button>
          </div>
          <div class="auth2-inputwrap"><input class="auth2-input" id="rp-pass2" type="password" placeholder="Repeat the new password" autocomplete="new-password" aria-label="Repeat new password"></div>
          <button class="auth2-submit" id="reset-submit" type="submit">Save new password</button>
          <p class="auth2-note" id="reset-msg" role="status" aria-live="polite" hidden></p>
        </form>
        <p class="auth2-bottom">Link expired? <a href="forgot-password.html">Request a new one</a></p>
        <p class="auth2-fine">Open this page from the email link on the same device — that’s how the link stays valid.</p>`,
      rightSlides: [
        { art: artShield(), text: 'A fresh password keeps your account <b>safe</b>' },
        { art: artStudy(), text: 'Back to your day — <b>right where you left it</b>' },
      ],
    }),
  });
}

/* ---------- AUTH DONE: signed-in state ---------- */
export function buildAuthDone() {
  return publicShell({
    title: 'You’re in',
    description: 'You are logged in to Personal Life OS.',
    page: 'auth-done', bodyClass: 'auth-body',
    scripts: ['assets/js/site-config.js', 'assets/vendor/firebase-app-compat.js', 'assets/vendor/firebase-auth-compat.js', 'assets/js/auth.js'],
    main: `
    <main class="auth-page" id="main">
      <div class="auth2-card reveal-scale" id="done-box" style="grid-template-columns:1fr;max-width:640px">
        <div class="auth2-left" style="text-align:center;align-items:center">
          <span class="tag sage" id="done-tag" style="align-self:center">Signed in</span>
          <h1 id="done-name" style="margin-top:12px">Checking your session…</h1>
          <p class="auth2-sub" id="done-sub" style="margin-left:auto;margin-right:auto">One moment.</p>
          <p class="auth2-fine" id="done-email" style="font-weight:600;color:var(--ink-soft)"></p>
          <p class="auth2-consent-note" id="done-minor-note" hidden style="margin-top:10px;text-align:left">You confirmed the <a href="minors.html" style="font-weight:700;text-decoration:underline">Under-18 Declaration</a> at signup. No tracking, no ads, no paid features on this account — and a parent or guardian can ask for its data or deletion anytime.</p>
          <p class="auth2-consent-note" id="done-age-note" hidden style="margin-top:10px;text-align:left">This account is under 18 — a parent or guardian still has to complete <a href="parental-consent.html" style="font-weight:700;text-decoration:underline">verifiable consent</a> (DPDP Act §9) before the app opens.</p>
          <div class="row" style="justify-content:center;margin-top:16px">
            <a class="btn primary" id="done-login" href="login.html" hidden>Log in</a>
            <a class="btn primary" id="done-home" href="index.html">Back to home</a>
            <a class="btn butter" id="done-today" href="today.html" hidden>Open your space</a>
            <button class="btn" id="done-logout" type="button" hidden>Log out</button>
          </div>
          <p class="auth2-fine" id="done-fine" style="margin-top:14px"><a href="privacy.html">Privacy</a> · <a href="terms.html">Terms</a></p>
        </div>
        <span class="auth2-toast" id="auth-toast" role="status" aria-live="polite"></span>
      </div>
    </main>`,
  });
}

/* ---------- LEGAL SHELL ---------- */
function legalPage({ title, desc, page, updated, effective, body, toc = [] }) {
  const tocHTML = toc.length ? `<nav class="legal-toc" aria-label="On this page"><h4>On this page</h4>${toc.map(([id, label]) => `<a href="#${id}">${label}</a>`).join('')}</nav>` : '';
  const main = `
  <main class="legal-page" id="main">
    <div class="legal-head reveal">
      <span class="tag butter">Legal &amp; Trust</span>
      <h1>${title}</h1>
      <p class="legal-meta">Data Fiduciary: <b>Zefox</b> (“Zefox”, “we”, “us”) · Personal Life OS · Version 1.0 · Effective ${effective} · Last updated ${updated}</p>
      <p class="legal-warn">${ico('<path d="M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/>', 16)} This is a plain-language draft prepared for the beta launch. It should be reviewed by a qualified Indian lawyer before commercial use — it is not legal advice.</p>
    </div>
    <div class="legal-wrap">
      ${tocHTML}
      <article class="legal-body reveal" style="--d:80ms">${body}</article>
    </div>
  </main>`;
  return publicShell({ title, description: desc, page, main });
}

const UPD = '16 December 2026';
const EFF = '16 December 2026';

/* ---------- PRIVACY ---------- */
export function buildPrivacy() {
  return legalPage({
    title: 'Privacy Policy', page: 'privacy', updated: UPD, effective: EFF,
    desc: 'How Zefox (Personal Life OS) collects, uses, stores and protects your personal data under the Digital Personal Data Protection Act 2023.',
    toc: [['who', 'Who we are'], ['what', 'What we collect'], ['why', 'Why we use it'], ['children', 'Children & under-18'], ['share', 'Sharing & processors'], ['rights', 'Your rights'], ['retention', 'Retention & security'], ['grievance', 'Grievance Officer']],
    body: `
      <section id="who"><h2>1. Who we are</h2>
        <p><b>Personal Life OS</b> is operated by <b>Zefox</b>, which acts as the <b>Data Fiduciary</b> for the personal data you share with us. We handle your data in line with the <b>Digital Personal Data Protection Act, 2023 (DPDP Act)</b> and the <b>DPDP Rules, 2025</b>, as notified from time to time.</p>
        <p>This policy explains, in plain language, what we collect, why, for how long, who we share it with, and how you can exercise your rights.</p></section>
      <section id="what"><h2>2. What personal data we collect</h2>
        <ul>
          <li><b>Account data:</b> name, email address, password (hashed — never stored in plain text), and <b>date of birth</b> (used for the age check and, where you are under 18, for child protections).</li>
          <li><b>Content you create:</b> tasks, habit logs, study sessions, timetable, attendance, notes, expenses, goals and other records you enter in the app.</li>
          <li><b>Device &amp; usage basics:</b> app version, device type and crash diagnostics, used only to keep the service working — never for advertising.</li>
          <li><b>Second Brain Quest records:</b> your quests (title, first step, energy level, due date, status), daily check-ins (energy, sleep and mood rating from 1–5), focus sessions and any distractions you park on the way, brain-dump notes, wins you save to the Wins jar, reminders and bill amounts, your vision board (word, line, images and board tiles), habit ticks, calendar-linked classes, goals and their steps, meals (names, ingredients, weekly plan and grocery list), routines and their step logs, daily journal pages (mood, energy, three good things, win, prompts, free text, stickers), cleaning zones and tasks, self-care records (water, movement, care checklist) and, only if you choose to use it, your cycle tracker (flow and symptoms per day), budget income entries, your theme/settings choices and display name, the XP / level history generated from them, and — only if you choose to use Study Communities — your local community data (community name, invite code, member names you add, study minutes you log for a community, and study status posts). These are used only to show <b>you</b> your own plan, trends and streaks — never for advertising, profiling or sharing with anyone else.</li>
          <li><b>Study Communities (local-first):</b> community names, invite codes, member names you add, the study minutes logged to a community, and study status posts are kept in <b>your browser’s local storage</b> (and, when you run the local preview server, in a JSON file on that computer). They are not sent to Zefox’s servers. Anyone who uses the same browser profile — or the same local server — can see them, so share an invite code only with people you trust.</li>
          <li><b>Optional AI assistant inputs:</b> questions you type and the records needed to answer them, processed only to give you a response.</li>
        </ul>
        <p>We do <b>not</b> sell your data. We do <b>not</b> show third-party ads. We do <b>not</b> use your data for behavioural monitoring or tracking.</p></section>
      <section id="why"><h2>3. Why we use it</h2>
        <ul>
          <li>To create and secure your account and verify your age.</li>
          <li>To run the features you use — including offline sync across your devices.</li>
          <li>To keep the app safe, prevent abuse, and fix crashes.</li>
          <li>To respond to support requests, data requests and grievances.</li>
        </ul>
        <p>We process your account data on the basis of the consent you give at signup (and, for minors, verifiable parental consent). You can withdraw consent at any time; some features may stop working if you do.</p></section>
      <section id="children"><h2>4. Children &amp; users under 18</h2>
        <p>A “child” under the DPDP Act is anyone <b>under 18</b>. We ask for your date of birth at signup. If the age entered is under 18, the account cannot be created until a parent or lawful guardian provides <b>verifiable consent</b> (see the <a href="children-privacy.html">Children’s Privacy Policy</a>). For child accounts we never track, behaviourally monitor, or show targeted advertising, and we do not process their data in any way that could cause a detrimental effect (Section 9).</p></section>
      <section id="share"><h2>5. Sharing &amp; service providers</h2>
        <p>We share data only with the processors needed to run the app: <b>Firebase Authentication</b> (Google — email sign-in and verification emails), <b>Supabase</b> (hosted PostgreSQL database) and, where used, an email delivery provider and AI provider. These providers process data on our instructions and under contract. We may disclose personal data where Indian law requires it (for example, a lawful order).</p></section>
      <section id="rights"><h2>6. Your rights (DPDP Act, 2023)</h2>
        <p>You have the right to <b>access</b> a summary of your personal data, to <b>request correction or erasure</b>, to <b>withdraw consent</b>, to <b>nominate</b> someone to exercise rights on your behalf, and to a <b>grievance redressal</b> mechanism. Parents/guardians can exercise these rights for a child account. Use our <a href="data-requests.html">Data Requests</a> page — we respond within the timelines under the Act and Rules.</p></section>
      <section id="retention"><h2>7. Retention &amp; security</h2>
        <p>We keep your data only as long as your account is active or as needed for the purposes above, then delete or anonymise it. Security measures include encryption in transit (TLS), encryption at rest, row-level security on every table, and access limited to those who need it. See <a href="security.html">Security</a> for more detail.</p></section>
      <section id="grievance"><h2>8. Grievance Officer &amp; contact</h2>
        <p>Grievance Officer, Zefox — see the <a href="grievance.html">Grievance Redressal</a> page for the escalation process. If you are not satisfied with our response, you may complain to the Data Protection Board of India as provided under the DPDP Act.</p></section>`,
  });
}

/* ---------- TERMS ---------- */
export function buildTerms() {
  return legalPage({
    title: 'Terms of Service', page: 'terms', updated: UPD, effective: EFF,
    desc: 'Terms of Service for Personal Life OS by Zefox — eligibility, accounts, acceptable use, free beta, and governing law.',
    toc: [['accept', 'Acceptance'], ['eligibility', 'Eligibility & age'], ['accounts', 'Accounts'], ['use', 'Acceptable use'], ['ai', 'AI assistant'], ['beta', 'Free beta'], ['liability', 'Liability'], ['law', 'Governing law']],
    body: `
      <section id="accept"><h2>1. Acceptance</h2><p>By creating an account or using Personal Life OS (“the Service”), operated by <b>Zefox</b> (“we”, “us”), you agree to these Terms. If you do not agree, do not use the Service.</p></section>
      <section id="eligibility"><h2>2. Eligibility &amp; age</h2><p>You must provide accurate details. If you are <b>under 18</b>, the Service is only available with a parent or lawful guardian’s <b>verifiable consent</b> as described in our <a href="children-privacy.html">Children’s Privacy Policy</a>. For child accounts, we never track, behaviourally monitor or show targeted advertising.</p></section>
      <section id="accounts"><h2>3. Accounts</h2><p>You are responsible for keeping your password safe and for all activity under your account. Tell us promptly if you suspect unauthorised use. You can export or delete your data at any time from the app or via <a href="data-requests.html">Data Requests</a>.</p></section>
      <section id="use"><h2>4. Acceptable use</h2><p>Do not use the Service to break the law, to harm others, to try to access another user’s data, to reverse-engineer or overload the Service, or to upload malicious content. We may suspend accounts that break these rules.</p></section>
      <section id="ai"><h2>5. AI assistant</h2><p>The AI assistant is a helper, not a substitute for professional advice. It answers using your records and may make mistakes. It will not change a record without your confirmation. Do not rely on it for medical, legal or financial decisions.</p></section>
      <section id="beta"><h2>6. Free beta &amp; XP</h2><p>The Service is currently offered in free beta. Features may change, and there may be interruptions. We aim for high availability but do not guarantee uninterrupted service. If a paid plan is introduced later, the core free features described at launch remain free.</p>
        <p>Features such as XP, levels, streaks, badges and coins in the Second Brain Quest are <b>motivational only</b>. They have no monetary value, cannot be bought, sold or transferred, and may be recalculated if a bug is fixed. The reward shop only uses these free coins for self-chosen breaks — nothing is ever purchased with real money. You can reset your quest progress at any time from the app.</p>
        <p><b>Study Communities</b> are small, user-created study groups. Only join or create a community you are comfortable being seen in: the community leaderboard shows each member’s display name, avatar and the study minutes they log to that community, and study statuses are visible to all its members. Keep invite codes within your group, and do not use a community to harass, shame or pressure anyone.</p></section>
      <section id="liability"><h2>7. Liability</h2><p>The Service is provided “as is” to the extent permitted by law. We are not liable for indirect or consequential loss, or for loss of data where you have not followed our advice to keep backups. Nothing in these Terms limits rights you hold under the DPDP Act or other Indian law.</p></section>
      <section id="law"><h2>8. Governing law &amp; changes</h2><p>These Terms are governed by the laws of India, with courts in India having jurisdiction. If we make material changes, we will update this page and, where appropriate, notify you in the app. Continued use after changes means you accept the updated Terms.</p></section>`,
  });
}

/* ---------- CHILDREN'S PRIVACY ---------- */
export function buildChildrenPrivacy() {
  return legalPage({
    title: 'Children’s Privacy Policy', page: 'children-privacy', updated: UPD, effective: EFF,
    desc: 'How Personal Life OS protects users under 18 under DPDP Act 2023 Section 9 and DPDP Rules 2025 Rule 10 — verifiable parental consent and no tracking.',
    toc: [['age', 'Who counts as a child'], ['consent', 'Verifiable parental consent'], ['never', 'What we never do'], ['data', 'What we collect'], ['rights', 'Guardian rights'], ['withdraw', 'Withdrawing consent']],
    body: `
      <section id="age"><h2>1. Who counts as a child</h2><p>Under the DPDP Act, 2023, a <b>child is anyone under 18</b>. Because many of our users are students, we take child privacy very seriously.</p></section>
      <section id="consent"><h2>2. Under-18 accounts (Section 9 &amp; Rule 10)</h2><p>Children under <b>13</b> cannot create an account. For users aged <b>13–17</b>, signup shows a separate <b>Under-18 Declaration</b> checkbox that must be ticked before the account is created — the user confirms their age, that a parent or guardian knows about the account, and the protections that apply (no tracking, no ads, no paid features). The confirmation is recorded with a timestamp. Where the DPDP Rules require verifiable parental consent for a feature, we will ask a parent or guardian directly (for example through DIGIPIN / virtual token or a parent’s email confirmation) before that feature is used. <a href="minors.html">Read the Under-18 Declaration →</a> · <a href="parental-consent.html">Parental consent flow →</a></p></section>
      <section id="never"><h2>3. What we never do for child accounts</h2><ul>
        <li>Never track or behaviourally monitor children.</li>
        <li>Never show targeted advertising.</li>
        <li>Never process a child’s data in a way likely to cause a detrimental effect.</li>
        <li>Never require more personal data than is necessary for the purpose.</li>
        <li>Never use pressure mechanics in the Second Brain Quest: no public leaderboards, no public profiles, no shared streaks, no notifications shaming a missed day, no paid upsell banners inside the app, and no real-money rewards. XP, coins and badges are private to the child’s own account. Study Communities are an optional, self-chosen study group (up to 30 people, joined only with an invite code from someone the child knows) and are never a school-wide or public ranking; the leaderboard only counts study minutes a member chooses to log to that group, and nothing in it is shared outside the group. Journal pages, self-care logs and the optional cycle tracker are visible only to the account owner and are never shared with parents, schools or anyone else unless the child chooses to export them.</li>
      </ul></section>
      <section id="data"><h2>4. What we collect from a child account</h2><p>The same core data as an adult account — name, email, date of birth and the records the child creates — used only to run the app and protect the child. Date of birth is used for the age check and stored securely. We do not use it for profiling.</p></section>
      <section id="rights"><h2>5. Guardian rights</h2><p>Parents or guardians can access, correct or delete their child’s data, and can contact our Grievance Officer at any time. They can also complain to the Data Protection Board of India. Use <a href="data-requests.html">Data Requests</a> to begin.</p></section>
      <section id="withdraw"><h2>6. Withdrawing consent</h2><p>A guardian may withdraw consent at any time. When consent is withdrawn, the child’s account is disabled and their data is deleted unless we must keep it by law. Withdrawal is as easy as giving consent.</p></section>`,
  });
}

/* ---------- COOKIES ---------- */
export function buildCookies() {
  return legalPage({
    title: 'Cookie & Storage Policy', page: 'cookies', updated: UPD, effective: EFF,
    desc: 'How Personal Life OS uses cookies and local storage — minimal, essential only, no third-party ad cookies.',
    toc: [['what', 'Cookies vs local storage'], ['use', 'What we store'], ['ads', 'No ad tracking'], ['control', 'Your control']],
    body: `
      <section id="what"><h2>1. Cookies vs local storage</h2><p>This public website uses <b>no third-party advertising cookies</b>. The app stores your work in <b>browser local storage / IndexedDB</b> on your device so it works offline.</p></section>
      <section id="use"><h2>2. What we store</h2><ul>
        <li><b>Essential:</b> a session cookie when you log in (to keep you signed in).</li>
        <li><b>Offline data:</b> the records you create are stored on your device first, then synced.</li>
        <li><b>Preference:</b> theme or language choice if you set one.</li>
      </ul></section>
      <section id="ads"><h2>3. No ad tracking</h2><p>We do not use advertising cookies, cross-site trackers, or behavioural profiling. This is true for everyone, and especially for child accounts (DPDP Act Section 9).</p></section>
      <section id="control"><h2>4. Your control</h2><p>You can clear site data in your browser settings at any time; doing so may sign you out or remove unsynced local data. Essential cookies cannot be turned off while you are logged in, because they are needed to keep you signed in.</p></section>`,
  });
}

/* ---------- DATA REQUESTS ---------- */
export function buildDataRequests() {
  return legalPage({
    title: 'Data Requests', page: 'data-requests', updated: UPD, effective: EFF,
    desc: 'How to access, correct, export or erase your Personal Life OS data under the DPDP Act 2023.',
    toc: [['how', 'What you can request'], ['process', 'How to request'], ['time', 'Timelines'], ['grievance', 'If unanswered']],
    body: `
      <section id="how"><h2>1. What you can request</h2><ul>
        <li><b>Access</b> — a summary of the personal data we hold about you.</li>
        <li><b>Correction</b> — fix data that is wrong or incomplete.</li>
        <li><b>Erasure</b> — delete your account and personal data. This covers every record, including your Second Brain Quest data (quests, check-ins, focus sessions, brain dump, wins, reminders, vision board, habit ticks and XP history) — you can also delete them yourself in the app under Account → Delete.</li>
        <li><b>Withdraw consent</b> — stop a processing purpose you previously agreed to.</li>
        <li><b>Nomination</b> — name someone to exercise your rights on your behalf.</li>
      </ul></section>
      <section id="process"><h2>2. How to request</h2><p>Email our Grievance Officer from the address linked to your account, or use the <a href="contact.html">contact page</a>. Parents/guardians can request on behalf of a child account. You can also export or delete most of your data yourself from the app (Account → Export / Delete). We may ask for reasonable verification so we don’t hand your data to someone else.</p></section>
      <section id="time"><h2>3. Timelines</h2><p>We aim to respond within <b>30 days</b> and will complete simple requests sooner. If a request needs more time, we will tell you why and when to expect it.</p></section>
      <section id="grievance"><h2>4. If you are not satisfied</h2><p>Escalate to our Grievance Officer (see <a href="grievance.html">Grievance Redressal</a>). You may also approach the Data Protection Board of India as provided under the DPDP Act, 2023.</p></section>`,
  });
}

/* ---------- SECURITY ---------- */
export function buildSecurity() {
  return legalPage({
    title: 'Security', page: 'security', updated: UPD, effective: EFF,
    desc: 'How Personal Life OS protects your data — encryption, row-level security, access control and responsible reporting.',
    toc: [['measures', 'Our measures'], ['storage', 'Where your data lives'], ['report', 'Report a vulnerability'], ['incident', 'If something goes wrong']],
    body: `
      <section id="measures"><h2>1. Our security measures</h2><ul>
        <li>Encryption in transit (TLS) and encryption at rest.</li>
        <li><b>Row-level security (RLS) on every table</b> — each row is scoped to its owner.</li>
        <li>Passwords are hashed with a modern, salted algorithm — never stored in plain text.</li>
        <li>Least-privilege access: staff only access data to fix a problem you report.</li>
        <li>Offline data is stored locally on your device; sync uses authenticated, encrypted channels.</li>
      </ul></section>
      <section id="storage"><h2>2. Where your data lives</h2><p>The public website is served from GitHub Pages. Sign-in and verification emails run on <b>Firebase Authentication</b> (Google). App data and sync run on <b>Supabase</b> (managed PostgreSQL). We choose providers that maintain industry-standard safeguards.</p></section>
      <section id="report"><h2>3. Report a vulnerability</h2><p>If you think you have found a security issue, tell us <b>before</b> sharing it publicly. Use the contact details on the <a href="grievance.html">Grievance Redressal</a> page and we will acknowledge your report and work with you on a fix.</p></section>
      <section id="incident"><h2>4. If something goes wrong</h2><p>If a personal data breach occurs, we will notify you and the Data Protection Board of India as required by the DPDP Act 2023 and its Rules, and tell you what happened and what we are doing about it.</p></section>`,
  });
}

/* ---------- GRIEVANCE ---------- */
export function buildGrievance() {
  return legalPage({
    title: 'Grievance Redressal', page: 'grievance', updated: UPD, effective: EFF,
    desc: 'How to contact the Grievance Officer for Personal Life OS by Zefox and escalate under the DPDP Act 2023.',
    toc: [['officer', 'Grievance Officer'], ['how', 'How to raise a grievance'], ['timeline', 'Response time'], ['escalate', 'Escalation']],
    body: `
      <section id="officer"><h2>1. Grievance Officer</h2><p><b>Name:</b> Grievance Officer, Zefox (Personal Life OS)<br><b>Role:</b> Data Protection / Grievance Officer for Zefox, the Data Fiduciary</p>
      <p class="muted" style="font-size:0.86rem;border:1.5px dashed var(--line);padding:12px 14px;border-radius:12px">A dedicated grievance email address will be published here before accounts go live — this is a launch draft. For now use the <a href="contact.html">contact page</a> (opens your mail app).</p></section>
      <section id="how"><h2>2. How to raise a grievance</h2><p>Email the Grievance Officer with your name, the email linked to your account, and a short description of the issue. Parents/guardians can raise grievances on behalf of a child account.</p></section>
      <section id="timeline"><h2>3. Response time</h2><p>We acknowledge every grievance and aim to resolve it within <b>30 days</b> (and sooner where possible), consistent with the DPDP Act 2023 and DPDP Rules 2025.</p></section>
      <section id="escalate"><h2>4. Escalation</h2><p>If you are not satisfied with our response, you may complain to the <b>Data Protection Board of India</b> as provided under the DPDP Act, 2023. Nothing here prevents you from approaching a court or consumer forum where the law allows.</p></section>`,
  });
}

/* ---------- DISCLAIMER ---------- */
export function buildDisclaimer() {
  return legalPage({
    title: 'Disclaimer', page: 'disclaimer', updated: UPD, effective: EFF,
    desc: 'Disclaimer for Personal Life OS by Zefox — beta software, no professional advice, approximate illustrations.',
    toc: [['beta', 'Beta software'], ['advice', 'No professional advice'], ['ai', 'AI outputs'], ['design', 'Design previews']],
    body: `
      <section id="beta"><h2>1. Beta software</h2><p>Personal Life OS is in free beta. Features may change or break, and downtime may occur. Please keep your own backups of anything important.</p></section>
      <section id="advice"><h2>2. No professional advice</h2><p>Content in the app — including study plans, health habits, finance tracking and insights — is for personal organisation only and is <b>not</b> medical, legal, financial or academic advice.</p></section>
      <section id="ai"><h2>3. AI outputs</h2><p>The AI assistant can make mistakes. Always check anything important before acting on it.</p></section>
      <section id="design"><h2>4. Accounts and previews on this site</h2><p>Signing up on this site creates a real account (email, password, name and date of birth for the age check), and users aged 13–17 must tick the <b>Under-18 Declaration</b> (<a href="minors.html">minors.html</a>), which is recorded with a timestamp. The <b>guardian verification step</b> (parental-consent.html), the <b>app workspace</b> are live previews — nothing is sent from the design gallery. The screen previews and sample data shown in the gallery and module pages are illustrative design content, not live user data.</p></section>`,
  });
}

/* ---------- UNDER-18 DECLARATION (legal statement shown at signup for minors) ---------- */
export const MINOR_DECLARATION_VERSION = '1.0';
export const MINOR_DECLARATION_HASH = 'u18-decl-v1-2026-12-16';
export function buildMinors() {
  return legalPage({
    title: 'Under-18 Declaration', page: 'minors', updated: UPD, effective: EFF,
    desc: 'Under-18 Declaration for Personal Life OS — the statements a minor confirms at signup, and the protections that apply to child accounts under the DPDP Act 2023.',
    toc: [['what', 'Who this is for'], ['confirm', 'What you confirm at signup'], ['protect', 'Protections for child accounts'], ['parent', 'For parents and guardians'], ['delete', 'Deleting the account'], ['contact', 'Contact']],
    body: `
      <div class="legal-banner"><b>Plain-language draft · Version ${MINOR_DECLARATION_VERSION} · Effective 16 December 2026</b><br>This statement explains what a user under 18 confirms when creating a Personal Life OS account and what Zefox commits to. It is written in plain language and should be read together with our <a href="children-privacy.html">Children’s Privacy Policy</a>, <a href="privacy.html">Privacy Policy</a> and <a href="terms.html">Terms of Service</a>. This is a draft pending review by an Indian lawyer.</div>

      <section id="what"><h2>1. Who this is for</h2><p>Personal Life OS is a free study and personal-organisation app for students. This declaration applies to anyone who is <b>13 to 17 years old</b> and wants to create an account. <b>Children under 13 are not allowed to create an account</b> — the signup form checks this and the account is not created.</p></section>

      <section id="confirm"><h2>2. What you confirm at signup</h2><p>By ticking the under-18 box on the signup form, you confirm that:</p>
        <ul>
          <li>you are between <b>13 and 17 years old</b>, and the date of birth you entered is correct;</li>
          <li>you are creating this account <b>with the knowledge of your parent or guardian</b>;</li>
          <li>you have read and agree to this declaration, the <a href="children-privacy.html">Children’s Privacy Policy</a>, the <a href="privacy.html">Privacy Policy</a> and the <a href="terms.html">Terms of Service</a>;</li>
          <li>you understand that the app is a self-organisation tool, not a substitute for advice from a parent, teacher or professional;</li>
          <li>you understand that you can stop using the app and delete your account at any time.</li>
        </ul>
        <p>These confirmations are recorded with a timestamp in our secure database as evidence that this declaration was shown and acknowledged.</p></section>

      <section id="protect"><h2>3. Protections that apply to every child account</h2>
        <ul>
          <li><b>No behavioural tracking</b> and <b>no targeted advertising</b> of any kind (DPDP Act 2023, Section 9(3)). No ad networks, no ad identifiers, no profiling for marketing.</li>
          <li><b>No data selling</b> — ever.</li>
          <li><b>Minimum data only:</b> name, email, date of birth for the age check, and the content you choose to add.</li>
          <li><b>No public display</b> of your date of birth, age or profile.</li>
          <li><b>Parental consent</b>: if you are under 18, Zefox does not process your data other than to provide the app to you on the basis of the declaration above. We may ask for verifiable parental consent for certain features, and we will tell you clearly before that happens.</li>
          <li><b>No paid features</b> and no in-app purchases for child accounts.</li>
        </ul></section>

      <section id="parent"><h2>4. For parents and guardians</h2><p>If you are a parent or guardian and want to know what data your child has entered, how it is used, or want it corrected or deleted, email <a href="mailto:hello@zefox.in">hello@zefox.in</a> from the email address your child used to sign up (or contact us through the <a href="grievance.html">Grievance Redressal</a> page). We will respond within 7 days. You may also request that the account be deleted.</p></section>

      <section id="delete"><h2>5. Deleting the account</h2><p>You can request deletion of your account and all your data at any time — see <a href="data-requests.html">Data Requests</a> or email <a href="mailto:hello@zefox.in">hello@zefox.in</a>. We delete the data within 30 days and confirm by email.</p></section>

      <section id="contact"><h2>6. Contact</h2><p><b>Data Fiduciary:</b> Zefox · <b>Grievance Officer:</b> see <a href="grievance.html">Grievance Redressal</a> · <b>Email:</b> <a href="mailto:hello@zefox.in">hello@zefox.in</a></p></section>`,
  });
}

/* ---------- CONTACT (mailto) ---------- */
export function buildContact() {
  const main = `
  <main class="legal-page" id="main">
    <div class="legal-head reveal">
      <span class="tag sage">Say hello</span>
      <h1>Contact <em>us</em>.</h1>
      <p class="legal-meta">Questions, feedback, bug reports or a data request — we read everything. This form opens your mail app (mailto) — nothing is stored on this site.</p>
    </div>
    <div class="legal-wrap" style="grid-template-columns:1.1fr 0.9fr">
      <article class="legal-body reveal" style="--d:60ms">
        <form class="auth-form" id="contact-form" novalidate>
          <div class="field"><label for="c-name">Your name</label><input class="control" id="c-name" type="text" placeholder="Your name" required></div>
          <div class="field"><label for="c-email">Your email</label><input class="control" id="c-email" type="email" placeholder="you@example.com" required></div>
          <div class="field"><label for="c-topic">What is it about?</label>
            <select class="control" id="c-topic">
              <option>General question</option><option>Bug report</option><option>Feature request</option>
              <option>Data request (access / correct / delete)</option><option>Under-18 / parental consent</option>
              <option>Grievance</option><option>Security report</option>
            </select></div>
          <div class="field"><label for="c-msg">Message</label><textarea class="control" id="c-msg" rows="5" placeholder="Tell us what’s on your mind…" required></textarea></div>
          <button class="btn primary pill-lg" type="submit" style="width:100%">Open in my mail app ${arrow}</button>
          <p class="auth-note" id="contact-note">This opens your default email app with the message pre-filled. Prefer to write directly? Email <b>hello@zefox.in</b> (placeholder — update before launch).</p>
        </form>
      </article>
      <aside class="reveal" style="--d:140ms">
        <div class="auth-alt" style="margin-top:0">
          <h4>${ico('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', 16)} Data &amp; privacy requests</h4>
          <p>Use the <a href="data-requests.html" style="font-weight:700;text-decoration:underline">Data Requests</a> guide or the <a href="grievance.html" style="font-weight:700;text-decoration:underline">Grievance Officer</a>.</p>
        </div>
        <div class="auth-alt">
          <h4>${ico('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 16)} Response time</h4>
          <p>We’re a small beta team — expect a reply within 2–3 working days. Formal grievances are answered within 30 days.</p>
        </div>
        <div class="auth-alt">
          <h4>${ico('<path d="M12 21s-7-5-7-11a7 7 0 1114 0c0 6-7 11-7 11z"/>', 16)} Operator</h4>
          <p>Data Fiduciary: <b>Zefox</b> · Personal Life OS · India.</p>
        </div>
      </aside>
    </div>
  </main>
  <script>
    document.addEventListener('DOMContentLoaded', function () {
      var f = document.getElementById('contact-form'); if (!f) return;
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var n = document.getElementById('c-name').value.trim() || 'Friend';
        var em = document.getElementById('c-email').value.trim();
        var t = document.getElementById('c-topic').value;
        var m = document.getElementById('c-msg').value.trim();
        var body = 'Name: ' + n + '\\nEmail: ' + em + '\\nTopic: ' + t + '\\n\\n' + m;
        var href = 'mailto:hello@zefox.in?subject=' + encodeURIComponent('[Personal Life OS] ' + t) + '&body=' + encodeURIComponent(body);
        window.location.href = href;
        var note = document.getElementById('contact-note');
        if (note) { note.hidden = false; note.textContent = 'Opening your mail app… If nothing happened, use the button again or email hello@zefox.in directly.'; }
      });
    });
  </script>`;
  return publicShell({ title: 'Contact', description: 'Contact Personal Life OS by Zefox — mailto form, data requests and grievance details.', page: 'contact', main });
}
