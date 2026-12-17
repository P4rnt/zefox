/* Personal Life OS — Study Assistant page controller (assistant.html).
   Read-only dual-mode:
   1) Instant deterministic answers over the user's own Supabase records (ZefoxAssistantCore).
   2) Optional Supabase Edge Function ("ai-assistant") for open-ended questions when AI_API_KEY is configured. */
(function () {
  'use strict';
  var CFG = window.LIFEOS_SUPABASE || {};
  var CORE = window.ZefoxAssistantCore;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var safeHref = function (h) {
    return typeof h === 'string' && /^[a-z0-9-]+\.html(?:#[a-z0-9-]+)?$/i.test(h) ? h : 'today.html';
  };

  function emptyRecords() {
    return {
      studySessions: [], focusSessions: [], tasks: [], habits: [], habitLogs: [],
      subjects: [], attendance: [], expenses: [], income: [], reminders: [],
      timetable: [], quests: [], goals: [], notes: [], exams: [], projects: [], trips: [],
    };
  }

  function countRecords(r) {
    return Object.keys(r).reduce(function (sum, k) { return sum + (Array.isArray(r[k]) ? r[k].length : 0); }, 0);
  }

  async function fetchTable(user, token, path) {
    var res = await fetch(CFG.url + '/rest/v1/' + path, {
      headers: { apikey: CFG.key, Authorization: 'Bearer ' + token },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    var data = await res.json();
    return Array.isArray(data) ? data : [];
  }

  async function loadAllRecords(user) {
    if (!(user && CFG.url && CFG.key)) return { records: emptyRecords(), failed: 0 };
    var token = await user.getIdToken();
    var uid = encodeURIComponent(user.uid);
    var specs = [
      ['studySessions', 'zefox_study_sessions?user_id=eq.' + uid + '&select=subject,label,minutes,started_at,created_at,completed&order=created_at.desc&limit=500'],
      ['focusSessions', 'zefox_focus_sessions?user_id=eq.' + uid + '&select=label,minutes,started_at,created_at,completed&order=created_at.desc&limit=500'],
      ['tasks', 'zefox_tasks?user_id=eq.' + uid + '&select=title,due_date,done,completed_at&order=created_at.desc&limit=500'],
      ['habits', 'zefox_habits?user_id=eq.' + uid + '&select=id,name,archived&limit=100'],
      ['habitLogs', 'zefox_habit_logs?user_id=eq.' + uid + '&select=habit_id,log_date,created_at&order=log_date.desc&limit=1000'],
      ['subjects', 'zefox_subjects?user_id=eq.' + uid + '&select=name,archived&limit=100'],
      ['attendance', 'zefox_attendance?user_id=eq.' + uid + '&select=subject,attend_date,status,created_at&order=attend_date.desc&limit=1000'],
      ['expenses', 'zefox_expenses?user_id=eq.' + uid + '&select=amount,category,note,spend_date,created_at&order=spend_date.desc&limit=500'],
      ['income', 'zefox_budget_income?user_id=eq.' + uid + '&select=day,amount,note,created_at&order=day.desc&limit=200'],
      ['reminders', 'zefox_reminders?user_id=eq.' + uid + '&select=title,kind,due_date,amount,done&order=due_date.asc&limit=300'],
      ['timetable', 'zefox_timetable_blocks?user_id=eq.' + uid + '&select=day_of_week,start_time,end_time,title,subject&limit=200'],
      ['quests', 'zefox_quests?user_id=eq.' + uid + '&select=title,minutes,due_date,status,is_top3,top3_date&order=created_at.desc&limit=300'],
      ['goals', 'zefox_goals?user_id=eq.' + uid + '&select=title,area,deadline,reached_at&limit=100'],
      ['notes', 'zefox_notes?user_id=eq.' + uid + '&select=title,subject,tags,pinned,archived,updated_at&order=updated_at.desc&limit=200'],
      ['exams', 'zefox_exams?user_id=eq.' + uid + '&select=subject,title,exam_date,target_score,archived&order=exam_date.asc&limit=100'],
      ['projects', 'zefox_projects?user_id=eq.' + uid + '&select=title,area,status,deadline&order=created_at.desc&limit=100'],
      ['trips', 'zefox_trips?user_id=eq.' + uid + '&select=title,destination,start_date,end_date,budget_inr,status&order=start_date.asc&limit=100'],
    ];
    var settled = await Promise.allSettled(specs.map(function (s) { return fetchTable(user, token, s[1]); }));
    var rec = emptyRecords();
    var failed = 0;
    settled.forEach(function (res, i) {
      if (res.status === 'fulfilled') rec[specs[i][0]] = res.value;
      else failed += 1;
    });
    return { records: rec, failed: failed };
  }

  async function callAiFunction(user, question, records) {
    if (!(user && CFG.url && CFG.key)) return { ok: false, code: 'offline' };
    var token = await user.getIdToken();
    var res = await fetch(CFG.url + '/functions/v1/ai-assistant', {
      method: 'POST',
      headers: {
        apikey: CFG.key,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        question: question,
        context: CORE.buildContextSummary(records, new Date()),
      }),
    });
    var body = {};
    try { body = await res.json(); } catch (e) {}
    if (!res.ok) return { ok: false, status: res.status, code: body.error || ('http-' + res.status), message: body.message || '' };
    return { ok: true, reply: String(body.reply || ''), model: String(body.model || ''), provider: String(body.provider || '') };
  }

  function init() {
    var root = $('#as-root');
    if (!root || !CORE) return;
    var feed = $('#as-feed');
    var empty = $('#as-empty');
    var form = $('#as-form');
    var input = $('#as-input');
    var sendBtn = $('#as-send');
    var modeBadge = $('#as-mode-badge');
    var countBadge = $('#as-count-badge');
    var refreshBtn = $('#as-refresh');
    var clearBtn = $('#as-clear');
    var aiToggle = $('#as-ai-toggle');
    var statusEl = $('#as-status');

    var currentUser = null;
    var records = emptyRecords();
    var loaded = false;
    var aiState = 'unknown'; // 'unknown' | 'ready' | 'unconfigured' | 'error'

    function setStatus(text, tone) {
      if (!statusEl) return;
      statusEl.hidden = !text;
      statusEl.textContent = text || '';
      statusEl.className = 'as-status' + (tone ? ' is-' + tone : '');
    }

    function renderModeBadge() {
      if (!modeBadge) return;
      if (aiState === 'ready') {
        modeBadge.className = 'tag sage';
        modeBadge.textContent = 'Local + AI ready';
      } else if (aiState === 'unconfigured') {
        modeBadge.className = 'tag plain';
        modeBadge.textContent = 'Local record answers (no AI key)';
      } else {
        modeBadge.className = 'tag butter';
        modeBadge.textContent = 'Local record answers · ready';
      }
    }

    function scrollFeed() {
      if (feed) feed.scrollTop = feed.scrollHeight;
    }

    function appendUserBubble(text) {
      if (empty) empty.hidden = true;
      var el = document.createElement('div');
      el.className = 'as-msg is-user';
      el.innerHTML = '<div class="as-bubble">' + esc(text) + '</div>';
      feed.appendChild(el);
      scrollFeed();
    }

    function appendBotCard(res, origQuery, allowAiRetry) {
      if (empty) empty.hidden = true;
      var el = document.createElement('div');
      el.className = 'as-msg is-bot';
      var statsHtml = (res.stats || []).length
        ? '<div class="as-stats">' + res.stats.map(function (st) {
            return '<div class="as-stat t-' + esc(st.tone || 'plain') + '"><b>' + esc(st.value) + '</b><span>' + esc(st.label) + '</span></div>';
          }).join('') + '</div>'
        : '';
      var bulletsHtml = (res.bullets || []).length
        ? '<ul class="as-list">' + res.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>'
        : '';
      var sourcesHtml = (res.sources || []).length
        ? '<div class="as-sources">' + res.sources.map(function (s) {
            return '<a class="as-src" href="' + safeHref(s.href) + '">' + esc(s.label) + ' →</a>';
          }).join('') + '</div>'
        : '';
      var followHtml = (res.followUps || []).length
        ? '<div class="as-follow">' + res.followUps.map(function (f) {
            return '<button type="button" class="as-chip" data-ask="' + esc(f) + '">' + esc(f) + '</button>';
          }).join('') + '</div>'
        : '';
      var modeTag = res.mode === 'ai'
        ? '<span class="tag lav">AI reply' + (res.model ? (' · ' + esc(res.model)) : '') + '</span>'
        : '<span class="tag plain">Local records</span>';
      var rangeHtml = res.rangeLabel ? '<span class="as-range">' + esc(res.rangeLabel) + '</span>' : '';
      var retryBtn = (allowAiRetry && res.mode === 'local' && res.confidence !== 'refusal' && aiState !== 'unconfigured')
        ? '<button type="button" class="as-ai-btn" data-ask-ai="' + esc(origQuery) + '">Ask AI instead</button>'
        : '';
      var bodyLines = res.mode === 'ai'
        ? '<div class="as-ai-text">' + esc(res.summary).replace(/\n/g, '<br>') + '</div>'
        : '<p class="as-summary">' + esc(res.summary) + '</p>';

      el.innerHTML =
        '<div class="as-bubble">' +
          '<div class="as-meta">' + modeTag + rangeHtml + '</div>' +
          '<h3>' + esc(res.title || 'Answer') + '</h3>' +
          bodyLines + statsHtml + bulletsHtml +
          '<div class="as-foot">' + sourcesHtml + retryBtn + '</div>' +
          followHtml +
        '</div>';
      feed.appendChild(el);
      scrollFeed();
      return el;
    }

    async function refreshData() {
      if (!currentUser) return;
      if (countBadge) countBadge.textContent = 'Loading records…';
      if (refreshBtn) refreshBtn.disabled = true;
      try {
        var out = await loadAllRecords(currentUser);
        records = out.records;
        loaded = true;
        var n = countRecords(records);
        if (countBadge) countBadge.textContent = n + (n === 1 ? ' record loaded' : ' records loaded');
        if (out.failed > 0) setStatus('Some tables could not be fetched (' + out.failed + ' skipped). Showing available records.', 'warn');
        else setStatus('', '');
      } catch (e) {
        if (countBadge) countBadge.textContent = 'Could not load records';
        setStatus('Records could not be loaded right now — check your internet connection.', 'err');
      } finally {
        if (refreshBtn) refreshBtn.disabled = false;
      }
    }

    async function runAiQuestion(query, showLocalOnFail, localRes) {
      var thinking = appendBotCard({
        mode: 'ai', title: 'Asking AI…', rangeLabel: 'Using your summary (no journal/PII)',
        summary: 'Reading your summary and preparing a reply…', stats: [], bullets: [], sources: [], followUps: [],
      }, query, false);
      try {
        var out = await callAiFunction(currentUser, query, records);
        thinking.remove();
        if (out.ok && out.reply) {
          aiState = 'ready';
          renderModeBadge();
          appendBotCard({
            mode: 'ai', model: out.model, title: 'AI suggestion',
            rangeLabel: 'Based on your summary · read-only',
            summary: out.reply, stats: [], bullets: [],
            sources: [{ label: 'Today', href: 'today.html' }, { label: 'Insights', href: 'insights.html' }],
            followUps: ['Is hafte kitna padha?', 'Aaj kya due hai?', 'Weekly overview'],
          }, query, false);
          return;
        }
        if (out.code === 'ai-not-configured' || out.status === 404 || out.status === 503) {
          aiState = 'unconfigured';
          renderModeBadge();
          setStatus('AI key is not configured on the server yet — showing local record answer instead.', 'info');
        } else if (out.code === 'rate-limited' || out.status === 429) {
          setStatus('Hourly AI limit reached — local record answers remain unlimited.', 'warn');
        } else {
          setStatus('AI could not answer right now (' + out.code + '). Local record answers still work.', 'warn');
        }
        if (showLocalOnFail && localRes) appendBotCard(localRes, query, false);
      } catch (e) {
        thinking.remove();
        setStatus('Could not reach the AI function — showing local record answer instead.', 'warn');
        if (showLocalOnFail && localRes) appendBotCard(localRes, query, false);
      }
    }

    async function handleAsk(raw) {
      var q = String(raw || '').trim();
      if (!q) return;
      if (!loaded && currentUser) await refreshData();
      setStatus('', '');
      appendUserBubble(q);
      var local = CORE.answer(q, records, new Date());
      var wantAi = !!(aiToggle && aiToggle.checked) && aiState !== 'unconfigured';
      if (local.confidence === 'low' && wantAi && currentUser && navigator.onLine !== false) {
        if (sendBtn) sendBtn.disabled = true;
        await runAiQuestion(q, true, local);
        if (sendBtn) sendBtn.disabled = false;
        return;
      }
      appendBotCard(local, q, true);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = (input.value || '').trim();
      if (!q) return;
      input.value = '';
      handleAsk(q);
    });

    root.addEventListener('click', function (e) {
      var chip = e.target && e.target.closest ? e.target.closest('[data-ask]') : null;
      if (chip) { handleAsk(chip.getAttribute('data-ask')); return; }
      var aiBtn = e.target && e.target.closest ? e.target.closest('[data-ask-ai]') : null;
      if (aiBtn) {
        aiBtn.disabled = true;
        var q = aiBtn.getAttribute('data-ask-ai');
        if (!currentUser) return;
        if (navigator.onLine === false) {
          setStatus('AI replies need an internet connection. Local answers work on loaded records.', 'warn');
          aiBtn.disabled = false;
          return;
        }
        runAiQuestion(q, false, null).finally(function () { aiBtn.remove(); });
      }
    });

    if (refreshBtn) refreshBtn.addEventListener('click', refreshData);
    if (clearBtn) clearBtn.addEventListener('click', function () {
      Array.prototype.slice.call(feed.querySelectorAll('.as-msg')).forEach(function (m) { m.remove(); });
      if (empty) empty.hidden = false;
      setStatus('', '');
    });

    renderModeBadge();
    if (typeof window.LIFEOS_ON_AUTH === 'function') {
      window.LIFEOS_ON_AUTH(function (user) {
        currentUser = user;
        refreshData();
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
