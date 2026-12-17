/* Personal Life OS — Step 22: Study Communities + Share (local-first).
   Two pages, both built with the public shell so they open with NO account and NO internet:
   - community.html : create a community, add friends, join with an invite code, study-hours leaderboard,
                      post a study status. Data lives in localStorage + the local dev server JSON file.
   - share.html     : share the app link on WhatsApp with a small animated video + invite code helper.
   Static markup only; logic in public/assets/js/community-core.js (pure) + public/assets/js/community.js (UI). */
import { publicShell } from '../../scripts/lib/html.mjs';

const VIDEO = 'assets/media/share-video.mp4';
const POSTER = 'assets/media/share-video-poster.png';
const ICON = (d, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const WA_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.8 14.13c-.24.68-1.42 1.3-1.96 1.35-.54.05-1.03.24-3.46-.72-2.93-1.16-4.77-4.2-4.91-4.4-.14-.2-1.17-1.56-1.17-2.98 0-1.42.74-2.11 1-2.4.26-.29.58-.36.77-.36h.55c.18 0 .42-.07.65.5.24.58.82 2 .89 2.15.07.15.12.32.02.51-.1.2-.15.32-.29.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.36 1.46.29.15.46.12.63-.07.17-.2.73-.85.92-1.14.2-.29.39-.24.66-.15.27.1 1.7.8 1.99.95.29.15.48.22.55.34.07.12.07.7-.17 1.38z"/></svg>';

/* ====================================================================== */
/* COMMUNITY                                                               */
/* ====================================================================== */
export function buildCommunity() {
  const main = `
  <main class="cm-page" id="main">
    <header class="cm-hero">
      <div>
        <div class="kicker">Study community · local-first</div>
        <h1>Study <em>together</em>.</h1>
        <p>Apni community banao aur dosto ko add karo — leaderboard har member ki <b>study hours</b> count karta hai, aur sab apna study status post kar sakte hain. Sab kuch is browser me save hota hai (local preview server ke saath same Wi-Fi par bhi), bina kisi cloud account ke.</p>
      </div>
      <div class="cm-hero-art" aria-hidden="true">
        <span class="cm-chip c1">⏱ 50 min</span>
        <span class="cm-chip c2">🏆 #1 Aarav · 12.5h</span>
        <span class="cm-chip c3">🔥 7-day streak</span>
      </div>
    </header>

    <section class="cm-card" id="cm-gate" hidden>
      <div class="app-card-head"><h3>Apna naam batao</h3><span class="app-count">local profile · no account</span></div>
      <p class="cm-note" style="margin-bottom:10px">Ye naam sirf isi browser me rehta hai — leaderboard aur status par yahi dikhega. Koi email, password ya login nahi chahiye.</p>
      <form id="cm-gate-form" class="cm-form" novalidate>
        <div class="cm-form-row">
          <label class="cm-field"><span>Your name</span><input class="auth2-input" id="cm-gate-name" type="text" maxlength="60" placeholder="e.g. Harsh" autocomplete="off" required></label>
          <label class="cm-field sm"><span>Avatar</span>
            <select class="auth2-input" id="cm-gate-emoji">
              <option value="🦊">🦊</option><option value="📚">📚</option><option value="🔥">🔥</option><option value="🌙">🌙</option><option value="🌟">🌟</option>
            </select>
          </label>
        </div>
        <div class="cm-form-actions"><button type="submit" class="btn primary sm">Continue</button></div>
        <p class="auth2-note" id="cm-gate-msg" role="status" aria-live="polite" hidden></p>
      </form>
    </section>

    <div id="cm-app" hidden>
      <div class="cm-grid-2">
        <section class="cm-card" id="cm-create-card">
          <div class="app-card-head"><h3>Create a community</h3><span class="app-count">you become the owner</span></div>
          <form id="cm-create-form" class="cm-form" novalidate>
            <label class="cm-field"><span>Community name</span><input class="auth2-input" id="cm-create-name" type="text" maxlength="40" placeholder="e.g. Thermo Squad" autocomplete="off" required></label>
            <div class="cm-field"><span>Icon</span><div class="cm-emojis" id="cm-create-emojis" role="group" aria-label="Community icon"></div></div>
            <label class="cm-field"><span>Group goal <small>(optional, minutes per week)</small></span><input class="auth2-input" id="cm-create-goal" type="number" min="0" max="6000" step="30" placeholder="600" inputmode="numeric"></label>
            <div class="cm-form-actions">
              <button type="submit" class="btn primary sm">Create community ${ICON('<path d="M12 5v14M5 12h14"/>', 14)}</button>
            </div>
            <p class="auth2-note" id="cm-create-msg" role="status" aria-live="polite" hidden></p>
          </form>
          <p class="cm-note">Create hone par ek 6-character invite code milta hai. Code friend ko bhejo — wo join karke apne study hours log kar sakta hai.</p>
        </section>

        <section class="cm-card" id="cm-join-card">
          <div class="app-card-head"><h3>Join with a code</h3><span class="app-count">community you did not create</span></div>
          <form id="cm-join-form" class="cm-form" novalidate>
            <label class="cm-field"><span>Invite code</span><input class="auth2-input cm-code-input" id="cm-join-code" type="text" maxlength="9" placeholder="ABC-DEF" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label>
            <div class="cm-form-actions"><button type="submit" class="btn primary sm">Join community</button></div>
            <p class="auth2-note" id="cm-join-msg" role="status" aria-live="polite" hidden></p>
          </form>
          <p class="cm-note">Invite link (<span class="mono">?join=CODE</span>) se khula ho to code yahan apne aap bhar jata hai.</p>
        </section>
      </div>

      <div class="cm-layout">
        <section class="cm-card cm-side">
          <div class="app-card-head"><h3>Your communities</h3><span class="app-count" id="cm-count"></span></div>
          <div id="cm-list" class="cm-list"></div>

          <div class="cm-share-strip">
            <div class="app-card-head"><h3>Share the app</h3><span class="app-count">WhatsApp + video</span></div>
            <p class="cm-note">App link bhejo, chhota animated video attach karo. <a href="share.html">Open share page →</a></p>
            <div class="cm-share-btns">
              <a class="btn sm primary" id="cm-share-app-wa" target="_blank" rel="noopener">${WA_SVG} WhatsApp</a>
              <button type="button" class="btn sm" id="cm-share-app-copy">Copy invite text</button>
              <button type="button" class="btn sm ghost" id="cm-share-app-native">Share with video…</button>
              <a class="btn sm ghost" id="cm-share-video-dl" href="${VIDEO}" download="personal-life-os-intro.mp4">Download video</a>
            </div>
          </div>
        </section>

        <section class="cm-card cm-detail" id="cm-detail" aria-live="polite"></section>
      </div>
    </div>
  </main>`;

  return publicShell({
    title: 'Study Community',
    description: 'Create a study community, add friends and climb the leaderboard ranked by study hours — plus post a study status. Local-first, no account needed.',
    page: 'community',
    bodyClass: 'public-body cm-body',
    main,
    scripts: ['assets/js/community-core.js', 'assets/js/community.js'],
    extraHead: '<link rel="stylesheet" href="assets/css/community.css">',
  });
}

/* ====================================================================== */
/* SHARE                                                                   */
/* ====================================================================== */
export function buildShare() {
  const main = `
  <main class="cm-page sh-page" id="main">
    <header class="cm-hero">
      <div>
        <div class="kicker">Share system · app link + animated video</div>
        <h1>Share <em>Personal Life OS</em>.</h1>
        <p>Ek tap me app ka link WhatsApp par bhejo — chhota animated video ke saath. Apni study community ka invite code bhi share kar sakte ho. Video app ke andar hi hai, isliye share page bina internet ke bhi chalta hai.</p>
      </div>
      <div class="cm-hero-art" aria-hidden="true">
        <span class="cm-chip c1">🔗 app link</span>
        <span class="cm-chip c2">🎬 7-second video</span>
        <span class="cm-chip c3">💬 WhatsApp ready</span>
      </div>
    </header>

    <div class="cm-grid-2">
      <section class="cm-card">
        <div class="app-card-head"><h3>1 · App link</h3><span class="app-count">works everywhere</span></div>
        <div class="cm-link-box">
          <label class="cm-field"><span>Personal Life OS link</span>
            <input class="auth2-input" id="sh-app-link" type="text" readonly value="https://p4rnt.github.io/zefox/">
          </label>
          <p class="cm-note">Ye link kholte hi student ka apna planner khulta hai — free, no ads, no tracking.</p>
          <div class="cm-share-btns">
            <a class="btn primary sm" id="sh-app-wa" target="_blank" rel="noopener">${WA_SVG} Share on WhatsApp</a>
            <button type="button" class="btn sm" id="sh-app-copy">Copy message + link</button>
            <button type="button" class="btn sm ghost" id="sh-app-native">Share with video…</button>
          </div>
        </div>
      </section>

      <section class="cm-card">
        <div class="app-card-head"><h3>2 · Small animated video</h3><span class="app-count">7s · 640×360 · 75 KB</span></div>
        <div class="sh-video-wrap">
          <video class="sh-video" id="sh-video" width="640" height="360" controls loop muted playsinline preload="metadata" poster="${POSTER}">
            <source src="${VIDEO}" type="video/mp4">
            <track kind="captions" label="No dialogue — on-screen text" srclang="en">
          </video>
        </div>
        <div class="cm-share-btns">
          <a class="btn primary sm" id="sh-video-dl" href="${VIDEO}" download="personal-life-os-intro.mp4">Download video</a>
          <button type="button" class="btn sm ghost" id="sh-video-share">Share video…</button>
        </div>
        <p class="cm-note"><b>Honest note:</b> WhatsApp ke <span class="mono">wa.me</span> link me file attach nahi ho sakti — wo link sirf text kholta hai. Phone par <b>Share video…</b> dabao (Web Share API) → WhatsApp chuno → video + link dono attach ho jaate hain. Laptop par video download karke chat me drag karo. Video me koi voice nahi hai — sirf on-screen text, isliye mute bhi chalega.</p>
      </section>
    </div>

    <section class="cm-card" style="margin-top:14px">
      <div class="app-card-head"><h3>3 · Community invite</h3><span class="app-count">for study groups</span></div>
      <form class="cm-form" id="sh-invite-form" novalidate>
        <div class="cm-form-row">
          <label class="cm-field"><span>Invite code from your community</span>
            <input class="auth2-input cm-code-input" id="sh-code" type="text" maxlength="9" placeholder="ABC-DEF" autocomplete="off" autocapitalize="characters" spellcheck="false">
          </label>
          <div class="cm-field" style="justify-content:flex-end"><span>&nbsp;</span>
            <button type="button" class="btn primary sm" id="sh-invite-preview">Copy invite message</button>
          </div>
        </div>
        <p class="auth2-note" id="sh-invite-msg" role="status" aria-live="polite" hidden></p>
      </form>
      <p class="cm-note">Invite code sirf aapki community ke owner ke paas hota hai — <a href="community.html">community page</a> par banta hai. Message me join link (<span class="mono">?join=CODE</span>) hota hai, jisse friend ka code pehle se bhara khulta hai.</p>
    </section>
  </main>`;

  return publicShell({
    title: 'Share the app',
    description: 'Share Personal Life OS on WhatsApp — app link + a small animated video, plus community invite codes. Works offline.',
    page: 'share',
    bodyClass: 'public-body cm-body',
    main,
    scripts: ['assets/js/community-core.js', 'assets/js/community.js'],
    extraHead: '<link rel="stylesheet" href="assets/css/community.css">',
  });
}
