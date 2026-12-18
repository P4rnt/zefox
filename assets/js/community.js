/* Personal Life OS — Step 22: Study Communities, study statuses and the Share system.
   Local-first: all data lives in this browser's localStorage (and, when the local preview server is
   running, is mirrored to its JSON file so several tabs / people on the same Wi-Fi see the same board).
   Nothing here calls Supabase or Firebase — the page works with zero internet once it has loaded.

   Loaded after quest2.js on community.html (signed-in app shell) and share.html (public page). */
(function () {
  const CORE = window.ZefoxCommunityCore || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS_STATE = 'zefox_community_v1';
  const SS_USER = 'zefox_community_user_v1';
  const SS_ME = 'zefox_community_me_v1';
  const VID = 'assets/media/share-video.mp4';
  /* The public site URL for shared invite/status links. Inside the Android app the page lives at
     https://localhost/ (only on that phone), so shared links must use the real public site. */
  const PUBLIC_SITE = 'https://p4rnt.github.io/zefox/';
  const APP_LINK = (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || window.androidBridge))
    ? PUBLIC_SITE
    : ((window.ZefoxQ2 && window.ZefoxQ2.CFG && typeof location !== 'undefined')
      ? (location.hostname === 'github.io' ? location.origin + '/zefox/' : location.origin + '/')
      : (CORE.APP_LINK || PUBLIC_SITE));
  const API_BASE = '/api/community';

  /* ---------- local state store (localStorage + optional local JSON API) ---------- */
  let state = CORE.emptyState ? CORE.emptyState() : { v: 1, rev: 0, users: {}, communities: [], members: [], study: [], statuses: [] };
  let apiOnline = false;

  function readLS() {
    try { return CORE.normalizeState(JSON.parse(localStorage.getItem(LS_STATE) || 'null')); }
    catch (e) { return CORE.emptyState(); }
  }
  function writeLS(s) {
    try { localStorage.setItem(LS_STATE, JSON.stringify(s)); } catch (e) { /* quota — keep in memory */ }
  }
  async function apiReq(method, path, body) {
    if (!apiOnline) return null;
    try {
      const res = await fetch(API_BASE + path, {
        method, headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!res.ok) return null;
      const txt = await res.text();
      return txt ? JSON.parse(txt) : null;
    } catch (e) { apiOnline = false; return null; }
  }
  /* Reconcile the browser copy with the local server's shared JSON: the higher `rev` wins.
     - remote newer  → adopt it (another tab / another person on this Wi-Fi wrote last)
     - local newer   → push it up (first run after using the page without the server) */
  async function reconcileApi(remote) {
    const local = state;
    const remoteRev = Number(remote && remote.rev) || 0;
    const localRev = Number(local && local.rev) || 0;
    if (remoteRev >= localRev) { state = CORE.normalizeState(remote); writeLS(state); return true; }
    const out = await apiReq('PUT', '/state', local);
    if (out && Array.isArray(out.communities)) { state = CORE.normalizeState(out); writeLS(state); }
    return true;
  }
  async function detectApi() {
    try {
      const res = await fetch(API_BASE + '/state', { headers: { Accept: 'application/json' } });
      if (!res.ok) return false;
      const s = await res.json();
      apiOnline = true;
      if (s && Array.isArray(s.communities)) await reconcileApi(s);
      else { const out = await apiReq('PUT', '/state', readLS()); if (out && Array.isArray(out.communities)) { state = CORE.normalizeState(out); writeLS(state); } }
      return true;
    } catch (e) { apiOnline = false; return false; }
  }
  async function refreshFromApi() {
    if (!apiOnline) return;
    const s = await apiReq('GET', '/state');
    if (!s || !Array.isArray(s.communities)) return;
    const before = JSON.stringify(state);
    await reconcileApi(s);
    if (JSON.stringify(state) !== before) rerender();
  }
  function applyState(next, keepLocalFlag) {
    state = next;
    writeLS(state);
    if (!keepLocalFlag) rerender();
  }
  async function commit(next) {
    state = next;
    writeLS(state);
    if (apiOnline) {
      const out = await apiReq('PUT', '/state', state);
      if (out && Array.isArray(out.communities)) { state = CORE.normalizeState(out); writeLS(state); }
    }
    rerender();
  }

  /* ---------- identity ---------- */
  let me = null;
  function loadMe() {
    try { return JSON.parse(sessionStorage.getItem(SS_USER) || localStorage.getItem(SS_USER) || 'null'); }
    catch (e) { return null; }
  }
  function saveMe(info) {
    me = info;
    try { sessionStorage.setItem(SS_USER, JSON.stringify(info)); } catch (e) {}
  }

  /* ---------- ui helpers ---------- */
  let toastEl = null, toastT = null;
  function toast(text, tone) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'q-toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite'); document.body.appendChild(toastEl); }
    toastEl.textContent = text; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }
  function note(id, text, tone) {
    const el = typeof id === 'string' ? $(id) : id; if (!el) return;
    el.hidden = !text; el.textContent = text || ''; el.className = 'auth2-note ' + (tone || '');
    clearTimeout(el._t); if (text) el._t = setTimeout(() => { el.hidden = true; }, 5000);
  }
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch (e) {
      try {
        const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true;
      } catch (e2) { return false; }
    }
  };
  function avatarColor(seed) {
    const cols = ['#e8896b', '#6f9ceb', '#9b86e8', '#4fb383', '#e7b23c', '#d9739a', '#4aa8b8', '#c98a4b'];
    let h = 0; for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    return cols[h % cols.length];
  }

  /* ---------- onboarding (first visit): pick a local profile name ---------- */
  function renderGate() {
    const gate = $('#cm-gate'); if (!gate) return false;
    if (me) { gate.hidden = true; const main = $('#cm-app'); if (main) main.hidden = false; return true; }
    gate.hidden = false; const main = $('#cm-app'); if (main) main.hidden = true;
    return false;
  }
  function initGate() {
    const form = $('#cm-gate-form'); if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = ($('#cm-gate-name').value || '').trim();
      const emoji = ($('#cm-gate-emoji').value || '🦊').trim().slice(0, 8);
      try {
        const u = CORE.makeUser({ name, emoji });
        saveMe(u);
        const s = CORE.normalizeState(state);
        s.users[u.id] = u;
        await commit(s);
        renderGate();
        await detectApi();
        applyJoinPrefill();
        renderAll();
        toast('Welcome, ' + u.name.split(' ')[0] + '!', 'ok');
      } catch (err) { note('#cm-gate-msg', err.message || 'Please enter your name.', 'err'); }
    });
  }

  /* ---------- invite-link prefill (?join=CODE) ---------- */
  let joinFromUrl = '';
  function readJoinFromUrl() {
    const params = new URLSearchParams(location.search);
    const raw = CORE.parseJoinFromUrl(location.href) || CORE.normalizeCode(params.get('join') || '');
    return raw.length === 6 ? raw : '';
  }
  function applyJoinPrefill() {
    if (!me) return false;
    const code = readJoinFromUrl(); if (!code) return false;
    joinFromUrl = code;
    const jc = $('#cm-join-code'); if (!jc) return false;
    jc.value = CORE.fmtCode(code);
    const existing = CORE.communityByCode(state, code);
    if (existing && CORE.roleOf(state, existing.id, me.id)) {
      setActive(existing.id);
      const hint = $('#cm-join-msg');
      note(hint, 'You are already in "' + existing.name + '" — opened it for you.', 'ok');
      return true;
    }
    if (sessionStorage.getItem('zefox_join_prefill') !== code) {
      sessionStorage.setItem('zefox_join_prefill', code);
      const box = $('#cm-join-card'); if (box && box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    note('#cm-join-msg', existing
      ? 'Invite code ' + CORE.fmtCode(code) + ' points to "' + existing.name + '" — tap "Join community" to enter.'
      : 'Invite code ' + CORE.fmtCode(code) + ' loaded — tap "Join community" to enter.', 'ok');
    return false;
  }

  /* ---------- render: community list ---------- */
  const LS_ACTIVE = 'zefox_community_active_v1';
  let activeId = (() => { try { return localStorage.getItem(LS_ACTIVE) || null; } catch (e) { return null; } })();
  let period = 'all';
  function setActive(id) {
    activeId = id || null;
    try { if (activeId) localStorage.setItem(LS_ACTIVE, activeId); else localStorage.removeItem(LS_ACTIVE); } catch (e) {}
  }

  function renderList() {
    const box = $('#cm-list'); if (!box) return;
    const mine = CORE.communitiesFor(state, me.id);
    $('#cm-count') && ($('#cm-count').textContent = mine.length ? mine.length + ' joined' : '');
    if (!mine.length) {
      box.innerHTML = '<p class="app-empty">Abhi koi community nahi hai — ek banao (button upar) ya friend ka invite code daalo.</p>';
      return;
    }
    box.innerHTML = mine.map((row) => {
      const c = row.community;
      return `<button type="button" class="cm-item ${activeId === c.id ? 'on' : ''}" data-cm-id="${esc(c.id)}">
        <span class="cm-emoji" aria-hidden="true">${esc(c.emoji)}</span>
        <span class="cm-item-main"><b>${esc(c.name)}</b><small>${esc(CORE.fmtCode(c.code))} · ${row.memberCount} member${row.memberCount === 1 ? '' : 's'}${row.role === 'owner' ? ' · you own it' : ''}</small></span>
        <span class="cm-item-hrs">${esc(CORE.fmtHours(row.minutes))}</span>
      </button>`;
    }).join('');
    $$('#cm-list .cm-item').forEach((b) => b.addEventListener('click', () => { setActive(b.dataset.cmId); renderList(); renderDetail(); }));
  }

  /* ---------- render: empty detail ---------- */
  function renderEmptyDetail() {
    const det = $('#cm-detail'); if (!det) return;
    det.innerHTML = `<div class="cm-empty">
      <span class="cm-empty-ico" aria-hidden="true">📚</span>
      <h3>Pick a community or create your own</h3>
      <p>Har community ka apna invite code hota hai. Code share karo — friend join karega, aur leaderboard unki study hours count karega.</p>
    </div>`;
  }

  /* ---------- render: leaderboard ---------- */
  function renderDetail() {
    const det = $('#cm-detail'); if (!det) return;
    if (!activeId) { renderEmptyDetail(); return; }
    let c = null; for (const x of state.communities) if (x.id === activeId) c = x;
    if (!c) { setActive(null); renderEmptyDetail(); return; }
    const role = CORE.roleOf(state, c.id, me.id);
    if (!role) { setActive(null); renderEmptyDetail(); return; }
    const range = CORE.periodRange(period, CORE.isoDate(new Date()));
    const board = CORE.rankLeaderboard(state, c.id, range);
    const total = CORE.communityMinutes(state, c.id, range);
    const members = CORE.membersOf(state, c.id);
    const statuses = CORE.statusesFor(state, c.id, 20);
    const maxMin = Math.max(1, ...board.map((b) => b.minutes));
    const myRank = board.find((b) => b.user.id === me.id);
    const invite = CORE.shareInviteMessage(c, APP_LINK);

    det.innerHTML = `
      <div class="cm-detail-head">
        <div class="cm-detail-title">
          <span class="cm-emoji lg" aria-hidden="true">${esc(c.emoji)}</span>
          <div><h3 id="cm-name">${esc(c.name)}</h3><p class="q-sub" id="cm-meta">${members.length} members · you are ${role === 'owner' ? 'the owner' : 'a member'}${myRank ? ' · you are #' + myRank.rank + ' (' + esc(CORE.fmtHours(myRank.minutes)) + ')' : ''}</p></div>
        </div>
        <div class="cm-detail-actions">
          <button type="button" class="btn sm" id="cm-copy-code">Copy invite code</button>
          <a class="btn sm" id="cm-wa" target="_blank" rel="noopener">Share on WhatsApp</a>
          <button type="button" class="btn sm ghost" id="cm-share-native">Share…</button>
        </div>
      </div>
      <div class="cm-code-row">
        <span class="cm-code-label">Invite code</span>
        <span class="cm-code" id="cm-code" aria-label="Invite code ${esc(CORE.fmtCode(c.code))}">${esc(CORE.fmtCode(c.code))}</span>
        <span class="cm-code-hint">Friend opens Study Community page → "Join with a code" → enters this.</span>
      </div>

      <div class="cm-kpis">
        <div class="cm-kpi"><b>${board.length}</b><span>members</span></div>
        <div class="cm-kpi"><b>${esc(CORE.fmtHours(total))}</b><span>total study (${esc(range.label.toLowerCase())})</span></div>
        <div class="cm-kpi"><b>${esc(CORE.fmtHours(board.reduce((a, b) => Math.max(a, b.minutes), 0)))}</b><span>top student</span></div>
        <div class="cm-kpi"><b>${esc(CORE.fmtHours(c.goal_minutes || 0))}</b><span>group goal</span></div>
      </div>

      <div class="cm-tabs" role="tablist" aria-label="Leaderboard period">
        ${[['week', 'This week'], ['month', 'This month'], ['all', 'All time']].map(([k, lab]) => `<button type="button" role="tab" class="cm-tab ${period === k ? 'on' : ''}" data-period="${k}" aria-selected="${period === k}">${lab}</button>`).join('')}
      </div>

      <ol class="cm-board" id="cm-board" aria-label="Study hours leaderboard">
        ${board.map((b) => `<li class="cm-row ${b.user.id === me.id ? 'me' : ''} ${b.rank <= 3 && b.minutes > 0 ? 'top' : ''}">
          <span class="cm-rank" aria-hidden="true">${b.minutes > 0 ? (b.rank === 1 ? '🥇' : b.rank === 2 ? '🥈' : b.rank === 3 ? '🥉' : '#' + b.rank) : '#' + b.rank}</span>
          <span class="cm-av" style="background:${avatarColor(b.user.id)}" aria-hidden="true">${esc(b.user.emoji)}</span>
          <span class="cm-who"><b>${esc(b.user.name)}</b>${b.role === 'owner' ? ' <em class="cm-badge">owner</em>' : ''}${b.user.id === me.id ? ' <em class="cm-badge">you</em>' : ''}</span>
          <span class="cm-bar" aria-hidden="true"><i style="width:${Math.round((b.minutes / maxMin) * 100)}%"></i></span>
          <b class="cm-mins">${esc(CORE.fmtHours(b.minutes))}</b>
        </li>`).join('')}
      </ol>
      <p class="cm-note">Leaderboard sirf study minutes count karta hai — <b>${esc(range.label)}</b>. Har member ko sabke saamne sirf naam, avatar aur study time dikhta hai.</p>

      <div class="cm-grid">
        <section class="cm-panel">
          <div class="app-card-head"><h3>Log study time</h3><span class="app-count">today</span></div>
          <form id="cm-study-form" class="cm-form" novalidate>
            <div class="cm-form-row">
              <label class="cm-field"><span>Minutes</span><input class="auth2-input" id="cm-study-min" type="number" min="1" max="720" step="1" value="30" inputmode="numeric" required></label>
              <label class="cm-field"><span>Subject <small>(optional)</small></span><input class="auth2-input" id="cm-study-subject" type="text" maxlength="40" placeholder="e.g. Thermodynamics" autocomplete="off"></label>
            </div>
            <div class="cm-form-actions">
              <button type="submit" class="btn primary sm">Add to leaderboard</button>
              <button type="button" class="btn sm" id="cm-study-sync" title="Add today's study minutes from your local Study timer log">Import today's timer minutes</button>
            </div>
            <p class="auth2-note" id="cm-study-msg" role="status" aria-live="polite" hidden></p>
          </form>
          <p class="cm-note">Local-first: ye minutes is browser me (aur local server chal raha ho to uske JSON file me) save hote hain.</p>
        </section>

        <section class="cm-panel">
          <div class="app-card-head"><h3>Post a study status</h3><span class="app-count">${statuses.length} posts</span></div>
          <form id="cm-status-form" class="cm-form" novalidate>
            <label class="cm-field"><span>What are you studying?</span><input class="auth2-input" id="cm-status-text" type="text" maxlength="140" placeholder="Starting Thermo unit 3 — 45 min" autocomplete="off" required></label>
            <div class="cm-form-row">
              <label class="cm-field sm"><span>Minutes</span><input class="auth2-input" id="cm-status-min" type="number" min="0" max="720" step="1" value="25" inputmode="numeric"></label>
              <div class="cm-field"><span>Mood</span><div class="cm-moods" id="cm-status-moods">${CORE.MOODS.map((m, i) => `<button type="button" class="cm-mood ${i === 0 ? 'on' : ''}" data-mood="${esc(m)}" aria-label="Mood ${i + 1}">${esc(m)}</button>`).join('')}</div></div>
            </div>
            <div class="cm-form-actions"><button type="submit" class="btn primary sm">Post status</button></div>
            <p class="auth2-note" id="cm-status-msg" role="status" aria-live="polite" hidden></p>
          </form>
          <ul class="cm-status-list" id="cm-status-list">
            ${statuses.length ? statuses.map((p) => `<li class="cm-status">
              <span class="cm-av sm" style="background:${avatarColor(p.user.id)}" aria-hidden="true">${esc(p.user.emoji)}</span>
              <div class="cm-status-main">
                <div class="cm-status-head"><b>${esc(p.user.name)}</b> <small>${esc(CORE.fmtDateShort(String(p.created_at || p.date).slice(0, 10)))}</small>${p.minutes ? ` <span class="tag butter" style="font-size:.62rem">${esc(CORE.fmtHours(p.minutes))}</span>` : ''}</div>
                <p class="cm-status-text">${esc(p.mood)} ${esc(p.text)}${p.subject ? ` <em>· ${esc(p.subject)}</em>` : ''}</p>
                <div class="cm-status-actions">
                  <button type="button" class="cm-link" data-status-copy="${esc(p.id)}">Copy &amp; share text</button>
                  <a class="cm-link" href="${esc(CORE.shareStatusMessage(p, p.user, APP_LINK).wa)}" target="_blank" rel="noopener">WhatsApp</a>
                  ${p.user_id === me.id ? `<button type="button" class="cm-link danger" data-status-del="${esc(p.id)}">Delete</button>` : ''}
                </div>
              </div>
            </li>`).join('') : '<li class="app-empty">Abhi koi status nahi — pehla status post karo.</li>'}
          </ul>
        </section>
      </div>

      <section class="cm-panel" style="margin-top:14px">
        <div class="app-card-head"><h3>Members</h3><span class="app-count">${members.length}/${CORE.LIMITS.membersMax}</span></div>
        ${role === 'owner' ? `<form id="cm-add-form" class="cm-form" novalidate>
          <div class="cm-form-row">
            <label class="cm-field"><span>Add a friend</span><input class="auth2-input" id="cm-add-name" type="text" maxlength="60" placeholder="Friend's name" autocomplete="off" required></label>
            <label class="cm-field"><span>Email <small>(optional — for the invite message)</small></span><input class="auth2-input" id="cm-add-email" type="email" maxlength="80" placeholder="friend@example.com" autocomplete="off"></label>
          </div>
          <div class="cm-form-actions">
            <button type="submit" class="btn primary sm">Add friend</button>
            <button type="button" class="btn sm" id="cm-multi-toggle">Add several at once</button>
          </div>
          <div id="cm-multi-box" hidden>
            <label class="cm-field"><span>One name per line (up to 10)</span><textarea class="auth2-input" id="cm-multi-names" rows="3" maxlength="400" placeholder="Riya&#10;Dev&#10;Sara"></textarea></label>
            <button type="button" class="btn sm" id="cm-multi-add">Add all</button>
          </div>
          <p class="auth2-note" id="cm-add-msg" role="status" aria-live="polite" hidden></p>
        </form>` : '<p class="cm-note">Sirf community ka owner naye friends add kar sakta hai. Baaki log invite code se join karte hain.</p>'}
        <ul class="cm-members" id="cm-members">
          ${members.map((m) => `<li class="cm-member">
            <span class="cm-av sm" style="background:${avatarColor(m.user.id)}" aria-hidden="true">${esc(m.user.emoji)}</span>
            <span class="cm-member-name">${esc(m.user.name)}${m.role === 'owner' ? ' <em class="cm-badge">owner</em>' : ''}</span>
            <span class="cm-member-actions">
              ${role === 'owner' ? `<button type="button" class="cm-link" data-invite-member="${esc(m.user.id)}">Invite on WhatsApp</button>` : ''}
              ${role === 'owner' && m.user.id !== me.id ? `<button type="button" class="cm-link danger" data-remove-member="${esc(m.user.id)}">Remove</button>` : ''}
            </span>
          </li>`).join('')}
        </ul>
        <div class="cm-danger-row">
          ${role === 'owner'
            ? `<button type="button" class="btn sm ghost cm-danger" id="cm-delete">Delete community</button>`
            : `<button type="button" class="btn sm ghost cm-danger" id="cm-leave">Leave community</button>`}
        </div>
      </section>`;

    /* -- listeners for the freshly rendered detail -- */
    const $d = (s) => det.querySelector(s);
    $d('#cm-copy-code') && $d('#cm-copy-code').addEventListener('click', async () => {
      const ok = await copy(CORE.fmtCode(c.code));
      toast(ok ? 'Invite code copied — ' + CORE.fmtCode(c.code) : 'Copy failed — code: ' + CORE.fmtCode(c.code), ok ? 'ok' : 'err');
    });
    const wa = $d('#cm-wa'); if (wa) wa.href = invite.wa;
    const native = $d('#cm-share-native');
    if (native) native.addEventListener('click', () => nativeShare({ title: 'Join ' + c.name, text: invite.text, url: invite.url }));
    det.querySelectorAll('.cm-tab').forEach((b) => b.addEventListener('click', () => { period = b.dataset.period; renderDetail(); }));

    const sform = $d('#cm-study-form');
    if (sform) sform.addEventListener('submit', async (e) => {
      e.preventDefault();
      const minutes = Number($d('#cm-study-min').value);
      const subject = ($d('#cm-study-subject').value || '').trim();
      try {
        const out = CORE.addStudy(state, me, { community_id: c.id, minutes, subject, date: CORE.isoDate(new Date()) });
        await commit(out.state);
        renderList(); renderDetail();
        const sb = det.querySelector('#cm-study-min'); if (sb) sb.value = '30';
        note(det.querySelector('#cm-study-msg'), 'Saved — ' + CORE.fmtHours(out.entry.minutes) + ' added to the leaderboard.', 'ok');
        toast('+' + CORE.fmtHours(minutes) + ' on the board', 'ok');
      } catch (err) { note(det.querySelector('#cm-study-msg'), err.message || 'Could not save.', 'err'); }
    });
    const syncBtn = $d('#cm-study-sync');
    if (syncBtn) syncBtn.addEventListener('click', () => syncTodayMinutes(c.id));

    $d('#cm-status-moods') && det.querySelectorAll('#cm-status-moods .cm-mood').forEach((b) => b.addEventListener('click', () => {
      det.querySelectorAll('#cm-status-moods .cm-mood').forEach((x) => x.classList.toggle('on', x === b));
    }));
    const pform = $d('#cm-status-form');
    if (pform) pform.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = ($d('#cm-status-text').value || '').trim();
      const moodBtn = det.querySelector('#cm-status-moods .cm-mood.on');
      const mood = moodBtn ? moodBtn.dataset.mood : CORE.MOODS[0];
      const minutes = Number($d('#cm-status-min').value) || 0;
      try {
        const out = CORE.postStatus(state, me, { community_id: c.id, text, minutes, mood, date: CORE.isoDate(new Date()) });
        await commit(out.state);
        renderDetail();
        toast('Status posted', 'ok');
      } catch (err) { note(det.querySelector('#cm-status-msg'), err.message || 'Could not post.', 'err'); }
    });
    det.querySelectorAll('[data-status-del]').forEach((b) => b.addEventListener('click', async () => {
      try {
        const next = CORE.deleteStatus(state, me.id, b.dataset.statusDel);
        await commit(next); renderDetail(); toast('Status deleted', 'ok');
      } catch (err) { toast(err.message || 'Could not delete', 'err'); }
    }));
    det.querySelectorAll('[data-status-copy]').forEach((b) => b.addEventListener('click', async () => {
      const p = state.statuses.find((x) => x.id === b.dataset.statusCopy); if (!p) return;
      const user = state.users[p.user_id] || me;
      const msg = CORE.shareStatusMessage(p, user, APP_LINK);
      const ok = await copy(msg.text); toast(ok ? 'Status text copied — paste it in any chat' : 'Copy failed', ok ? 'ok' : 'err');
    }));

    const aform = $d('#cm-add-form');
    if (aform) aform.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = ($d('#cm-add-name').value || '').trim();
      const email = ($d('#cm-add-email').value || '').trim();
      try {
        const out = CORE.addMember(state, me.id, c.id, { name, email }, new Date());
        await commit(out.state);
        renderList(); renderDetail();
        const inviteBtn = await copyInviteFor(out.member.user, c, email);
        if (out.already) toast('Already in the group — invite message copied again.', 'ok');
        else toast('Added ' + out.member.user.name + (email && inviteBtn ? ' — invite message copied' : ''), 'ok');
      } catch (err) { note(det.querySelector('#cm-add-msg'), err.message || 'Could not add friend.', 'err'); }
    });
    const mt = $d('#cm-multi-toggle'); const mb = $d('#cm-multi-box');
    if (mt && mb) mt.addEventListener('click', () => { mb.hidden = !mb.hidden; });
    const ma = $d('#cm-multi-add');
    if (ma) ma.addEventListener('click', async () => {
      const names = ($d('#cm-multi-names').value || '').split(/\n|,/).map((s) => s.trim()).filter(Boolean).slice(0, 10);
      if (!names.length) { note(det.querySelector('#cm-add-msg'), 'Write at least one name.', 'err'); return; }
      let added = 0, skipped = 0, s2 = state;
      for (const n of names) {
        try { const out = CORE.addMember(s2, me.id, c.id, { name: n }, new Date()); s2 = out.state; if (!out.already) added++; }
        catch (err) { skipped++; }
      }
      await commit(s2);
      renderList(); renderDetail();
      toast('Added ' + added + ' friend' + (added === 1 ? '' : 's') + (skipped ? ' · ' + skipped + ' skipped' : ''), 'ok');
    });
    det.querySelectorAll('[data-remove-member]').forEach((b) => b.addEventListener('click', async () => {
      const m = state.members.find((x) => x.community_id === c.id && x.user_id === b.dataset.removeMember);
      const nm = m && state.users[m.user_id] ? state.users[m.user_id].name : 'this member';
      if (!window.confirm('Remove ' + nm + ' from ' + c.name + '?')) return;
      try { const next = CORE.removeMember(state, me.id, c.id, b.dataset.removeMember); await commit(next); renderList(); renderDetail(); toast('Member removed', 'ok'); }
      catch (err) { toast(err.message || 'Could not remove', 'err'); }
    }));
    det.querySelectorAll('[data-invite-member]').forEach((b) => b.addEventListener('click', () => {
      const u = state.users[b.dataset.inviteMember]; if (!u) return;
      const text = buddyText(c, u);
      window.open(CORE.whatsappUrl(text), '_blank', 'noopener');
    }));
    const del = $d('#cm-delete');
    if (del) del.addEventListener('click', async () => {
      if (!window.confirm('Delete "' + c.name + '"? Its leaderboard and statuses will be removed from this browser.')) return;
      try { const next = CORE.deleteCommunity(state, me.id, c.id); setActive(null); await commit(next); renderList(); renderEmptyDetail(); toast('Community deleted', 'ok'); }
      catch (err) { toast(err.message || 'Could not delete', 'err'); }
    });
    const leave = $d('#cm-leave');
    if (leave) leave.addEventListener('click', async () => {
      if (!window.confirm('Leave "' + c.name + '"?')) return;
      try { const out = CORE.leaveCommunity(state, me.id, c.id); setActive(null); await commit(out.state); renderList(); renderEmptyDetail(); toast('Left ' + c.name, 'ok'); }
      catch (err) { toast(err.message || 'Could not leave', 'err'); }
    });
  }

  function buddyText(c, user) {
    const msg = (window.ZefoxQ2 && window.ZefoxQ2.settings) ? window.ZefoxQ2.settings() : {};
    const who = (msg && msg.name) ? msg.name.split(' ')[0] : 'A friend';
    return 'Hey ' + user.name.split(' ')[0] + '! ' + who + ' added you to the study community "' + c.name + '" on Personal Life OS. Join with invite code ' + CORE.fmtCode(c.code) + ' and log your study hours: ' + CORE.joinLink(c.code, APP_LINK);
  }
  async function copyInviteFor(user, c, email) {
    const text = buddyText(c, user) + (email ? ' (' + email + ')' : '');
    return copy(text);
  }

  /* ---------- import today's minutes from the local Study timer log ---------- */
  const TIMER_LOG = 'zefox_study_log_v1';
  function readTimerLog() {
    try { const raw = JSON.parse(localStorage.getItem(TIMER_LOG) || '[]'); return Array.isArray(raw) ? raw : []; }
    catch (e) { return []; }
  }
  async function syncTodayMinutes(communityId) {
    const today = CORE.isoDate(new Date());
    const already = new Set(state.study.filter((r) => r.community_id === communityId && r.user_id === me.id).map((r) => r.id));
    const log = readTimerLog().filter((x) => x && String(x.date || '').slice(0, 10) === today && Number(x.minutes) > 0 && !already.has('t_' + x.id));
    if (!log.length) {
      note($('#cm-study-msg'), 'No new timer minutes from today yet. Finish a session on the Study timer page, then come back.', 'err');
      return;
    }
    let s = state, added = 0, mins = 0;
    for (const x of log) {
      try {
        const out = CORE.addStudy(s, me, { id: 't_' + x.id, community_id: communityId, date: today, minutes: Math.min(720, Math.max(1, Math.round(Number(x.minutes)))), subject: x.subject || x.label || null });
        s = out.state; if (!out.duplicate) { added++; mins += out.entry.minutes; }
      } catch (e) { /* skip */ }
    }
    await commit(s);
    renderList(); renderDetail();
    note($('#cm-study-msg'), added ? 'Imported ' + CORE.fmtHours(mins) + ' from today\'s timer sessions.' : 'Today\'s timer minutes are already on the board.', added ? 'ok' : 'err');
    toast(added ? '+' + CORE.fmtHours(mins) + ' from the study timer' : 'Already imported', added ? 'ok' : 'err');
  }

  /* ---------- create / join forms ---------- */
  function initCreate() {
    const form = $('#cm-create-form'); if (!form) return;
    const emoBox = $('#cm-create-emojis');
    if (emoBox) {
      emoBox.innerHTML = CORE.COMMUNITY_EMOJIS.map((e, i) => `<button type="button" class="cm-emoji-pick ${i === 0 ? 'on' : ''}" data-emoji="${esc(e)}" aria-label="Icon ${i + 1}">${esc(e)}</button>`).join('');
      emoBox.querySelectorAll('.cm-emoji-pick').forEach((b) => b.addEventListener('click', () => emoBox.querySelectorAll('.cm-emoji-pick').forEach((x) => x.classList.toggle('on', x === b))));
    }
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = ($('#cm-create-name').value || '').trim();
      const emojiBtn = emoBox && emoBox.querySelector('.cm-emoji-pick.on');
      const emoji = emojiBtn ? emojiBtn.dataset.emoji : CORE.COMMUNITY_EMOJIS[0];
      const goal = Number($('#cm-create-goal').value) || 0;
      try {
        const out = CORE.createCommunity(state, me, { name, emoji, goal_minutes: goal }, new Date());
        setActive(out.community.id);
        await commit(out.state);
        form.reset();
        const mb = $('#cm-multi-box'); if (mb) mb.hidden = true;
        $('#cm-create-name') && ($('#cm-create-name').value = '');
        renderList(); renderDetail();
        toast('Community "' + out.community.name + '" created — invite code ' + CORE.fmtCode(out.community.code), 'ok');
        const panel = $('#cm-detail'); if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (err) { note('#cm-create-msg', err.message || 'Could not create community.', 'err'); }
    });
  }
  function initJoin() {
    const form = $('#cm-join-form'); if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = $('#cm-join-code').value || '';
      try {
        const out = CORE.joinCommunity(state, me, code, new Date());
        setActive(out.community.id);
        await commit(out.state);
        form.reset();
        renderList(); renderDetail();
        toast('Joined ' + out.community.name + '!', 'ok');
      } catch (err) { note('#cm-join-msg', err.message || 'Could not join.', 'err'); }
    });
  }

  /* ---------- native share (Web Share API v2) with graceful fallback ---------- */
  let shareFileCache = null;
  async function getVideoFile() {
    if (shareFileCache) return shareFileCache;
    try {
      const res = await fetch(VID); if (!res.ok) return null;
      const blob = await res.blob();
      shareFileCache = new File([blob], 'personal-life-os-intro.mp4', { type: 'video/mp4' });
      return shareFileCache;
    } catch (e) { return null; }
  }
  async function nativeShare({ title, text, url, withVideo }) {
    try {
      if (withVideo && navigator.canShare) {
        const file = await getVideoFile();
        if (file && navigator.canShare({ files: [file] })) {
          await navigator.share({ title, text, url, files: [file] });
          return true;
        }
      }
      if (navigator.share) { await navigator.share({ title, text, url }); return true; }
    } catch (e) { if (e && e.name === 'AbortError') return false; }
    const ok = await copy(text + (url && !text.includes(url) ? ' ' + url : ''));
    toast(ok ? 'Sharing not supported here — link + message copied instead.' : 'Copy failed — long-press the link to copy.', ok ? 'ok' : 'err');
    return false;
  }

  /* ---------- top-level share buttons on community.html ---------- */
  function initTopShare() {
    const app = CORE.shareAppMessage(APP_LINK);
    const wa = $('#cm-share-app-wa'); if (wa) wa.href = app.wa;
    const cp = $('#cm-share-app-copy');
    if (cp) cp.addEventListener('click', async () => { const ok = await copy(app.text); toast(ok ? 'Invite text copied — paste it in any chat' : 'Copy failed', ok ? 'ok' : 'err'); });
    const nv = $('#cm-share-app-native');
    if (nv) nv.addEventListener('click', () => nativeShare({ title: 'Personal Life OS by Zefox', text: app.text, url: APP_LINK + '?utm=share', withVideo: true }));
    const vd = $('#cm-share-video-dl');
    if (vd) vd.addEventListener('click', async (e) => {
      const file = await getVideoFile();
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        e.preventDefault();
        const ok = await nativeShare({ title: 'Personal Life OS by Zefox', text: app.text, url: APP_LINK + '?utm=share', withVideo: true });
        if (!ok) return;
      }
    });
  }

  /* ---------- boot ---------- */
  function rerender() {
    if (!me) return;
    renderList(); renderDetail(); renderSharePageBits();
  }
  function renderAll() {
    if (!me) return;
    // restore the last opened community if it still exists and we are still a member
    if (activeId) {
      const exists = state.communities.some((c) => c.id === activeId && CORE.roleOf(state, c.id, me.id));
      if (!exists) setActive(null);
    } else {
      const first = CORE.communitiesFor(state, me.id)[0];
      if (first) setActive(first.community.id);
    }
    renderList(); renderDetail(); initTopShare();
  }

  /* share.html (public page) bits — only run when those elements exist */
  function renderSharePageBits() { /* reserved */ }

  async function boot() {
    if (!CORE.createCommunity) return; // core script missing — nothing to do
    const isApp = !!$('#cm-list');
    const isSharePage = !!$('#sh-app-link');
    if (isSharePage) initSharePage();
    if (!isApp) return;

    state = readLS();
    me = loadMe();
    initGate(); initCreate(); initJoin();
    if (!me) { renderGate(); return; }
    renderGate();

    await detectApi();
    if (applyJoinPrefill()) { renderList(); renderDetail(); initTopShare(); return; }
    renderAll();
    // refresh from the local API when the tab regains focus (another tab may have written)
    if (apiOnline) {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshFromApi(); });
    }
  }

  /* ---------- share.html (public landing for the share system) ---------- */
  function initSharePage() {
    const app = CORE.shareAppMessage(APP_LINK);
    const wa = $('#sh-app-wa'); if (wa) wa.href = app.wa;
    const cp = $('#sh-app-copy');
    if (cp) cp.addEventListener('click', async () => { const ok = await copy(app.text); toast(ok ? 'Invite text copied — paste it in any chat' : 'Copy failed', ok ? 'ok' : 'err'); });
    const nv = $('#sh-app-native');
    if (nv) nv.addEventListener('click', () => nativeShare({ title: 'Personal Life OS by Zefox', text: app.text, url: APP_LINK + '?utm=share', withVideo: true }));
    const code = CORE.parseJoinFromUrl(location.href);
    const input = $('#sh-code'); if (input && code) input.value = CORE.fmtCode(code);
    const inviteBtn = $('#sh-invite-preview');
    if (inviteBtn) inviteBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      const rawCode = CORE.normalizeCode(($('#sh-code') || {}).value || '');
      if (rawCode.length !== 6) { note('#sh-invite-msg', 'Enter the 6-character invite code from your community owner.', 'err'); return; }
      const msg = 'Join my study community on Personal Life OS. Invite code: ' + CORE.fmtCode(rawCode) + ' — track study hours together: ' + CORE.joinLink(rawCode, APP_LINK);
      const ok = await copy(msg); note('#sh-invite-msg', ok ? 'Message copied — paste it in the chat.' : 'Copy failed — copy the code ' + CORE.fmtCode(rawCode), ok ? 'ok' : 'err');
    });
    const vd = $('#sh-video-dl');
    if (vd) vd.addEventListener('click', async (e) => {
      const file = await getVideoFile();
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        e.preventDefault();
        await nativeShare({ title: 'Personal Life OS by Zefox', text: app.text, url: APP_LINK + '?utm=share', withVideo: true });
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.ZefoxCommunity = { state: () => state, refreshFromApi, nativeShare, getVideoFile, copy, toast };
})();
