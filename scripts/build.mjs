/* Personal Life OS — static site builder.
   Run: npm run build  → dist/
   Pages: index, template, gallery, database, docs, 21 module pages, 152 screen deep-links. */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, DIST, readModules, write, copyPublic, shell, publicShell, esc, inlineIcon } from './lib/html.mjs';
import { writeFigmaFiles, checkSync } from './figma-sync.mjs';
import { buildLanding, buildLogin, buildSignup } from '../src/pages/public-pages.mjs';
import { buildFeatures, buildPricing, buildAbout, buildDownload, buildFaq } from '../src/pages/public-info.mjs';
import { buildOnboardingClassic, buildToday, buildTimetable, buildTasks, buildStudy, buildHabits, buildAttendance, buildBudget, buildInsights, buildAccount, buildAdmin } from '../src/pages/public-app.mjs';
import { buildQuest, buildQuests, buildFocus, buildProgress } from '../src/pages/public-quest.mjs';
import { buildCalendar, buildGoals, buildVision, buildMeals, buildRoutines, buildJournal, buildCleaning, buildSelfcare, buildToolkit, buildReminders, buildCustomize } from '../src/pages/public-quest2.mjs';
import { buildOnboarding } from '../src/pages/public-onboarding.mjs';
import { buildDemo } from '../src/pages/public-demo.mjs';
import { buildVerify, buildForgot, buildParentalConsent, buildResetPassword, buildAuthDone, buildPrivacy, buildTerms, buildChildrenPrivacy, buildCookies, buildDataRequests, buildSecurity, buildGrievance, buildDisclaimer, buildMinors, buildContact, buildGuardianConsent } from '../src/pages/public-auth.mjs';

const modules = readModules();
const screensTotal = modules.reduce((n, m) => n + m.screens.length, 0);
if (screensTotal !== 152) throw new Error('Expected 152 screens, found ' + screensTotal);

copyPublic();

/* ---------- shared JS data: modules + screen-data index ---------- */
write('assets/js/modules.js', `window.LIFEOS_MODULES = ${JSON.stringify(
  modules.map((m) => ({ num: m.num, name: m.name, slug: m.slug, count: m.count, desc: m.desc, tint: m.tint, icon: m.icon, screens: m.screens }))
)};\n`);

const screenData = {};
modules.forEach((m) => m.screens.forEach((s) => {
  screenData[s.id] = { module: { num: m.num, name: m.name, slug: m.slug, tint: m.tint, icon: m.icon, desc: m.desc }, screen: s };
}));
write('assets/js/screens.js', `window.LIFEOS_SCREEN_DATA = ${JSON.stringify(screenData)};\n`);

/* ====================================================================== */
/* 1. PUBLIC LANDING (top-level) + APP LANDING (app/app.html)              */
/* ====================================================================== */
const homeModulesHTML = modules.map((m) => `
  <a class="mod-tile" href="module-${m.slug}.html" style="--tint:var(--${m.tint === 'lav' ? 'lavender' : m.tint})">
    <div class="mod-top"><span class="mod-num">${m.num}</span><span class="mod-ico">${inlineIcon(m.icon, 20)}</span></div>
    <div class="mod-name">${esc(m.name)}</div>
    <div class="mod-desc">${esc(m.desc)}</div>
    <div class="mod-foot"><span class="go">${m.count} screens</span><span class="arrow">${inlineIcon('arrow', 14)}</span></div>
  </a>`).join('');

write('index.html', buildLanding(modules));
write('login.html', buildLogin());
write('signup.html', buildSignup());
write('verify.html', buildVerify());
write('forgot-password.html', buildForgot());
write('reset-password.html', buildResetPassword());
write('auth-done.html', buildAuthDone());
write('onboarding.html', buildOnboarding());
write('onboarding-classic.html', buildOnboardingClassic());
write('demo.html', buildDemo());
write('today.html', buildToday());
write('quest.html', buildQuest());
write('quests.html', buildQuests());
write('focus.html', buildFocus());
write('progress.html', buildProgress());
write('calendar.html', buildCalendar());
write('goals.html', buildGoals());
write('vision.html', buildVision());
write('meals.html', buildMeals());
write('routines.html', buildRoutines());
write('journal.html', buildJournal());
write('cleaning.html', buildCleaning());
write('selfcare.html', buildSelfcare());
write('toolkit.html', buildToolkit());
write('reminders.html', buildReminders());
write('customize.html', buildCustomize());
write('timetable.html', buildTimetable());
write('tasks.html', buildTasks());
write('study.html', buildStudy());
write('habits.html', buildHabits());
write('attendance.html', buildAttendance());
write('budget.html', buildBudget());
write('insights.html', buildInsights());
write('account.html', buildAccount());
write('admin.html', buildAdmin());
write('parental-consent.html', buildParentalConsent());
write('guardian-consent.html', buildGuardianConsent());
write('privacy.html', buildPrivacy());
write('terms.html', buildTerms());
write('cookies.html', buildCookies());
write('children-privacy.html', buildChildrenPrivacy());
write('data-requests.html', buildDataRequests());
write('security.html', buildSecurity());
write('grievance.html', buildGrievance());
write('disclaimer.html', buildDisclaimer());
write('minors.html', buildMinors());
write('contact.html', buildContact());
write('features.html', buildFeatures(modules));
write('pricing.html', buildPricing());
write('about.html', buildAbout());
write('download.html', buildDownload());
write('faq.html', buildFaq());

