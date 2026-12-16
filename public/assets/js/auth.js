/* Personal Life OS — real auth (Supabase) for the public website.
   Pages: signup.html, login.html, verify.html, forgot-password.html, reset-password.html, auth-done.html

   Flow:
   - Signup: metadata { full_name, dob, age_band, guardian_required } → Supabase sends an 8-digit
     email OTP + confirmation link. Under-18 accounts are held at verify.html (DPDP §9) until a
     parent/guardian completes verifiable consent (next phase).
   - Verify: supabase.auth.verifyOtp({ type: 'email', email, token })  (8-digit code from the email)
   - Login: signInWithPassword → auth-done.html
   - Forgot: resetPasswordForEmail → email link → reset-password.html → updateUser({ password })
   - auth-done.html: shows signed-in user + sign out.

   If window.LIFEOS_SUPABASE is missing (config file blocked), preview mode keeps the old
   simulated behaviour so the site never appears broken. */
(function () {
  window.LIFEOS_AUTH = true; // tells public.js that real auth handlers are active
  const CFG = window.LIFEOS_SUPABASE || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  let client = null;
  function sb() {
    if (client) return client;
    if (!(CFG.url && CFG.key && window.supabase && window.supabase.createClient)) return null;
    try {
      client = window.supabase.createClient(CFG.url, CFG.key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
      });
    } catch (e) { client = null; }
    return client;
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
    el.className = (el.id === 'age-result' ? 'age-result' : 'auth2-note') + ' ' + (tone || 'info');
  }
  function clearMsg(form, id) {
    const el = msgEl(form, id); if (!el) return;
    el.hidden = true; el.textContent = ''; el.dataset.tone = '';
  }
  function friendly(error) {
    const m = String((error && (error.message || error.error_description)) || error || '').toLowerCase();
    if (m.includes('rate limit') || m.includes('too many')) return 'Too many attempts — wait a minute and try again.';
    if (m.includes('invalid login credentials')) return 'Email or password is not right. Try “Forgot password?” if you need a reset.';
    if (m.includes('email not confirmed') || m.includes('not confirmed')) return 'This email is not verified yet. Enter the code we emailed you on the verify page.';
    if (m.includes('already registered') || m.includes('already been registered') || m.includes('user already exists')) return 'This email already has an account — log in instead, or reset the password.';
    if (m.includes('token has expired') || m.includes('expired') || m.includes('invalid token') || m.includes('invalid otp')) return 'That code is wrong or has expired. Request a new code and try again.';
    if (m.includes('password should be') || m.includes('password is too short')) return 'Password is too short — use at least 8 characters.';
    if (m.includes('unable to validate email') || m.includes('invalid email') || m.includes('invalid format')) return 'That email address does not look right.';
    if (m.includes('failed to fetch') || m.includes('network')) return 'Network problem — check your internet and try again.';
    if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'New signups are paused right now. Please try again later.';
    return (error && error.message) ? error.message : 'Something went wrong — please try again.';
  }
  const PENDING_KEY = 'lifeos_pending_email_v1';
  const rememberPending = (email) => { try { sessionStorage.setItem(PENDING_KEY, email); } catch (e) {} };
  const pendingEmail = () => { try { return sessionStorage.getItem(PENDING_KEY) || ''; } catch (e) { return ''; } };
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const nextPage = (p) => p; // relative links on the same site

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

  /* ---------- illustration slides + social toast (same as before) ---------- */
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

      const c = sb();
      if (!c) { showMsg(form, 'Connection is not configured right now — please try again in a moment.', 'err', 'signup-msg'); return; }

      const minor = age < 18;
      rememberPending(email);
      setBusy(btn, true, 'Creating account');
      try {
        const { data, error } = await c.auth.signUp({
          email, password: pass,
          options: {
            emailRedirectTo: (CFG.siteUrl || '') + 'auth-done.html',
            data: {
              full_name: name,
              dob: dobVal,
              age_band: minor ? 'under18' : 'adult',
              guardian_required: minor ? true : false,
            },
          },
        });
        if (error) { setBusy(btn, false); showMsg(form, friendly(error), 'err', 'signup-msg'); return; }
        // If the email is already registered, Supabase returns an empty identities array
        const existing = data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0;
        if (existing) {
          setBusy(btn, false);
          showMsg(form, 'This email already has an account — log in instead, or reset the password.', 'err', 'signup-msg');
          return;
        }
        // If confirmation is ever turned off server-side, the user is already signed in
        if (data && data.session) {
          window.location.href = minor ? 'parental-consent.html' : 'auth-done.html';
          return;
        }
        setBusy(btn, false);
        showMsg(form, minor
          ? 'Check your inbox — enter the code we emailed you. After that, a parent or guardian completes consent (DPDP §9) before the account opens.'
          : 'Account created — check your inbox for the 8-digit code (or the confirmation link).', 'ok', 'signup-msg');
        setTimeout(() => { window.location.href = 'verify.html' + (minor ? '#under18' : ''); }, 700);
      } catch (err) {
        setBusy(btn, false); showMsg(form, friendly(err), 'err', 'signup-msg');
      }
    });
  }

  /* ---------- VERIFY (8-digit code) ---------- */
  function initVerify() {
    const form = $('#verify-form'); if (!form) return;
    const btn = $('#verify-submit');
    const codeInput = $('#v-code');
    const emailShow = $('#verify-email');
    const pending = pendingEmail();
    if (emailShow) emailShow.textContent = pending || 'your email';
    const emailWrap = $('#v-emailwrap'); const emailInput = $('#v-email');
    if (!pending && emailWrap) { emailWrap.hidden = false; if (emailInput) emailInput.value = ''; }
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(form, 'verify-msg');
      const email = pending || (($('#v-email') || {}).value || '').trim().toLowerCase();
      const token = (codeInput && codeInput.value || '').replace(/\s+/g, '');
      if (!emailOk(email)) { showMsg(form, 'We lost track of which email to verify — go back to signup, or enter your email below.', 'err', 'verify-msg'); return; }
      if (!/^\d{6,10}$/.test(token)) { showMsg(form, 'Enter the 8-digit code from the email.', 'err', 'verify-msg'); codeInput && codeInput.focus(); return; }
      const c = sb();
      if (!c) { showMsg(form, 'Connection is not configured right now — please try again in a moment.', 'err', 'verify-msg'); return; }
      setBusy(btn, true, 'Verifying');
      try {
        const { data, error } = await c.auth.verifyOtp({ email, token, type: 'email' });
        if (error) {
          setBusy(btn, false);
          showMsg(form, friendly(error), 'err', 'verify-msg');
          return;
        }
        const meta = (data && data.user && data.user.user_metadata) || {};
        setBusy(btn, false);
        if (meta.guardian_required || meta.age_band === 'under18') {
          showMsg(form, 'Email verified. Because this account is under 18, a parent or guardian now needs to give verifiable consent (DPDP Act §9) before the account opens.', 'ok', 'verify-msg');
          setTimeout(() => { window.location.href = 'parental-consent.html'; }, 900);
        } else {
          showMsg(form, 'Email verified — welcome to Personal Life OS!', 'ok', 'verify-msg');
          setTimeout(() => { window.location.href = 'auth-done.html'; }, 600);
        }
      } catch (err) {
        setBusy(btn, false); showMsg(form, friendly(err), 'err', 'verify-msg');
      }
    });
    const resend = $('#verify-resend');
    if (resend) resend.addEventListener('click', async (e) => {
      e.preventDefault(); clearMsg(form, 'verify-msg');
      const email = pending || (($('#v-email') || {}).value || '').trim().toLowerCase();
      if (!emailOk(email)) { showMsg(form, 'Enter the email address you signed up with.', 'err', 'verify-msg'); emailInput && emailInput.focus(); return; }
      const c = sb(); if (!c) return;
      resend.textContent = 'Sending…';
      try {
        const { error } = await c.auth.resend({ type: 'signup', email, options: { emailRedirectTo: (CFG.siteUrl || '') + 'auth-done.html' } });
        resend.textContent = 'Resend code';
        if (error) { showMsg(form, friendly(error), 'err', 'verify-msg'); return; }
        showMsg(form, 'A fresh code is on its way to ' + email + '.', 'ok', 'verify-msg');
      } catch (err) { resend.textContent = 'Resend code'; showMsg(form, friendly(err), 'err', 'verify-msg'); }
    });
    if (codeInput) codeInput.addEventListener('input', () => {
      codeInput.value = codeInput.value.replace(/[^\d]/g, '').slice(0, 10);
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
      const c = sb();
      if (!c) { showMsg(form, 'Connection is not configured right now — please try again in a moment.', 'err', 'login-msg'); return; }
      setBusy(btn, true, 'Logging in');
      try {
        const { data, error } = await c.auth.signInWithPassword({ email, password: pass });
        if (error) { setBusy(btn, false); showMsg(form, friendly(error), 'err', 'login-msg'); return; }
        const meta = (data && data.user && data.user.user_metadata) || {};
        setBusy(btn, false);
        if (meta.guardian_required || meta.age_band === 'under18') {
          showMsg(form, 'This account is under 18 — parent consent still has to be completed. Taking you there now…', 'ok', 'login-msg');
          setTimeout(() => { window.location.href = 'parental-consent.html'; }, 700);
          return;
        }
        showMsg(form, 'Logged in — taking you to your dashboard…', 'ok', 'login-msg');
        setTimeout(() => { window.location.href = 'auth-done.html'; }, 500);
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
      const c = sb(); if (!c) { showMsg(form, 'Connection is not configured right now — please try again in a moment.', 'err', 'forgot-msg'); return; }
      setBusy(btn, true, 'Sending link');
      try {
        const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: (CFG.siteUrl || '') + 'reset-password.html' });
        setBusy(btn, false);
        if (error) { showMsg(form, friendly(error), 'err', 'forgot-msg'); return; }
        showMsg(form, 'If that email belongs to an account, a reset link is on its way. Open it on this device to choose a new password.', 'ok', 'forgot-msg');
      } catch (err) { setBusy(btn, false); showMsg(form, friendly(err), 'err', 'forgot-msg'); }
    });
  }

  /* ---------- RESET PASSWORD (arrive from the email link) ---------- */
  function initReset() {
    const form = $('#reset-form'); if (!form) return;
    const btn = $('#reset-submit');
    const c = sb();
    if (!c) { showMsg(form, 'Connection is not configured right now.', 'err', 'reset-msg'); return; }
    let ready = false;
    // Supabase puts the recovery session in the URL (hash or ?code=). The client picks it up on load.
    c.auth.getSession().then(({ data }) => {
      if (data && data.session) { ready = true; return; }
      // If PKCE code is still being exchanged, listen for the auth event.
      c.auth.onAuthStateChange((evt, session) => { if (session) ready = true; });
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearMsg(form, 'reset-msg');
      const p1 = ($('#rp-pass') || {}).value || '';
      const p2 = ($('#rp-pass2') || {}).value || '';
      if (p1.length < 8) { showMsg(form, 'Password needs at least 8 characters.', 'err', 'reset-msg'); return; }
      if (p1 !== p2) { showMsg(form, 'Both passwords need to match.', 'err', 'reset-msg'); return; }
      const { data: sess } = await c.auth.getSession();
      if (!sess || !sess.session) {
        showMsg(form, 'This reset link has expired or was already used. Request a fresh link from “Forgot password?”.', 'err', 'reset-msg');
        return;
      }
      setBusy(btn, true, 'Saving');
      try {
        const { error } = await c.auth.updateUser({ password: p1 });
        setBusy(btn, false);
        if (error) { showMsg(form, friendly(error), 'err', 'reset-msg'); return; }
        showMsg(form, 'Password updated. You are logged in — taking you to your dashboard…', 'ok', 'reset-msg');
        setTimeout(() => { window.location.href = 'auth-done.html'; }, 700);
      } catch (err) { setBusy(btn, false); showMsg(form, friendly(err), 'err', 'reset-msg'); }
    });
  }

  /* ---------- AUTH DONE: signed-in state ---------- */
  function initDone() {
    const nameEl = $('#done-name'); if (!nameEl) return;
    const emailEl = $('#done-email');
    const outBtn = $('#done-logout');
    const c = sb();
    if (!c) { nameEl.textContent = 'Signed in'; return; }
    c.auth.getSession().then(({ data }) => {
      const s = data && data.session;
      const tag = $('#done-tag'); const sub = $('#done-sub');
      if (!s) {
        nameEl.textContent = 'You are not logged in';
        if (tag) { tag.textContent = 'Signed out'; tag.className = 'tag'; }
        if (sub) sub.textContent = 'Log in to pick up where you left off.';
        if (outBtn) outBtn.hidden = true;
        const lg = $('#done-login'); if (lg) lg.hidden = false;
        const hm = $('#done-home'); if (hm) hm.hidden = true;
        const box = $('#done-box'); if (box) box.classList.add('guest');
        return;
      }
      const meta = (s.user && s.user.user_metadata) || {};
      if (tag) tag.textContent = 'Signed in';
      if (sub) sub.textContent = 'You’re logged in to Personal Life OS. The full app is the next build phase — your account is ready for it.';
      nameEl.textContent = meta.full_name ? ('Welcome, ' + meta.full_name + '!') : 'Welcome!';
      if (emailEl) emailEl.textContent = (s.user && s.user.email) || '';
      if (outBtn) outBtn.hidden = false;
      const fine = $('#done-fine');
      if (fine) fine.innerHTML = 'Please verify your email if you haven’t already — <a href="verify.html">enter the code here</a>. · <a href="privacy.html">Privacy</a> · <a href="terms.html">Terms</a>';
      if (meta.age_band === 'under18') {
        const note = $('#done-age-note'); if (note) note.hidden = false;
      }
    });
    if (outBtn) outBtn.addEventListener('click', async () => {
      await c.auth.signOut();
      window.location.href = 'login.html';
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initEye(); initSlides(); initAgeGate(); initSignup(); initVerify(); initLogin(); initForgot(); initReset(); initDone();
  });
})();
