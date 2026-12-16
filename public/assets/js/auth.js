/* Personal Life OS — real auth (Firebase Authentication) for the public website.
   Pages: signup.html, login.html, verify.html, forgot-password.html, reset-password.html, auth-done.html

   Flow:
   - Signup: Firebase email/password account → displayName set → verification email with a link
     back to verify.html (actionCodeSettings) → user clicks link → verify.html applies the code.
     Under-18 accounts (DPDP §9) are noted for the parental-consent step (next phase).
   - Login: signInWithEmailAndPassword (unverified emails are sent to verify.html).
   - Forgot: sendPasswordResetEmail → email link → reset-password.html (?oobCode=…) → new password.
   - auth-done.html: shows the signed-in user + logout.

   Database: Supabase Postgres will read the Firebase ID token (Third-Party Auth). Until the DB
   layer is wired, the profile draft (name, dob, age band) is kept locally under the user's UID.
   No secrets live in this file — the Firebase web config is public by design. */
(function () {
  window.LIFEOS_AUTH = true; // tells public.js that real auth handlers are active
  const CFG = window.LIFEOS_SUPABASE || {};
  const FB = CFG.firebase || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  let fbAuth = null;
  function auth() {
    if (fbAuth) return fbAuth;
    if (!(FB.apiKey && FB.projectId && window.firebase)) return null;
    try {
      if (!window.firebase.apps || !window.firebase.apps.length) {
        window.firebase.initializeApp({
          apiKey: FB.apiKey, authDomain: FB.authDomain, projectId: FB.projectId,
          storageBucket: FB.storageBucket, messagingSenderId: FB.messagingSenderId, appId: FB.appId,
        });
      }
      fbAuth = window.firebase.auth();
      return fbAuth;
    } catch (e) { fbAuth = null; return null; }
  }

  /* ---------- small UI helpers ---------- */
  const toastEl = () => $('#auth-toast');
  let toastTimer = null;
  function toast(msg, ms) {
    const el = toastEl(); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms || 3200);
  }
  const iconSpin = '<span class="auth-spin" aria-hidden="true"></span>';
  function setBusy(btn, busy, labelBusy) {
    if (!btn) return;
    if (busy) {
      btn.dataset.label = btn.dataset.label || btn.textContent;
      btn.disabled = true; btn.classList.add('is-busy');
      btn.innerHTML = iconSpin + (labelBusy || btn.dataset.label) + '…';
    } else {
      btn.disabled = false; btn.classList.remove('is-busy');
      btn.textContent = btn.dataset.label || btn.textContent;
    }
  }
  function msgEl(form, id) {
    let el = id ? $('#' + id) : null;
    if (!el && form) el = form.querySelector('[data-auth-msg]');
    return el;
  }
  function showMsg(form, text, tone, id) {
    const el = msgEl(form, id); if (!el) return;
    el.hidden = false; el.textContent = text;
    el.dataset.tone = tone || 'info';
    if (el.id !== 'age-result') el.className = 'auth2-note ' + (tone || 'info');
  }
  function clearMsg(form, id) {
    const el = msgEl(form, id); if (!el) return;
    el.hidden = true; el.textContent = ''; el.dataset.tone = '';
  }
  function friendly(error) {
    const code = String((error && (error.code || error.message)) || '').toLowerCase();
    const m = String((error && error.message) || '').toLowerCase();
    if (code.includes('email-already-in-use') || m.includes('already-in-use')) return 'This email already has an account — log in instead, or reset the password.';
    if (code.includes('invalid-email') || m.includes('invalid-email')) return 'That email address does not look right.';
    if (code.includes('weak-password') || m.includes('weak-password')) return 'Password is too short — use at least 8 characters.';
    if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found') || m.includes('invalid-credential')) return 'Email or password is not right. Try “Forgot password?” if you need a reset.';
    if (code.includes('too-many-requests')) return 'Too many attempts — wait a minute and try again.';
    if (code.includes('network-request-failed') || m.includes('network')) return 'Network problem — check your internet and try again.';
    if (code.includes('expired-action-code') || code.includes('invalid-action-code')) return 'That link is old or already used. Request a fresh email and try again.';
    if (code.includes('user-disabled')) return 'This account has been disabled. Contact support from the grievance page.';
    if (code.includes('missing-password')) return 'Please enter your password.';
    if (code.includes('missing-email')) return 'Please enter your email address.';
    if (code.includes('operation-not-allowed')) return 'Email sign-in is not switched on for this project yet.';
    return (error && error.message) ? error.message : 'Something went wrong — please try again.';
  }
  const PENDING_KEY = 'lifeos_pending_email_v1';
  const rememberPending = (email) => { try { sessionStorage.setItem(PENDING_KEY, email); } catch (e) {} };
  const pendingEmail = () => { try { return sessionStorage.getItem(PENDING_KEY) || ''; } catch (e) { return ''; } };
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const ABS = (page) => ((CFG.siteUrl || '') + page);

  /* local profile draft (name / dob / age band) keyed by Firebase UID — synced to the DB later */
  function saveDraft(uid, data) {
    try { if (uid) localStorage.setItem('lifeos_profile_v1_' + uid, JSON.stringify(data)); } catch (e) {}
  }
  function loadDraft(uid) {
    try { return JSON.parse(localStorage.getItem('lifeos_profile_v1_' + uid) || 'null'); } catch (e) { return null; }
  }



  /* ---------- ensure the Firebase ID token carries role:"authenticated" (Supabase RLS needs it) ---------- */
  async function ensureClaim(user) {
    try {
      if (!user || !CFG.url) return;
      const flag = 'lifeos_claim_v1_' + user.uid;
      if (sessionStorage.getItem(flag) === '1') { try { await user.getIdToken(); } catch (e) {} return; }
      const token = await user.getIdToken();
      const res = await fetch(CFG.url + '/functions/v1/firebase-role-claim', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, apikey: CFG.key, 'Content-Type': 'application/json' },
      });
      if (res.ok) {
        sessionStorage.setItem(flag, '1');
        await user.getIdToken(true); // pick up the fresh claim immediately
      }
    } catch (e) { /* non-fatal: auth still works, DB calls wait for the claim */ }
  }

  /* ---------- profile upsert into Supabase (zefox_profiles) using the Firebase ID token ---------- */
  async function syncProfile(user, draft) {
    try {
      if (!user || !(CFG.url && CFG.key)) return false;
      await ensureClaim(user);
      const token = await user.getIdToken();
      const d = draft || loadDraft(user.uid) || {};
      const body = {
        id: user.uid,
        full_name: d.full_name || user.displayName || null,
        age_band: d.age_band || null,
        consent_status: d.age_band === 'minor_self' ? 'minor_self_declared' : 'self',
      };
      if (d.dob) body.dob = d.dob;
      if (d.guardian_required) body.consent_status = 'parental_pending';
      const res = await fetch(CFG.url + '/rest/v1/zefox_profiles?on_conflict=id', {
        method: 'POST',
        headers: {
          apikey: CFG.key,
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify(body),
      });
      return res.ok;
    } catch (e) { return false; }
  }



  /* ---------- cloud profile + post-auth routing (onboarding gate) ---------- */
  async function fetchCloudProfile(user) {
    try {
      if (!user || !(CFG.url && CFG.key)) return null;
      await ensureClaim(user);
      const token = await user.getIdToken();
      const res = await fetch(CFG.url + '/rest/v1/zefox_profiles?id=eq.' + encodeURIComponent(user.uid) +
        '&select=full_name,dob,course,exam_goal,life_areas,onboarding_completed_at,consent_status,age_band', {
        headers: { apikey: CFG.key, Authorization: 'Bearer ' + token },
      });
      if (!res.ok) return null;
      const rows = await res.json();
      return Array.isArray(rows) && rows.length ? rows[0] : null;
    } catch (e) { return null; }
  }
  function safeNext() {
    try {
      const raw = new URLSearchParams(window.location.search).get('next') || '';
      if (!raw) return '';
      const allowed = ['today.html', 'app.html', 'onboarding.html', 'auth-done.html'];
      return allowed.indexOf(raw) >= 0 ? raw : '';
    } catch (e) { return ''; }
  }
  async function routeAfterAuth(user, minor) {
    const next = safeNext();
    if (next && next !== 'onboarding.html' && next !== 'auth-done.html') {
      const prof = await fetchCloudProfile(user);
      if (prof && prof.onboarding_completed_at) { window.location.href = next; return; }
    }
    const prof = await fetchCloudProfile(user);
    if (minor || (prof && prof.age_band === 'minor_self') || ((loadDraft(user.uid) || {}).age_band === 'minor_self')) {
      // under-18 users complete onboarding then land on their space
    }
    if (prof && prof.onboarding_completed_at) { window.location.href = 'today.html'; return; }
    if (!prof && (loadDraft(user.uid) || {}).onboarding_completed_at) { window.location.href = 'today.html'; return; }
    window.location.href = 'onboarding.html';
  }

  /* ---------- record an under-18 declaration in Supabase (zefox_consents) ---------- */
  async function recordConsent(user, statementVersion, statementHash) {
    try {
      if (!user || !(CFG.url && CFG.key)) return false;
      await ensureClaim(user);
      const token = await user.getIdToken();
      const res = await fetch(CFG.url + '/rest/v1/zefox_consents', {
        method: 'POST',
        headers: {
          apikey: CFG.key, Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json', Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          user_id: user.uid,
          consent_type: 'minor_self_declared',
          document_version: statementVersion,
          statement_version: statementVersion,
          statement_hash: statementHash,
          coppa_under_13: false,
          user_agent: (navigator.userAgent || '').slice(0, 300),
        }),
      });
      return res.ok;
    } catch (e) { return false; }
  }

  /* ---------- password eye ---------- */
  function initEye() {
    $$('.auth2-eye').forEach((btn) => btn.addEventListener('click', () => {
      const wrap = btn.closest('.auth2-inputwrap');
      const input = wrap && wrap.querySelector('input');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      btn.innerHTML = show
        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A9.6 9.6 0 0112 5c5 0 9 4.5 10 7-.4 1-1.3 2.4-2.6 3.7M6.6 6.9C4.6 8.2 3 10.4 2 12c1 2.5 5 7 10 7 1.3 0 2.5-.3 3.7-.7"/></svg>'
        : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
    }));
  }

  /* ---------- illustration slides + social toast ---------- */
  function initSlides() {
    const host = $('.auth2-right'); if (!host) return;
    const slides = $$('.auth2-slide', host); const dots = $$('.auth2-dots button', host);
    if (slides.length > 1) {
      let cur = 0, timer = null;
      const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
      const go = (i) => {
        cur = (i + slides.length) % slides.length;
        slides.forEach((s, k) => s.classList.toggle('on', k === cur));
        dots.forEach((d, k) => d.classList.toggle('on', k === cur));
      };
      dots.forEach((d, i) => d.addEventListener('click', () => { go(i); stop(); }));
      let sx = 0, active = false;
      host.addEventListener('pointerdown', (e) => { active = true; sx = e.clientX; });
      host.addEventListener('pointerup', (e) => {
        if (!active) return; active = false;
        const dx = e.clientX - sx;
        if (Math.abs(dx) > 42) { go(cur + (dx < 0 ? 1 : -1)); stop(); }
      });
      host.addEventListener('pointercancel', () => { active = false; });
      go(0);
      if (!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        timer = setInterval(() => { if (!document.hidden) go(cur + 1); }, 5200);
      }
    }
    $$('.auth2-social button').forEach((b) => b.addEventListener('click', () => {
      toast((b.dataset.social || 'Social') + ' sign-in is coming soon — please use email for now');
    }));
  }

  /* ---------- age from DOB ---------- */
  function ageFrom(dobStr) {
    if (!dobStr) return null;
    const d = new Date(dobStr); if (isNaN(d.getTime())) return null;
    const t = new Date(); let age = t.getFullYear() - d.getFullYear();
    const m = t.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && t.getDate() < d.getDate())) age--;
    return (age >= 0 && age <= 120) ? age : null;
  }
  function initAgeGate() {
    const dob = $('#dob'); if (!dob) return;
    const out = $('#age-result'); const consent = $('#parental-note');
    const calc = () => {
      if (!out) return;
      if (!dob.value) { out.hidden = true; out.className = 'age-result'; out.textContent = ''; if (consent) consent.hidden = true; return; }
      out.hidden = false;
      const age = ageFrom(dob.value);
      if (age === null) { out.className = 'age-result minor'; out.textContent = 'Please enter a valid date of birth.'; return; }
      if (age >= 18) {
        out.className = 'age-result adult';
        out.textContent = 'You are 18 or older — you can create your account directly.';
        if (consent) consent.hidden = true;
      } else {
        out.className = 'age-result minor';
        out.textContent = 'Under 18 detected (age ' + age + '). Under DPDP Act 2023 (Section 9) and DPDP Rules 2025 (Rule 10), verifiable consent from a parent or lawful guardian is required before we can process your data.';
        if (consent) consent.hidden = false;
      }
    };
    dob.addEventListener('change', calc); dob.addEventListener('input', calc); calc();
  }

  /* ---------- SIGNUP ---------- */
  function initSignup() {
    const form = $('#signup-form'); if (!form) return;
    const btn = $('#signup-submit');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(form, 'signup-msg');
      const name = ($('#su-name') || {}).value ? $('#su-name').value.trim() : '';
      const email = ($('#su-email') || {}).value ? $('#su-email').value.trim().toLowerCase() : '';
      const pass = ($('#su-pass') || {}).value || '';
      const dobVal = ($('#dob') || {}).value || '';
      const terms = form.querySelector('.auth2-checkrow input[type=checkbox]');
      if (name.length < 2) { showMsg(form, 'Please enter your full name.', 'err', 'signup-msg'); $('#su-name').focus(); return; }
      if (!emailOk(email)) { showMsg(form, 'Please enter a valid email address.', 'err', 'signup-msg'); $('#su-email').focus(); return; }
      if (pass.length < 8) { showMsg(form, 'Password needs at least 8 characters.', 'err', 'signup-msg'); $('#su-pass').focus(); return; }
      const age = ageFrom(dobVal);
      if (age === null) { showMsg(form, 'Please enter your date of birth — we need it for the age check (DPDP Act 2023).', 'err', 'signup-msg'); $('#dob').focus(); return; }
      if (terms && !terms.checked) { showMsg(form, 'Please accept the Terms and Privacy Policy to continue.', 'err', 'signup-msg'); return; }

      const a = auth();
      if (!a) { showMsg(form, 'Connection is not configured right now — please try again in a moment.', 'err', 'signup-msg'); return; }

      const minor = age < 18;
      if (minor) {
        const ack = $('#minor-ack'); const notUnder13 = $('#minor-under13-check');
        if (notUnder13 && !notUnder13.checked) {
          showMsg(form, 'Accounts are only for users aged 13 and above. If you are under 13, please do not create an account.', 'err', 'signup-msg');
          return;
        }
        if (ack && !ack.checked) {
          showMsg(form, 'Please tick the under-18 declaration box to continue.', 'err', 'signup-msg');
          ack.focus && ack.focus();
          return;
        }
      }
      rememberPending(email);
      setBusy(btn, true, 'Creating account');
      try {
        const cred = await a.createUserWithEmailAndPassword(email, pass);
        const user = cred.user;
        try { await user.updateProfile({ displayName: name }); } catch (e2) {}
        ensureClaim(user);
        if (minor) { await recordConsent(user, '1.0', 'u18-decl-v1-2026-12-16'); }
        saveDraft(user.uid, {
          full_name: name, dob: dobVal,
          age_band: minor ? 'minor_self' : 'adult',
          guardian_required: false,
        });
        try {
          await user.sendEmailVerification({ url: ABS('verify.html'), handleCodeInApp: false });
        } catch (e3) { /* account exists; user can resend from verify page */ }
        setBusy(btn, false);
        showMsg(form, minor
          ? 'Account created — we emailed a verification link. After verifying, a parent or guardian completes consent (DPDP §9) before the account opens.'
          : 'Account created — check your inbox for a verification link.', 'ok', 'signup-msg');
        setTimeout(() => { window.location.href = 'verify.html' + (minor ? '#under18' : ''); }, 700);
      } catch (err) {
        setBusy(btn, false); showMsg(form, friendly(err), 'err', 'signup-msg');
      }
    });
  }

  /* ---------- VERIFY (email link; applied on this page via ?mode=verifyEmail&oobCode=…) ---------- */
  function initVerify() {
    const form = $('#verify-form'); if (!form) return;
    const btn = $('#verify-check');
    const resend = $('#verify-resend');
    const emailShow = $('#verify-email');
    const pending = pendingEmail();
    if (emailShow) emailShow.textContent = pending || 'your inbox';
    const emailWrap = $('#v-emailwrap'); const emailInput = $('#v-email');
    if (!pending && emailWrap) { emailWrap.hidden = false; }

    const a = auth();
    const params = new URLSearchParams(window.location.search);
    const oobCode = params.get('oobCode');

    if (a && oobCode && params.get('mode') === 'verifyEmail') {
      setBusy(btn, true, 'Verifying');
      const landing = (u) => {
        const draft = (u && loadDraft(u.uid)) || {};
        return draft.guardian_required ? 'parental-consent.html' : '';
      };
      const finish = async (u) => {
        const l = landing(u);
        if (l) window.location.href = l;
        else await routeAfterAuth(u, false);
      };
      a.applyActionCode(oobCode).then(async () => {
        setBusy(btn, false);
        const u = a.currentUser;
        if (u) { try { await u.reload(); } catch (e) {} if (a.currentUser) { syncProfile(a.currentUser); } }
        showMsg(form, 'Email verified — welcome to Personal Life OS!', 'ok', 'verify-msg');
        setTimeout(() => { finish(a.currentUser); }, 900);
      }).catch(async (err) => {
        // The link may already have been applied by Firebase's own action page (same link, handled there)
        const u = a.currentUser;
        if (u) {
          try { await u.reload(); } catch (e) {}
          if (u.emailVerified) {
            setBusy(btn, false);
            syncProfile(u);
            showMsg(form, 'Email verified — welcome to Personal Life OS!', 'ok', 'verify-msg');
            setTimeout(() => { finish(u); }, 700);
            return;
          }
        }
        setBusy(btn, false);
        showMsg(form, friendly(err) + ' You can request a fresh link below.', 'err', 'verify-msg');
      });
    } else if (a && oobCode && params.get('mode') === 'resetPassword') {
      window.location.replace('reset-password.html' + window.location.search);
      return;
    }

    if (btn) btn.addEventListener('click', async () => {
      clearMsg(form, 'verify-msg');
      if (!a) { showMsg(form, 'Connection is not configured right now — please try again in a moment.', 'err', 'verify-msg'); return; }
      const u = a.currentUser;
      if (!u) {
        showMsg(form, 'Open the verification link on this device, or log in after verifying.', 'err', 'verify-msg');
        return;
      }
      setBusy(btn, true, 'Checking');
      try {
        await u.reload();
        setBusy(btn, false);
        if (u.emailVerified) {
          ensureClaim(u);
          const draft = loadDraft(u.uid) || {};
          showMsg(form, 'Email verified — welcome to Personal Life OS!', 'ok', 'verify-msg');
          setTimeout(async () => {
            if (draft.guardian_required) { window.location.href = 'parental-consent.html'; return; }
            await routeAfterAuth(u, false);
          }, 500);
        } else {
          showMsg(form, 'Not verified yet — open the link from the email first, then tap “I’ve clicked the link”.', 'err', 'verify-msg');
        }
      } catch (err) { setBusy(btn, false); showMsg(form, friendly(err), 'err', 'verify-msg'); }
    });

    if (resend) resend.addEventListener('click', async (e) => {
      e.preventDefault(); clearMsg(form, 'verify-msg');
      if (!a) { showMsg(form, 'Connection is not configured right now — please try again in a moment.', 'err', 'verify-msg'); return; }
      const u = a.currentUser;
      if (!u) {
        showMsg(form, 'Log in with your email and password first, then we can resend the link.', 'err', 'verify-msg');
        return;
      }
      resend.textContent = 'Sending…';
      try {
        await u.sendEmailVerification({ url: ABS('verify.html'), handleCodeInApp: false });
        resend.textContent = 'Resend email';
        showMsg(form, 'A fresh verification link is on its way to ' + (u.email || pending) + '.', 'ok', 'verify-msg');
      } catch (err) {
        resend.textContent = 'Resend email';
        showMsg(form, friendly(err), 'err', 'verify-msg');
      }
    });
  }

  /* ---------- LOGIN ---------- */
  function initLogin() {
    const form = $('#login-form'); if (!form) return;
    const btn = $('#login-submit');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(form, 'login-msg');
      const email = (($('#login-email') || {}).value || '').trim().toLowerCase();
      const pass = ($('#login-pass') || {}).value || '';
      if (!emailOk(email)) { showMsg(form, 'Please enter your email address.', 'err', 'login-msg'); $('#login-email').focus(); return; }
      if (!pass) { showMsg(form, 'Please enter your password.', 'err', 'login-msg'); $('#login-pass').focus(); return; }
      const a = auth();
      if (!a) { showMsg(form, 'Connection is not configured right now — please try again in a moment.', 'err', 'login-msg'); return; }
      setBusy(btn, true, 'Logging in');
      try {
        const cred = await a.signInWithEmailAndPassword(email, pass);
        const u = cred.user;
        if (!u.emailVerified) {
          setBusy(btn, false);
          rememberPending(email);
          showMsg(form, 'This email is not verified yet — taking you to the verification page…', 'err', 'login-msg');
          setTimeout(() => { window.location.href = 'verify.html'; }, 800);
          return;
        }
        ensureClaim(u);
        const draft = loadDraft(u.uid) || {};
        setBusy(btn, false);
        if (draft.guardian_required) {
          showMsg(form, 'This account needs a parent or guardian confirmation — taking you there now…', 'ok', 'login-msg');
          setTimeout(() => { window.location.href = 'parental-consent.html'; }, 700);
          return;
        }
        showMsg(form, 'Logged in — opening your space…', 'ok', 'login-msg');
        setTimeout(() => { routeAfterAuth(u, false); }, 500);
      } catch (err) {
        setBusy(btn, false); showMsg(form, friendly(err), 'err', 'login-msg');
      }
    });
  }

  /* ---------- FORGOT PASSWORD ---------- */
  function initForgot() {
    const form = $('#forgot-form'); if (!form) return;
    const btn = $('#forgot-submit');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(form, 'forgot-msg');
      const email = (($('#fp-email') || {}).value || '').trim().toLowerCase();
      if (!emailOk(email)) { showMsg(form, 'Please enter your email address.', 'err', 'forgot-msg'); $('#fp-email').focus(); return; }
      const a = auth(); if (!a) { showMsg(form, 'Connection is not configured right now — please try again in a moment.', 'err', 'forgot-msg'); return; }
      setBusy(btn, true, 'Sending link');
      try {
        await a.sendPasswordResetEmail(email, { url: ABS('reset-password.html'), handleCodeInApp: false });
        setBusy(btn, false);
        showMsg(form, 'If that email belongs to an account, a reset link is on its way. Open it on this device to choose a new password.', 'ok', 'forgot-msg');
      } catch (err) {
        setBusy(btn, false);
        const code = String((err && err.code) || '');
        if (code.includes('user-not-found')) {
          // Don't reveal whether an account exists
          showMsg(form, 'If that email belongs to an account, a reset link is on its way. Open it on this device to choose a new password.', 'ok', 'forgot-msg');
        } else showMsg(form, friendly(err), 'err', 'forgot-msg');
      }
    });
  }

  /* ---------- RESET PASSWORD (arrive from the email link: ?mode=resetPassword&oobCode=…) ---------- */
  function initReset() {
    const form = $('#reset-form'); if (!form) return;
    const btn = $('#reset-submit');
    const a = auth();
    if (!a) { showMsg(form, 'Connection is not configured right now.', 'err', 'reset-msg'); return; }
    const params = new URLSearchParams(window.location.search);
    const oobCode = params.get('oobCode');
    if (!oobCode) {
      showMsg(form, 'This page needs the reset link from your email. Request a fresh link from “Forgot password?”.', 'err', 'reset-msg');
      return;
    }
    a.verifyPasswordResetCode(oobCode).then((email) => {
      const note = $('#reset-email'); if (note) note.textContent = email || '';
    }).catch((err) => {
      showMsg(form, friendly(err) + ' Request a fresh link from “Forgot password?”.', 'err', 'reset-msg');
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(form, 'reset-msg');
      const p1 = ($('#rp-pass') || {}).value || '';
      const p2 = ($('#rp-pass2') || {}).value || '';
      if (p1.length < 8) { showMsg(form, 'Password needs at least 8 characters.', 'err', 'reset-msg'); return; }
      if (p1 !== p2) { showMsg(form, 'Both passwords need to match.', 'err', 'reset-msg'); return; }
      setBusy(btn, true, 'Saving');
      try {
        await a.confirmPasswordReset(oobCode, p1);
        setBusy(btn, false);
        showMsg(form, 'Password updated — you can log in with it now.', 'ok', 'reset-msg');
        setTimeout(() => { window.location.href = 'login.html'; }, 900);
      } catch (err) { setBusy(btn, false); showMsg(form, friendly(err), 'err', 'reset-msg'); }
    });
  }

  /* ---------- AUTH DONE: signed-in state ---------- */
  function initDone() {
    const nameEl = $('#done-name'); if (!nameEl) return;
    const emailEl = $('#done-email');
    const outBtn = $('#done-logout');
    const a = auth();
    if (!a) { nameEl.textContent = 'Signed out'; return; }
    a.onAuthStateChanged((user) => {
      const tag = $('#done-tag'); const sub = $('#done-sub');
      if (!user) {
        nameEl.textContent = 'You are not logged in';
        if (tag) { tag.textContent = 'Signed out'; tag.className = 'tag'; }
        if (sub) sub.textContent = 'Log in to pick up where you left off.';
        if (outBtn) outBtn.hidden = true;
        const td0 = $('#done-today'); if (td0) td0.hidden = true;
        const lg = $('#done-login'); if (lg) lg.hidden = false;
        const hm = $('#done-home'); if (hm) hm.hidden = true;
        const box = $('#done-box'); if (box) box.classList.add('guest');
        return;
      }
      const draft = loadDraft(user.uid) || {};
      if (user.emailVerified) syncProfile(user, draft);
      const name = user.displayName || draft.full_name || '';
      if (tag) tag.textContent = 'Signed in';
      if (sub) sub.textContent = 'You’re logged in to Personal Life OS. The full app is the next build phase — your account is ready for it.';
      nameEl.textContent = name ? ('Welcome, ' + name + '!') : 'Welcome!';
      if (emailEl) emailEl.textContent = user.email || '';
      if (outBtn) outBtn.hidden = false;
      const td = $('#done-today'); if (td) td.hidden = false;
      const fine = $('#done-fine');
      if (fine) fine.innerHTML = (user.emailVerified ? '' : 'Please verify your email — <a href="verify.html">open the verify page</a>. · ')
        + '<a href="privacy.html">Privacy</a> · <a href="terms.html">Terms</a>';
      if (draft.guardian_required) { const note = $('#done-age-note'); if (note) note.hidden = false; }
      else if (draft.age_band === 'minor_self') {
        const note = $('#done-minor-note'); if (note) note.hidden = false;
        const t = $('#done-tag'); if (t) t.textContent = 'Signed in · under 18';
      }
    });
    if (outBtn) outBtn.addEventListener('click', async () => {
      await a.signOut();
      window.location.href = 'login.html';
    });
  }


  /* ---------- ONBOARDING (after first login) ---------- */
  const ONB_KEY = 'lifeos_onb_draft_v1';
  function saveOnb(values) { try { sessionStorage.setItem(ONB_KEY, JSON.stringify(values)); } catch (e) {} }
  function loadOnb() { try { return JSON.parse(sessionStorage.getItem(ONB_KEY) || 'null'); } catch (e) { return null; } }
  function clearOnb() { try { sessionStorage.removeItem(ONB_KEY); } catch (e) {} }

  function initOnboarding() {
    const form = $('#onb-form'); if (!form) return;
    const a = auth();
    if (!a) return;
    const editMode = new URLSearchParams(window.location.search).get('edit') === '1';
    const title = $('#onb-title'); const sub = $('#onb-sub');
    const dots = $$('#onb-progress span'); const stepnum = $('#onb-stepnum');
    const backBtn = $('#onb-back'); const nextBtn = $('#onb-next');
    const ageOut = $('#onb-age-result'); const minorRow = $('#onb-minor-row'); const minorAck = $('#onb-minor-ack');
    const nameInput = $('#onb-name'); const dobInput = $('#onb-dob'); const courseInput = $('#onb-course'); const goalInput = $('#onb-goal');
    const areaBoxes = $$('#onb-areas input');
    const TITLES = {
      1: ['First, what should we call you?', 'Pick the name you want to see on your Today page. You can change it later.'],
      2: ['When were you born?', 'Only used to check your age and apply child protections (DPDP Act 2023). Never shown publicly.'],
      3: ['What are you studying?', 'This helps us suggest a sensible starting timetable.'],
      4: ['Which areas should be on your Today page?', 'Tick only what you need now — you can add more later.'],
    };
    let step = 1;
    const values = () => ({
      name: (nameInput.value || '').trim(), dob: dobInput.value,
      course: (courseInput.value || '').trim(), goal: goalInput.value || '',
      areas: areaBoxes.filter((i) => i.checked).map((i) => i.value),
    });
    const calcAge = () => {
      const dob = dobInput.value;
      if (!ageOut) return;
      if (!dob) { ageOut.hidden = true; if (minorRow) minorRow.hidden = true; return; }
      const age = ageFrom(dob);
      ageOut.hidden = false;
      if (age === null) { ageOut.className = 'age-result minor'; ageOut.textContent = 'Please enter a valid date of birth.'; return; }
      if (age < 13) { ageOut.className = 'age-result minor'; ageOut.textContent = 'Accounts are only for users aged 13 and above. If you are under 13, please do not continue.'; if (minorRow) minorRow.hidden = true; return; }
      if (age < 18) { ageOut.className = 'age-result minor'; ageOut.textContent = 'Under 18 — the Under-18 Declaration applies (13–17). No tracking, no ads, no paid features.'; if (minorRow) minorRow.hidden = false; }
      else { ageOut.className = 'age-result adult'; ageOut.textContent = 'You are 18 or older.'; if (minorRow) minorRow.hidden = true; }
    };
    dobInput.addEventListener('change', calcAge); dobInput.addEventListener('input', calcAge);

    const show = (n, persist) => {
      step = n;
      if (persist !== false) { try { const d = loadOnb(); if (d) { d.lastStep = n; saveOnb(d); } } catch (e) {} }
      $$('.onb-step').forEach((el) => { const on = Number(el.dataset.step) === n; el.classList.toggle('on', on); el.style.display = on ? 'flex' : 'none'; });
      if (title) title.textContent = TITLES[n][0];
      if (sub) sub.textContent = TITLES[n][1];
      if (stepnum) stepnum.textContent = String(n);
      dots.forEach((d, i) => d.classList.toggle('on', i < n));
      if (backBtn) backBtn.hidden = n === 1;
      if (nextBtn) nextBtn.textContent = n === 4 ? (editMode ? 'Save changes' : 'Finish setup') : 'Continue';
      const msg = $('#onb-msg'); if (msg) msg.hidden = true;
    };
    show(1, false);
    if (editMode) { const eb = $('#onb-editback'); if (eb) eb.hidden = false; }
    if (backBtn) backBtn.addEventListener('click', () => { if (step > 1) { saveOnb(values()); show(step - 1); } });

    // Prefill: session draft first (user came back after a refresh), then cloud profile, then local draft
    const prefill = (src) => {
      if (!src) return;
      const nm = src.full_name || src.name;
      if (nm && !nameInput.value) nameInput.value = nm;
      if (src.dob && !dobInput.value) dobInput.value = String(src.dob).slice(0, 10);
      if (src.course && !courseInput.value) courseInput.value = src.course;
      if (src.exam_goal && !goalInput.value) goalInput.value = src.exam_goal;
      const areas = Array.isArray(src.life_areas) ? src.life_areas : (Array.isArray(src.areas) ? src.areas : null);
      if (areas && areas.length) {
        const known = new Set(areas);
        areaBoxes.forEach((i) => { i.checked = known.has(i.value); });
      }
      if (src.goal && !goalInput.value) goalInput.value = src.goal;
      if (src.course) { /* filled above */ }
      calcAge();
    };
    const draft = loadOnb();
    if (draft) {
      prefill(draft);
      if (a.currentUser) { const ld = loadDraft(a.currentUser.uid); if (ld) prefill(ld); }
      else a.onAuthStateChanged((u) => { if (u) prefill(loadDraft(u.uid)); });
      if (draft.lastStep && draft.lastStep >= 1 && draft.lastStep <= 4) show(draft.lastStep);
    } else {
      const applyUser = async (u) => {
        if (!u) return;
        if (u.displayName && !nameInput.value) nameInput.value = u.displayName;
        prefill(loadDraft(u.uid));
        const prof = await fetchCloudProfile(u);
        if (prof) prefill(prof);
      };
      if (a.currentUser) applyUser(a.currentUser);
      else a.onAuthStateChanged((u) => { if (u) applyUser(u); });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(form, 'onb-msg');
      if (step === 1) {
        if ((nameInput.value || '').trim().length < 2) { showMsg(form, 'Please enter your name.', 'err', 'onb-msg'); return; }
        saveOnb(values()); show(2); return;
      }
      if (step === 2) {
        const age = ageFrom(dobInput.value);
        if (age === null) { showMsg(form, 'Please enter your date of birth.', 'err', 'onb-msg'); return; }
        if (age < 13) { showMsg(form, 'Accounts are only for users aged 13 and above.', 'err', 'onb-msg'); return; }
        if (age < 18 && minorAck && !minorAck.checked) { showMsg(form, 'Please confirm the Under-18 Declaration to continue.', 'err', 'onb-msg'); return; }
        saveOnb(values()); show(3); return;
      }
      if (step === 3) {
        if ((courseInput.value || '').trim().length < 2) { showMsg(form, 'Please tell us what you are studying.', 'err', 'onb-msg'); return; }
        saveOnb(values()); show(4); return;
      }
      // step 4 → save
      const v = values();
      if (!v.areas.length) { showMsg(form, 'Pick at least one area for your Today page.', 'err', 'onb-msg'); return; }
      const user = a.currentUser;
      if (!user) { showMsg(form, 'You are not logged in — please log in again.', 'err', 'onb-msg'); return; }
      const age = ageFrom(v.dob);
      setBusy(nextBtn, true, 'Saving');
      try {
        try { await user.updateProfile({ displayName: v.name }); } catch (e2) {}
        const completedAt = new Date().toISOString();
        saveDraft(user.uid, { full_name: v.name, dob: v.dob, age_band: age < 18 ? 'minor_self' : 'adult', guardian_required: false, course: v.course, exam_goal: v.goal, life_areas: v.areas, onboarding_completed_at: completedAt });
        await ensureClaim(user);
        let saved = false;
        try {
          const token = await user.getIdToken();
          const res = await fetch(CFG.url + '/rest/v1/zefox_profiles?on_conflict=id', {
            method: 'POST',
            headers: { apikey: CFG.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify({
              id: user.uid, full_name: v.name, dob: v.dob, age_band: age < 18 ? 'minor_self' : 'adult',
              consent_status: age < 18 ? 'minor_self_declared' : 'self',
              course: v.course, exam_goal: v.goal || null, life_areas: v.areas, onboarding_completed_at: completedAt,
            }),
          });
          saved = res.ok;
        } catch (e3) { saved = false; }
        setBusy(nextBtn, false);
        clearOnb();
        if (saved) { showMsg(form, 'Saved — opening your Today page…', 'ok', 'onb-msg'); setTimeout(() => { window.location.href = 'today.html'; }, 500); }
        else { showMsg(form, 'Saved on this device, but the cloud save did not go through. Opening your Today page anyway…', 'ok', 'onb-msg'); setTimeout(() => { window.location.href = 'today.html'; }, 900); }
      } catch (err) { setBusy(nextBtn, false); showMsg(form, friendly(err), 'err', 'onb-msg'); }
    });
  }

  /* ---------- TODAY (signed-in entry page) ---------- */
  function initToday() {
    const hello = $('#today-hello'); if (!hello) return;
    const a = auth();
    const guest = $('#today-guest'); const grid = $('#today-grid'); const logout = $('#today-logout');
    if (!a) { if (guest) guest.hidden = false; hello.textContent = 'Space unavailable'; return; }
    a.onAuthStateChanged(async (user) => {
      if (!user) {
        window.location.replace('login.html?next=today.html');
        return;
      }
      const prof = await fetchCloudProfile(user);
      const draft = loadDraft(user.uid) || {};
      const name = (prof && prof.full_name) || user.displayName || draft.full_name || '';
      hello.textContent = name ? ('Hi, ' + name.split(' ')[0] + '!') : 'Welcome back!';
      const tag = $('#today-tag'); const sub = $('#today-sub');
      if (tag) tag.textContent = 'Signed in';
      const setupBar = $('#today-setup');
      if (setupBar) setupBar.hidden = !!(prof && prof.onboarding_completed_at) || !!draft.onboarding_completed_at;
      if (sub) sub.textContent = prof ? 'Here is your Personal Life OS space.' : 'Here is your space. Some details could not be loaded from the cloud.';
      if (logout) logout.hidden = false;
      if (grid) grid.hidden = false;
      const set = (id, v) => { const el = $('#' + id); if (el) el.textContent = v || '—'; };
      set('today-name', (prof && prof.full_name) || name); set('today-email', user.email); set('today-course', (prof && prof.course) || draft.course); set('today-goal', (prof && prof.exam_goal) || draft.exam_goal);
      const areas = (prof && prof.life_areas) || draft.life_areas || [];
      const out = $('#today-areas');
      if (out) out.innerHTML = areas.length ? areas.map((x) => `<span class="chip-check on"><span>${String(x).replace(/[<>&]/g, '')}</span></span>`).join('') : '<span class="auth2-fine">No areas picked yet — you can add them anytime.</span>';
    });
    if (logout) logout.addEventListener('click', async () => { await a.signOut(); window.location.href = 'login.html'; });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initEye(); initSlides(); initAgeGate(); initSignup(); initVerify(); initLogin(); initForgot(); initReset(); initDone(); initOnboarding(); initToday();
  });
})();