/* App shell overview (the old home, now inside the app design-space with sidebar) */
const appHome = shell({
  title: 'App design space',
  description: 'Personal Life OS app design space — every module, 152 screens, template and database blueprint.',
  page: 'home',
  crumbs: `<a href="app.html">App</a> · <span>Overview</span>`,
  main: `
  <main class="page wide" id="main">
    <section class="hero">
      <div class="hero-split">
        <div>
          <div class="eyebrow">
            <span class="tag butter">App design space</span>
            <span class="tag plain">152 screens · design workspace</span>
            <span class="tag plain"><a href="index.html" style="text-decoration:none">← Public website</a></span>
          </div>
          <h1 class="hero-title">Design <em>blueprint</em> workspace</h1>
          <p class="hero-sub">Every screen, module and token of the Personal Life OS app design — the workspace behind the public website. This is the work-in-progress view; visitors start at the public landing page.</p>
          <div class="hero-actions">
            <a class="btn primary lg" href="gallery.html">${inlineIcon('grid', 18)}Explore the 152-screen gallery</a>
            <a class="btn butter lg" href="template.html">${inlineIcon('palette', 18)}See the template first</a>
          </div>
          <div class="hero-meta">
            <div class="m"><strong>152</strong><span>primary screens</span></div>
            <div class="m"><strong>21</strong><span>modules</span></div>
            <div class="m"><strong>1</strong><span>shared codebase</span></div>
            <div class="m"><strong>0</strong><span>generic purple gradients</span></div>
          </div>
        </div>
        <div class="collage" aria-hidden="true">
          <div class="p-card p1"><div class="k">Today · Wed</div><div class="v">Study block<br>09:00</div><div class="l"></div><div class="l w80"></div><div class="l w60"></div></div>
          <div class="p-card p2"><div class="k">Habits</div><div class="v">21-day<br>streak</div><div class="l"></div><div class="l w60"></div></div>
          <div class="p-card p3"><div class="k">Insights</div><div class="v">82%<br>consistent</div><div class="l"></div><div class="l w80"></div></div>
        </div>
      </div>
    </section>

    <section class="section" id="modules">
      <div class="section-head">
        <div class="left">
          <div class="kicker">Complete inventory</div>
          <h2>Every module, <em>152 screens</em></h2>
          <p>Every primary screen from the blueprint is mapped, named and designed — click a module to see its screens, then click any screen to open its blueprint preview.</p>
        </div>
        <a class="btn" href="gallery.html">All 152 screens ${inlineIcon('arrow', 16)}</a>
      </div>
      <div class="mod-grid">${homeModulesHTML}</div>
    </section>
  </main>`,
  scripts: ['assets/js/app.js'],
});
write('app.html', appHome);

/* ====================================================================== */
/* 2. MODULE PAGES                                                         */
/* ====================================================================== */
modules.forEach((m, mi) => {
  const tint = m.tint === 'lav' ? 'lavender' : m.tint;
  const cards = m.screens.map((s, si) => `
    <button class="screen-card" type="button" data-screen-card="${s.id}" style="--tint:var(--${tint})" aria-label="Open ${esc(s.name)} screen blueprint">
      <div class="shot" data-shot="${s.id}"><img src="gallery/${s.id}.png" alt="${esc(s.name)} screen preview" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="ph" style="display:none">${s.id}</span></div>
      <div class="meta">
        <span class="sid">${s.id}</span>
        <span class="sname">${esc(s.name)}</span>
        <div class="srow"><span class="tag ${m.tint}" style="font-size:0.58rem">${esc(m.name.split(' / ')[0])}</span><span class="muted" style="font-size:var(--fs-micro)">View blueprint →</span></div>
      </div>
    </button>`).join('');

  const prev = modules[(mi - 1 + modules.length) % modules.length];
  const next = modules[(mi + 1) % modules.length];

  const page = shell({
    title: `${m.name} — ${m.count} screens`,
    description: `${m.name}: ${m.desc} ${m.count} designed screens with blueprint previews.`,
    page: 'module',
    crumbs: `<a href="index.html">Home</a> · <span>${esc(m.name)}</span>`,
    main: `
    <main class="page" id="main">
      <div class="row" style="margin-bottom:14px">
        <span class="tag ${m.tint}">Module ${m.num}</span>
        <span class="tag plain">${m.count} screens</span>
        <span class="tag plain">Module ${m.num} of 21</span>
      </div>
      <h1 class="h1">${esc(m.name)}</h1>
      <p class="lede">${esc(m.desc)}</p>

      <div class="card sticker" style="margin:22px 0;background:var(--${tint})">
        <div class="row between">
          <div><div class="kicker">Module scope</div><div style="font-weight:600">${m.screens.map((s) => s.name).slice(0, 4).join(' · ')}${m.screens.length > 4 ? ' · …' : ''}</div></div>
          <span class="sticker-burst">${m.count} screens ✓</span>
        </div>
      </div>

      <div class="grid cols-auto" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">
        ${cards}
      </div>

      <div class="row between" style="margin-top:36px;padding-top:20px;border-top:1.5px dashed var(--grid-line)">
        <a class="btn" href="module-${prev.slug}.html">← ${esc(prev.name)}</a>
        <a class="btn" href="gallery.html">152-screen gallery</a>
        <a class="btn" href="module-${next.slug}.html">${esc(next.name)} →</a>
      </div>
    </main>
    <div id="screen-modal" hidden></div>
    <div class="modal-backdrop" id="template-modal" hidden></div>`,
    scripts: ['assets/js/app.js'],
  });
  write(`module-${m.slug}.html`, page);
});

