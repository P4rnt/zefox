/* Personal Life OS — Step 16: admin panel.
   All reads/writes go through the admin-api Edge Function (Firebase ID token → zefox_admins check → audit log).
   Nothing here touches user content directly; the browser never holds a service key. */
(function () {
  const CFG = window.LIFEOS_SUPABASE || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const fmtDate = (ts) => { if (!ts) return '—'; try { return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' }); } catch (e) { return String(ts).slice(0, 10); } };
  const fmtDT = (ts) => { if (!ts) return '—'; try { return new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return String(ts); } };
  const fmtNum = (n) => Number(n || 0).toLocaleString('en-IN');

  function firebaseAuth() {
    try {
      if (typeof window.LIFEOS_GET_AUTH === 'function') {
        const shared = window.LIFEOS_GET_AUTH();
        if (shared) return shared;
      }
      if (!window.firebase || !(window.firebase.apps && window.firebase.apps.length)) return null;
      return window.firebase.auth();
    } catch (e) { return null; }
  }

  function firebaseInit() {
    try {
      if (!window.firebase) return null;
      const FB = CFG.firebase || {};
      if (!(window.firebase.apps && window.firebase.apps.length)) {
        if (!(FB.apiKey && FB.projectId)) return null;
        window.firebase.initializeApp({ apiKey: FB.apiKey, authDomain: FB.authDomain, projectId: FB.projectId, storageBucket: FB.storageBucket, messagingSenderId: FB.messagingSenderId, appId: FB.appId });
      }
      return window.firebase.auth();
    } catch (e) { return null; }
  }

  /* The panel markup is NOT in admin.html / dist. It lives in public.zefox_admin_ui (admin-only RLS),
     and is fetched through the admin-api gate as action:'panel' — so a passkey session (no Firebase token)
     works too, and every fetch is audited + session-checked. */
  function gunzipB64(gz) {
    try {
      const bin = Uint8Array.from(atob(gz), (ch) => ch.charCodeAt(0));
      const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream).arrayBuffer().then((b) => new TextDecoder().decode(b));
    } catch (e) { return Promise.resolve(''); }
  }

  function init() {
    const shell = $('#ad-shell');
    if (!shell) return;
    const fail = (title, text) => {
      shell.innerHTML = '<h3>' + esc(title) + '</h3><p class="ac-lead">' + esc(text) + '</p>' +
        '<a class="btn primary sm" href="today.html">Back to Today</a>';
      shell.hidden = false;
    };
    const auth = firebaseInit();
    if (!auth) { fail('Page not available', 'Could not load the sign-in library. Refresh the page.'); return; }

    let role = null;
    let currentUser = null;
    let activeTab = 'overview';
    let usersCache = [];
    let feedbackCache = [];
    let betaCache = [];
    let betaFilter = 'all';
    let feedbackFilter = 'pending';
    let openUid = null;
    let drawerData = null;

    const toast = (text, tone) => {
      const el = $('#ad-toast'); if (!el) return;
      el.hidden = !text; el.textContent = text || '';
      el.className = 'ad-toast ' + (tone || '');
      clearTimeout(el._t); if (text) el._t = setTimeout(() => { el.hidden = true; }, 4200);
    };
    const say = (text, tone) => {
      const el = $('#ad-drawer-msg'); if (!el) return;
      el.hidden = !text; el.textContent = text || '';
      el.className = 'auth2-note ' + (tone || '');
      clearTimeout(el._t); if (text) el._t = setTimeout(() => { el.hidden = true; }, 6000);
    };

    const SESSION_KEY = 'zefox_admin_session_v1';
    const UID_KEY = 'zefox_admin_uid_v1';
    let mfaToken = '';
    let sessionUid = '';
    try {
      mfaToken = sessionStorage.getItem(SESSION_KEY) || sessionStorage.getItem('zefox_admin_mfa_v1') || '';
      sessionUid = sessionStorage.getItem(UID_KEY) || '';
      if (mfaToken) { try { sessionStorage.setItem(SESSION_KEY, mfaToken); sessionStorage.removeItem('zefox_admin_mfa_v1'); } catch (e) {} }
    } catch (e) { mfaToken = ''; }

    async function rawCall(action, extra) {
      const payload = Object.assign({ action }, extra || {});
      const token = currentUser ? await currentUser.getIdToken() : '';
      const head = { apikey: CFG.key, 'Content-Type': 'application/json' };
      if (token) head.Authorization = 'Bearer ' + token;
      else if (sessionUid) payload.uid = sessionUid;
      else if (mfaToken) payload.mfa = mfaToken;
      const res = await fetch(CFG.url + '/functions/v1/admin-api', { method: 'POST', headers: head, body: JSON.stringify(payload) });
      let data = {}; try { data = await res.json(); } catch (e) {}
      return { ok: res.ok && !data.error, status: res.status, data };
    }

    async function gate(body) {
      const action = String((body || {}).action || '');
      const payload = Object.assign({}, body || {});
      const needsToken = mfaToken && !action.startsWith('mfa.') && action !== 'passkey.begin' && action !== 'passkey.finish';
      if (needsToken) payload.mfa = mfaToken;
      const headers = { apikey: CFG.key, 'Content-Type': 'application/json' };
      if (currentUser) {
        headers.Authorization = 'Bearer ' + (await currentUser.getIdToken());
      } else {
        if (!mfaToken) throw new Error('not-signed-in');
        payload.uid = sessionUid;
      }
      const res = await fetch(CFG.url + '/functions/v1/admin-api', { method: 'POST', headers, body: JSON.stringify(payload) });
      let data = {};
      try { data = await res.json(); } catch (e) {}
      if (data.error === 'mfa-required') { clearMfa(); window.location.reload(); const err = new Error('mfa-required'); err.forbidden = true; throw err; }
      if (res.status === 401 || res.status === 403) { const err = new Error(data.error || 'forbidden'); err.forbidden = true; throw err; }
      if (!res.ok || data.error) throw new Error(data.error || ('http-' + res.status));
      return data;
    }
    const gateErr = (e) => {
      const map = {
        'forbidden-role': 'Aapka role (support) ye action nahi kar sakta — owner only.',
        'reason-required': 'Pehle reason likho (3+ characters).',
        'confirm-mismatch': 'Confirm text bilkul match nahi hua.',
        'cannot-target-admin': 'Admin account par ye action nahi ho sakta.',
        'cannot-target-self': 'Apne aap par ye action nahi ho sakta.',
        'rate-limited': 'Bahut zyada requests — 5 min ke baad try karo.',
        'not-an-admin': 'Aap admin list me nahi ho.',
        'email-mismatch': 'Ye account is admin email se match nahi karta.',
        'email-not-verified': 'Pehle apna email verify karo.',
        'email-binding-required': 'Admin row me email_hash missing hai — SQL se bind karo.',
        'mfa-required': '2-step verification code dobara daalo.',
        'mfa-invalid': 'Code galat hai — phir try karo.',
        'mfa-locked': 'Bahut galat codes — 15 min baad try karo.',
        'ip-not-allowed': 'Aapka IP allowlist me nahi hai — is device se admin access band hai.',
        'ip-not-allowed-ip': 'Aapka IP allowlist me nahi hai.',
        'would-lockout': 'Ye range aapke current IP ko block kar degi.',
        'bad-cidr': 'Range galat hai — CIDR format me daalo, jaise 49.36.112.0/24.',
        'reauth-required': 'Naya passkey add karne ke liye authenticator ka fresh 6-digit code chahiye.',
        'last-factor': 'Aakhri passkey remove nahi ho sakti — pehle authenticator set karo.',
        'totp-required': 'Authenticator ka 6-digit code bhi chahiye.',
        'totp-invalid': 'Authenticator code galat hai.',
        'passkey-failed': 'Passkey login fail hua — dobara try karo.',
      };
      return map[String(e && e.message)] || ('Nahi hua: ' + String((e && e.message) || e).slice(0, 60));
    };

    const roleOk = (ownerOnly) => role === 'owner' || !ownerOnly;
    const applyRole = () => {
      const rl = $('#ad-role'); if (rl) rl.textContent = role === 'owner' ? 'Owner' : 'Support (read + triage)';
      const note = $('#ad-drawer-role-note');
      if (note) note.textContent = role === 'owner' ? 'Owner: saare actions available hain. Har action audit log me jayega.' : 'Support role: sirf read aur triage. Destructive actions owner ke liye reserved hain.';
      const dis = role !== 'owner';
      $$('#ad-drawer-acts button, .ad-danger button').forEach((b) => { b.disabled = dis; });
      $$('#ad-cfg-ann-save, #ad-cfg-maint-save, #ad-cfg-flags-save').forEach((b) => { b.disabled = dis; });
    };

    /* All DOM wiring happens only after the admin-only markup has been injected. */
    function bootPanel() {
      /* ---------- tabs ---------- */
      const showTab = (tab) => {
        activeTab = tab;
        $$('#ad-tabs button').forEach((b) => b.classList.toggle('on', b.getAttribute('data-ad-tab') === tab));
        $$('.ad-panel').forEach((p) => { p.hidden = p.getAttribute('data-ad-panel') !== tab; });
        if (tab === 'overview') loadOverview();
        if (tab === 'users') loadUsers();
        if (tab === 'feedback') loadFeedback();
        if (tab === 'beta') loadBeta();
        if (tab === 'funnel') loadFunnel();
        if (tab === 'errors') loadErrors();
        if (tab === 'guardians') loadGuardians();
        if (tab === 'config') loadConfig();
        if (tab === 'security') loadSecurity();
        if (tab === 'audit') loadAudit();
      };
      const tabsEl = $('#ad-tabs');
      if (tabsEl) tabsEl.addEventListener('click', (e) => { const b = e.target.closest('[data-ad-tab]'); if (b) showTab(b.getAttribute('data-ad-tab')); });
      const refreshBtn = $('#ad-refresh');
      if (refreshBtn) refreshBtn.addEventListener('click', () => showTab(activeTab));

      /* ---------- overview ---------- */
      const statCard = (label, value, hint) => `<div class="ad-stat"><b>${esc(value)}</b><span>${esc(label)}</span>${hint ? `<small>${esc(hint)}</small>` : ''}</div>`;
      const loadOverview = async () => {
        try {
          const d = await gate({ action: 'overview' });
          const o = d.overview || {};
          if (d.role) { role = d.role; applyRole(); }
          const stats = $('#ad-stats');
          if (stats) stats.innerHTML = [
            statCard('Users', fmtNum(o.users), fmtNum(o.signups_7d) + ' in 7 days'),
            statCard('Onboarded', fmtNum(o.onboarded), 'first item saved / skipped'),
            statCard('Under 18', fmtNum(o.minors), fmtNum(o.guardian_pending) + ' guardian pending'),
            statCard('Guardian verified', fmtNum(o.guardian_verified), fmtNum(o.guardians_pending) + ' requests pending'),
            statCard('Study minutes', fmtNum(o.study_minutes), fmtNum(o.study_sessions) + ' sessions'),
            statCard('Quest records', fmtNum(o.quests_done) + ' done', fmtNum(o.quests_open) + ' open · ' + fmtNum(o.focus_minutes) + ' focus min'),
            statCard('Wins & check-ins', fmtNum(o.wins_total) + ' wins', fmtNum(o.checkins_total) + ' check-ins'),
            statCard('Tasks done', fmtNum(o.tasks_done), fmtNum(o.habits) + ' active habits'),
            statCard('Reviews pending', fmtNum(o.feedback_pending), fmtNum(o.feedback_approved) + ' published'),
            statCard('Beta feedback', fmtNum(o.beta_new), fmtNum(o.beta_total) + ' total'),
            statCard('Errors (new)', fmtNum(o.errors_new), fmtNum(o.errors_total) + ' total'),
            statCard('Funnel demo → signup', fmtNum(o.funnel_demo) + ' → ' + fmtNum(o.funnel_signup), fmtNum(o.funnel_onboarding) + ' onboarding views'),
          ].join('');
          renderActivity(d.activity || []);
          renderFunnelTotals($('#ad-chart-funnel'), d.funnel_totals || []);
          const audit = await gate({ action: 'audit' });
          renderAudit($('#ad-overview-audit'), $('#ad-overview-audit-empty'), (audit.rows || []).slice(0, 5));
        } catch (e) { if (e.forbidden) deny(); else toast(gateErr(e), 'err'); }
      };
      const renderActivity = (rows) => {
        const host = $('#ad-chart-activity'); if (!host) return;
        const note = $('#ad-act-note'); if (note) note.textContent = rows.length ? 'since ' + fmtDate(rows[0].day) : '';
        const maxMin = Math.max(1, ...rows.map((r) => Number(r.study_minutes) || 0));
        const maxSig = Math.max(1, ...rows.map((r) => Number(r.signups) || 0));
        host.innerHTML = rows.map((r) => {
          const h = Math.round(((Number(r.study_minutes) || 0) / maxMin) * 100);
          const sig = Number(r.signups) || 0;
          return `<span class="ad-bar" title="${esc(String(r.day).slice(0, 10))} · ${fmtNum(r.study_minutes)} min · ${fmtNum(sig)} signups" style="--h:${Math.max(h, 2)}%">
            ${sig ? `<i style="height:${Math.max(Math.round((sig / maxSig) * 100), 8)}%"></i>` : ''}
          </span>`;
        }).join('');
      };
      const renderFunnelTotals = (host, rows) => {
        if (!host) return;
        const max = Math.max(1, ...rows.map((r) => Number(r.n) || 0));
        host.innerHTML = rows.length ? rows.map((r) => `<li><span class="ad-ft-l">${esc(r.event)}</span><span class="ad-ft-bar"><i style="width:${Math.round(((Number(r.n) || 0) / max) * 100)}%"></i></span><b>${fmtNum(r.n)}</b></li>`).join('') : '<li class="ad-fine">No events yet.</li>';
      };

      /* ---------- users ---------- */
      const loadUsers = async () => {
        try {
          const q = ($('#ad-user-q') && $('#ad-user-q').value || '').trim();
          const active = $('#ad-user-filter button.on');
          const filter = active ? active.getAttribute('data-ufilter') : 'all';
          if (q && q.length < 8) { toast('Search needs at least 8 characters of the uid.', 'err'); return; }
          const d = await gate({ action: 'users', q, filter, limit: 100 });
          usersCache = d.users || [];
          renderUsers();
        } catch (e) { if (e.forbidden) deny(); else toast(gateErr(e), 'err'); }
      };
      const renderUsers = () => {
        const list = $('#ad-users-list'); const empty = $('#ad-users-empty'); const cnt = $('#ad-users-count');
        if (cnt) cnt.textContent = usersCache.length + ' shown';
        if (empty) empty.hidden = usersCache.length > 0;
        if (!list) return;
        list.innerHTML = usersCache.map((u) => {
          const badges = [];
          if (u.age_band && u.age_band !== 'adult') badges.push('<span class="tag blush">Under 18</span>');
          if (u.consent_status === 'guardian_verified') badges.push('<span class="tag sage">Guardian verified</span>');
          else if (u.consent_status === 'parental_pending') badges.push('<span class="tag butter">Guardian pending</span>');
          if (u.suspended) badges.push('<span class="tag plain">Suspended</span>');
          return `<li class="ad-urow" data-uid="${esc(u.id)}">
            <div class="ad-utop"><b class="ad-uname">${esc((u.initial || '') + '•')} <span class="ad-uid">${esc(String(u.id).slice(0, 10))}…</span></b>${badges.join('')}</div>
            <div class="ad-umeta">
              <span>Joined ${esc(fmtDate(u.created_at))}</span>
              <span>${Number(u.blocks) || 0} blocks · ${Number(u.tasks_open) || 0} open tasks · ${Number(u.habits) || 0} habits</span>
              <span>${fmtNum(u.study_minutes)} study min · ${Number(u.study_sessions) || 0} sessions</span>
              <span>${u.onboarding_completed_at ? 'Onboarded ' + esc(fmtDate(u.onboarding_completed_at)) : 'Not onboarded'}</span>
            </div>
            <span class="ad-uopen">Open →</span>
          </li>`;
        }).join('');
      };
      const usersList = $('#ad-users-list');
      if (usersList) usersList.addEventListener('click', (e) => { const row = e.target.closest('.ad-urow'); if (row) openUser(row.getAttribute('data-uid')); });
      const userGo = $('#ad-user-go');
      if (userGo) userGo.addEventListener('click', loadUsers);
      const userQ = $('#ad-user-q');
      if (userQ) userQ.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); loadUsers(); } });
      const userFilter = $('#ad-user-filter');
      if (userFilter) userFilter.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ufilter]'); if (!b) return;
        $$('#ad-user-filter button').forEach((x) => x.classList.toggle('on', x === b));
        loadUsers();
      });

      /* ---------- user drawer ---------- */
      const drawer = $('#ad-drawer');
      const closeDrawer = () => { if (drawer) drawer.hidden = true; openUid = null; drawerData = null; };
      const dClose = $('#ad-drawer-close');
      if (dClose) dClose.addEventListener('click', closeDrawer);
      if (drawer) drawer.addEventListener('click', (e) => { if (e.target === drawer) closeDrawer(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer && !drawer.hidden) closeDrawer(); });

      async function openUser(uid) {
        openUid = uid;
        say('');
        try {
          const d = await gate({ action: 'user', uid });
          drawerData = d;
          const u = d.user || {};
          const title = $('#ad-drawer-title'); if (title) title.textContent = (u.initial || '?') + '•  ·  ' + String(uid).slice(0, 12) + '…';
          const hint = $('#ad-del-hint'); if (hint) hint.textContent = 'DELETE ' + String(uid).slice(0, 8);
          const confirmIn = $('#ad-drawer-confirm'); if (confirmIn) confirmIn.value = '';
          renderDrawer();
          if (drawer) drawer.hidden = false;
        } catch (e) { if (e.forbidden) deny(); else toast(gateErr(e), 'err'); }
      }
      function renderDrawer() {
        const body = $('#ad-drawer-body'); if (!body || !drawerData) return;
        const d = drawerData; const u = d.user || {};
        const settings = d.settings;
        const counts = [
          ['Blocks', u.blocks], ['Subjects', u.subjects], ['Tasks open', u.tasks_open], ['Tasks done', u.tasks_done],
          ['Habits', u.habits], ['Habit logs', u.habit_logs], ['Study sessions', u.study_sessions], ['Study minutes', u.study_minutes],
          ['Attendance rows', u.attendance_rows], ['Expense rows', u.expense_rows],
        ];
        const consents = (d.consents || []).map((c) => `<li><b>${esc(c.consent_type)}</b> · v${esc(c.statement_version || c.document_version || '—')}${c.statement_hash ? ' · ' + esc(String(c.statement_hash).slice(0, 24)) : ''} · ${esc(fmtDT(c.created_at))}</li>`).join('');
        const guardians = (d.guardians || []).map((g) => `<li><b>${esc(g.guardian_name || '—')}</b> (${esc(g.relationship || '—')}) · <code>${esc(g.guardian_email_masked || '••••')}</code> · <span class="tag ${g.status === 'approved' ? 'sage' : g.status === 'pending' ? 'butter' : 'plain'}">${esc(g.status)}</span> · req ${esc(fmtDT(g.requested_at))}${g.approved_at ? ' · approved ' + esc(fmtDT(g.approved_at)) : ''}</li>`).join('');
        const events = (d.guardian_events || []).map((ev) => `<li>${esc(fmtDT(ev.created_at))} · ${esc(ev.event)}${ev.detail ? ' · ' + esc(ev.detail) : ''}</li>`).join('');
        const study = (d.study_daily || []).map((s) => `${esc(String(s.day).slice(5, 10))}: ${fmtNum(s.minutes)}m/${s.sessions}`).join(' · ');
        body.innerHTML = `
          <div class="ad-dbadges">
            <span class="tag ${u.age_band === 'adult' ? 'sage' : 'blush'}">${esc(u.age_band || 'unknown age')}</span>
            <span class="tag ${u.consent_status === 'guardian_verified' ? 'sage' : 'plain'}">${esc(u.consent_status || '—')}</span>
            ${u.suspended ? '<span class="tag blush">Suspended: ' + esc(u.suspended_reason || '') + '</span>' : ''}
            ${u.onboarding_completed_at ? '<span class="tag butter">Onboarded</span>' : '<span class="tag plain">No onboarding</span>'}
          </div>
          <p class="ad-fine">Joined ${esc(fmtDate(u.created_at))} · Updated ${esc(fmtDate(u.updated_at))}${u.consent_recorded_at ? ' · Consent ' + esc(fmtDT(u.consent_recorded_at)) : ''}</p>
          <div class="ad-dgrid">${counts.map(([k, v]) => `<div><b>${fmtNum(v)}</b><span>${esc(k)}</span></div>`).join('')}</div>
          <h4 class="ad-h4">Settings</h4>
          <p class="ad-fine">${settings ? ('week start: ' + (Number(settings.week_start) === 0 ? 'Sunday' : 'Monday') + ' · theme: ' + esc(settings.theme || '—') + ' · modules: ' + esc((settings.enabled_modules || []).join(', ') || '—')) : 'No settings row yet.'}</p>
          <h4 class="ad-h4">Consent history</h4>
          <ul class="ad-mini">${consents || '<li class="ad-fine">No consent rows.</li>'}</ul>
          <h4 class="ad-h4">Guardian requests (masked)</h4>
          <ul class="ad-mini">${guardians || '<li class="ad-fine">No guardian requests.</li>'}</ul>
          ${events ? `<h4 class="ad-h4">Guardian events</h4><ul class="ad-mini">${events}</ul>` : ''}
          <h4 class="ad-h4">Study minutes (last 14 days)</h4>
          <p class="ad-fine">${study || 'No study sessions yet.'}</p>`;
      }
      const drawerActs = $('#ad-drawer-acts');
      const runUserAct = async (action, btn) => {
        if (!openUid) return;
        const reason = ($('#ad-drawer-reason') && $('#ad-drawer-reason').value || '').trim();
        const destructive = action === 'user.delete' || action === 'user.revoke_guardians' || action === 'user.suspend';
        if ((destructive || action === 'user.sign_out_all' || action === 'user.send_reset') && reason.length < 3) { say('Reason likho (3+ characters) — audit log ke liye.', 'err'); return; }
        const labels = {
          'user.sign_out_all': 'Sab devices se sign out karna hai? User ko dobara login karna padega.',
          'user.send_reset': 'Password reset email bhejna hai?',
          'user.suspend': 'User ko suspend karna hai? Wo app use nahi kar payega jab tak unsuspend na ho.',
          'user.unsuspend': 'Suspend hatana hai?',
          'user.revoke_guardians': 'Guardian consent revoke karni hai? Under-18 account phir parent consent pending ho jayega.',
          'user.delete': 'Permanent: account aur saara data delete ho jayega. Ye wapas nahi aata.',
        };
        if (!window.confirm(labels[action] || 'Confirm?')) return;
        const body = { action, uid: openUid, reason };
        if (action === 'user.delete') body.confirm = ($('#ad-drawer-confirm') && $('#ad-drawer-confirm').value || '').trim();
        if (btn) btn.disabled = true;
        try {
          const d = await gate(body);
          say(action === 'user.delete' ? ('Deleted — ' + Object.values(d.deleted || {}).reduce((a, b) => a + (Number(b) || 0), 0) + ' rows removed; Firebase: ' + d.firebase) : (action === 'user.send_reset' ? 'Reset email bheja gaya: ' + d.sent_to : 'Ho gaya.'), 'ok');
          if (action === 'user.delete') { closeDrawer(); loadUsers(); }
          else { const fresh = await gate({ action: 'user', uid: openUid }); drawerData = fresh; renderDrawer(); }
        } catch (e) { say(gateErr(e), 'err'); }
        if (btn) { btn.disabled = role !== 'owner'; }
      };
      if (drawerActs) drawerActs.addEventListener('click', (e) => { const b = e.target.closest('[data-ad-act]'); if (b) runUserAct(b.getAttribute('data-ad-act'), b); });
      $$('.ad-danger [data-ad-act]').forEach((b) => b.addEventListener('click', () => runUserAct(b.getAttribute('data-ad-act'), b)));

      /* ---------- feedback ---------- */
      const loadFeedback = async () => {
        try {
          const d = await gate({ action: 'feedback' });
          feedbackCache = d.rows || [];
          renderFeedback();
        } catch (e) { if (e.forbidden) deny(); else toast(gateErr(e), 'err'); }
      };
      const renderFeedback = () => {
        const pend = feedbackCache.filter((r) => !r.approved).length;
        const appr = feedbackCache.length - pend;
        const setT = (id, v) => { const el = $(id); if (el) el.textContent = String(v); };
        setT('#ad-n-pending', pend); setT('#ad-n-approved', appr); setT('#ad-n-all', feedbackCache.length);
        setT('#ad-counts', feedbackCache.length ? feedbackCache.length + ' total' : '');
        const show = feedbackCache.filter((r) => feedbackFilter === 'all' ? true : (feedbackFilter === 'approved' ? r.approved : !r.approved));
        const list = $('#ad-list'); const empty = $('#ad-empty');
        if (empty) empty.hidden = show.length > 0;
        if (!list) return;
        list.innerHTML = show.map((r) => `<li class="ad-item ${r.approved ? 'ok' : ''}" data-id="${esc(r.id)}">
          <div class="ad-item-top">
            <b class="ad-nm">${esc(r.name || 'Anonymous')}</b>
            <span class="ad-role">${esc(r.role || '—')}</span>
            <span class="tag ${r.approved ? 'sage' : 'butter'}">${r.approved ? 'Approved' : 'Pending'}</span>
          </div>
          <p class="ad-text">${esc(r.text || '')}</p>
          <div class="ad-item-foot">
            <span class="ad-meta">${esc(fmtDT(r.created_at))} · ${Number(r.rating) || 0}/5</span>
            <span class="ad-acts">
              ${r.approved
                ? `<button type="button" class="btn sm ghost" data-ad-hide="${esc(r.id)}">Unpublish</button>`
                : `<button type="button" class="btn sm primary" data-ad-approve="${esc(r.id)}">Approve</button>`}
              <button type="button" class="btn sm ghost ad-del" data-ad-delete="${esc(r.id)}">Delete</button>
            </span>
          </div>
        </li>`).join('');
      };
      const fbFilter = $('#ad-filter');
      if (fbFilter) fbFilter.addEventListener('click', (e) => {
        const b = e.target.closest('[data-filter]'); if (!b) return;
        feedbackFilter = b.getAttribute('data-filter');
        $$('#ad-filter button').forEach((x) => x.classList.toggle('on', x === b));
        renderFeedback();
      });
      const fbList = $('#ad-list');
      if (fbList) fbList.addEventListener('click', async (e) => {
        const ap = e.target.closest('[data-ad-approve]'); const hd = e.target.closest('[data-ad-hide]'); const dl = e.target.closest('[data-ad-delete]');
        try {
          if (ap) { await gate({ action: 'feedback.set', id: Number(ap.getAttribute('data-ad-approve')), approved: true }); await loadFeedback(); toast('Approved — public site par dikhega.', 'ok'); }
          else if (hd) { await gate({ action: 'feedback.set', id: Number(hd.getAttribute('data-ad-hide')), approved: false }); await loadFeedback(); toast('Unpublished.', 'ok'); }
          else if (dl) {
            if (!window.confirm('Delete this feedback permanently?')) return;
            await gate({ action: 'feedback.delete', id: Number(dl.getAttribute('data-ad-delete')) });
            await loadFeedback(); toast('Feedback deleted.', 'ok');
          }
        } catch (err) { toast(gateErr(err), 'err'); }
      });

      /* ---------- beta ---------- */
      const loadBeta = async () => {
        try {
          const d = await gate({ action: 'beta' });
          betaCache = d.rows || [];
          renderBeta();
        } catch (e) { if (e.forbidden) deny(); else toast(gateErr(e), 'err'); }
      };
      const renderBeta = () => {
        const cnt = $('#ad-beta-count'); if (cnt) cnt.textContent = betaCache.length + ' total';
        const show = betaCache.filter((r) => betaFilter === 'all' || r.kind === betaFilter);
        const list = $('#ad-beta-list'); const empty = $('#ad-beta-empty');
        if (empty) empty.hidden = show.length > 0;
        if (!list) return;
        const kindTag = (k) => k === 'problem' ? 'blush' : k === 'idea' ? 'sky' : k === 'waitlist' ? 'lavender' : 'sage';
        list.innerHTML = show.map((r) => `<li class="ad-item ${r.status !== 'new' ? 'ok' : ''}" data-id="${esc(r.id)}">
          <div class="ad-item-top">
            <span class="tag ${kindTag(r.kind)}">${esc(r.kind || 'review')}</span>
            <span class="tag ${r.status === 'new' ? 'butter' : 'plain'}">${esc(r.status || 'new')}</span>
            <span class="ad-role">${esc(r.page || '')} · ${esc(fmtDT(r.created_at))}</span>
          </div>
          <p class="ad-text">${esc(r.message || '')}</p>
          <div class="ad-item-foot">
            <span class="ad-meta">${r.email ? 'Reply: ' + esc(r.email) : 'No email given'}</span>
            <span class="ad-acts">
              <select class="ad-sel" data-beta-status="${esc(r.id)}" aria-label="Status">
                ${['new','seen','done'].map((s) => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </span>
          </div>
        </li>`).join('');
      };
      const betaFilterEl = $('#ad-beta-filter');
      if (betaFilterEl) betaFilterEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-bfilter]'); if (!b) return;
        betaFilter = b.getAttribute('data-bfilter');
        $$('#ad-beta-filter button').forEach((x) => x.classList.toggle('on', x === b));
        renderBeta();
      });
      const betaList = $('#ad-beta-list');
      if (betaList) betaList.addEventListener('change', async (e) => {
        const sel = e.target.closest('[data-beta-status]'); if (!sel) return;
        try { await gate({ action: 'beta.set', id: Number(sel.getAttribute('data-beta-status')), status: sel.value }); toast('Status updated.', 'ok'); }
        catch (err) { toast(gateErr(err), 'err'); }
      });

      /* ---------- funnel ---------- */
      const loadFunnel = async () => {
        try {
          const d = await gate({ action: 'funnel' });
          renderFunnelTotals($('#ad-funnel-totals'), d.totals || []);
          const rows = d.rows || [];
          const tb = $('#ad-funnel-table');
          if (tb) tb.innerHTML = rows.map((r) => `<tr><td>${esc(String(r.day).slice(0, 10))}</td><td>${esc(r.event)}</td><td style="text-align:right">${fmtNum(r.n)}</td></tr>`).join('');
          const empty = $('#ad-funnel-empty'); if (empty) empty.hidden = rows.length > 0 || (d.totals || []).length > 0;
        } catch (e) { if (e.forbidden) deny(); else toast(gateErr(e), 'err'); }
      };

      /* ---------- errors ---------- */
      const loadErrors = async () => {
        try {
          const d = await gate({ action: 'errors' });
          const rows = d.rows || [];
          const cnt = $('#ad-err-count'); if (cnt) cnt.textContent = rows.length + ' total';
          const list = $('#ad-err-list'); const empty = $('#ad-err-empty');
          if (empty) empty.hidden = rows.length > 0;
          if (list) list.innerHTML = rows.map((r) => `<li class="ad-item ${r.status !== 'new' ? 'ok' : ''}" data-id="${esc(r.id)}">
            <div class="ad-item-top"><span class="tag ${r.status === 'new' ? 'blush' : 'plain'}">${esc(r.status || 'new')}</span><span class="ad-role">${esc(r.page || '')} · ${esc(fmtDT(r.created_at))}</span></div>
            <p class="ad-text"><code>${esc(String(r.message || '').slice(0, 300))}</code></p>
            <div class="ad-item-foot">
              <span class="ad-meta">${esc(r.source || '')}${r.line ? ':' + esc(r.line) : ''}</span>
              <span class="ad-acts">
                <select class="ad-sel" data-err-status="${esc(r.id)}" aria-label="Error status">
                  ${['new','seen','ignored'].map((s) => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
              </span>
            </div>
          </li>`).join('');
        } catch (e) { if (e.forbidden) deny(); else toast(gateErr(e), 'err'); }
      };
      const errList = $('#ad-err-list');
      if (errList) errList.addEventListener('change', async (e) => {
        const sel = e.target.closest('[data-err-status]'); if (!sel) return;
        try { await gate({ action: 'errors.set', id: Number(sel.getAttribute('data-err-status')), status: sel.value }); toast('Status updated.', 'ok'); }
        catch (err) { toast(gateErr(err), 'err'); }
      });

      /* ---------- guardians ---------- */
      const loadGuardians = async () => {
        try {
          const d = await gate({ action: 'guardians' });
          const rows = d.rows || [];
          const cnt = $('#ad-g-count'); if (cnt) cnt.textContent = rows.length + ' total';
          const list = $('#ad-g-list'); const empty = $('#ad-g-empty');
          if (empty) empty.hidden = rows.length > 0;
          if (list) list.innerHTML = rows.map((g) => `<li class="ad-item ${g.status === 'approved' ? 'ok' : ''}">
            <div class="ad-item-top">
              <b class="ad-nm">${esc(g.guardian_name || '—')}</b>
              <span class="ad-role">${esc(g.relationship || '—')} · <code>${esc(g.guardian_email_masked || '••••')}</code></span>
              <span class="tag ${g.status === 'approved' ? 'sage' : g.status === 'pending' ? 'butter' : 'plain'}">${esc(g.status || '—')}</span>
            </div>
            <div class="ad-item-foot">
              <span class="ad-meta">child ${esc(String(g.child_uid).slice(0, 10))}… · req ${esc(fmtDT(g.requested_at))}${g.approved_at ? ' · approved ' + esc(fmtDT(g.approved_at)) : ''} · attempts ${Number(g.attempts) || 0}</span>
              <span class="ad-acts"><button type="button" class="btn sm" data-g-open="${esc(g.child_uid)}">Open user</button></span>
            </div>
          </li>`).join('');
        } catch (e) { if (e.forbidden) deny(); else toast(gateErr(e), 'err'); }
      };
      const gList = $('#ad-g-list');
      if (gList) gList.addEventListener('click', (e) => { const b = e.target.closest('[data-g-open]'); if (b) { showTab('users'); openUser(b.getAttribute('data-g-open')); } });

      /* ---------- config ---------- */
      let configCache = {};
      const loadConfig = async () => {
        try {
          const d = await gate({ action: 'config' });
          configCache = {};
          (d.rows || []).forEach((r) => { configCache[r.key] = r.value || {}; });
          const ann = configCache.announcement || {};
          const mnt = configCache.maintenance || {};
          const flags = configCache.feature_flags || {};
          const aOn = $('#ad-cfg-ann-on'); if (aOn) aOn.checked = !!ann.on;
          const aTx = $('#ad-cfg-ann-text'); if (aTx) aTx.value = ann.text || '';
          const aTo = $('#ad-cfg-ann-tone'); if (aTo) aTo.value = ann.tone || 'butter';
          const mOn = $('#ad-cfg-maint-on'); if (mOn) mOn.checked = !!mnt.on;
          const mMs = $('#ad-cfg-maint-msg'); if (mMs) mMs.value = mnt.message || '';
          const fl = $('#ad-cfg-flags');
          if (fl) fl.innerHTML = ['ai', 'payments', 'social_login'].map((k) => `<label class="chip-pick ${flags[k] ? 'on' : ''}"><input type="checkbox" data-flag="${k}" ${flags[k] ? 'checked' : ''} style="margin-right:6px">${esc(k.replace('_', ' '))}</label>`).join('');
          applyRole();
        } catch (e) { if (e.forbidden) deny(); else toast(gateErr(e), 'err'); }
      };
      const saveCfg = async (key, value) => {
        try { await gate({ action: 'config.set', key, value }); toast('Saved — public banner turant update ho jayega.', 'ok'); await loadConfig(); }
        catch (e) { toast(gateErr(e), 'err'); }
      };
      const annSave = $('#ad-cfg-ann-save');
      if (annSave) annSave.addEventListener('click', () => saveCfg('announcement', { on: !!($('#ad-cfg-ann-on') || {}).checked, text: ($('#ad-cfg-ann-text') || {}).value || '', tone: ($('#ad-cfg-ann-tone') || {}).value || 'butter' }));
      const mntSave = $('#ad-cfg-maint-save');
      if (mntSave) mntSave.addEventListener('click', () => saveCfg('maintenance', { on: !!($('#ad-cfg-maint-on') || {}).checked, message: ($('#ad-cfg-maint-msg') || {}).value || '' }));
      const flagsSave = $('#ad-cfg-flags-save');
      if (flagsSave) flagsSave.addEventListener('click', () => {
        const v = {};
        $$('#ad-cfg-flags input[data-flag]').forEach((c) => { v[c.getAttribute('data-flag')] = c.checked; });
        saveCfg('feature_flags', v);
      });

      /* ---------- audit ---------- */
      const actionLabel = (a) => String(a || '—');
      const renderAudit = (list, empty, rows) => {
        if (empty) empty.hidden = rows.length > 0;
        if (!list) return;
        list.innerHTML = rows.map((r) => `<li class="ad-item">
          <div class="ad-item-top">
            <b class="ad-nm">${esc(r.admin_label || 'admin')}</b>
            <span class="tag plain">${esc(actionLabel(r.action))}</span>
            <span class="ad-role">${esc(r.target || '')}</span>
          </div>
          ${r.detail ? `<p class="ad-text"><code>${esc(JSON.stringify(r.detail).slice(0, 300))}</code></p>` : ''}
          <div class="ad-item-foot"><span class="ad-meta">${esc(fmtDT(r.created_at))}</span></div>
        </li>`).join('');
      };
      /* ---------- Security tab (Step 18): passkeys, sessions, IP allowlist ---------- */
      const loadSecurity = async () => {
        const pmsg = (t, tone) => { const el = $('#ad-pk-msg'); if (!el) return; el.hidden = !t; el.textContent = t || ''; el.className = 'auth2-note ' + (tone || ''); };
        const smsg = (t, tone) => { const el = $('#ad-sess-msg'); if (!el) return; el.hidden = !t; el.textContent = t || ''; el.className = 'auth2-note ' + (tone || ''); };
        const imsg = (t, tone) => { const el = $('#ad-ip-msg'); if (!el) return; el.hidden = !t; el.textContent = t || ''; el.className = 'auth2-note ' + (tone || ''); };
        const dstr = (v) => v ? new Date(v).toLocaleString() : '—';

        /* --- passkeys --- */
        const renderPasskeys = async () => {
          try {
            const d = await gate({ action: 'passkey.list' });
            const rows = d.passkeys || [];
            const host = $('#ad-pk-list'); const cnt = $('#ad-pk-count');
            if (cnt) cnt.textContent = rows.length + ' registered';
            if (!host) return;
            if (!rows.length) { host.innerHTML = '<p class="ad-fine">Abhi koi passkey nahi hai — upar se add karo.</p>'; return; }
            host.innerHTML = rows.map((r) => '<div class="ad-row" style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:6px 0;border-top:1px solid var(--line)">' +
              '<div><b>' + esc(r.label || 'Passkey') + '</b><div class="ad-fine">added ' + esc(dstr(r.created_at)) + ' · last used ' + esc(r.last_used_at ? dstr(r.last_used_at) : 'never') + (r.backed_up ? ' · synced' : '') + '</div></div>' +
              '<button class="btn" type="button" data-pk-del="' + esc(r.id) + '">Remove</button></div>').join('');
            host.querySelectorAll('[data-pk-del]').forEach((b) => b.addEventListener('click', async () => {
              if (!window.confirm('Ye passkey remove karna hai?')) return;
              try { await gate({ action: 'passkey.remove', id: b.getAttribute('data-pk-del') }); pmsg('Passkey remove ho gaya.', 'ok'); await renderPasskeys(); }
              catch (e) { pmsg(gateErr(e), 'err'); }
            }));
          } catch (e) { pmsg(gateErr(e), 'err'); }
        };

        const addBtn = $('#ad-pk-add');
        if (addBtn && !addBtn.dataset.bound) {
          addBtn.dataset.bound = '1';
          addBtn.addEventListener('click', async () => {
            if (!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create)) { pmsg('Is browser/device me passkey support nahi hai.', 'err'); return; }
            const label = (($('#ad-pk-label') || {}).value || 'Passkey').trim() || 'Passkey';
            addBtn.disabled = true;
            try {
              const extra = {};
              /* TOTP enrolled hai to server fresh 6-digit code maangta hai */
              const st = await gate({ action: 'mfa.status' }).catch(() => null);
              if (st && st.enrolled) {
                const code = (window.prompt('Naya passkey add karne ke liye authenticator ka 6-digit code daalo:') || '').trim();
                if (!code) { addBtn.disabled = false; return; }
                extra.code = code;
              }
              const o = await gate(Object.assign({ action: 'passkey.register.begin' }, extra));
              const pkCred = await navigator.credentials.create({
                publicKey: {
                  challenge: b64uToBytes(o.challenge), rp: { id: o.rpId, name: o.rpName || 'Zefox Admin' },
                  user: { id: b64uToBytes(o.user.id), name: o.user.name, displayName: o.user.displayName },
                  pubKeyCredParams: o.pubKeyCredParams, timeout: o.timeout || 60000, attestation: o.attestation || 'none',
                  authenticatorSelection: { residentKey: 'preferred', userVerification: o.userVerification || 'preferred' },
                  excludeCredentials: (o.excludeCredentials || []).map((c) => ({ type: 'public-key', id: b64uToBytes(c.id) })),
                },
              });
              if (!pkCred) { pmsg('Passkey create nahi hua.', 'err'); addBtn.disabled = false; return; }
              const resp = pkCred.response;
              await gate({ action: 'passkey.register.finish', id: pkCred.id, clientDataJSON: bytesToB64u(resp.clientDataJSON), attestationObject: bytesToB64u(resp.attestationObject), transports: resp.getTransports ? resp.getTransports().join(',') : '', label });
              pmsg('Passkey add ho gaya — ab login page se bhi isse login kar sakte ho.', 'ok');
              if ($('#ad-pk-label')) $('#ad-pk-label').value = '';
              await renderPasskeys();
            } catch (e) { pmsg(gateErr(e), 'err'); }
            addBtn.disabled = false;
          });
        }

        /* --- sessions --- */
        const renderSessions = async () => {
          try {
            const d = await gate({ action: 'session.list' });
            const rows = (d.rows || []).filter((r) => !r.revoked_at && new Date(r.expires_at).getTime() > Date.now());
            const host = $('#ad-sess-list'); const cnt = $('#ad-sess-count');
            if (cnt) cnt.textContent = rows.length + ' active';
            if (!host) return;
            if (!rows.length) { host.innerHTML = '<p class="ad-fine">Koi active session nahi.</p>'; return; }
            host.innerHTML = rows.map((r) => '<div class="ad-row" style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:6px 0;border-top:1px solid var(--line)">' +
              '<div><b>' + esc(r.method === 'passkey' ? 'Passkey login' : 'Password + authenticator') + '</b>' + (d.current === r.id ? ' <span class="app-count">this device</span>' : '') +
              '<div class="ad-fine">' + esc(r.ip_prefix || 'ip ?') + ' · ' + esc(String(r.user_agent || '').slice(0, 46)) + ' · started ' + esc(dstr(r.created_at)) + ' · expires ' + esc(dstr(r.expires_at)) + '</div></div>' +
              '<button class="btn" type="button" data-sess-del="' + esc(r.id) + '">Revoke</button></div>').join('');
            host.querySelectorAll('[data-sess-del]').forEach((b) => b.addEventListener('click', async () => {
              try { await gate({ action: 'session.revoke', id: b.getAttribute('data-sess-del') }); smsg('Session revoke ho gaya.', 'ok'); await renderSessions(); }
              catch (e) { smsg(gateErr(e), 'err'); }
            }));
          } catch (e) { smsg(gateErr(e), 'err'); }
        };
        const othersBtn = $('#ad-sess-others');
        if (othersBtn && !othersBtn.dataset.bound) {
          othersBtn.dataset.bound = '1';
          othersBtn.addEventListener('click', async () => {
            try { const d = await gate({ action: 'session.revoke_others' }); smsg((d.revoked || 0) + ' session(s) revoke ho gaye.', 'ok'); await renderSessions(); }
            catch (e) { smsg(gateErr(e), 'err'); }
          });
        }

        /* --- IP allowlist --- */
        const renderIps = async () => {
          try {
            const list = await gate({ action: 'ip.list' });
            const who = { ip: list.ip || '', prefix: list.prefix || '', hits: list.hits || [] };
            const cur = $('#ad-ip-cur'); if (cur) cur.textContent = who.ip || '(unknown)';
            const hint = $('#ad-ip-hint'); if (hint) hint.textContent = who.ip ? ('(/24: ' + (who.prefix || '?') + ')') : '';
            const stateEl = $('#ad-ip-state');
            if (stateEl) stateEl.textContent = list.on ? 'ON — sirf listed IP' : 'OFF — koi bhi IP';
            const host = $('#ad-ip-list'); if (!host) return;
            const rows = (list.rows || []);
            const envRows = (list.env || []);
            let html = '';
            if (envRows.length) html += '<p class="ad-fine">Env (ADMIN_IP_ALLOW): ' + envRows.map(esc).join(', ') + '</p>';
            if (!rows.length && !envRows.length) { host.innerHTML = html + '<p class="ad-fine">List khaali hai — IP restriction abhi off hai.</p>'; return; }
            html += rows.map((r) => '<div class="ad-row" style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:6px 0;border-top:1px solid var(--line)">' +
              '<div><b>' + esc(r.cidr) + '</b>' + (r.label ? ' <span class="ad-fine">· ' + esc(r.label) + '</span>' : '') + (who.hits && who.hits.indexOf(r.cidr) >= 0 ? ' <span class="app-count">you</span>' : '') + '</div>' +
              '<button class="btn" type="button" data-ip-del="' + esc(String(r.id)) + '">Remove</button></div>').join('');
            host.innerHTML = html;
            host.querySelectorAll('[data-ip-del]').forEach((b) => b.addEventListener('click', async () => {
              try { await gate({ action: 'ip.remove', id: Number(b.getAttribute('data-ip-del')) }); imsg('Range remove ho gaya.', 'ok'); await renderIps(); }
              catch (e) {
                const m = String((e && e.message) || '');
                if (m === 'would-lockout' && window.confirm('Is range ko hataane se aapka current IP kisi bache hue range me nahi rahega — aap lock ho jaoge. Phir bhi hataana hai?')) {
                  try { await gate({ action: 'ip.remove', id: Number(b.getAttribute('data-ip-del')), force: true }); imsg('Range remove ho gaya (force).', 'ok'); await renderIps(); } catch (e2) { imsg(gateErr(e2), 'err'); }
                } else imsg(gateErr(e), 'err');
              }
            }));
          } catch (e) { imsg(gateErr(e), 'err'); }
        };
        const ipAdd = async (cidr, label) => {
          try { await gate({ action: 'ip.add', cidr, label }); imsg('Range add ho gaya.', 'ok'); await renderIps(); }
          catch (e) {
            const m = String((e && e.message) || '');
            if (m === 'would-lockout' && window.confirm('Ye range aapke current IP ko include nahi karti — add karte hi aap lock ho jaoge. Phir bhi add karna hai?')) {
              try { await gate({ action: 'ip.add', cidr, label, force: true }); imsg('Range add ho gaya (force).', 'ok'); await renderIps(); } catch (e2) { imsg(gateErr(e2), 'err'); }
            } else imsg(gateErr(e), 'err');
          }
        };
        const ipAddBtn = $('#ad-ip-add');
        if (ipAddBtn && !ipAddBtn.dataset.bound) {
          ipAddBtn.dataset.bound = '1';
          ipAddBtn.addEventListener('click', async () => {
            const cidr = (($('#ad-ip-cidr') || {}).value || '').trim();
            const label = (($('#ad-ip-label') || {}).value || '').trim();
            if (!cidr) { imsg('CIDR ya IP daalo.', 'err'); return; }
            await ipAdd(cidr, label);
            if ($('#ad-ip-cidr')) $('#ad-ip-cidr').value = '';
          });
        }
        const ipMine = $('#ad-ip-mine');
        if (ipMine && !ipMine.dataset.bound) {
          ipMine.dataset.bound = '1';
          ipMine.addEventListener('click', async () => {
            try {
              const res = await fetch(CFG.url + '/functions/v1/admin-api', { method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'ip.whoami' }) });
              const who = await res.json().catch(() => ({}));
              if (!who || !who.ip) { imsg('Aapka IP detect nahi hua.', 'err'); return; }
              const cidr = who.ip.indexOf(':') >= 0 ? (who.prefix || who.ip) : (who.ip + '/32');
              await ipAdd(cidr, 'My IP');
            } catch (e) { imsg(gateErr(e), 'err'); }
          });
        }

        await renderPasskeys(); await renderSessions(); await renderIps();
      };

      const loadAudit = async () => {
        try {
          const d = await gate({ action: 'audit' });
          renderAudit($('#ad-audit-list'), $('#ad-audit-empty'), d.rows || []);
        } catch (e) { if (e.forbidden) deny(); else toast(gateErr(e), 'err'); }
      };


      return showTab;
    }

    /* ---------- deny (neutral: does not confirm what this page is) ---------- */
    const deny = () => fail('Page not available', 'This page is not open to this account.');

    /* ---------- 2-step verification gate (Step 17) ----------
       Runs before the panel markup is fetched. Handles: first-time authenticator setup (QR/secret),
       code verify (TOTP 6-digit or 8 backup codes), and the 8-hour session token. */
    const clearMfa = () => { mfaToken = ''; try { sessionStorage.removeItem(SESSION_KEY); sessionStorage.removeItem('zefox_admin_mfa_v1'); } catch (e) {} };
    const setMfa = (t, uid) => {
      mfaToken = t;
      if (uid) { sessionUid = uid; try { sessionStorage.setItem(UID_KEY, uid); } catch (e) {} }
      try { sessionStorage.setItem(SESSION_KEY, t); } catch (e) {}
    };

    const b64uToBytes = (x) => {
      const pad = String(x || '').replace(/-/g, '+').replace(/_/g, '/');
      return Uint8Array.from(atob(pad + '='.repeat((4 - (pad.length % 4)) % 4)), (c) => c.charCodeAt(0));
    };
    const bytesToB64u = (buf) => btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(buf)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const passkeyLogin = async (msg) => {
      if (!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.get)) {
        msg('Is browser/device me passkey support nahi hai — password + authenticator use karo.', 'err'); return false;
      }
      try {
        const begin = await gate({ action: 'passkey.begin' });
        if (!begin.ok) { msg('Passkey shuru nahi hua: ' + (begin.error || 'error'), 'err'); return false; }
        const b = begin;
        const allow = (b.allowCredentials || []).map((c) => ({ type: 'public-key', id: b64uToBytes(c.id), transports: c.transports }));
        const cred = await navigator.credentials.get({ publicKey: { challenge: b64uToBytes(b.challenge), rpId: b.rpId, timeout: b.timeout || 60000, userVerification: b.userVerification || 'preferred', allowCredentials: allow.length ? allow : undefined } });
        if (!cred) { msg('Passkey nahi mila.', 'err'); return false; }
        const r = cred.response;
        const payload = { id: cred.id, clientDataJSON: bytesToB64u(r.clientDataJSON), authenticatorData: bytesToB64u(r.authenticatorData), signature: bytesToB64u(r.signature), userHandle: r.userHandle ? bytesToB64u(r.userHandle) : undefined };
        /* TOTP bhi enrolled hai to 6-digit code bhi chahiye (server "totp-required") */
        let fin = await rawCall('passkey.finish', payload);
        if (!fin.ok && (fin.data || {}).error === 'totp-required') {
          const code = (window.prompt('Is account par authenticator (TOTP) bhi on hai — 6-digit code daalo:') || '').trim();
          if (!code) { msg('TOTP code ke bina passkey login poora nahi hoga.', 'err'); return false; }
          fin = await rawCall('passkey.finish', Object.assign({ code }, payload));
        }
        if (!fin.ok) { msg('Passkey verify nahi hua: ' + (((fin.data || {}).error) || fin.status), 'err'); return false; }
        setMfa(fin.data.token, fin.data.uid || '');
        return true;
      } catch (e) { msg('Passkey cancel ho gaya ya fail hua — dobara try karo.', 'err'); return false; }
    };

    async function mfaGate(user) {
      return new Promise((resolve) => {
        const done = (ok) => resolve(ok);
        /* a live 8h 2FA session token: try straight through; if it expired the first gate() call
           returns mfa-required, clears it and reloads into the code prompt. */
        if (mfaToken) { done(true); return; }
        const call = async (action, extra) => {
          const token = user ? await user.getIdToken() : '';
          const head = { apikey: CFG.key, 'Content-Type': 'application/json' };
          if (token) head.Authorization = 'Bearer ' + token;
          const res = await fetch(CFG.url + '/functions/v1/admin-api', {
            method: 'POST',
            headers: head,
            body: JSON.stringify(Object.assign({ action }, extra || {})),
          });
          let data = {}; try { data = await res.json(); } catch (e) {}
          return { ok: res.ok && !data.error, status: res.status, data };
        };
        const render = (html) => {
          shell.innerHTML = '<section class="lite-card" id="ad-mfa-card" style="max-width:460px"><h3>Two-step verification</h3>' + html + '</section>';
          shell.hidden = false;
        };
        const msg = (text, tone) => {
          const el = shell.querySelector('#mfa-msg'); if (!el) return;
          el.hidden = !text; el.textContent = text || ''; el.className = 'auth2-note ' + (tone || '');
        };
        const finishWithToken = (t, uid) => { setMfa(t, uid || (user && user.uid) || ''); shell.innerHTML = ''; done(true); };

        const verifyView = (locked) => {
          render('<p class="ac-lead">Verify karke panel kholo — <b>passkey</b> (fingerprint / face / screen lock), ya authenticator ka <b>6-digit code</b> / backup code.</p>' +
            '<button class="auth2-submit" id="mfa-passkey" type="button">Verify with a passkey</button>' +
            '<div class="auth2-or" style="margin:12px 0 4px"><span>or authenticator code</span></div>' +
            '<label class="tt-lab">Code<input class="auth2-input" id="mfa-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="12" placeholder="123456"></label>' +
            '<p class="auth2-note" id="mfa-msg" role="status" hidden></p>' +
            '<div class="onb-actions"><button class="auth2-submit" id="mfa-go" type="button">Verify &amp; open panel</button>' +
            '<button class="btn" id="mfa-cancel" type="button">Log out</button></div>');
          const go = shell.querySelector('#mfa-go');
          const inp = shell.querySelector('#mfa-code');
          const pk = shell.querySelector('#mfa-passkey');
          const hasPk = !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.get);
          if (!hasPk) pk.hidden = true;
          if (inp) { inp.focus(); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } }); }
          shell.querySelector('#mfa-cancel').addEventListener('click', async () => { try { await auth.signOut(); } catch (e) {} window.location.replace('login.html'); });
          go.addEventListener('click', async () => {
            const code = (inp.value || '').trim();
            if (code.length < 6) {
              /* khaali code + passkey available -> passkey try karo (verifyView me Enter = passkey) */
              if (!code && hasPk) { await pk.click(); return; }
              msg('6-digit code ya backup code daalo.', 'err'); return;
            }
            go.disabled = true;
            const r = await call('mfa.verify', { code });
            go.disabled = false;
            if (!r.ok) {
              const er = (r.data || {}).error;
              msg(er === 'mfa-locked' ? 'Bahut galat codes — 15 min baad try karo.'
                : er === 'mfa-invalid' ? 'Code galat ya already use ho chuka hai — authenticator ka naya (agla) code daalo.'
                : er === 'not-enrolled' ? 'Is account par authenticator setup nahi hai — passkey se verify karo, ya pehle authenticator set karo.'
                : ('Verify nahi hua: ' + (er || r.status)), 'err');
              inp.select(); return;
            }
            finishWithToken(r.data.token, r.data.uid);
          });
          pk.addEventListener('click', async () => {
            pk.disabled = true;
            const ok = await passkeyLogin(msg);
            pk.disabled = false;
            if (ok) { shell.innerHTML = ''; done(true); }
          });
          /* hide the passkey button when the account has no passkeys registered (TOTP-only admin) */
          gate({ action: 'passkey.list' }).then((d) => { if (!d || !(d.passkeys || []).length) pk.hidden = true; }).catch(() => { pk.hidden = true; });
        };

        const setupView = async () => {
          const r = await call('mfa.setup', {});
          if (!r.ok) { msg('Setup shuru nahi hua: ' + ((r.data || {}).error || r.status), 'err'); return; }
          const secret = r.data.secret;
          const uri = r.data.uri;
          render('<p class="ac-lead">Pehli baar: apne authenticator app (Google Authenticator / Authy / 1Password) me ye account add karo, phir 6-digit code daalo.</p>' +
            '<div class="ad-fine">Setup key: <code id="mfa-secret" style="font-size:1.05rem;letter-spacing:.12em">' + esc(secret) + '</code></div>' +
            '<p class="ad-fine" style="margin-top:6px">App me manual entry: account <b>Zefox Admin</b>, key upar wali, type Time-based.</p>' +
            '<p class="ad-fine" style="margin-top:4px"><a href="' + esc(uri) + '">Open in authenticator app</a> (phone par kaam karta hai)</p>' +
            '<label class="tt-lab" style="margin-top:10px">6-digit code<input class="auth2-input" id="mfa-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456"></label>' +
            '<p class="auth2-note" id="mfa-msg" role="status" hidden></p>' +
            '<div class="onb-actions"><button class="auth2-submit" id="mfa-go" type="button">Enable 2FA &amp; open panel</button>' +
            '<button class="btn" id="mfa-cancel" type="button">Log out</button></div>');
          const go = shell.querySelector('#mfa-go');
          const inp = shell.querySelector('#mfa-code');
          inp.focus();
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
          shell.querySelector('#mfa-cancel').addEventListener('click', async () => { try { await auth.signOut(); } catch (e) {} window.location.replace('login.html'); });
          go.addEventListener('click', async () => {
            go.disabled = true;
            const r2 = await call('mfa.enable', { code: (inp.value || '').trim() });
            go.disabled = false;
            if (!r2.ok) { msg((r2.data || {}).error === 'mfa-invalid' ? 'Code galat hai — app ka current code daalo.' : ('Nahi hua: ' + ((r2.data || {}).error || r2.status)), 'err'); return; }
            const codes = r2.data.backup_codes || [];
            render('<p class="ac-lead"><b>2FA on ho gaya.</b> Ye 8 backup codes abhi save kar lo — phone kho jaye to inhi se login hoga (har code ek baar).</p>' +
              '<pre style="white-space:pre-wrap;font-size:.9rem;background:var(--paper-deep);padding:10px;border-radius:10px">' + esc(codes.join('\n')) + '</pre>' +
              '<div class="onb-actions"><button class="auth2-submit" id="mfa-continue" type="button">I saved them — open panel</button></div>');
            shell.querySelector('#mfa-continue').addEventListener('click', () => finishWithToken(r2.data.token, (user && user.uid) || sessionUid || ''));
          });
        };

        /* Step 18: first-time setup state — passkey (recommended, phishing-proof) or authenticator TOTP.
           Once either exists, mfa.status reports hasSecondFactor and the normal gate applies. */
        const chooseView = async () => {
          render('<p class="ac-lead">Pehli baar login: apna security factor set karo.</p>' +
            '<p class="ad-fine"><b>Passkey</b> (phone/computer ka fingerprint, face ya screen lock ya hardware key) — sabse strong aur phishing-proof; password ki bhi zaroorat khatam.</p>' +
            '<p class="ad-fine" style="margin-top:4px">Ya <b>authenticator app</b> (6-digit rotating code) — purana TOTP tareeka.</p>' +
            '<label class="tt-lab" style="margin-top:8px">Passkey ka naam (optional)<input class="auth2-input" id="pk-label" type="text" maxlength="60" placeholder="e.g. My phone"></label>' +
            '<p class="auth2-note" id="mfa-msg" role="status" hidden></p>' +
            '<div class="onb-actions" style="flex-wrap:wrap"><button class="auth2-submit" id="pk-add" type="button" style="flex:1 1 100%">Add a passkey</button>' +
            '<button class="btn" id="use-totp" type="button">Use authenticator app instead</button>' +
            '<button class="btn" id="mfa-cancel" type="button">Log out</button></div>');
          const c = shell.querySelector('#mfa-cancel'); if (c) c.addEventListener('click', async () => { try { await auth.signOut(); } catch (e) {} window.location.replace('login.html'); });
          const pkBtn = shell.querySelector('#pk-add');
          pkBtn.addEventListener('click', async () => {
            if (!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create)) { msg('Is browser/device me passkey support nahi hai — authenticator app use karo.', 'err'); return; }
            const label = (shell.querySelector('#pk-label').value || 'Passkey').trim() || 'Passkey';
            pkBtn.disabled = true;
            try {
              const begin = await rawCall('passkey.register.begin', {});
              if (!begin.ok) { msg('Passkey setup shuru nahi hua: ' + ((begin.data || {}).error || begin.status), 'err'); pkBtn.disabled = false; return; }
              const o = begin.data;
              const pkCred = await navigator.credentials.create({
                publicKey: {
                  challenge: b64uToBytes(o.challenge),
                  rp: { id: o.rpId, name: o.rpName || 'Zefox Admin' },
                  user: { id: b64uToBytes(o.user.id), name: o.user.name, displayName: o.user.displayName },
                  pubKeyCredParams: o.pubKeyCredParams,
                  timeout: o.timeout || 60000,
                  attestation: o.attestation || 'none',
                  authenticatorSelection: { residentKey: 'preferred', userVerification: o.userVerification || 'preferred' },
                  excludeCredentials: (o.excludeCredentials || []).map((c) => ({ type: 'public-key', id: b64uToBytes(c.id) })),
                },
              });
              if (!pkCred) { msg('Passkey create nahi hua — dobara try karo.', 'err'); pkBtn.disabled = false; return; }
              const resp = pkCred.response;
              const finish = await rawCall('passkey.register.finish', {
                id: pkCred.id,
                clientDataJSON: bytesToB64u(resp.clientDataJSON),
                attestationObject: bytesToB64u(resp.attestationObject),
                transports: resp.getTransports ? resp.getTransports().join(',') : '',
                label,
              });
              if (!finish.ok) { msg('Passkey save nahi hua: ' + ((finish.data || {}).error || finish.status), 'err'); pkBtn.disabled = false; return; }
              /* First factor is now on; drop into the normal verify view (passkey or authenticator). */
              render('<p class="ac-lead"><b>Passkey add ho gaya.</b> Ab isi passkey se verify karke panel kholo.</p>' +
                '<p class="ad-fine">Agli baar login page par "Log in with a passkey" button ya email + passkey dono chalenge.</p>' +
                '<div class="onb-actions"><button class="auth2-submit" id="mfa-continue" type="button">Continue to verification</button></div>');
              shell.querySelector('#mfa-continue').addEventListener('click', () => { verifyView(false); });
            } catch (e) {
              pkBtn.disabled = false;
              msg('Passkey setup cancel ho gaya ya fail hua — dobara try karo.', 'err');
            }
          });
          shell.querySelector('#use-totp').addEventListener('click', async () => { await setupView(); });
        };

        (async () => {
          const st = await call('mfa.status', {});
          if (!st.ok) {
            const err = (st.data || {}).error || '';
            /* Only an account that is already bound to the admin email can reach these two errors
               (not-an-admin / email-mismatch stay neutral, same as the rest of the page). */
            if (err === 'email-not-verified') {
              render('<p class="ac-lead">Is account ka email abhi verify nahi hua hai.</p>' +
                '<p class="ad-fine">Inbox me aaya verification link kholo (ya dobara bhejo), phir ye page refresh karo.</p>' +
                '<div class="onb-actions"><a class="auth2-submit" href="verify.html" style="text-align:center;text-decoration:none">Open email verification</a>' +
                '<button class="btn" id="mfa-cancel" type="button">Log out</button></div>');
              const c = shell.querySelector('#mfa-cancel'); if (c) c.addEventListener('click', async () => { try { await auth.signOut(); } catch (e) {} window.location.replace('login.html'); });
              return;
            }
            if (err === 'email-binding-required') {
              render('<p class="ac-lead">Admin row me email binding missing hai.</p><p class="ad-fine">SQL se email_hash set karna hoga, phir refresh karo.</p>');
              return;
            }
            if (st.status === 401 || st.status === 403) { done(false); return; }
            render('<p class="ac-lead">2FA status check nahi hua — refresh karo.</p><p class="auth2-note err" id="mfa-msg">' + esc(err) + '</p>');
            return;
          }
          if (st.data.hasSecondFactor) verifyView(false);
          else await chooseView();
        })();
      });
    }

    /* ---------- boot ---------- */
    async function startPanel(user) {
      currentUser = user || null;
      /* 1) first step: passkey or 2-step verification (mfaGate shows the setup / verify card) */
      const ok = await mfaGate(currentUser);
      if (!ok) { deny(); return; }
      /* 2) fetch the admin-only panel markup through the gate (action: 'panel') */
      let gz = '';
      try { const d = await gate({ action: 'panel' }); gz = d.gz || ''; } catch (e) { gz = ''; }
      const ui = gz ? await gunzipB64(gz) : '';
      if (!ui) { deny(); return; }
      const oldShell = $('#ad-shell');
      if (oldShell) oldShell.outerHTML = ui;
      const panel = $('#ad-panel');
      if (panel) panel.hidden = false;
      const dny = $('#ad-deny'); if (dny) dny.hidden = true;
      const side = $('#side-admin'); if (side) { side.textContent = 'Admin'; side.hidden = false; }
      /* sidebar identity + logout */
      const nm = ((currentUser && (currentUser.displayName || currentUser.email)) || 'Operator').split('@')[0] || 'Operator';
      const sn = $('#app-user-name'); if (sn) sn.textContent = nm;
      const se = $('#app-user-email'); if (se) se.textContent = (currentUser && currentUser.email) || '';
      const sa = $('#app-avatar'); if (sa) sa.textContent = nm.slice(0, 2).toUpperCase();
      const fb = $('#side-feedback'); if (fb) fb.hidden = true;
      const lo = $('#today-logout');
      if (lo && !lo.dataset.bound) {
        lo.dataset.bound = '1';
        lo.addEventListener('click', async () => {
          try { if (auth.currentUser) await auth.signOut(); } catch (e) {}
          if (mfaToken) { try { await gate({ action: 'session.revoke_self' }); } catch (e) {} }
          clearMfa();
          window.location.href = 'index.html';
        });
      }
      const showTab = bootPanel();
      try {
        const d = await gate({ action: 'overview' });
        role = d.role || 'owner';
      } catch (e) { deny(); return; }
      applyRole();
      if (showTab) showTab('overview');
    }

    /* Path 1: password login (Firebase user) -> session/2FA gate -> panel.
       Path 2 (Step 18): passkey session (stored in sessionStorage, no Firebase user) -> panel. */
    const bootPasskeySession = () => {
      if (!mfaToken) return false;
      startPanel(null);
      return true;
    };
    if (!bootPasskeySession()) {
      auth.onAuthStateChanged(async (user) => {
        if (!user) {
          if (bootPasskeySession()) return;
          clearMfa(); window.location.replace('login.html?next=admin.html'); return;
        }
        startPanel(user);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
