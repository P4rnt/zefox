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
  // Expose shared lazy initializer & bootstrap synchronously so downstream classic scripts
  // (app-lite.js, quest.js, quest2.js, quest-modules.js) always see an initialized Firebase app.
  window.LIFEOS_GET_AUTH = auth;
  window.LIFEOS_ON_AUTH = function (cb) {
    if (typeof cb !== 'function') return function () {};
    let bootedUid = null;
    let unsub = function () {};
    const attach = () => {
      const a = auth();
      if (!a || typeof a.onAuthStateChanged !== 'function') return;
      unsub = a.onAuthStateChanged((user) => {
        if (!user) { bootedUid = null; return; }
        if (bootedUid === user.uid) return;
        bootedUid = user.uid;
        cb(user);
      });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attach, { once: true });
    else attach();
    return function () { try { unsub(); } catch (e) {} };
  };
  auth();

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
  const _claimInFlight = new Map();
  async function ensureClaim(user) {
    if (!user || !CFG.url) return;
    if (_claimInFlight.has(user.uid)) return _claimInFlight.get(user.uid);
    const run = (async () => {
      try {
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
      finally { _claimInFlight.delete(user.uid); }
    })();
    _claimInFlight.set(user.uid, run);
    return run;
  }

  /* ---------- profile insert-if-missing into Supabase (zefox_profiles) using the Firebase ID token ---------- */
  async function syncProfile(user, draft) {
    try {
      if (!user || !(CFG.url && CFG.key)) return false;
      const d = draft || loadDraft(user.uid) || {};
      if (!d.age_band) return false; // never create a bare row without verified age_band / DOB (preserves DPDP gate)
      await ensureClaim(user);
      const token = await user.getIdToken();
      const body = {
        id: user.uid,
        full_name: d.full_name || user.displayName || null,
        age_band: d.age_band,
        consent_status: (d.age_band === 'minor_self' || d.guardian_required) ? 'minor_self_declared' : 'self',
      };
      if (d.dob) body.dob = d.dob;
      const res = await fetch(CFG.url + '/rest/v1/zefox_profiles?on_conflict=id', {
        method: 'POST',
        headers: {
          apikey: CFG.key,
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          Prefer: 'resolution=ignore-duplicates,return=minimal',
        },
        body: JSON.stringify(body),
      });
      return res.ok;
    } catch (e) { return false; }
  }
  window.LIFEOS_ENSURE_CLAIM = ensureClaim;
  window.LIFEOS_SYNC_PROFILE = syncProfile;



  function initialsOf(name) {
    const p = String(name || 'OS').trim().split(/\s+/).filter(Boolean);
    return ((p[0] || 'O')[0] + ((p[1] || '')[0] || '')).toUpperCase().slice(0, 2);
  }

  /* ---------- cloud profile + post-auth routing (onboarding gate) ---------- */
  async function fetchCloudProfileState(user) {
    try {
      if (!user || !(CFG.url && CFG.key)) return { ok: false, row: null };
      await ensureClaim(user);
      const token = await user.getIdToken();
      const res = await fetch(CFG.url + '/rest/v1/zefox_profiles?id=eq.' + encodeURIComponent(user.uid) +
        '&select=full_name,dob,course,exam_goal,life_areas,onboarding_completed_at,consent_status,age_band', {
        headers: { apikey: CFG.key, Authorization: 'Bearer ' + token },
      });
      if (!res.ok) return { ok: false, row: null };
      const rows = await res.json();
      return { ok: true, row: Array.isArray(rows) && rows.length ? rows[0] : null };
    } catch (e) { return { ok: false, row: null }; }
  }
  function safeNext() {
    try {
      const raw = new URLSearchParams(window.location.search).get('next') || '';
      if (!raw) return '';
      const allowed = ['today.html', 'app.html', 'onboarding.html', 'auth-done.html', 'admin.html', 'account.html', 'quest.html', 'quests.html', 'focus.html', 'progress.html', 'timetable.html', 'tasks.html', 'study.html', 'habits.html', 'attendance.html', 'budget.html', 'insights.html', 'assistant.html', 'notes.html', 'exams.html', 'projects.html', 'travel.html', 'calendar.html', 'goals.html', 'vision.html', 'meals.html', 'routines.html', 'journal.html', 'cleaning.html', 'selfcare.html', 'toolkit.html', 'reminders.html', 'customize.html'];
      return allowed.indexOf(raw) >= 0 ? raw : '';
    } catch (e) { return ''; }
  }
  function isGoogleUser(user) {
    try {
      return !!(user && Array.isArray(user.providerData) && user.providerData.some((p) => p && p.providerId === 'google.com'));
    } catch (e) { return false; }
  }
  async function routeAfterAuth(user, minor) {
    const next = safeNext();
    const { ok, row: prof } = await fetchCloudProfileState(user);
    const draft = (user && loadDraft(user.uid)) || {};
    if (prof && prof.onboarding_completed_at) {
      if (prof.age_band === 'minor_self' && prof.consent_status !== 'guardian_verified') { window.location.href = 'parental-consent.html'; return; }
      if (next && next !== 'onboarding.html' && next !== 'auth-done.html') { window.location.href = next; return; }
      window.location.href = 'today.html'; return;
    }
    if (ok && isGoogleUser(user) && !(prof && prof.age_band)) {
      window.location.href = 'onboarding-classic.html?complete=1'; return;
    }
    if (!prof && draft.onboarding_completed_at) { window.location.href = 'today.html'; return; }
    if (ok && !prof && !draft.age_band) {
      window.location.href = 'onboarding-classic.html?complete=1'; return;
    }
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
        await ensureClaim(user);
        const signupDraft = {
          full_name: name, dob: dobVal,
          age_band: minor ? 'minor_self' : 'adult',
          guardian_required: false,
        };
        saveDraft(user.uid, signupDraft);
        await syncProfile(user, signupDraft);
        if (minor) { await recordConsent(user, '1.0', 'u18-decl-v1-2026-12-16'); }
        try {
          await user.sendEmailVerification({ url: ABS('verify.html'), handleCodeInApp: false });
        } catch (e3) { /* account exists; user can resend from verify page */ }
        // anonymous funnel: signup created (no PII, just an event name)
        try {
          if (CFG.url && CFG.key) fetch(CFG.url + '/rest/v1/zefox_funnel', { method: 'POST', headers: { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ event: 'signup_created', page: 'signup.html' }), keepalive: true }).catch(() => {});
        } catch (e4) {}
        // Plus waitlist intent (?plus=1 from the pricing page) → zefox_beta_feedback kind=waitlist
        try {
          const q = new URLSearchParams(location.search);
          if (q.get('plus') === '1' && CFG.url && CFG.key) {
            fetch(CFG.url + '/rest/v1/zefox_beta_feedback', { method: 'POST', headers: { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ kind: 'waitlist', message: 'Plus waitlist (signup)', email: email || null, page: 'signup.html?plus=1' }), keepalive: true }).catch(() => {});
          }
        } catch (e5) {}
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


  /* ---------- GUARDIAN VERIFICATION (DPDP §9): Edge Function guardian-consent ---------- */
  async function callGuardian(payload, user) {
    if (!(CFG.url && CFG.key)) throw new Error('offline');
    const headers = { apikey: CFG.key, 'Content-Type': 'application/json' };
    if (user) {
      try { await ensureClaim(user); } catch (e) {}
      try { headers.Authorization = 'Bearer ' + (await user.getIdToken()); } catch (e) {}
    } else {
      headers.Authorization = 'Bearer ' + CFG.key;
    }
    const res = await fetch(CFG.url + '/functions/v1/guardian-consent', {
      method: 'POST', headers, body: JSON.stringify({ ...payload, origin: (CFG.siteUrl || '').replace(/\/$/, '') }),
    });
    let body = {}; try { body = await res.json(); } catch (e) {}
    return { ok: res.ok && !body.error, status: res.status, body };
  }

  /* ---------- PARENTAL CONSENT (child side): send the guardian request ---------- */
  function initParentalConsent() {
    const form = $('#pc-form'); if (!form) return;
    const btn = $('#pc-send');
    const a = auth();
    const showPending = (res, email, link) => {
      const box = $('#pc-pending'); if (box) box.hidden = false;
      const pe = $('#pc-pending-email'); if (pe) pe.textContent = res.masked_email || email || 'their email';
      // no email provider configured → show the link + code once so the child can share them directly
      if (link) {
        const box = $('#pc-share'); const linkEl = $('#pc-share-link'); const codeEl = $('#pc-share-code');
        if (box && linkEl && codeEl) {
          box.hidden = false; linkEl.textContent = link; codeEl.textContent = res.otp || '—';
          showMsg(form, 'Email is not set up yet — copy this link + code and send them to your guardian on WhatsApp/SMS.', 'ok', 'pc-msg');
        } else {
          showMsg(form, 'Share this link and code with your guardian yourself: ' + link + ' · Code: ' + res.otp, 'ok', 'pc-msg');
        }
      } else {
        showMsg(form, 'Request sent to ' + (res.masked_email || email) + '. Your guardian needs to open the link and enter the code.', 'ok', 'pc-msg');
      }
    };
    let lastUser = null;
    if (a) a.onAuthStateChanged((u) => { lastUser = u; });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(form, 'pc-msg');
      const name = ($('#pc-name').value || '').trim();
      const email = ($('#pc-email').value || '').trim().toLowerCase();
      const phone = ($('#pc-phone').value || '').trim();
      const rel = ($('#pc-rel').value || '').trim();
      if (name.length < 2) { showMsg(form, 'Please enter your parent or guardian’s full name.', 'err', 'pc-msg'); return; }
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { showMsg(form, 'Please enter a valid email for your guardian.', 'err', 'pc-msg'); return; }
      const user = lastUser || (a && a.currentUser);
      if (!user) { showMsg(form, 'You are not logged in — please log in again, then send the request.', 'err', 'pc-msg'); return; }
      setBusy(btn, true, 'Sending');
      try {
        const out = await callGuardian({ action: 'request', guardian_name: name, guardian_email: email, guardian_phone: phone || null, relationship: rel || null, child_dob: (loadDraft(user.uid) || {}).dob || null }, user);
        setBusy(btn, false);
        if (!out.ok) {
          const code = String(out.body.error || '');
          const friendlyCode = code === 'guardian-email-is-child' ? 'That is your own email — use your parent or guardian’s email.' : (code === 'guardian-email' ? 'That email does not look right.' : code === 'guardian-name' ? 'Please enter your guardian’s name.' : 'Could not send the request (' + code.slice(0, 40) + '). Please try again.');
          showMsg(form, friendlyCode, 'err', 'pc-msg'); return;
        }
        saveDraft(user.uid, { guardian_required: true, guardian_email: email, guardian_name: name });
        showPending(out.body, email, out.body.link || '');
      } catch (err) { setBusy(btn, false); showMsg(form, 'Could not send the request — check your internet and try again.', 'err', 'pc-msg'); }
    });
    const copyBtn = (btn, sel) => { if (!btn) return; btn.addEventListener('click', async () => { const t = ($(sel) || {}).textContent || ''; try { await navigator.clipboard.writeText(t); btn.textContent = 'Copied'; } catch (e) { btn.textContent = 'Select & copy'; } setTimeout(() => { btn.textContent = btn.dataset.label || 'Copy'; }, 1800); }); };
    const c1 = $('#pc-copy-link'); if (c1) c1.dataset.label = 'Copy link'; copyBtn(c1, '#pc-share-link');
    const c2 = $('#pc-copy-code'); if (c2) c2.dataset.label = 'Copy code'; copyBtn(c2, '#pc-share-code');
    const reshow = $('#pc-reshow');
    if (reshow) reshow.addEventListener('click', () => { form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true })); });
  }

  /* ---------- GUARDIAN CONSENT (guardian-facing page: ?t=<token>) ---------- */
  function initGuardianConsent() {
    const title = $('#gc-title'); if (!title) return;
    const params = new URLSearchParams(location.search);
    const token = params.get('t') || (location.hash || '').replace(/^#t=/, '');
    const show = (id) => { ['gc-loading', 'gc-bad', 'gc-ok', 'gc-done', 'gc-declined'].forEach((x) => { const el = $('#' + x); if (el) el.hidden = x !== id; }); };
    const form = $('#gc-form'); const msg = (text, tone) => { const el = $('#gc-msg'); if (!el) return; el.hidden = !text; el.textContent = text || ''; el.className = 'auth2-note ' + (tone || ''); };

    const check = async () => {
      if (!token || token.length < 20) { title.textContent = 'Link missing'; $('#gc-bad-text').textContent = 'This page needs the link from the consent email (it ends in ?t=…). Ask the student to send the request again.'; show('gc-bad'); return; }
      try {
        const out = await callGuardian({ action: 'inspect', token }, null);
        if (!out.ok) {
          const c = String(out.body.error || '');
          title.textContent = c === 'not-found' ? 'Link not recognised' : 'Link problem';
          $('#gc-bad-text').textContent = c === 'not-found' ? 'This consent link is not valid. Ask the student to send a new request from their Parent consent page.' : 'Could not check this link (' + c.slice(0, 40) + '). Please try again in a moment.';
          show('gc-bad'); return;
        }
        const b = out.body;
        if (b.status === 'approved') { title.textContent = 'Already confirmed'; show('gc-done'); return; }
        if (b.status === 'declined') { show('gc-declined'); return; }
        if (b.status === 'revoked') { title.textContent = 'Consent withdrawn'; $('#gc-bad-text').textContent = 'Consent was withdrawn by the student. Nothing is active right now.'; show('gc-bad'); return; }
        if (b.status === 'expired') { title.textContent = 'Link expired'; $('#gc-bad-text').textContent = 'This link has expired (it is valid for 7 days). Ask the student to send a new request.'; show('gc-bad'); return; }
        // pending
        $('#gc-who').textContent = 'You are confirming this request as ' + (b.guardian_name || 'guardian') + ' (' + (b.guardian_email || '') + ')' + (b.relationship ? ' · ' + b.relationship : '') + (b.child_dob ? ' · child DOB ' + b.child_dob : '');
        try { $('#gc-exp').textContent = 'Link expires: ' + new Date(b.expires_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + '. The 6-digit code was sent to your email.'; } catch (e) {}
        show('gc-ok'); if (form) form.hidden = false;
      } catch (err) {
        title.textContent = 'Could not check this link';
        $('#gc-bad-text').textContent = 'Check your internet connection and open the link again.';
        show('gc-bad');
      }
    };
    check();

    if (form) form.addEventListener('submit', async (e) => {
      e.preventDefault();
      msg('');
      const confirmed = $('#gc-confirm') && $('#gc-confirm').checked;
      const otp = ($('#gc-otp').value || '').replace(/\D/g, '');
      if (!confirmed) { msg('Please tick the box to confirm you are the parent or guardian.', 'err'); return; }
      if (!/^\d{6}$/.test(otp)) { msg('Enter the 6-digit code from the email.', 'err'); return; }
      const btn = $('#gc-submit'); setBusy(btn, true, 'Confirming');
      try {
        const out = await callGuardian({ action: 'confirm', token, otp, name_confirmed: true, statement_version: '1.0', statement_hash: 'guardian-consent-v1-2026-12-16', user_agent: (navigator.userAgent || '').slice(0, 250) }, null);
        setBusy(btn, false);
        if (!out.ok) {
          const c = String(out.body.error || '');
          const map = { 'otp-wrong': 'That code is not right — check the latest email and try again.', 'otp-expired': 'That code has expired. Tap “Send a new one” below.', 'too-many-attempts': 'Too many wrong tries. Ask the student to send a fresh request.', expired: 'This link has expired. Ask the student to send a new request.', 'not-confirmed': 'Please tick the confirmation box.' };
          msg(map[c] || 'Could not confirm (' + c.slice(0, 40) + '). Please try again.', 'err'); return;
        }
        form.hidden = true; title.textContent = 'Consent confirmed'; show('gc-done');
      } catch (err) { setBusy(btn, false); msg('Could not confirm — check your internet and try again.', 'err'); }
    });

    const resend = $('#gc-resend');
    if (resend) resend.addEventListener('click', async () => {
      resend.disabled = true; msg('Sending a new code…', '');
      try {
        const out = await callGuardian({ action: 'issue_otp', token }, null);
        if (!out.ok) { msg('Could not send a new code (' + String(out.body.error || '').slice(0, 30) + ').', 'err'); }
        else if (out.body.email_sent) msg('New code sent — check your email (valid 15 minutes).', 'ok');
        else msg('New code: ' + (out.body.otp || '—') + ' (valid 15 minutes).', 'ok');
      } catch (e) { msg('Could not send a new code — try again.', 'err'); }
      resend.disabled = false;
    });

    const decline = $('#gc-decline');
    if (decline) decline.addEventListener('click', async () => {
      if (!window.confirm('Decline this consent request? The student’s account stays on hold.')) return;
      decline.disabled = true;
      try {
        const out = await callGuardian({ action: 'decline', token }, null);
        if (out.ok) { if (form) form.hidden = true; show('gc-declined'); }
        else msg('Could not decline (' + String(out.body.error || '').slice(0, 30) + ').', 'err');
      } catch (e) { msg('Could not decline — try again.', 'err'); }
      decline.disabled = false;
    });
  }

  /* ---------- under-18 hold gate for the app pages ---------- */
  function guardianHoldHtmlUNUSED(profile) {
    const email = (profile && profile.guardian_email) || 'your guardian';
    return `<div style="max-width:560px;margin:24px auto;padding:22px 22px 20px;border:1.5px solid var(--ink,#141414);border-radius:18px;background:#fff;box-shadow:5px 5px 0 var(--line,#e3dcca)">
      <span class="tag butter" style="margin-bottom:8px;display:inline-block">Under 18 · consent on hold</span>
      <h2 style="margin:0 0 8px;font-family:var(--font-display,sans-serif)">One last step — a parent or guardian needs to confirm</h2>
      <p style="margin:0 0 10px;font-weight:600;line-height:1.5">Your account is saved, and your pages will open as soon as your guardian confirms the consent request sent to <b>${esc(email)}</b>.</p>
      <p style="margin:0 0 14px;font-size:.86rem;color:var(--ink-soft,#5b5b5b)">DPDP Act 2023 §9 — children (13–17) need verifiable parental consent before the app opens. Nothing is shared with anyone else.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn primary sm" href="parental-consent.html">Send / resend request</a>
        <a class="btn sm ghost" href="account.html">Account &amp; data</a>
      </div>
    </div>`;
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
        if (u) { try { await u.reload(); } catch (e) {} if (a.currentUser) { await syncProfile(a.currentUser); } }
        showMsg(form, 'Email verified — welcome to Personal Life OS!', 'ok', 'verify-msg');
        setTimeout(() => { finish(a.currentUser); }, 900);
      }).catch(async (err) => {
        // The link may already have been applied by Firebase's own action page (same link, handled there)
        const u = a.currentUser;
        if (u) {
          try { await u.reload(); } catch (e) {}
          if (u.emailVerified) {
            setBusy(btn, false);
            await syncProfile(u);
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
        if (u.emailVerified) {
          await ensureClaim(u);
          await syncProfile(u);
          setBusy(btn, false);
          const draft = loadDraft(u.uid) || {};
          showMsg(form, 'Email verified — welcome to Personal Life OS!', 'ok', 'verify-msg');
          setTimeout(async () => {
            if (draft.guardian_required) { window.location.href = 'parental-consent.html'; return; }
            await routeAfterAuth(u, false);
          }, 500);
        } else {
          setBusy(btn, false);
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

  /* ---------- Step 18: passkey (WebAuthn) login — passwordless admin path ---------- */
  const PK_OPTS = (cfg) => ({ apikey: CFG.key, 'Content-Type': 'application/json' });
  async function adminApi(action, body) {
    const res = await fetch(CFG.url + '/functions/v1/admin-api', {
      method: 'POST', headers: PK_OPTS(),
      body: JSON.stringify(Object.assign({ action }, body || {})),
    });
    let data = {}; try { data = await res.json(); } catch (e) {}
    return { ok: res.ok && !data.error, status: res.status, data };
  }
  const b64uToBytes = (s) => {
    const pad = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(pad + '='.repeat((4 - (pad.length % 4)) % 4)), (c) => c.charCodeAt(0));
  };
  const bytesToB64u = (buf) => btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(buf)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function passkeyLogin(email, msg) {
    if (!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.get)) {
      msg('Is browser/device me passkey support nahi hai.', 'err'); return null;
    }
    const begin = await adminApi('passkey.begin', { email: email || '' });
    if (!begin.ok) { msg('Passkey login start nahi hua: ' + ((begin.data || {}).error || begin.status), 'err'); return null; }
    const b = begin.data;
    const allow = (b.allowCredentials || []).map((c) => ({ type: 'public-key', id: b64uToBytes(c.id), transports: c.transports }));
    let cred;
    try {
      cred = await navigator.credentials.get({
        publicKey: {
          challenge: b64uToBytes(b.challenge),
          rpId: b.rpId,
          timeout: b.timeout || 60000,
          userVerification: b.userVerification || 'preferred',
          allowCredentials: allow.length ? allow : undefined,
        },
      });
    } catch (e) {
      msg('Passkey cancel ho gaya ya fail hua — dobara try karo.', 'err'); return null;
    }
    if (!cred) { msg('Passkey nahi mila — dobara try karo.', 'err'); return null; }
    const resp = cred.response;
    const payload = {
      id: cred.id,
      clientDataJSON: bytesToB64u(resp.clientDataJSON),
      authenticatorData: bytesToB64u(resp.authenticatorData),
      signature: bytesToB64u(resp.signature),
      userHandle: resp.userHandle ? bytesToB64u(resp.userHandle) : undefined,
    };
    let fin = await adminApi('passkey.finish', payload);
    /* TOTP bhi enrolled hai to 6-digit code alag se chahiye (server "totp-required" deta hai). */
    if (!fin.ok && (fin.data || {}).error === 'totp-required') {
      const code = window.prompt('Is account par 2-step verification (authenticator) bhi on hai. 6-digit code daalo:') || '';
      if (!code) { msg('TOTP code ke bina passkey login poora nahi hoga.', 'err'); return null; }
      fin = await adminApi('passkey.finish', Object.assign({ code }, payload));
    }
    if (!fin.ok) {
      const er = (fin.data || {}).error || fin.status;
      const map = { 'totp-invalid': 'Authenticator code galat hai.', 'bad-passkey': 'Ye passkey is admin ke liye registered nahi hai.', 'replayed': 'Passkey response purana tha — dobara try karo.', 'bad-challenge': 'Passkey session expire ho gaya — dobara try karo.' };
      msg(map[er] || ('Passkey login fail: ' + er), 'err'); return null;
    }
    try { sessionStorage.setItem('zefox_admin_session_v1', fin.data.token); sessionStorage.setItem('zefox_admin_uid_v1', fin.data.uid || ''); } catch (e) {}
    return fin.data;
  }
  function initLoginPasskey() {
    const btn = $('#login-passkey'); if (!btn) return;
    /* Only show the passkey button when the browser supports WebAuthn. */
    if (!(window.PublicKeyCredential && navigator.credentials)) return;
    btn.hidden = false;
    const row = $('#passkey-row'); if (row) row.hidden = false;
    btn.addEventListener('click', async () => {
      const form = $('#login-form'); const email = (($('#login-email') || {}).value || '').trim().toLowerCase();
      const msg = (t, tone) => { if (form) showMsg(form, t, tone, 'login-msg'); };
      btn.disabled = true; const old = btn.textContent; btn.textContent = 'Waiting for passkey…';
      try {
        const out = await passkeyLogin(email, msg);
        if (!out) { btn.disabled = false; btn.textContent = old; return; }
        const nextQ = new URLSearchParams(location.search).get('next') || '';
        const allowed = ['today.html', 'admin.html', 'account.html', 'onboarding.html', 'quest.html', 'quests.html', 'focus.html', 'progress.html', 'timetable.html', 'tasks.html', 'study.html', 'habits.html', 'attendance.html', 'budget.html', 'insights.html', 'assistant.html', 'notes.html', 'exams.html', 'projects.html', 'travel.html', 'calendar.html', 'goals.html', 'vision.html', 'meals.html', 'routines.html', 'journal.html', 'cleaning.html', 'selfcare.html', 'toolkit.html', 'reminders.html', 'customize.html'];
        window.location.href = (allowed.indexOf(nextQ) >= 0) ? nextQ : 'admin.html';
      } catch (e) { msg('Passkey login fail hua — dobara try karo.', 'err'); btn.disabled = false; btn.textContent = old; }
    });
  }

  /* ---------- GOOGLE SIGN-IN (Firebase OAuth, Phase A1) ---------- */
  const GOOGLE_REDIR_KEY = 'lifeos_google_redir_v1';
  function isNativeCapacitor() {
    try { return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()); } catch (e) { return false; }
  }
  function setGoogleBusy(btn, busy, label) {
    if (!btn) return;
    const span = btn.querySelector('span');
    if (busy) {
      if (span) { btn.dataset.gLabel = btn.dataset.gLabel || span.textContent; span.textContent = label || 'Connecting to Google…'; }
      btn.disabled = true; btn.classList.add('is-busy');
    } else {
      btn.disabled = false; btn.classList.remove('is-busy');
      if (span && btn.dataset.gLabel) span.textContent = btn.dataset.gLabel;
    }
  }
  function friendlyGoogle(error) {
    const code = String((error && (error.code || error.message)) || '').toLowerCase();
    if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) return 'Google sign-in was cancelled.';
    if (code.includes('account-exists-with-different-credential')) return 'An account already exists with this email using a password — please log in with email & password instead.';
    if (code.includes('unauthorized-domain')) return 'Google sign-in is not authorised for this domain yet. Add this host under Firebase Console → Authentication → Settings → Authorized domains.';
    if (code.includes('operation-not-allowed')) return 'Google sign-in is not enabled yet. Turn on Google under Firebase Console → Authentication → Sign-in method, or use email & password.';
    if (code.includes('disallowed_useragent')) return 'Google blocks sign-in inside embedded browsers. Open this site in Chrome or sign in with email & password.';
    return friendly(error);
  }
  async function completeGoogleUser(user, mode, form, msgId, btn) {
    try {
      await ensureClaim(user);
      if (mode === 'signup') {
        const preName = (($('#su-name') || {}).value || user.displayName || '').trim();
        const preDob = ($('#dob') || {}).value || '';
        if (preName || preDob) {
          try { sessionStorage.setItem(ONB_KEY, JSON.stringify({ name: preName, dob: preDob, course: '', goal: '', areas: ['timetable', 'study'] })); } catch (e) {}
        }
        try {
          if (new URLSearchParams(location.search).get('plus') === '1' && CFG.url && CFG.key) {
            fetch(CFG.url + '/rest/v1/zefox_beta_feedback', { method: 'POST', headers: { apikey: CFG.key, Authorization: 'Bearer ' + CFG.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ kind: 'waitlist', message: 'Plus waitlist (Google signup)', email: user.email || null, page: 'signup.html?plus=1' }), keepalive: true }).catch(() => {});
          }
        } catch (e2) {}
      }
      setGoogleBusy(btn, false);
      showMsg(form, 'Signed in with Google — opening your space…', 'ok', msgId);
      setTimeout(() => { routeAfterAuth(user, false); }, 350);
    } catch (err) {
      setGoogleBusy(btn, false);
      showMsg(form, friendlyGoogle(err), 'err', msgId);
    }
  }
  function initGoogleAuth() {
    const btns = $$('[data-google-auth]');
    if (!btns.length) return;
    const a = auth();
    // Pick up the result if a previous click fell back to signInWithRedirect (popup blocked)
    if (a && typeof a.getRedirectResult === 'function') {
      const firstBtn = btns[0];
      const firstMode = (function () { try { const m = sessionStorage.getItem(GOOGLE_REDIR_KEY); sessionStorage.removeItem(GOOGLE_REDIR_KEY); return m || firstBtn.dataset.googleAuth || 'login'; } catch (e) { return firstBtn.dataset.googleAuth || 'login'; } })();
      const firstForm = firstBtn.closest('form');
      const firstMsgId = firstBtn.dataset.googleAuth === 'signup' ? 'signup-msg' : 'login-msg';
      a.getRedirectResult().then((res) => {
        if (res && res.user) completeGoogleUser(res.user, firstMode, firstForm, firstMsgId, firstBtn);
      }).catch((err) => {
        if (err && err.code && err.code !== 'auth/null-user') showMsg(firstForm, friendlyGoogle(err), 'err', firstMsgId);
      });
    }
    btns.forEach((btn) => {
      const mode = btn.dataset.googleAuth || 'login';
      const form = btn.closest('form');
      const msgId = mode === 'signup' ? 'signup-msg' : 'login-msg';
      btn.addEventListener('click', async () => {
        clearMsg(form, msgId);
        if (isNativeCapacitor()) {
          showMsg(form, 'Google sign-in works in Chrome/browser right now. Inside the Android app, please log in with email & password (native Google sign-in comes with the Play Store release).', 'info', msgId);
          return;
        }
        const inst = auth();
        const Provider = window.firebase && window.firebase.auth && window.firebase.auth.GoogleAuthProvider;
        if (!(inst && Provider)) {
          showMsg(form, 'Google sign-in is unavailable right now — please use email & password.', 'err', msgId);
          return;
        }
        const provider = new Provider();
        if (typeof provider.setCustomParameters === 'function') provider.setCustomParameters({ prompt: 'select_account' });
        setGoogleBusy(btn, true, 'Connecting to Google…');
        try {
          const cred = await inst.signInWithPopup(provider);
          if (!cred || !cred.user) { setGoogleBusy(btn, false); return; }
          await completeGoogleUser(cred.user, mode, form, msgId, btn);
        } catch (err) {
          const code = String((err && err.code) || '').toLowerCase();
          if ((code.includes('popup-blocked') || code.includes('operation-not-supported-in-this-environment')) && typeof inst.signInWithRedirect === 'function') {
            showMsg(form, 'Pop-up was blocked — redirecting to Google…', 'info', msgId);
            try { sessionStorage.setItem(GOOGLE_REDIR_KEY, mode); } catch (e) {}
            try { await inst.signInWithRedirect(provider); return; } catch (rErr) {
              setGoogleBusy(btn, false); showMsg(form, friendlyGoogle(rErr), 'err', msgId); return;
            }
          }
          setGoogleBusy(btn, false);
          showMsg(form, friendlyGoogle(err), 'err', msgId);
        }
      });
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
        await ensureClaim(u);
        await syncProfile(u);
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


  /* ---------- app-page gate: under-18 accounts stay on hold until guardian consent is verified ---------- */
  function initMinorGate() {
    if (!document.querySelector('.app-wrap')) return; // only signed-in app pages
    const a = auth(); if (!a) return;
    const escHtml = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const hold = (email) => {
      const main = document.querySelector('.app-main') || document.body;
      if (document.getElementById('minor-hold')) return;
      const box = document.createElement('div');
      box.id = 'minor-hold';
      box.innerHTML = `<div style="max-width:560px;margin:24px auto;padding:22px 22px 20px;border:1.5px solid var(--ink,#141414);border-radius:18px;background:#fff;box-shadow:5px 5px 0 var(--line,#e3dcca)">
        <span class="tag butter" style="margin-bottom:8px;display:inline-block">Under 18 · consent on hold</span>
        <h2 style="margin:0 0 8px;font-family:var(--font-display,sans-serif)">One last step — a parent or guardian needs to confirm</h2>
        <p style="margin:0 0 10px;font-weight:600;line-height:1.5">Your account is saved, and your pages will open as soon as your guardian confirms the consent request sent to <b>${escHtml(email || 'your guardian')}</b>.</p>
        <p style="margin:0 0 14px;font-size:.86rem;color:var(--ink-soft,#5b5b5b)">DPDP Act 2023 §9 — children (13–17) need verifiable parental consent before the app opens. Nothing is shared with anyone else.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a class="btn primary sm" href="parental-consent.html">Send / resend request</a>
          <a class="btn sm ghost" href="account.html">Account &amp; data</a>
        </div>
      </div>`;
      const kids = Array.from(main.children).filter((el) => el.id !== 'minor-hold' && !el.classList.contains('app-head') && !el.classList.contains('app-lite-note'));
      kids.forEach((el) => { el.dataset.holdHidden = el.hidden ? '1' : '0'; el.hidden = true; });
      const head = main.querySelector('.app-head');
      if (head) head.insertAdjacentElement('afterend', box); else main.prepend(box);
    };
    a.onAuthStateChanged(async (user) => {
      if (!user) return;
      try {
        const draft = loadDraft(user.uid) || {};
        await ensureClaim(user);
        const token = await user.getIdToken?.();
        const res = await fetch(CFG.url + '/rest/v1/zefox_profiles?id=eq.' + encodeURIComponent(user.uid) + '&select=age_band,consent_status,guardian_email,onboarding_completed_at&limit=1', { headers: { apikey: CFG.key, Authorization: 'Bearer ' + token } });
        const row = res.ok ? (await res.json())[0] : null;
        const ageBand = (row && row.age_band) || draft.age_band;
        const consent = (row && row.consent_status) || draft.consent_status;
        if (ageBand === 'minor_self' && consent !== 'guardian_verified') { hold((row && row.guardian_email) || draft.guardian_email); return; }
        const curPage = (location.pathname.split('/').pop() || '').toLowerCase();
        if (res.ok && isGoogleUser(user) && !ageBand && !(row && row.onboarding_completed_at) && curPage !== 'account.html' && curPage !== 'parental-consent.html') {
          window.location.replace('onboarding-classic.html?complete=1');
        }
      } catch (e) { /* offline — do not block */ }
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
      if (sub) sub.textContent = 'You’re logged in to Personal Life OS — your planner is ready.';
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
        // under-18: nudge to the guardian step until consent is verified
        (async () => {
          try {
            if (draft.consent_status === 'guardian_verified') return;
            const tok = await user.getIdToken();
            const res = await fetch(CFG.url + '/rest/v1/zefox_profiles?id=eq.' + encodeURIComponent(user.uid) + '&select=consent_status&limit=1', { headers: { apikey: CFG.key, Authorization: 'Bearer ' + tok } });
            const row = res.ok ? (await res.json())[0] : null;
            if (row && row.consent_status === 'guardian_verified') return;
            const td = $('#done-today'); if (td) { td.textContent = 'Send guardian request'; td.setAttribute('href', 'parental-consent.html'); }
          } catch (e) {}
        })();
      }
    });
    if (outBtn) outBtn.addEventListener('click', async () => {
      try { if (window.ZefoxOfflineDB) await window.ZefoxOfflineDB.clearAll(); } catch (e) {}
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
    const qs = new URLSearchParams(window.location.search);
    const editMode = qs.get('edit') === '1';
    const completeMode = qs.get('complete') === '1';
    const title = $('#onb-title'); const sub = $('#onb-sub');
    const dots = $$('#onb-progress span'); const stepnum = $('#onb-stepnum');
    const backBtn = $('#onb-back'); const nextBtn = $('#onb-next');
    const ageOut = $('#onb-age-result'); const minorRow = $('#onb-minor-row'); const minorAck = $('#onb-minor-ack');
    const termsRow = $('#onb-terms-row'); const termsAck = $('#onb-terms');
    if (termsRow && completeMode) termsRow.hidden = false;
    const nameInput = $('#onb-name'); const dobInput = $('#onb-dob'); const courseInput = $('#onb-course'); const goalInput = $('#onb-goal');
    const areaBoxes = $$('#onb-areas input');
    const TITLES = {
      1: completeMode
        ? ['One quick check before you start', 'Confirm your name first, then your date of birth & Terms (DPDP age check).']
        : ['First, what should we call you?', 'Pick the name you want to see on your Today page. You can change it later.'],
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
        if (completeMode && termsAck && !termsAck.checked) { showMsg(form, 'Please accept the Terms of Service and Privacy Policy to continue.', 'err', 'onb-msg'); return; }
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
        if (age < 18 && !editMode) { try { await recordConsent(user, '1.0', 'u18-decl-v1-2026-12-16'); } catch (eC) {} }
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
        if (saved) { showMsg(form, age < 18 ? 'Saved — next: a parent or guardian confirms by email.' : 'Saved — opening your Today page…', 'ok', 'onb-msg'); setTimeout(() => { window.location.href = age < 18 ? 'parental-consent.html' : 'today.html'; }, 500); }
        else { showMsg(form, age < 18 ? 'Saved on this device, but cloud sync failed — continuing to parental consent…' : 'Saved on this device, but the cloud save did not go through. Opening your Today page anyway…', 'ok', 'onb-msg'); setTimeout(() => { window.location.href = age < 18 ? 'parental-consent.html' : 'today.html'; }, 900); }
      } catch (err) { setBusy(nextBtn, false); showMsg(form, friendly(err), 'err', 'onb-msg'); }
    });
  }

  /* ---------- SIGNED-IN NAV (all public pages): show Today + Log out instead of Log in ---------- */
  function initNavAuth() {
    const authBox = $('#pnav-auth'); const userBox = $('#pnav-user');
    const a = auth();
    if (!a || !authBox || !userBox) return;
    const fill = (user) => {
      if (!user) { authBox.hidden = false; userBox.hidden = true; return; }
      const draft = loadDraft(user.uid) || {};
      const name = user.displayName || draft.full_name || '';
      const nm = $('#pnav-user-name'); if (nm) nm.textContent = name ? name.split(' ')[0] : 'Today';
      const av = $('#pnav-user-av'); if (av) av.textContent = initialsOf(name || 'OS');
      authBox.hidden = true; userBox.hidden = false;
    };
    a.onAuthStateChanged(fill);
    const lo = $('#pnav-logout');
    if (lo) lo.addEventListener('click', async () => { try { if (window.ZefoxOfflineDB) await window.ZefoxOfflineDB.clearAll(); } catch (e) {} try { await a.signOut(); } catch (e) {} fill(null); window.location.href = 'index.html'; });
  }

  /* ---------- TODAY / APP GATE (the page data is handled by app-lite.js) ---------- */
  function initToday() {
    const hello = $('#today-hello'); if (!hello) return;
    const a = auth();
    if (!a) { const guest = $('#today-guest'); if (guest) guest.hidden = false; hello.textContent = 'Space unavailable'; return; }
    const cur = (location.pathname.split('/').pop() || 'today.html');
    const next = encodeURIComponent(cur + (location.search || ''));
    a.onAuthStateChanged((user) => {
      if (!user) window.location.replace('login.html?next=' + next);
    });
  }

  function syncDobMax() {
    const d = new Date();
    const today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    ['#dob', '#onb-dob'].forEach((sel) => { const el = $(sel); if (el) el.max = today; });
  }

  document.addEventListener('DOMContentLoaded', () => {
    syncDobMax();
    initEye(); initSlides(); initAgeGate(); initSignup(); initVerify(); initLogin(); initGoogleAuth(); initLoginPasskey(); initForgot(); initReset(); initDone(); initOnboarding(); initParentalConsent(); initGuardianConsent(); initToday(); initNavAuth(); initMinorGate();
  });
})();