/* ====================================================================== */
/* 3. TEMPLATE PAGE                                                        */
/* ====================================================================== */
const templatePage = shell({
  title: 'Template & design system',
  description: 'The free Canva template that drives every screen: palette, typography, geometry, components and token reference.',
  page: 'template',
  crumbs: `<a href="index.html">Home</a> · <span>Template for approval</span>`,
  main: `
  <main class="page wide" id="main">
    <div class="hero" style="padding-top:36px">
      <div class="eyebrow"><span class="tag butter">Step 1 · approval</span><span class="tag plain">Canva free template → website</span></div>
      <h1 class="hero-title" style="max-width:18ch">The <em>template</em> before the screens</h1>
      <p class="hero-sub">This is the one free Canva template chosen for the whole Personal Life OS website. Approve it here — every page, component and screen preview is generated from these exact tokens.</p>
      <div class="hero-actions">
        <button class="btn primary lg" id="template-preview-btn">${inlineIcon('sparkles', 18)}Preview template in detail</button>
        <a class="btn butter lg" href="gallery.html">See screens built from it ${inlineIcon('arrow', 18)}</a>
      </div>
    </div>

    <section class="section">
      <div class="section-head"><div class="left"><div class="kicker">01 · Chosen template</div><h2>Yellow Beige <em>Pastel</em> Cute Weekly Planner</h2><p>Source: Canva free planners library (canva.com/planners/templates/cute). Free to use, no watermark. Used for palette, paper texture, pastel block arrangement and sticker language.</p></div></div>
      <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);align-items:start;gap:24px">
        <div class="card sticker" style="background:#fff">
          <div class="kicker">Canva template anatomy</div>
          <div class="grid cols-2" style="gap:8px;margin-top:8px">
            <div style="background:var(--butter);border:1.5px solid var(--ink);border-radius:10px;padding:14px;font-weight:700">MONDAY</div>
            <div style="background:var(--blush);border:1.5px solid var(--ink);border-radius:10px;padding:14px;font-weight:700">TUESDAY</div>
            <div style="background:var(--sage);border:1.5px solid var(--ink);border-radius:10px;padding:14px;font-weight:700">WEDNESDAY</div>
            <div style="background:var(--peach);border:1.5px solid var(--ink);border-radius:10px;padding:14px;font-weight:700">THURSDAY</div>
            <div style="background:var(--sky);border:1.5px solid var(--ink);border-radius:10px;padding:14px;font-weight:700">FRIDAY</div>
            <div style="background:var(--lavender);border:1.5px solid var(--ink);border-radius:10px;padding:14px;font-weight:700">SATURDAY</div>
          </div>
          <p class="muted" style="font-size:var(--fs-small);margin-top:12px">Warm cream grid paper, six pastel day-cards, hand-marker headings and doodle stars — translated into the design tokens on this site.</p>
        </div>
        <div class="stack">
          <div class="table-scroll">
          <table class="spec-table">
            <thead><tr><th>Template element</th><th>Token / component</th><th>Where used</th></tr></thead>
            <tbody>
              <tr><td>Cream grid paper canvas</td><td class="mono">--paper, body background 32px grid</td><td>All pages</td></tr>
              <tr><td>Butter, blush, sage, peach, sky, lavender blocks</td><td class="mono">--butter … --lavender</td><td>Cards, stats, module tints</td></tr>
              <tr><td>Black rules and dotted dividers</td><td class="mono">--line · .rule.dash</td><td>Grids, tables, lists</td></tr>
              <tr><td>Marker headings + serif italic editorial titles</td><td class="mono">Archivo Black / Playfair Display</td><td>Hero, section headers</td></tr>
              <tr><td>Hand-drawn doodles, starburst stickers</td><td class="mono">.sticker-burst · Caveat</td><td>Module accents, previews</td></tr>
              <tr><td>Sticker-shadow cards</td><td class="mono">--shadow-sticker · .card.sticker</td><td>Cards, buttons, tiles</td></tr>
              <tr><td>\"well done!\" sticker energy</td><td class="mono">.sticker-burst text</td><td>Completion states</td></tr>
            </tbody>
          </table>
          </div>
          <div class="card" style="background:var(--paper-deep)">
            <div class="kicker">Also included: the phone preview</div>
            <p style="margin:0;font-size:var(--fs-small)">Click <b>Preview template in detail</b> to open the modal with the phone mock showing how the template renders a real screen — plus the mapping table above. This is the approval gate: <span class="hl">no screen is generated with anything else</span>.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><div class="left"><div class="kicker">02 · Palette</div><h2>Sampled <em>tokens</em></h2></div></div>
      <div class="grid cols-4">
        ${[
          ['--paper', '#FDF9F0', 'Paper cream'], ['--paper-deep', '#F6EFDF', 'Deep cream'], ['--grid-line', '#E9E1D2', 'Grid line'],
          ['--butter', '#FBE9A6', 'Butter'], ['--butter-deep', '#F6DC7A', 'Butter deep'], ['--blush', '#F9D9E1', 'Blush'],
          ['--blush-deep', '#F3C1CF', 'Blush deep'], ['--sage', '#D7ECDC', 'Sage'], ['--sage-deep', '#B9DFC6', 'Sage deep'],
          ['--peach', '#FBE0C6', 'Peach'], ['--peach-deep', '#F7CBA4', 'Peach deep'], ['--sky', '#DCE9FB', 'Sky'],
          ['--sky-deep', '#BCD6F5', 'Sky deep'], ['--lavender', '#E5E0FB', 'Lavender'], ['--lavender-deep', '#CFC6F4', 'Lavender deep'],
          ['--coral', '#F9B8AE', 'Coral'], ['--ink', '#141414', 'Ink'], ['--highlight', '#FFF06A', 'Highlighter'],
          ['--success', '#2F7D4F', 'Success'], ['--warning', '#B46A12', 'Warning'], ['--danger', '#C2453B', 'Danger'],
          ['--focus', '#2D5BD7', 'Focus ring'], ['--line', '#141414', 'Black rule'], ['--ink-muted', '#8A857C', 'Muted ink'],
        ].map(([v, hex, name]) => `
          <div class="card flat" style="padding:10px">
            <div style="height:64px;border-radius:10px;border:1.5px solid var(--ink);background:var(${v})"></div>
            <div style="font-weight:700;font-size:var(--fs-small);margin-top:8px">${name}</div>
            <div class="mono muted" style="font-size:var(--fs-micro)">${v} · ${hex}</div>
          </div>`).join('')}
      </div>
    </section>

    <section class="section">
      <div class="section-head"><div class="left"><div class="kicker">03 · Typography</div><h2>Four <em>voices</em></h2><p>One display face, one editorial serif italic, one clean body and one hand-drawn accent — exactly the range the Canva template uses.</p></div></div>
      <div class="grid cols-2">
        <div class="card sticker">
          <div class="kicker">Display · Archivo Black</div>
          <div class="display" style="font-size:2.4rem">Today <em>matters</em></div>
          <p class="muted" style="font-size:var(--fs-small);margin-top:10px">Oversized black headings (H1/H2), uppercase, tight tracking (-0.03em). Used for page title, module names and the hero.</p>
        </div>
        <div class="card sticker">
          <div class="kicker">Editorial · Playfair Display Italic</div>
          <div class="serif" style="font-size:2.2rem;line-height:1.05">A calmer way to plan.</div>
          <p class="muted" style="font-size:var(--fs-small);margin-top:10px">Serif italic editorial titles embedded in headings (<em>em</em> inside display), for the "seven-page template" voice.</p>
        </div>
        <div class="card sticker">
          <div class="kicker">Body · Space Grotesk</div>
          <div style="font-size:1rem">Clear, warm, legible at 16px — forms, labels, tables and UI chrome. Tabular numerals for time and money.</div>
          <p class="muted" style="font-size:var(--fs-small);margin-top:10px">400 / 500 / 600 / 700.</p>
        </div>
        <div class="card sticker" style="background:var(--butter)">
          <div class="kicker">Hand · Caveat</div>
          <div class="hand" style="font-size:2rem">well done! ✦</div>
          <p class="muted" style="font-size:var(--fs-small);margin-top:10px">Sticker accents, completion notes and the little doodle labels — always small, never body copy.</p>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><div class="left"><div class="kicker">04 · Components</div><h2>Shared <em>vocabulary</em></h2><p>Every component below appears across the 21 module pages and the 152 screen previews.</p></div></div>
      <div class="grid cols-3">
        <div class="card sticker"><div class="kicker">Buttons</div><div class="row" style="margin-bottom:10px"><a class="btn primary">Primary</a><a class="btn butter">Butter</a><a class="btn">Default</a></div><div class="row"><a class="btn sm">Small</a><a class="btn is-disabled">Disabled</a><a class="btn ghost">Ghost</a></div></div>
        <div class="card sticker"><div class="kicker">Tags &amp; chips</div><div class="row" style="margin-bottom:10px"><span class="tag butter">Habits</span><span class="tag blush">Exams</span><span class="tag sage">Travel</span><span class="tag sky">Finance</span><span class="tag lav">AI</span></div><div class="chip-row"><span class="chip is-active">All</span><span class="chip">Pending</span><span class="chip">Done</span></div></div>
        <div class="card sticker"><div class="kicker">Progress</div><div class="stack"><div class="progress"><i style="width:72%"></i></div><div class="progress butter"><i style="width:48%"></i></div><div class="progress sage"><i style="width:91%"></i></div><div class="row"><div class="ring" style="--p:68"><strong>68%</strong></div><div class="ring butter" style="--p:42"><strong>42%</strong></div><div class="ring sage" style="--p:88"><strong>88%</strong></div></div></div></div>
        <div class="card sticker"><div class="kicker">Checklist rows</div>
          <div class="check-row"><span class="check-box on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg></span><div><div class="t">Finish Thermodynamics unit 3</div><div class="s">Study · 45 min planned</div></div><span class="tag sage" style="margin-left:auto">Done</span></div>
          <div class="check-row"><span class="check-box"></span><div><div class="t">Physics record submission</div><div class="s">College · due Friday</div></div><span class="tag coral" style="margin-left:auto">High</span></div>
        </div>
        <div class="card sticker"><div class="kicker">Form fields</div>
          <div class="stack">
            <div class="field"><label>Goal title</label><div class="control">Score 8.5+ SGPA</div></div>
            <div class="field"><label>Subject</label><div class="control focus">Thermodynamics</div><div class="hint">Focused state uses the focus ring token.</div></div>
            <div class="field"><label>Target hours</label><div class="control error">-4</div><div class="err">Hours must be a positive number</div></div>
          </div>
        </div>
        <div class="card sticker"><div class="kicker">List rows &amp; timeline</div>
          <div class="list-row"><span class="lead">T</span><div><div class="t">Thermodynamics</div><div class="s">Unit 3 · 72% complete</div></div><span class="end">4h 20m</span></div>
          <div class="list-row"><span class="lead" style="background:var(--blush)">F</span><div><div class="t">Fluid Mechanics</div><div class="s">Unit 2 · 58% complete</div></div><span class="end">2h 45m</span></div>
          <div class="timeline" style="margin-top:10px"><div class="tl-item"><div class="tl-time">09:00</div><div class="tl-title">Study block · Thermodynamics</div><div class="tl-sub">60 min planned · timer ready</div></div><div class="tl-item"><div class="tl-time">13:00</div><div class="tl-title">Maths lecture</div><div class="tl-sub">Room 108 · attendance</div></div></div>
        </div>
        <div class="card sticker"><div class="kicker">Calendar grid</div>
          <div class="cal-grid" style="grid-template-columns:repeat(7,1fr)"><div class="cal-head"><div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div><div>S</div></div>
            <div class="cal-cell"><div class="d">14</div><span class="ev">09:00 Thermo</span></div><div class="cal-cell"><div class="d">15</div><span class="ev sage">Workout</span></div><div class="cal-cell is-today"><div class="d">16</div><span class="ev">Thermo</span><span class="ev sage">Gym</span></div><div class="cal-cell"><div class="d">17</div><span class="ev peach">Lab</span></div><div class="cal-cell"><div class="d">18</div></div><div class="cal-cell"><div class="d">19</div><span class="ev sky">Study</span></div><div class="cal-cell"><div class="d">20</div></div>
          </div>
        </div>
        <div class="card sticker"><div class="kicker">Stats &amp; chart</div><div class="stat tint-butter" style="margin-bottom:10px"><div class="stat-label">Study hours</div><div class="stat-value">18.5</div><div class="stat-sub">+12% vs last week</div></div><div class="bars"><span><i class="b1" style="height:58%"></i>M</span><span><i class="b2" style="height:74%"></i>T</span><span><i class="b3" style="height:46%"></i>W</span><span><i class="b4" style="height:88%"></i>T</span><span><i class="b5" style="height:63%"></i>F</span><span><i class="b6" style="height:91%"></i>S</span><span><i class="b1" style="height:52%"></i>S</span></div></div>
        <div class="card sticker"><div class="kicker">States</div><div class="grid cols-2" style="gap:10px"><div class="card flat" style="background:var(--paper-deep)"><div class="kicker">Empty</div><div class="muted" style="font-size:var(--fs-small)">No notes yet — create your first one.</div></div><div class="card flat" style="background:var(--blush)"><div class="kicker">Offline</div><div style="font-size:var(--fs-small)">Saved locally · 3 writes queued</div></div><div class="card flat" style="background:var(--butter)"><div class="kicker">Loading</div><div class="progress" style="margin-top:6px"><i style="width:60%"></i></div></div><div class="card flat" style="background:var(--coral)"><div class="kicker">Error</div><div style="font-size:var(--fs-small)">Could not sync. Retrying in 30s.</div></div></div></div>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><div class="left"><div class="kicker">05 · Rule of the build</div><h2>No <em>drift</em></h2><p>The blueprint says: no generic purple gradients or unrelated dashboard visual systems. This site keeps that rule in the build itself — every generated page references the same tokens.</p></div></div>
      <div class="card sticker" style="background:var(--sage)">
        <div class="row between"><div><h3 class="h3">Approved template → 152 screens</h3><p style="margin:0;font-size:var(--fs-small)">Click any screen below to open the blueprint preview built from these tokens.</p></div><a class="btn primary" href="gallery.html">Open gallery ${inlineIcon('arrow', 16)}</a></div>
      </div>
    </section>
  </main>
  <div class="modal-backdrop" id="template-modal" hidden></div>`,
  scripts: ['assets/js/template-preview.js', 'assets/js/app.js'],
});
write('template.html', templatePage);

