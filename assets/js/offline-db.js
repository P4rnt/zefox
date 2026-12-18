/* Personal Life OS — Step 8 (Phase B1): IndexedDB offline cache + FIFO write-queue sync engine.
   UMD: pure decision helpers exported for Node tests (scripts/test-offline-db.mjs);
   in browser (loaded only inside signed-in appShell pages), wraps window.fetch strictly for
   allowlisted user-owned Supabase REST tables with an authenticated Firebase Bearer token.
   Never stores auth tokens in IndexedDB; wipes on logout or account switch. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.ZefoxOfflineDB = api;
    if (typeof window !== 'undefined' && typeof document !== 'undefined') api._bootBrowser();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DB_NAME = 'zefox_offline_v1';
  var DB_VER = 1;
  var STORE_CACHE = 'cache';
  var STORE_QUEUE = 'queue';
  var UID_KEY = 'zefox_offline_uid_v1';
  var CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

  /* Explicit allowlist of user-owned planner tables eligible for offline read cache + write queue.
     Excludes admin, funnel, telemetry, rate-limit, consents, and guardian tables on purpose. */
  var ALLOW_TABLES = {
    zefox_profiles: true, zefox_settings: true, zefox_theme_settings: true, zefox_home_banner: true,
    zefox_subjects: true, zefox_timetable_blocks: true, zefox_attendance: true,
    zefox_study_sessions: true, zefox_focus_sessions: true, zefox_focus_distractions: true,
    zefox_tasks: true, zefox_habits: true, zefox_habit_logs: true,
    zefox_expenses: true, zefox_budget_income: true,
    zefox_quests: true, zefox_xp_events: true, zefox_checkins: true, zefox_braindump: true, zefox_wins: true,
    zefox_goals: true, zefox_goal_steps: true, zefox_vision: true, zefox_vision_tiles: true,
    zefox_routines: true, zefox_routine_steps: true, zefox_routine_logs: true,
    zefox_meals: true, zefox_meal_plan: true, zefox_groceries: true,
    zefox_cleaning_zones: true, zefox_cleaning_tasks: true,
    zefox_selfcare_water: true, zefox_selfcare_movement: true, zefox_selfcare_care: true, zefox_selfcare_care_logs: true,
    zefox_cycle: true, zefox_cycle_settings: true,
    zefox_journal: true, zefox_toolkit_boosts: true, zefox_toolkit_rewards: true, zefox_reminders: true,
    zefox_notes: true, zefox_exams: true, zefox_exam_topics: true,
    zefox_projects: true, zefox_project_steps: true, zefox_trips: true, zefox_trip_items: true,
  };

  /* ---------- Pure helpers (unit-tested in Node) ---------- */
  function parseRestTarget(urlStr, baseUrl) {
    if (!urlStr || !baseUrl) return null;
    var prefix = String(baseUrl).replace(/\/+$/, '') + '/rest/v1/';
    if (String(urlStr).indexOf(prefix) !== 0) return null;
    var rest = String(urlStr).slice(prefix.length);
    var qIdx = rest.indexOf('?');
    var table = (qIdx >= 0 ? rest.slice(0, qIdx) : rest).trim();
    if (!ALLOW_TABLES[table]) return null;
    return { table: table, pathAndQuery: rest };
  }

  function isWriteMethod(method) {
    var m = String(method || 'GET').toUpperCase();
    return m === 'POST' || m === 'PATCH' || m === 'DELETE';
  }

  function classifyReplayStatus(status, retriedAuth) {
    if (status >= 200 && status < 300) return 'done';
    if ((status === 401 || status === 403) && !retriedAuth) return 'refresh_auth';
    if (status >= 400 && status < 500) return 'failed'; // permanent client/constraint error — do not loop
    return 'retry_later'; // 5xx or 0/network
  }

  function isCacheFresh(updatedAt, nowMs, ttlMs) {
    if (!updatedAt || typeof updatedAt !== 'number') return false;
    var ttl = typeof ttlMs === 'number' ? ttlMs : CACHE_TTL_MS;
    return (nowMs - updatedAt) <= ttl && nowMs >= updatedAt - 60000;
  }

  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  function computeBannerState(st) {
    var online = st.online !== false;
    var pending = Math.max(0, Number(st.pending) || 0);
    var failed = Math.max(0, Number(st.failed) || 0);
    var syncing = !!st.syncing;
    var justSynced = Math.max(0, Number(st.justSynced) || 0);
    if (syncing) {
      return { visible: true, tone: 'info', text: 'Syncing ' + plural(pending, 'queued change') + '…', showSync: false, showFailedActions: false };
    }
    if (!online) {
      var tail = pending > 0
        ? (plural(pending, 'change') + ' queued — will sync automatically when online.')
        : 'cached pages & records can open; new changes queue until internet returns.';
      return { visible: true, tone: 'offline', text: 'You are offline — ' + tail, showSync: false, showFailedActions: false };
    }
    if (failed > 0) {
      var pNote = pending > 0 ? (' (' + pending + ' still pending)') : '';
      return { visible: true, tone: 'warn', text: plural(failed, 'offline change') + ' could not sync' + pNote + '.', showSync: pending > 0, showFailedActions: true };
    }
    if (pending > 0) {
      return { visible: true, tone: 'info', text: 'Back online — ' + plural(pending, 'change') + ' waiting to sync.', showSync: true, showFailedActions: false };
    }
    if (justSynced > 0) {
      return { visible: true, tone: 'ok', text: 'Synced ' + plural(justSynced, 'offline change') + '.', showSync: false, showFailedActions: false };
    }
    return { visible: false, tone: 'ok', text: '', showSync: false, showFailedActions: false };
  }

  /* In-memory FIFO queue runner (used by unit tests & shares the exact replay semantics). */
  async function drainQueueItems(items, sendFn, refreshTokenFn) {
    var sorted = items.filter(function (i) { return i.status === 'pending'; })
      .sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id)); });
    var synced = 0, failed = 0, stopped = false;
    var updates = [];
    for (var i = 0; i < sorted.length; i++) {
      var item = sorted[i];
      var retriedAuth = false;
      while (true) {
        var res;
        try {
          res = await sendFn(item, retriedAuth);
        } catch (err) {
          updates.push({ action: 'bump', id: item.id, lastError: String((err && err.message) || 'network') });
          stopped = true;
          break;
        }
        var cls = classifyReplayStatus(res.status, retriedAuth);
        if (cls === 'done') {
          updates.push({ action: 'delete', id: item.id });
          synced += 1;
          break;
        }
        if (cls === 'refresh_auth' && typeof refreshTokenFn === 'function') {
          retriedAuth = true;
          try { await refreshTokenFn(); } catch (e) { /* will fail cleanly on next attempt */ }
          continue;
        }
        if (cls === 'failed') {
          updates.push({ action: 'fail', id: item.id, lastError: 'HTTP ' + res.status + (res.detail ? (': ' + String(res.detail).slice(0, 120)) : '') });
          failed += 1;
          break;
        }
        updates.push({ action: 'bump', id: item.id, lastError: 'HTTP ' + res.status });
        stopped = true;
        break;
      }
      if (stopped) break;
    }
    return { synced: synced, failed: failed, stopped: stopped, updates: updates };
  }

  /* ---------- IndexedDB storage wrapper ---------- */
  var dbPromise = null;
  function hasIdb() {
    try { return typeof indexedDB !== 'undefined' && !!indexedDB.open; } catch (e) { return false; }
  }
  function openDb() {
    if (!hasIdb()) return Promise.resolve(null);
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      try {
        var req = indexedDB.open(DB_NAME, DB_VER);
        req.onupgradeneeded = function (ev) {
          var db = ev.target.result;
          if (!db.objectStoreNames.contains(STORE_CACHE)) {
            var cs = db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
            cs.createIndex('uid', 'uid', { unique: false });
          }
          if (!db.objectStoreNames.contains(STORE_QUEUE)) {
            var qs = db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
            qs.createIndex('uid', 'uid', { unique: false });
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return dbPromise;
  }
  function idbRun(storeName, mode, fn) {
    return openDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(storeName, mode);
          var store = tx.objectStore(storeName);
          var out = fn(store);
          if (out && typeof out.onsuccess !== 'undefined') {
            out.onsuccess = function () { resolve(out.result); };
            out.onerror = function () { resolve(null); };
          } else {
            tx.oncomplete = function () { resolve(out !== undefined ? out : true); };
            tx.onerror = function () { resolve(null); };
            tx.onabort = function () { resolve(null); };
          }
        } catch (e) { resolve(null); }
      });
    });
  }
  function cacheGet(key) {
    return idbRun(STORE_CACHE, 'readonly', function (s) { return s.get(key); });
  }
  function cachePut(entry) {
    return idbRun(STORE_CACHE, 'readwrite', function (s) { s.put(entry); });
  }
  function cacheInvalidateTable(uid, table) {
    if (!uid || !table) return Promise.resolve();
    return openDb().then(function (db) {
      if (!db) return;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE_CACHE, 'readwrite');
          var req = tx.objectStore(STORE_CACHE).index('uid').openCursor(uid);
          req.onsuccess = function (ev) {
            var cur = ev.target.result;
            if (!cur) return;
            if (cur.value && cur.value.table === table) cur.delete();
            cur.continue();
          };
          tx.oncomplete = function () { resolve(); };
          tx.onerror = function () { resolve(); };
        } catch (e) { resolve(); }
      });
    });
  }
  function queueAdd(item) {
    return idbRun(STORE_QUEUE, 'readwrite', function (s) { s.put(item); });
  }
  function queueDelete(id) {
    return idbRun(STORE_QUEUE, 'readwrite', function (s) { s.delete(id); });
  }
  function queueAll(uid) {
    return idbRun(STORE_QUEUE, 'readonly', function (s) {
      return uid ? s.index('uid').getAll(uid) : s.getAll();
    }).then(function (rows) { return Array.isArray(rows) ? rows : []; });
  }
  function clearAll() {
    return openDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction([STORE_CACHE, STORE_QUEUE], 'readwrite');
          tx.objectStore(STORE_CACHE).clear();
          tx.objectStore(STORE_QUEUE).clear();
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    }).then(function (ok) {
      try { localStorage.removeItem(UID_KEY); } catch (e) {}
      state.pending = 0; state.failed = 0; state.syncing = false; state.justSynced = 0;
      emitState();
      return ok;
    });
  }

  /* ---------- Browser runtime ---------- */
  var state = { online: true, pending: 0, failed: 0, syncing: false, justSynced: 0, active: false };
  var justSyncedTimer = null;
  var origFetch = null;
  var booted = false;

  function emitState() {
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
    try {
      state.online = navigator.onLine !== false;
      window.dispatchEvent(new CustomEvent('zefox:offline-state', { detail: Object.assign({}, state) }));
    } catch (e) {}
  }

  function currentUser() {
    try {
      if (typeof window.LIFEOS_GET_AUTH === 'function') {
        var a = window.LIFEOS_GET_AUTH();
        if (a && a.currentUser) return a.currentUser;
      }
      if (window.firebase && window.firebase.apps && window.firebase.apps.length) {
        return window.firebase.auth().currentUser || null;
      }
    } catch (e) {}
    return null;
  }

  function readHeader(headers, name) {
    if (!headers) return '';
    var low = name.toLowerCase();
    if (typeof Headers !== 'undefined' && headers instanceof Headers) return headers.get(name) || '';
    if (Array.isArray(headers)) {
      for (var i = 0; i < headers.length; i++) if (String(headers[i][0]).toLowerCase() === low) return String(headers[i][1] || '');
      return '';
    }
    var keys = Object.keys(headers);
    for (var j = 0; j < keys.length; j++) if (keys[j].toLowerCase() === low) return String(headers[keys[j]] || '');
    return '';
  }

  function makeId() {
    try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return 'q_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
  }

  async function refreshCounts() {
    var u = currentUser();
    var rows = await queueAll(u ? u.uid : null);
    state.pending = rows.filter(function (r) { return r.status === 'pending'; }).length;
    state.failed = rows.filter(function (r) { return r.status === 'failed'; }).length;
    emitState();
    return { pending: state.pending, failed: state.failed };
  }

  async function syncQueue() {
    if (state.syncing || !origFetch || navigator.onLine === false) return { synced: 0, failed: 0 };
    var u = currentUser();
    var CFG = (typeof window !== 'undefined' && window.LIFEOS_SUPABASE) || {};
    if (!(u && CFG.url && CFG.key)) return { synced: 0, failed: 0 };
    var rows = await queueAll(u.uid);
    var pendingRows = rows.filter(function (r) { return r.status === 'pending'; });
    if (!pendingRows.length) { await refreshCounts(); return { synced: 0, failed: 0 }; }

    state.syncing = true;
    emitState();
    var token = '';
    try { token = await u.getIdToken(); } catch (e) { state.syncing = false; emitState(); return { synced: 0, failed: 0 }; }

    var res = await drainQueueItems(
      rows,
      async function (item) {
        var hdrs = { apikey: CFG.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
        if (item.prefer) hdrs.Prefer = item.prefer;
        var r = await origFetch(CFG.url.replace(/\/+$/, '') + '/rest/v1/' + item.pathAndQuery, {
          method: item.method,
          headers: hdrs,
          body: item.method === 'DELETE' ? undefined : item.body,
        });
        var detail = r.ok ? '' : (await r.text().catch(function () { return ''; }));
        return { status: r.status, detail: detail };
      },
      async function () { token = await u.getIdToken(true); }
    );

    var syncedTables = {};
    for (var i = 0; i < res.updates.length; i++) {
      var up = res.updates[i];
      if (up.action === 'delete') {
        var doneRow = rows.find(function (r) { return r.id === up.id; });
        if (doneRow && doneRow.table) syncedTables[doneRow.table] = true;
        await queueDelete(up.id);
      } else {
        var target = rows.find(function (r) { return r.id === up.id; });
        if (target) {
          target.attempts = (target.attempts || 0) + 1;
          target.lastError = up.lastError || '';
          if (up.action === 'fail') target.status = 'failed';
          await queueAdd(target);
        }
      }
    }

    state.syncing = false;
    if (res.synced > 0) {
      var tbls = Object.keys(syncedTables);
      for (var t = 0; t < tbls.length; t++) await cacheInvalidateTable(u.uid, tbls[t]);
      state.justSynced = res.synced;
      clearTimeout(justSyncedTimer);
      justSyncedTimer = setTimeout(function () { state.justSynced = 0; emitState(); }, 4500);
      try { window.dispatchEvent(new CustomEvent('zefox:offline-synced', { detail: { synced: res.synced } })); } catch (e) {}
    }
    await refreshCounts();
    return res;
  }

  async function retryFailed() {
    var u = currentUser();
    var rows = await queueAll(u ? u.uid : null);
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].status === 'failed') {
        rows[i].status = 'pending';
        rows[i].lastError = '';
        await queueAdd(rows[i]);
      }
    }
    await refreshCounts();
    return syncQueue();
  }

  async function discardFailed() {
    var u = currentUser();
    var rows = await queueAll(u ? u.uid : null);
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].status === 'failed') await queueDelete(rows[i].id);
    }
    await refreshCounts();
  }

  function listFailed() {
    var u = currentUser();
    return queueAll(u ? u.uid : null).then(function (rows) {
      return rows.filter(function (r) { return r.status === 'failed'; });
    });
  }

  function buildQueuedResponse(bodyStr, prefer) {
    var p = String(prefer || '').toLowerCase();
    if (p.indexOf('return=representation') >= 0 && bodyStr) {
      try {
        var parsed = JSON.parse(bodyStr);
        var arr = Array.isArray(parsed) ? parsed : [parsed];
        return new Response(JSON.stringify(arr), {
          status: 201,
          headers: { 'Content-Type': 'application/json', 'X-Zefox-Offline': 'queued' },
        });
      } catch (e) {}
    }
    return new Response('', { status: 202, headers: { 'X-Zefox-Offline': 'queued' } });
  }

  function installFetchWrapper() {
    if (origFetch || typeof window.fetch !== 'function') return;
    origFetch = window.fetch.bind(window);
    window.fetch = async function (input, init) {
      var CFG = window.LIFEOS_SUPABASE || {};
      var urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      var target = parseRestTarget(urlStr, CFG.url);
      if (!target) return origFetch(input, init);

      var method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      if (method !== 'GET' && !isWriteMethod(method)) return origFetch(input, init);

      var headers = (init && init.headers) || (input && input.headers) || null;
      var authHdr = readHeader(headers, 'authorization');
      if (authHdr.indexOf('Bearer ') !== 0 || authHdr === 'Bearer ' + CFG.key) {
        return origFetch(input, init); // never cache/queue anonymous requests
      }
      var u = currentUser();
      if (!u || !u.uid) return origFetch(input, init);

      var cacheKey = u.uid + '|' + target.pathAndQuery;

      if (method === 'GET') {
        if (navigator.onLine !== false) {
          try {
            var netRes = await origFetch(input, init);
            if (netRes.ok) {
              var clone = netRes.clone();
              clone.text().then(function (txt) {
                if (txt.length <= 2 * 1024 * 1024) {
                  cachePut({ key: cacheKey, uid: u.uid, table: target.table, body: txt, updatedAt: Date.now() }).catch(function () {});
                }
              }).catch(function () {});
            }
            return netRes;
          } catch (netErr) {
            var fallback = await cacheGet(cacheKey);
            if (fallback && isCacheFresh(fallback.updatedAt, Date.now())) {
              return new Response(fallback.body, {
                status: 200,
                headers: { 'Content-Type': 'application/json', 'X-Zefox-Offline': 'cache' },
              });
            }
            return new Response(JSON.stringify({ error: 'offline-no-cache' }), {
              status: 503,
              headers: { 'Content-Type': 'application/json', 'X-Zefox-Offline': 'miss' },
            });
          }
        }
        var cached = await cacheGet(cacheKey);
        if (cached && isCacheFresh(cached.updatedAt, Date.now())) {
          return new Response(cached.body, {
            status: 200,
            headers: { 'Content-Type': 'application/json', 'X-Zefox-Offline': 'cache' },
          });
        }
        return new Response(JSON.stringify({ error: 'offline-no-cache' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json', 'X-Zefox-Offline': 'miss' },
        });
      }

      // Write (POST / PATCH / DELETE)
      var bodyStr = (init && typeof init.body === 'string') ? init.body : '';
      var prefer = readHeader(headers, 'prefer');
      var enqueue = async function () {
        await queueAdd({
          id: makeId(),
          uid: u.uid,
          table: target.table,
          method: method,
          pathAndQuery: target.pathAndQuery,
          body: bodyStr,
          prefer: prefer,
          createdAt: Date.now(),
          attempts: 0,
          status: 'pending',
          lastError: '',
        });
        await refreshCounts();
        return buildQueuedResponse(bodyStr, prefer);
      };

      if (navigator.onLine === false) return enqueue();
      try {
        var wRes = await origFetch(input, init);
        if (wRes && wRes.ok) cacheInvalidateTable(u.uid, target.table).catch(function () {});
        return wRes;
      } catch (wErr) {
        if (wErr && (wErr.name === 'TypeError' || /network|failed to fetch/i.test(String(wErr.message || '')))) {
          return enqueue();
        }
        throw wErr;
      }
    };
  }

  function _bootBrowser() {
    if (booted || !hasIdb()) return;
    booted = true;
    state.active = true;
    installFetchWrapper();

    window.addEventListener('online', function () { emitState(); syncQueue(); });
    window.addEventListener('offline', function () { emitState(); });

    // Wipe cache/queue if a different user signs in on the same device
    var onUser = function (user) {
      if (!user || !user.uid) return;
      var prev = '';
      try { prev = localStorage.getItem(UID_KEY) || ''; } catch (e) {}
      var ready = (prev && prev !== user.uid) ? clearAll() : Promise.resolve();
      ready.then(function () {
        try { localStorage.setItem(UID_KEY, user.uid); } catch (e) {}
        return refreshCounts();
      }).then(function (c) {
        if (c && c.pending > 0 && navigator.onLine !== false) syncQueue();
      });
    };
    if (typeof window.LIFEOS_ON_AUTH === 'function') window.LIFEOS_ON_AUTH(onUser);
    else if (currentUser()) onUser(currentUser());

    emitState();
  }

  return {
    ALLOW_TABLES: ALLOW_TABLES,
    parseRestTarget: parseRestTarget,
    isWriteMethod: isWriteMethod,
    classifyReplayStatus: classifyReplayStatus,
    isCacheFresh: isCacheFresh,
    computeBannerState: computeBannerState,
    drainQueueItems: drainQueueItems,
    getState: function () { return Object.assign({}, state); },
    refreshCounts: refreshCounts,
    syncQueue: syncQueue,
    retryFailed: retryFailed,
    discardFailed: discardFailed,
    listFailed: listFailed,
    clearAll: clearAll,
    _bootBrowser: _bootBrowser,
  };
});
