/* Personal Life OS — Second Brain Quest 2.0 shared helpers (Step 20).
   Loaded on every signed-in app page, after quest.js.
   Does: theme + settings application, sidebar section toggles, header chips (streak / coins / level / reminders),
   XP toast + optional sound blip, backup / restore, and exposes window.ZefoxQ2 helpers for quest-modules.js.
   XP, coins and badges are motivational only — no money value, no sharing. */
(function () {
  const CFG = window.LIFEOS_SUPABASE || {};
  const CORE = window.ZefoxQuestCore || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const todayISO = () => iso(new Date());
  const addDays = (dstr, n) => { const p = String(dstr).split('-').map(Number); const d = new Date(Date.UTC(p[0], p[1] - 1, p[2])); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const dayOfWeek = (dstr) => { const p = String(dstr).split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay(); };
  const fmtTime = (t) => String(t || '').slice(0, 5);
  const fmt12 = (t) => { const [h, m] = fmtTime(t).split(':').map(Number); if (isNaN(h)) return ''; const ap = h >= 12 ? 'PM' : 'AM'; return (h % 12 || 12) + ':' + pad(m || 0) + ' ' + ap; };
  const fmtDate = (dstr) => { if (!dstr) return ''; const p = String(dstr).slice(0, 10).split('-').map(Number); const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2])); return dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
  const fmtDateLong = (dstr) => { if (!dstr) return ''; const p = String(dstr).slice(0, 10).split('-').map(Number); const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2])); return dt.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); };
  const money = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
  const monthStart = (dstr) => String(dstr).slice(0, 8) + '01';
  const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };

  /* ---------- auth + REST ---------- */
  function auth() {
    try {
      if (typeof window.LIFEOS_GET_AUTH === 'function') {
        const shared = window.LIFEOS_GET_AUTH();
        if (shared) return shared;
      }
      if (!window.firebase) return null;
      if (!(window.firebase.apps && window.firebase.apps.length)) {
        const FB = CFG.firebase || {};
        if (!(FB.apiKey && FB.projectId)) return null;
        window.firebase.initializeApp({
          apiKey: FB.apiKey, authDomain: FB.authDomain, projectId: FB.projectId,
          storageBucket: FB.storageBucket, messagingSenderId: FB.messagingSenderId, appId: FB.appId,
        });
      }
      return window.firebase.auth();
    } catch (e) { return null; }
  }
  async function headers(user, extra) {
    const token = await user.getIdToken();
    return Object.assign({ apikey: CFG.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, extra || {});
  }
  async function api(method, path, user, body, prefer) {
    const h = await headers(user, prefer ? { Prefer: prefer } : undefined);
    const res = await fetch(CFG.url + '/rest/v1/' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!res.ok) { let t = ''; try { t = await res.text(); } catch (e) {} throw new Error('api-' + res.status + ':' + t.slice(0, 120)); }
    const txt = await res.text();
    if (!txt) return null;
    try { return JSON.parse(txt); } catch (e) { return null; }
  }
  const get = (path, user) => api('GET', path, user);
  const post = (path, user, body, prefer) => api('POST', path, user, body, prefer || 'return=representation');
  const patch = (path, user, body) => api('PATCH', path, user, body, 'return=minimal');
  const del = (path, user) => api('DELETE', path, user, undefined, 'return=minimal');

  function note(id, text, tone) {
    const el = typeof id === 'string' ? $(id) : id; if (!el) return;
    el.hidden = !text; el.textContent = text || ''; el.className = 'auth2-note ' + (tone || '');
    clearTimeout(el._t); if (text) el._t = setTimeout(() => { el.hidden = true; }, 4500);
  }

  /* ---------- XP ledger (same rules as quest.js; idempotent 3-col conflict) ---------- */
  async function award(user, reason, amount, refId, day) {
    if (!user || amount == null) return;
    try {
      await api('POST', 'zefox_xp_events?on_conflict=user_id,reason,ref_id', user,
        { user_id: user.uid, amount: Math.round(amount), reason, ref_id: refId == null ? null : String(refId).slice(0, 80), day: day || todayISO() },
        'resolution=ignore-duplicates,return=minimal');
    } catch (e) { /* never block the user's action on the ledger */ }
  }

  /* ---------- toast + optional sound ---------- */
  let toastEl = null, toastT = null;
  function toast(text) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'q-toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite'); document.body.appendChild(toastEl); }
    toastEl.textContent = text; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }
  function xpToast(amount, label) {
    toast('+' + amount + ' XP' + (label ? ' — ' + label : ''));
    blip();
  }
  let audioCtx = null;
  function blip() {
    try {
      if (!settings.sound) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      audioCtx = audioCtx || new AC();
      const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = 660;
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.05, audioCtx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.18);
      o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.2);
    } catch (e) { /* sound is optional */ }
  }

  /* ---------- theme + settings (local cache first, then cloud) ---------- */
  const LS_KEY = 'zefox_q2_settings';
  const DEFAULT_SECTIONS = {
    home_missions: true, home_checkin: true, home_top3: true, home_braindump: true, home_plan: true,
    home_xp: true, home_vision: true, home_reminders: true, home_wins: true,
    nav_calendar: true, nav_goals: true, nav_vision: false, nav_meals: false, nav_routines: true,
    nav_journal: true, nav_cleaning: false, nav_selfcare: false, nav_toolkit: true,
    nav_notes: false, nav_exams: false, nav_projects: false, nav_travel: false,
  };
  const DEFAULT_SETTINGS = {
    theme: 'zefox-clean', style: 'soft', title_font: 'display', background: 'plain', banner_icon: '🌙',
    sections: Object.assign({}, DEFAULT_SECTIONS), language: 'hinglish', currency: 'INR', sound: true, name: '',
  };
  let settings = Object.assign({}, DEFAULT_SETTINGS);
  try { const raw = localStorage.getItem(LS_KEY); if (raw) Object.assign(settings, JSON.parse(raw) || {}); } catch (e) {}
  settings.sections = Object.assign({}, DEFAULT_SECTIONS, settings.sections || {});

  const THEME_FALLBACK = {
    'zefox-clean': ['#fbe9a6', '#f6efdf', '#141414', '#fdf9f0'],
    'lavender-cloud': ['#e5e0fb', '#dce9fb', '#7c66e0', '#ffffff'], blossom: ['#f9d0e2', '#f9d9e1', '#d9558f', '#ffffff'],
    'powder-blue': ['#cfe2fb', '#e3f0ff', '#3f7dd9', '#ffffff'], matcha: ['#d2ead8', '#e3f1e4', '#3f8f5f', '#ffffff'],
    butter: ['#fbe9a6', '#fbe0c6', '#c98a12', '#141414'], mocha: ['#e2cfbd', '#eeded1', '#8a5a3c', '#ffffff'],
    cherry: ['#fbd2d2', '#fde3e3', '#d43c3c', '#ffffff'], 'grape-classic': ['#d9d3fb', '#e8ddff', '#6c4ad6', '#ffffff'],
  };
  function applyTheme() {
    const root = document.querySelector('.app-mode') || document.body;
    const themeKey = settings.theme && THEME_FALLBACK[settings.theme] ? settings.theme : 'zefox-clean';
    root.setAttribute('data-theme', themeKey);
    root.setAttribute('data-style', settings.style || 'soft');
    root.setAttribute('data-bg', settings.background || 'plain');
    const f = document.documentElement.style;
    const t = THEME_FALLBACK[themeKey];
    f.setProperty('--c-secondary', t[0]); f.setProperty('--c-tertiary', t[1]); f.setProperty('--c-accent', t[2]); f.setProperty('--c-accent-ink', t[3]);
    const fonts = { display: "'Archivo Black', system-ui, sans-serif", serif: "Georgia, 'Times New Roman', serif", sans: "system-ui, -apple-system, 'Segoe UI', sans-serif", mono: "ui-monospace, 'SF Mono', Menlo, monospace" };
    f.setProperty('--font-display', fonts[settings.title_font] || fonts.display);
    /* section toggles: hide disabled home blocks + sidebar links */
    Object.keys(DEFAULT_SECTIONS).forEach((key) => {
      const on = settings.sections[key] !== false;
      $$('[data-nav="' + key.replace('nav_', '') + '"]').forEach((el) => { el.hidden = !on; });
      $$('main [data-sec="' + key + '"]').forEach((el) => { el.hidden = !on; });
    });
    /* CSS-driven background pattern */
    document.body.classList.forEach((c) => { if (c.indexOf('bg-') === 0) document.body.classList.remove(c); });
    if (settings.background && settings.background !== 'plain') document.body.classList.add('bg-' + settings.background);
    applyHomeBanner();
  }
  function applyHomeBanner() {
    const ico = $('#q-hero-ico');
    if (ico) {
      const bi = settings.banner_icon || '🌙';
      const svgMap = {
        '🌙': '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>',
        '✨': '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.2 4.8L19 10l-4.8 2.2L12 17l-2.2-4.8L5 10l4.8-2.2L12 3z"/></svg>',
        '⭐': '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2z"/></svg>',
      };
      if (svgMap[bi]) ico.innerHTML = svgMap[bi];
      else ico.textContent = bi;
    }
    const g = $('#q-hero-greet');
    if (g) { const custom = g.getAttribute('data-custom'); if (custom) g.textContent = custom; }
  }
  async function loadSettings(user) {
    try {
      const rows = await get('zefox_theme_settings?select=*&user_id=eq.' + encodeURIComponent(user.uid) + '&limit=1', user);
      const r = (rows || [])[0];
      if (r) {
        const merged = Object.assign({}, settings, {
          theme: r.theme || settings.theme, style: r.style || settings.style, title_font: r.title_font || settings.title_font,
          background: r.background || settings.background, banner_icon: r.banner_icon || settings.banner_icon,
          sections: Object.assign({}, DEFAULT_SECTIONS, r.sections || {}), language: r.language || settings.language,
          sound: r.sound !== false, name: r.name || settings.name,
        });
        settings = merged;
        try { localStorage.setItem(LS_KEY, JSON.stringify(merged)); } catch (e) {}
      } else if (settings.name) {
        /* local-only change made before signing in — push it up once */
        await saveSettings(user, {});
      }
    } catch (e) {}
    applyTheme();
    applyHeaderChips(user);
  }
  async function saveSettings(user, patchObj) {
    Object.assign(settings, patchObj || {});
    try { localStorage.setItem(LS_KEY, JSON.stringify(settings)); } catch (e) {}
    applyTheme();
    if (!user) return;
    try {
      await api('POST', 'zefox_theme_settings?on_conflict=user_id', user, {
        user_id: user.uid, theme: settings.theme, style: settings.style, title_font: settings.title_font,
        background: settings.background, banner_icon: settings.banner_icon, sections: settings.sections,
        language: settings.language, currency: settings.currency, sound: settings.sound !== false, name: settings.name || null,
      }, 'resolution=merge-duplicates,return=minimal');
    } catch (e) {}
  }
  async function loadBanner(user) {
    try {
      const rows = await get('zefox_home_banner?select=*&user_id=eq.' + encodeURIComponent(user.uid) + '&limit=1', user);
      const r = (rows || [])[0];
      if (r) {
        if (r.icon) settings.banner_icon = r.icon;
        const g = $('#q-hero-greet');
        if (g && r.greeting) { g.setAttribute('data-custom', r.greeting); }
        applyTheme();
      }
    } catch (e) {}
  }

  /* ---------- header chips (streak · coins · level · reminders) ---------- */
  async function applyHeaderChips(user) {
    const box = $('#app-chips'); if (!box) return;
    try {
      const [xp, reminders] = await Promise.all([
        get('zefox_xp_events?select=amount,day&order=day.desc&limit=3000', user).catch(() => []),
        get('zefox_reminders?select=id,due_date,done&done=eq.false&limit=200', user).catch(() => []),
      ]);
      const total = (xp || []).reduce((n, e) => n + (Number(e.amount) || 0), 0);
      const lvl = CORE.levelInfo ? CORE.levelInfo(total) : { level: 1 };
      const coins = CORE.coinsFor ? CORE.coinsFor(total) : Math.round(total / 10);
      const days = (xp || []).map((e) => String(e.day || '').slice(0, 10));
      const streak = CORE.streakFromDays ? CORE.streakFromDays(days, todayISO()) : 0;
      const today = todayISO();
      const due = (reminders || []).filter((r) => r.due_date && r.due_date <= addDays(today, 7)).length;
      const CHIP_ICO = {
        streak: '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 2s.5 3.5-2 6c-1.8 1.8-4.5 3.2-4.5 7a6 6 0 0012 0c0-4.5-3.2-8.2-5.5-13z"/></svg>',
        coins: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 8v8"/></svg>',
        star: '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.4 6.2L21 10.5l-5.2 4.1L17.4 21 12 17.4 6.6 21l1.6-6.4L3 10.5l6.6-2.3L12 2z"/></svg>',
        bell: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 16v-5a6 6 0 10-12 0v5l-2 2h16l-2-2z"/><path d="M10 20a2 2 0 004 0"/></svg>',
      };
      box.innerHTML =
        `<a class="hchip" href="progress.html" title="Day streak — do something small today"><i class="i1">${CHIP_ICO.streak}</i>${streak}</a>` +
        `<a class="hchip" href="toolkit.html" title="Coins — from XP, motivational only, no money value"><i class="i2">${CHIP_ICO.coins}</i>${coins}</a>` +
        `<a class="hchip" href="progress.html" title="Level ${lvl.level}"><i class="i3">${CHIP_ICO.star}</i>L${lvl.level}</a>` +
        `<a class="hchip" href="reminders.html" title="Reminders due in the next 7 days"><i class="i4">${CHIP_ICO.bell}</i>${due}</a>`;
    } catch (e) { box.innerHTML = ''; }
  }

  /* ---------- backup / restore (Customize page) ---------- */
  const BACKUP_TABLES = [
    ['zefox_profiles', 'id'], ['zefox_timetable_blocks', 'user_id'], ['zefox_tasks', 'user_id'], ['zefox_study_sessions', 'user_id'],
    ['zefox_habits', 'user_id'], ['zefox_habit_logs', 'user_id'], ['zefox_subjects', 'user_id'], ['zefox_attendance', 'user_id'],
    ['zefox_expenses', 'user_id'], ['zefox_quests', 'user_id'], ['zefox_checkins', 'user_id'], ['zefox_braindump', 'user_id'],
    ['zefox_focus_sessions', 'user_id'], ['zefox_focus_distractions', 'user_id'], ['zefox_wins', 'user_id'], ['zefox_reminders', 'user_id'],
    ['zefox_vision', 'user_id'], ['zefox_xp_events', 'user_id'], ['zefox_settings', 'user_id'],
    ['zefox_toolkit_boosts', 'user_id'], ['zefox_toolkit_rewards', 'user_id'], ['zefox_journal', 'user_id'], ['zefox_meals', 'user_id'],
    ['zefox_meal_plan', 'user_id'], ['zefox_groceries', 'user_id'], ['zefox_cleaning_zones', 'user_id'], ['zefox_cleaning_tasks', 'user_id'],
    ['zefox_routines', 'user_id'], ['zefox_routine_steps', 'user_id'], ['zefox_routine_logs', 'user_id'], ['zefox_goals', 'user_id'],
    ['zefox_goal_steps', 'user_id'], ['zefox_selfcare_water', 'user_id'], ['zefox_selfcare_movement', 'user_id'],
    ['zefox_selfcare_care', 'user_id'], ['zefox_selfcare_care_logs', 'user_id'], ['zefox_cycle', 'user_id'],
    ['zefox_cycle_settings', 'user_id'], ['zefox_vision_tiles', 'user_id'], ['zefox_budget_income', 'user_id'],
    ['zefox_theme_settings', 'user_id'], ['zefox_home_banner', 'user_id'],
  ];
  async function buildBackup(user) {
    const out = { exported_at: new Date().toISOString(), app: 'Personal Life OS by Zefox', version: 20, account: { uid: user.uid, email: user.email || null }, data: {} };
    for (const [table, col] of BACKUP_TABLES) {
      try {
        const res = await fetch(CFG.url + '/rest/v1/' + table + '?select=*&' + col + '=eq.' + encodeURIComponent(user.uid) + '&limit=5000', { headers: await headers(user) });
        out.data[table] = res.ok ? await res.json() : [];
      } catch (e) { out.data[table] = []; }
    }
    return out;
  }
  /* restore: insert rows that don't exist yet (by id, or by the row's natural key), never overwrite silently */
  const RESTORE_ORDER = BACKUP_TABLES.map(([t]) => t);
  async function restoreBackup(user, backup) {
    if (!backup || typeof backup !== 'object' || !backup.data || typeof backup.data !== 'object') throw new Error('bad-file');
    let added = 0, skipped = 0;
    for (const table of RESTORE_ORDER) {
      const rows = backup.data[table];
      if (!Array.isArray(rows) || !rows.length) continue;
      const clean = rows.map((r) => { const c = Object.assign({}, r); delete c.id; c.user_id = user.uid; return c; });
      for (const row of clean) {
        try {
          await api('POST', table, user, row, 'return=minimal');
          added++;
        } catch (e) { skipped++; }
      }
    }
    return { added, skipped };
  }

  /* ---------- shared UI helpers ---------- */
  function barList(el, items, opts) { /* items: [{label, value, color, right}] */
    if (!el) return;
    const max = Math.max(1, ...items.map((i) => Number(i.value) || 0));
    el.innerHTML = items.map((i) => `<div class="bg-cat-row"><i style="background:${esc(i.color || 'var(--c-accent)')}"></i><span>${esc(i.label)}</span><b>${esc(i.right != null ? i.right : (Number(i.value) || 0))}</b></div>
      <div class="m2-progress" style="margin:0 0 6px"><i style="width:${Math.round(((Number(i.value) || 0) / max) * 100)}%;background:${esc(i.color || 'var(--c-accent)')}"></i></div>`).join('');
  }
  const catColors = { food: '#e8896b', travel: '#6f9ceb', stationery: '#9b86e8', recharge: '#4fb383', fun: '#e7b23c', health: '#d9739a', other: '#4aa8b8' };

  /* ---------- shared loading skeleton + non-blocking retry banner ---------- */
  function skeleton(count, cls) {
    let out = '';
    for (let i = 0; i < (count || 3); i++) out += `<div class="sk-pulse ${cls || 'sk-line'}" aria-hidden="true"></div>`;
    return out;
  }
  function showLoadError(retryFn, msg) {
    const host = $('.app-main'); if (!host) return;
    let bar = $('#app-net-err');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'app-net-err';
      bar.className = 'app-net-err';
      bar.setAttribute('role', 'alert');
      const head = $('.app-head', host);
      if (head && head.nextSibling) host.insertBefore(bar, head.nextSibling);
      else host.insertBefore(bar, host.firstChild);
    }
    bar.innerHTML = `<span>${esc(msg || 'Data load nahi hua — internet check karke dubara try karo.')}</span><button type="button" class="btn sm" id="app-net-retry">Retry</button>`;
    bar.hidden = false;
    const btn = $('#app-net-retry', bar);
    if (btn) btn.onclick = () => {
      bar.hidden = true;
      if (typeof retryFn === 'function') retryFn();
      else location.reload();
    };
  }
  function clearLoadError() {
    const bar = $('#app-net-err');
    if (bar) bar.hidden = true;
  }

  /* ---------- boot: run on every signed-in page ---------- */
  function boot() {
    applyTheme();
    let settingsBound = false;
    const start = (user) => {
      loadSettings(user);
      loadBanner(user);
      if (!settingsBound) {
        settingsBound = true;
        document.addEventListener('zefox:settings-changed', () => {
          const cur = (auth() && auth().currentUser) || user;
          if (cur) applyHeaderChips(cur);
        });
      }
    };
    if (typeof window.LIFEOS_ON_AUTH === 'function') { window.LIFEOS_ON_AUTH(start); return; }
    const a = auth();
    if (!a) return;
    let bootedUid = null;
    a.onAuthStateChanged((user) => {
      if (!user) { bootedUid = null; return; }
      if (bootedUid === user.uid) return;
      bootedUid = user.uid;
      start(user);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();

  window.ZefoxQ2 = {
    CFG, CORE, $, $$, esc, pad, iso, todayISO, addDays, dayOfWeek, fmtTime, fmt12, fmtDate, fmtDateLong, money, monthStart, daysAgo,
    auth, headers, api, get, post, patch, del, note, award, toast, xpToast, blip,
    skeleton, showLoadError, clearLoadError,
    settings: () => settings, applyTheme, loadSettings, saveSettings, loadBanner, applyHeaderChips,
    buildBackup, restoreBackup, barList, catColors,
  };
})();