/* ====================================================================== */
/* 4. GALLERY (all 152 screens)                                            */
/* ====================================================================== */
const galleryChips = modules.map((m) => `<a class="chip" href="gallery.html#g-${m.slug}" data-goto="${m.slug}" style="--tint:var(--${m.tint === 'lav' ? 'lavender' : m.tint})">${m.num} ${esc(m.name.replace(' / Today', ''))} <span class="muted">${m.count}</span></a>`).join('');
const galleryGroups = modules.map((m) => {
  const tint = m.tint === 'lav' ? 'lavender' : m.tint;
  return `
  <section class="section" id="g-${m.slug}" data-group="${m.slug}" style="margin-top:44px">
    <div class="section-head">
      <div class="left">
        <div class="kicker">Module ${m.num} · ${m.count} screens</div>
        <h2 style="font-size:clamp(1.6rem,3vw,2.2rem)">${esc(m.name)}</h2>
      </div>
      <a class="btn sm" href="module-${m.slug}.html">Open module page ${inlineIcon('arrow', 14)}</a>
    </div>
    <div class="grid cols-auto" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">
      ${m.screens.map((s) => `
        <a class="screen-card" id="${s.id}" href="module-${m.slug}.html?screen=${s.id}" style="--tint:var(--${tint})">
          <div class="shot"><img src="gallery/${s.id}.png" alt="${esc(s.name)} screen preview" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="ph" style="display:none">${s.id}</span></div>
          <div class="meta"><span class="sid">${s.id}</span><span class="sname">${esc(s.name)}</span></div>
        </a>`).join('')}
    </div>
  </section>`;
}).join('');

const galleryPage = shell({
  title: '152-screen gallery',
  description: 'All 152 primary screens of Personal Life OS across every module — every screen designed from one approved Canva template.',
  page: 'gallery',
  crumbs: `<a href="index.html">Home</a> · <span>152-screen gallery</span>`,
  main: `
  <main class="page wide" id="main">
    <div class="hero" style="padding:36px 0 18px">
      <div class="eyebrow"><span class="tag butter">152 / 152 screens</span><span class="tag plain">every module</span></div>
      <h1 class="hero-title" style="max-width:16ch">Every <em>screen</em>, one system</h1>
      <p class="hero-sub">All 152 primary screens from the master blueprint. Each card opens the live blueprint preview (phone mock) with its screen spec — rendered from the Canva template design system.</p>
      <div class="chip-row" style="margin-top:16px">${galleryChips}</div>
    </div>
    ${galleryGroups}
    <div class="row center" style="margin-top:48px">
      <a class="btn primary lg" href="index.html">Back to home</a>
      <a class="btn butter lg" href="template.html">Template &amp; tokens</a>
    </div>
  </main>
  <div id="screen-modal" hidden></div>
  <div class="modal-backdrop" id="template-modal" hidden></div>`,
  scripts: ['assets/js/app.js', 'assets/js/gallery.js'],
});
write('gallery.html', galleryPage);

/* ====================================================================== */
/* 5. DATABASE BLUEPRINT PAGE                                              */
/* ====================================================================== */
const tableGroups = [
  ['Identity & Onboarding', [['profiles', 'id, full_name, avatar_path, timezone, locale, week_starts_on'], ['user_preferences', 'user_id PK, theme, language, notifications_enabled, week_start_day'], ['onboarding_progress', 'user_id, step, completed_at'], ['enabled_modules', 'id, user_id, module_key, enabled, settings · unique(user_id, module_key)']]],
  ['Habits', [['habit_categories', 'id, user_id, name, color, icon'], ['habits', 'id, user_id, category_id, title, tracking_type, target_value, start_date, active, deleted_at'], ['habit_schedules', 'habit_id, frequency, weekdays, reminder_time, schedule_config'], ['habit_logs', 'id, user_id, habit_id, log_date, status, value, note · unique(habit_id, log_date)']]],
  ['Academics & Study', [['semesters', 'id, user_id, institution_name, program_name, semester_number, start_date, end_date, status'], ['subjects', 'id, user_id, semester_id, name, subject_code, target_hours, color'], ['academic_units', 'id, subject_id, title, unit_number, sort_order'], ['topics', 'id, unit_id, title, description, estimated_minutes'], ['topic_progress', 'id, user_id, topic_id, status, mastery_score 0–100'], ['study_sessions', 'id, user_id, subject_id, topic_id, planned_seconds, actual_seconds, started_at, ended_at, status'], ['focus_events', 'id, user_id, session_id, event_type, occurred_at']]],
  ['College & Exams', [['college_timetable', 'id, user_id, subject_id, weekday, start_time, end_time, room'], ['attendance_records', 'id, user_id, subject_id, class_date, status, source, recorded_at'], ['assignments', 'id, user_id, subject_id, title, due_at, status, attachment_path'], ['practical_records', 'id, user_id, subject_id, title, performed_at, status, notes'], ['examinations', 'id, user_id, semester_id, title, exam_date, exam_type'], ['revision_items', 'id, user_id, topic_id, scheduled_at, status, completed_at'], ['mock_tests', 'id, user_id, subject_id, title, total_marks, score, attempted_at'], ['question_attempts', 'id, user_id, topic_id, question_id, answer, correct, attempted_at']]],
  ['Tasks & Calendar', [['tasks', 'id, user_id, title, description, module_key, priority, status, due_at, scheduled_start, scheduled_end, completed_at, deleted_at'], ['task_dependencies', 'task_id, depends_on_task_id (no self-dependency, no cycles)'], ['calendar_events', 'id, user_id, title, event_type, starts_at, ends_at, timezone, source_module, source_record_id, location'], ['time_blocks', 'id, user_id, task_id, starts_at, ends_at, actual_start, actual_end']]],
  ['Travel & Wellness', [['journeys', 'id, user_id, origin, destination, travel_mode, planned_departure, actual_departure, actual_arrival, distance_km'], ['trips', 'id, user_id, title, start_date, end_date, status'], ['travel_expenses', 'id, user_id, journey_id, amount, currency, category'], ['sleep_logs', 'id, user_id, sleep_at, wake_at, duration_seconds, quality'], ['water_logs', 'id, user_id, logged_at, amount_ml'], ['exercise_logs', 'id, user_id, activity, duration_seconds, logged_at'], ['meal_logs', 'id, user_id, meal_type, description, logged_at'], ['mood_logs', 'id, user_id, mood, energy, logged_at']]],
  ['Goals, Projects & Notes', [['goals', 'id, user_id, title, description, target_date, progress 0–100, status'], ['milestones', 'goal_id, title, due_date, completed_at, sort_order'], ['projects', 'id, user_id, title, description, status, start_date, target_date'], ['project_resources', 'project_id, title, resource_type, storage_path'], ['notes', 'id, user_id, title, content, subject_id, project_id, tags, deleted_at'], ['note_attachments', 'id, user_id, note_id, storage_path, mime_type, size_bytes'], ['journal_entries', 'id, user_id, entry_date, content, mood']]],
  ['Finance, AI & Analytics', [['expense_categories', 'id, user_id, name'], ['expenses', 'id, user_id, title, amount >= 0, currency ISO 4217, category, expense_date, source_module, journey_id'], ['budgets', 'id, user_id, category_id, amount, period_start, period_end'], ['savings_goals', 'id, user_id, title, target_amount, current_amount, target_date'], ['ai_conversations', 'id, user_id, title, created_at'], ['ai_messages', 'id, conversation_id, role, content, source_refs, created_at'], ['analytics_snapshots', 'id, user_id, metric_key, period_start, period_end, value'], ['saved_reports', 'id, user_id, title, configuration']]],
  ['Notifications, Sync & Governance', [['notifications', 'id, user_id, title, body, notification_type, scheduled_at, delivered_at, read_at'], ['reminder_rules', 'id, user_id, module_key, entity_id, trigger_config, enabled'], ['device_installations', 'id, user_id, installation_id, platform, last_seen_at'], ['sync_operations', 'id, user_id, device_id, entity_type, entity_id, operation, payload, client_version, processed_at, error_message'], ['audit_logs', 'id, user_id, action, entity_type, entity_id, details, created_at'], ['user_exports', 'id, user_id, format, status, storage_path, created_at']]],
];

const dbPage = shell({
  title: 'Database blueprint',
  description: 'Relational model, table inventory, RLS policy reference and offline sync contract for Personal Life OS.',
  page: 'database',
  crumbs: `<a href="index.html">Home</a> · <span>Database blueprint</span>`,
  main: `
  <main class="page" id="main">
    <div class="hero" style="padding:36px 0 10px">
      <div class="eyebrow"><span class="tag sky">Blueprint · section 7</span><span class="tag plain">PostgreSQL + Supabase</span></div>
      <h1 class="hero-title" style="max-width:18ch;font-size:clamp(2.2rem,4.6vw,3.4rem)">Data <em>blueprint</em></h1>
      <p class="hero-sub">A relational system with user-owned records, stable UUIDs, timestamps, explicit status fields and row-level security on every table.</p>
    </div>

    <section class="section" style="margin-top:24px">
      <div class="section-head"><div class="left"><div class="kicker">Logical table inventory</div><h2>Entities by <em>domain</em></h2></div></div>
      <div class="stack" style="gap:22px">
        ${tableGroups.map(([g, tables]) => `
          <div class="card sticker">
            <div class="kicker">${g}</div>
            <div class="table-scroll"><table class="spec-table" style="margin-top:8px">
              <thead><tr><th style="width:210px">Table</th><th>Important fields &amp; constraints</th></tr></thead>
              <tbody>${tables.map(([t, f]) => `<tr><td class="mono">${t}</td><td>${esc(f)}</td></tr>`).join('')}</tbody>
            </table></div>
          </div>`).join('')}
      </div>
    </section>

    <section class="section">
      <div class="section-head"><div class="left"><div class="kicker">Row Level Security</div><h2>Ownership is <em>enforced</em>, not assumed</h2><p>Representative core policy from the blueprint. Production migrations define policies for every table, including child tables, storage buckets, RPCs and Edge Functions.</p></div></div>
      <div class="card sticker" style="background:var(--ink);color:var(--paper)">
        <div class="row between" style="margin-bottom:8px"><span class="tag butter">SQL · RLS</span><button class="btn sm" data-copy="#rls-sql" style="background:#fff;color:var(--ink)">Copy</button></div>
        <pre id="rls-sql" style="margin:0;overflow-x:auto;font-size:0.8rem;line-height:1.6"><code>alter table public.habits enable row level security;

create policy "Users manage their own habits"
on public.habits
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Apply equivalent ownership rules to every user-owned table.
-- For child tables without user_id, verify ownership through
-- the parent row using a secure policy or database function.</code></pre>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><div class="left"><div class="kicker">Offline-first sync</div><h2>Write local, <em>sync</em> safe</h2><p>Validate → write to local SQLite / IndexedDB → update UI → append to durable outbox → push when online → server validates owner, schema and base version → idempotency check → commit → return canonical version.</p></div></div>
      <div class="grid cols-2">
        <div class="card sticker" style="background:var(--butter)">
          <div class="kicker">Sync operation contract</div>
          <pre style="margin:0;overflow-x:auto;font-size:0.74rem;line-height:1.55"><code>{
  "operation_id": "UUID",
  "entity_type": "habit_log",
  "entity_id": "UUID",
  "operation": "insert | update | delete",
  "base_version": 0,
  "client_version": 1,
  "device_id": "UUID",
  "payload": {},
  "created_at": "UTC timestamp"
}</code></pre>
        </div>
        <div class="card sticker">
          <div class="kicker">Conflict handling</div>
          <div class="list-row"><span class="lead" style="background:var(--sage)">1</span><div><div class="t">Only one device changed the record</div><div class="s">Apply update after version validation</div></div></div>
          <div class="list-row"><span class="lead" style="background:var(--blush)">2</span><div><div class="t">Two devices changed different fields</div><div class="s">Merge only if field-level merge is safe</div></div></div>
          <div class="list-row"><span class="lead" style="background:var(--butter)">3</span><div><div class="t">Same field changed twice</div><div class="s">Preserve both versions or request review</div></div></div>
          <div class="list-row"><span class="lead" style="background:var(--sky)">4</span><div><div class="t">Offline deletion</div><div class="s">Tombstone it and propagate</div></div></div>
          <div class="list-row"><span class="lead" style="background:var(--peach)">5</span><div><div class="t">Retry after failure</div><div class="s">Exponential backoff + jitter, bounded attempts</div></div></div>
        </div>
      </div>
    </section>
  </main>`,
  scripts: ['assets/js/app.js'],
});
write('database.html', dbPage);

/* ====================================================================== */
/* 6. DOCS & SETUP PAGE                                                    */
/* ====================================================================== */
const docsPage = shell({
  title: 'Docs & setup',
  description: 'How this site is built, hosted on GitHub Pages, and how the Personal Life OS application blueprint maps to it.',
  page: 'docs',
  crumbs: `<a href="index.html">Home</a> · <span>Docs &amp; setup</span>`,
  main: `
  <main class="page" id="main">
    <div class="hero" style="padding:36px 0 10px">
      <div class="eyebrow"><span class="tag sage">Docs</span><span class="tag plain">Zero-dependency static site</span></div>
      <h1 class="hero-title" style="max-width:18ch;font-size:clamp(2.2rem,4.6vw,3.4rem)">How this <em>works</em></h1>
    </div>

    <section class="section" id="pages" style="margin-top:20px">
      <div class="section-head"><div class="left"><div class="kicker">GitHub Pages</div><h2>Hosting &amp; the <em>URL</em></h2></div></div>
      <div class="grid cols-2">
        <div class="card sticker">
          <div class="kicker">Live URL</div>
          <h3 class="h3" style="font-size:1.3rem"><a href="https://p4rnt.github.io/zefox/" target="_blank" rel="noopener" style="text-decoration:none">https://p4rnt.github.io/zefox/ ↗</a></h3>
          <p class="muted" style="font-size:var(--fs-small);margin-top:6px">This is the URL that appears at the top of the repository as its website link.</p>
        </div>
        <div class="card sticker" style="background:var(--butter)">
          <div class="kicker">One-time setup (if Pages is off)</div>
          <ol style="margin:0;padding-left:18px;font-size:var(--fs-small);line-height:1.7">
            <li>Open <span class="mono">github.com/P4rnt/zefox/settings/pages</span></li>
            <li>Under <b>Build and deployment</b>, set <b>Source</b> to <b>GitHub Actions</b></li>
            <li>Push to <span class="mono">main</span> — <span class="mono">.github/workflows/pages.yml</span> builds and deploys automatically</li>
            <li>Repo <b>About → Website</b> field: <span class="mono">https://p4rnt.github.io/zefox/</span></li>
          </ol>
        </div>
      </div>
      <div class="card sticker" style="margin-top:18px">
        <div class="row between" style="margin-bottom:8px"><div><div class="kicker">Deploy workflow · .github/workflows/pages.yml</div></div><button class="btn sm" data-copy="#wf-code">Copy</button></div>
        <pre id="wf-code" style="margin:0;overflow-x:auto;font-size:0.72rem;line-height:1.5"><code>name: Build &amp; Deploy Personal Life OS to GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - uses: actions/configure-pages@v5
      - run: npm ci
      - run: npm run build
      - run: npm run gallery
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
  deploy:
    needs: build
    environment: { name: github-pages }
    steps:
      - uses: actions/deploy-pages@v4</code></pre>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><div class="left"><div class="kicker">Build pipeline</div><h2>What <span class="mono">npm run build</span> does</h2></div></div>
      <div class="timeline">
        <div class="tl-item"><div class="tl-time">1 · data</div><div class="tl-title">Reads src/data/modules.json</div><div class="tl-sub">21 modules · 152 screens · slugs + tints + icons</div></div>
        <div class="tl-item"><div class="tl-time">2 · pages</div><div class="tl-title">Generates index, template, gallery, database, docs + 21 module pages</div><div class="tl-sub">Pure Node string templates — zero dependencies</div></div>
        <div class="tl-item"><div class="tl-time">3 · assets</div><div class="tl-title">Copies public/ (CSS tokens, fonts, JS, images)</div><div class="tl-sub">Fonts: Archivo Black, Playfair Display, Space Grotesk, Caveat</div></div>
        <div class="tl-item"><div class="tl-time">4 · gallery</div><div class="tl-title">npm run gallery renders all 152 screen previews</div><div class="tl-sub">Headless Chromium → public/gallery/&lt;SCREEN-ID&gt;.png</div></div>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><div class="left"><div class="kicker">Product blueprint</div><h2>What's on this site <em>today</em> vs the app</h2><p>The 24-page master blueprint describes the full application; this repository hosts its design system, template approval page and complete 152-screen design gallery. The app itself is the next build phase.</p></div></div>
      <div class="grid cols-3">
        <div class="card sticker" style="background:var(--sage)"><div class="kicker">Done here</div><h3 class="h3">Design system + 152 screen designs</h3><p style="font-size:var(--fs-small);margin:6px 0 0">Tokens, components, 21 module pages, gallery, blueprint previews, database reference.</p></div>
        <div class="card sticker" style="background:var(--butter)"><div class="kicker">Next</div><h3 class="h3">React + TypeScript + Vite app</h3><p style="font-size:var(--fs-small);margin:6px 0 0">Local DB (SQLite/IndexedDB), repository layer, sync engine, Capacitor APK.</p></div>
        <div class="card sticker" style="background:var(--blush)"><div class="kicker">Then</div><h3 class="h3">Supabase + AI gateway</h3><p style="font-size:var(--fs-small);margin:6px 0 0">Auth, RLS, storage, edge functions, reminders and the grounded AI assistant.</p></div>
      </div>
    </section>
  </main>`,
  scripts: ['assets/js/app.js'],
});
write('docs.html', docsPage);

/* ====================================================================== */
/* 7. favicon + manifest + 404                                             */
/* ====================================================================== */
write('assets/img/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="4" y="4" width="56" height="56" rx="16" fill="#fbe9a6" stroke="#141414" stroke-width="4"/><text x="32" y="42" text-anchor="middle" font-family="Arial Black, sans-serif" font-weight="900" font-size="26" fill="#141414">OS</text></svg>\n`);
write('offline.html', publicShell({
  title: 'You are offline', description: 'Personal Life OS works offline — reconnect to sync your space.', page: 'offline',
  main: `<main class="legal-page" id="main"><div class="legal-head"><span class="tag butter">Offline</span><h1>No <em>internet</em>, no problem.</h1><p class="legal-meta">Your saved pages still open. Pages you have not visited yet need one connection to load — reconnect and tap retry.</p></div><div class="row"><button type="button" class="btn primary pill-lg" id="offline-retry">Try again</button><a class="btn pill-lg" href="index.html">Go to home</a><a class="btn pill-lg" href="download.html">How to install</a></div><script>document.getElementById('offline-retry').addEventListener('click', function(){ location.reload(); });</script></main>`,
}));
write('404.html', publicShell({
  title: 'Page not found', description: 'The page you were looking for does not exist.', page: '404',
  main: `<main class="legal-page" id="main"><div class="legal-head"><span class="tag blush">404</span><h1>Lost <em>page</em>.</h1><p class="legal-meta">That address isn’t on this site. Try the landing page, the module explorer, or the 152-screen gallery instead.</p></div><div class="row"><a class="btn primary pill-lg" href="index.html">Go to home</a><a class="btn pill-lg" href="gallery.html">152-screen gallery</a><a class="btn pill-lg" href="index.html#modules">Explore modules</a></div></main>`,
}));

/* ====================================================================== */
/* 8. SEO: sitemap.xml + robots.txt + manifest.json                        */
/* ====================================================================== */
const SITE = 'https://p4rnt.github.io/zefox';
const TODAY = '2026-12-16';
const publicPages = ['', 'features.html', 'pricing.html', 'about.html', 'download.html', 'faq.html', 'contact.html',
  'signup.html', 'login.html', 'verify.html', 'forgot-password.html', 'parental-consent.html', 'offline.html', 'demo.html',
  'privacy.html', 'terms.html', 'cookies.html', 'children-privacy.html', 'data-requests.html', 'security.html', 'grievance.html', 'disclaimer.html',
  'template.html', 'gallery.html', 'database.html', 'docs.html', 'app.html',
  ...modules.map((m) => `module-${m.slug}.html`)];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${publicPages.map((p) => `  <url><loc>${SITE}/${p}</loc><lastmod>${TODAY}</lastmod><priority>${p === '' ? '1.0' : (p.endsWith('gallery.html') || p.startsWith('module-') ? '0.7' : '0.6')}</priority></url>`).join('\n')}
</urlset>
`);
write('robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin.html\n\nSitemap: ${SITE}/sitemap.xml\n`);
write('manifest.json', JSON.stringify({
  id: './',
  name: 'Personal Life OS — by Zefox',
  short_name: 'Life OS',
  description: 'One calm planner for every part of student life — timetable, tasks, study timer, habits, budget and insights. Offline-first and cloud-synced.',
  start_url: './today.html?source=pwa',
  scope: './',
  display: 'standalone',
  display_override: ['standalone', 'minimal-ui'],
  orientation: 'portrait-primary',
  background_color: '#fdf9f0',
  theme_color: '#fdf9f0',
  lang: 'en-IN',
  dir: 'ltr',
  categories: ['productivity', 'education', 'lifestyle'],
  icons: [
    { src: 'assets/img/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'assets/img/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'assets/img/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    { src: 'assets/img/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
  ],
  shortcuts: [
    { name: 'Today', short_name: 'Today', url: './today.html', icons: [{ src: 'assets/img/pwa-192.png', sizes: '192x192' }] },
    { name: 'Study timer', short_name: 'Timer', url: './study.html', icons: [{ src: 'assets/img/pwa-192.png', sizes: '192x192' }] },
    { name: 'Habits', short_name: 'Habits', url: './habits.html', icons: [{ src: 'assets/img/pwa-192.png', sizes: '192x192' }] },
    { name: 'Timetable', short_name: 'Timetable', url: './timetable.html', icons: [{ src: 'assets/img/pwa-192.png', sizes: '192x192' }] },
  ],
}, null, 2) + '\n');

/* Figma sync export: tokens.css → dist/design/*.json (screens manifest, tokens, naming map) */
const fig = writeFigmaFiles();
const figc = checkSync();
if (!figc.ok) throw new Error('Figma token sync failed: ' + JSON.stringify(figc));

console.log(`✅ Built ${modules.length} module pages + home, template, gallery, database, docs, 404 (${screensTotal} screens) → ${DIST}`);
