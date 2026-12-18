/* Personal Life OS — Step 9 (Phase B2): Controller for Notes, Exams, Projects & Travel.
   Reuses Firebase auth (LIFEOS_ON_AUTH) and Supabase REST (automatically offline-cached & queued via offline-db.js). */
(function () {
  'use strict';
  var CFG = window.LIFEOS_SUPABASE || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };
  var esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '';
    var p = String(iso).slice(0, 10).split('-');
    return Number(p[2]) + ' ' + MONTHS[Number(p[1]) - 1] + ' ' + p[0];
  }
  function fmtInr(n) {
    var v = Math.round(Number(n) || 0);
    return '₹' + v.toLocaleString('en-IN');
  }
  function daysUntil(iso) {
    if (!iso) return null;
    var p = String(iso).slice(0, 10).split('-');
    var target = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((target - today) / 86400000);
  }
  function countdownTag(iso) {
    var d = daysUntil(iso);
    if (d === null) return '';
    if (d < 0) return '<span class="tag plain">' + Math.abs(d) + 'd ago</span>';
    if (d === 0) return '<span class="tag blush">Today</span>';
    if (d <= 7) return '<span class="tag blush">In ' + d + 'd</span>';
    if (d <= 21) return '<span class="tag butter">In ' + d + 'd</span>';
    return '<span class="tag sky">In ' + d + 'd</span>';
  }
  function setMsg(id, text, isErr) {
    var el = $('#' + id);
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || '';
    el.className = 'mx-msg' + (isErr ? ' is-err' : '');
  }

  async function api(method, path, user, body, prefer) {
    if (!(user && CFG.url && CFG.key)) throw new Error('not-ready');
    var tok = await user.getIdToken();
    var headers = { apikey: CFG.key, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' };
    if (prefer) headers.Prefer = prefer;
    var res = await fetch(CFG.url + '/rest/v1/' + path, {
      method: method,
      headers: headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    var queued = res.headers.get('X-Zefox-Offline') === 'queued';
    if (!res.ok) throw new Error('http-' + res.status);
    var txt = await res.text();
    return { data: txt ? JSON.parse(txt) : null, queued: queued };
  }
  async function apiList(path, user) {
    try {
      var out = await api('GET', path, user);
      return Array.isArray(out.data) ? out.data : [];
    } catch (e) { return []; }
  }

  /* ==================== 1. NOTES ==================== */
  function bootNotes(root, user) {
    var notes = [];
    var filter = 'all';
    var query = '';
    var form = $('#nt-form');
    var list = $('#nt-list');
    var empty = $('#nt-empty');

    function openForm(note) {
      form.hidden = false;
      setMsg('nt-msg', '');
      $('#nt-form-title').textContent = note ? 'Edit note' : 'New note';
      $('#nt-id').value = note ? note.id : '';
      $('#nt-title').value = note ? note.title : '';
      $('#nt-subject').value = note ? (note.subject || '') : '';
      $('#nt-body').value = note ? (note.body || '') : '';
      $('#nt-tags').value = note ? (note.tags || '') : '';
      $('#nt-pinned').checked = !!(note && note.pinned);
      $('#nt-title').focus();
    }

    function render() {
      var q = query.trim().toLowerCase();
      var rows = notes.filter(function (n) {
        if (n.archived) return false;
        if (filter === 'pinned' && !n.pinned) return false;
        if (q && (n.title + ' ' + (n.body || '') + ' ' + (n.subject || '') + ' ' + (n.tags || '')).toLowerCase().indexOf(q) < 0) return false;
        return true;
      }).sort(function (a, b) {
        return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.updated_at || '').localeCompare(String(a.updated_at || ''));
      });
      empty.hidden = rows.length > 0;
      list.innerHTML = rows.map(function (n) {
        var tags = String(n.tags || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 4);
        return '<article class="lite-card mx-card" data-nt-id="' + esc(n.id) + '">' +
          '<div class="mx-card-top"><h3>' + esc(n.title) + '</h3>' +
            '<div class="mx-meta">' +
              (String(n.id).indexOf('local-') === 0 ? '<span class="tag plain">Queued</span>' : '') +
              (n.pinned ? '<span class="tag butter">Pinned</span>' : '') +
              (n.subject ? '<span class="tag sky">' + esc(n.subject) + '</span>' : '') +
            '</div></div>' +
          (n.body ? '<p class="mx-body">' + esc(n.body.slice(0, 500)) + (n.body.length > 500 ? '…' : '') + '</p>' : '<p class="mx-muted">Empty note</p>') +
          (tags.length ? '<div class="mx-meta">' + tags.map(function (t) { return '<span class="tag plain">#' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
          '<div class="mx-card-actions">' +
            (String(n.id).indexOf('local-') === 0
              ? '<span class="mx-muted">Waiting to sync before editing…</span>'
              : '<button type="button" class="mx-btn-xs' + (n.pinned ? ' is-pin' : '') + '" data-nt-pin="' + esc(n.id) + '">' + (n.pinned ? 'Unpin' : 'Pin') + '</button>' +
                '<button type="button" class="mx-btn-xs" data-nt-edit="' + esc(n.id) + '">Edit</button>' +
                '<button type="button" class="mx-btn-xs is-del" data-nt-del="' + esc(n.id) + '">Delete</button>') +
            '<span class="mx-muted" style="margin-left:auto">' + esc(fmtDate(n.updated_at || n.created_at)) + '</span>' +
          '</div></article>';
      }).join('');
    }

    async function load() {
      notes = await apiList('zefox_notes?user_id=eq.' + encodeURIComponent(user.uid) + '&order=pinned.desc,updated_at.desc&limit=300', user);
      render();
    }

    $('#nt-new-btn').addEventListener('click', function () { openForm(null); });
    $('#nt-empty-add').addEventListener('click', function () { openForm(null); });
    $('#nt-cancel').addEventListener('click', function () { form.hidden = true; });
    $('#nt-search').addEventListener('input', function (e) { query = e.target.value; render(); });
    $$('[data-nt-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        filter = b.dataset.ntFilter;
        $$('[data-nt-filter]').forEach(function (x) { x.classList.toggle('on', x === b); });
        render();
      });
    });

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var title = $('#nt-title').value.trim();
      if (!title) { setMsg('nt-msg', 'Please enter a note title.', true); return; }
      var id = $('#nt-id').value;
      var payload = {
        user_id: user.uid,
        title: title.slice(0, 160),
        subject: $('#nt-subject').value.trim().slice(0, 60),
        body: $('#nt-body').value.slice(0, 20000),
        tags: $('#nt-tags').value.trim().slice(0, 120),
        pinned: $('#nt-pinned').checked,
      };
      try {
        var out = id
          ? await api('PATCH', 'zefox_notes?id=eq.' + encodeURIComponent(id), user, payload, 'return=representation')
          : await api('POST', 'zefox_notes', user, payload, 'return=representation');
        form.hidden = true;
        if (out.queued) {
          var nowIso = new Date().toISOString();
          if (id) {
            notes = notes.map(function (x) { return String(x.id) === String(id) ? Object.assign({}, x, payload, { updated_at: nowIso }) : x; });
          } else {
            notes.unshift(Object.assign({ id: 'local-' + Date.now(), updated_at: nowIso }, payload));
          }
          render();
        } else {
          await load();
        }
      } catch (err) { setMsg('nt-msg', 'Could not save note — try again.', true); }
    });

    list.addEventListener('click', async function (e) {
      var pin = e.target.closest('[data-nt-pin]');
      if (pin) {
        var n = notes.find(function (x) { return String(x.id) === pin.dataset.ntPin; });
        if (!n) return;
        try {
          await api('PATCH', 'zefox_notes?id=eq.' + encodeURIComponent(n.id), user, { pinned: !n.pinned }, 'return=minimal');
          n.pinned = !n.pinned; render();
        } catch (err) {}
        return;
      }
      var ed = e.target.closest('[data-nt-edit]');
      if (ed) {
        var en = notes.find(function (x) { return String(x.id) === ed.dataset.ntEdit; });
        if (en) openForm(en);
        return;
      }
      var del = e.target.closest('[data-nt-del]');
      if (del) {
        try {
          await api('DELETE', 'zefox_notes?id=eq.' + encodeURIComponent(del.dataset.ntDel), user, undefined, 'return=minimal');
          notes = notes.filter(function (x) { return String(x.id) !== del.dataset.ntDel; });
          render();
        } catch (err) {}
      }
    });

    window.addEventListener('zefox:offline-synced', load);
    load();
  }

  /* ==================== 2. EXAMS ==================== */
  function bootExams(root, user) {
    var exams = [];
    var topics = [];
    var list = $('#ex-list');
    var empty = $('#ex-empty');

    function render() {
      var active = exams.filter(function (x) { return !x.archived; })
        .sort(function (a, b) { return String(a.exam_date).localeCompare(String(b.exam_date)); });
      empty.hidden = active.length > 0;
      list.innerHTML = active.map(function (ex) {
        var ts = topics.filter(function (t) { return String(t.exam_id) === String(ex.id); });
        var done = ts.filter(function (t) { return t.done; }).length;
        var pct = ts.length ? Math.round((done / ts.length) * 100) : 0;
        return '<article class="lite-card mx-card" data-ex-id="' + esc(ex.id) + '">' +
          '<div class="mx-card-top">' +
            '<div><h3>' + esc(ex.subject) + (ex.title ? (' — ' + esc(ex.title)) : '') + '</h3>' +
            '<span class="mx-muted">' + esc(fmtDate(ex.exam_date)) + (ex.target_score ? (' · Target: ' + esc(ex.target_score)) : '') + '</span></div>' +
            '<div class="mx-meta">' + countdownTag(ex.exam_date) + '<span class="tag plain">' + done + '/' + ts.length + ' topics</span></div>' +
          '</div>' +
          (ex.notes ? '<p class="mx-body">' + esc(ex.notes) + '</p>' : '') +
          '<div class="mx-prog" aria-label="Syllabus progress ' + pct + '%"><i style="width:' + pct + '%"></i></div>' +
          (ts.length ? '<ul class="mx-sublist">' + ts.map(function (t) {
            return '<li class="mx-subrow' + (t.done ? ' is-done' : '') + '">' +
              '<label><input type="checkbox" data-et-toggle="' + esc(t.id) + '"' + (t.done ? ' checked' : '') + '><span>' + esc(t.title) + '</span></label>' +
              '<div class="mx-subrow-act">' +
                '<button type="button" class="mx-btn-xs" data-et-rev="' + esc(t.id) + '" title="Log one revision round">Rev ×' + (Number(t.revisions) || 0) + ' +</button>' +
                '<button type="button" class="mx-btn-xs is-del" data-et-del="' + esc(t.id) + '" aria-label="Delete topic">×</button>' +
              '</div></li>';
          }).join('') + '</ul>' : '<p class="mx-muted">Add syllabus topics below to track completion and revision count.</p>') +
          '<form class="mx-inline-form" data-et-form="' + esc(ex.id) + '">' +
            '<input class="mx-input" type="text" maxlength="140" placeholder="Add syllabus topic (e.g. Carnot cycle)" aria-label="Syllabus topic">' +
            '<button type="submit" class="btn sm butter">Add topic</button>' +
          '</form>' +
          '<div class="mx-card-actions">' +
            '<a class="mx-btn-xs" href="notes.html" style="text-decoration:none">Notes</a>' +
            '<button type="button" class="mx-btn-xs is-del" data-ex-del="' + esc(ex.id) + '">Delete exam</button>' +
          '</div></article>';
      }).join('');
    }

    async function load() {
      var uid = encodeURIComponent(user.uid);
      var out = await Promise.all([
        apiList('zefox_exams?user_id=eq.' + uid + '&order=exam_date.asc&limit=100', user),
        apiList('zefox_exam_topics?user_id=eq.' + uid + '&order=created_at.asc&limit=1000', user),
      ]);
      exams = out[0]; topics = out[1];
      render();
    }

    $('#ex-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var subject = $('#ex-subject').value.trim();
      var examDate = $('#ex-date').value;
      if (!subject || !examDate) { setMsg('ex-msg', 'Subject and exam date are required.', true); return; }
      setMsg('ex-msg', '');
      var payload = {
        user_id: user.uid, subject: subject.slice(0, 80), title: $('#ex-title').value.trim().slice(0, 120),
        exam_date: examDate, target_score: $('#ex-target').value.trim().slice(0, 30), notes: $('#ex-notes').value.trim().slice(0, 2000),
      };
      try {
        var out = await api('POST', 'zefox_exams', user, payload, 'return=representation');
        e.target.reset();
        if (out.queued) { setMsg('ex-msg', 'Saved offline — will sync when online.'); }
        else { await load(); setMsg('ex-msg', 'Exam added.'); }
      } catch (err) { setMsg('ex-msg', 'Could not add exam — try again.', true); }
    });

    list.addEventListener('submit', async function (e) {
      var f = e.target.closest('[data-et-form]');
      if (!f) return;
      e.preventDefault();
      var inp = f.querySelector('input');
      var title = (inp.value || '').trim();
      if (!title) return;
      try {
        var out = await api('POST', 'zefox_exam_topics', user, { user_id: user.uid, exam_id: Number(f.dataset.etForm), title: title.slice(0, 140), done: false, revisions: 0 }, 'return=representation');
        inp.value = '';
        if (!out.queued) await load();
      } catch (err) {}
    });

    list.addEventListener('click', async function (e) {
      var rev = e.target.closest('[data-et-rev]');
      if (rev) {
        var t = topics.find(function (x) { return String(x.id) === rev.dataset.etRev; });
        if (!t) return;
        var next = (Number(t.revisions) || 0) + 1;
        try {
          await api('PATCH', 'zefox_exam_topics?id=eq.' + encodeURIComponent(t.id), user, { revisions: next }, 'return=minimal');
          t.revisions = next; render();
        } catch (err) {}
        return;
      }
      var td = e.target.closest('[data-et-del]');
      if (td) {
        try {
          await api('DELETE', 'zefox_exam_topics?id=eq.' + encodeURIComponent(td.dataset.etDel), user, undefined, 'return=minimal');
          topics = topics.filter(function (x) { return String(x.id) !== td.dataset.etDel; }); render();
        } catch (err) {}
        return;
      }
      var ed = e.target.closest('[data-ex-del]');
      if (ed) {
        try {
          await api('DELETE', 'zefox_exams?id=eq.' + encodeURIComponent(ed.dataset.exDel), user, undefined, 'return=minimal');
          exams = exams.filter(function (x) { return String(x.id) !== ed.dataset.exDel; });
          topics = topics.filter(function (x) { return String(x.exam_id) !== ed.dataset.exDel; }); render();
        } catch (err) {}
      }
    });

    list.addEventListener('change', async function (e) {
      var cb = e.target.closest('[data-et-toggle]');
      if (!cb) return;
      var t = topics.find(function (x) { return String(x.id) === cb.dataset.etToggle; });
      if (!t) return;
      try {
        await api('PATCH', 'zefox_exam_topics?id=eq.' + encodeURIComponent(t.id), user, { done: cb.checked }, 'return=minimal');
        t.done = cb.checked; render();
      } catch (err) { cb.checked = !cb.checked; }
    });

    window.addEventListener('zefox:offline-synced', load);
    load();
  }

  /* ==================== 3. PROJECTS ==================== */
  function bootProjects(root, user) {
    var projects = [];
    var steps = [];
    var filter = 'all';
    var list = $('#pr-list');
    var empty = $('#pr-empty');
    var TONE = { active: 'sage', paused: 'butter', done: 'plain' };

    function render() {
      var rows = projects.filter(function (p) { return filter === 'all' || p.status === filter; });
      empty.hidden = rows.length > 0;
      list.innerHTML = rows.map(function (p) {
        var ps = steps.filter(function (s) { return String(s.project_id) === String(p.id); });
        var done = ps.filter(function (s) { return s.done; }).length;
        var pct = ps.length ? Math.round((done / ps.length) * 100) : (p.status === 'done' ? 100 : 0);
        return '<article class="lite-card mx-card" data-pr-id="' + esc(p.id) + '">' +
          '<div class="mx-card-top">' +
            '<div><h3>' + esc(p.title) + '</h3>' +
            '<span class="mx-muted">' + (p.area ? esc(p.area) : 'Project') + (p.deadline ? (' · Due ' + esc(fmtDate(p.deadline))) : '') + '</span></div>' +
            '<div class="mx-meta">' +
              '<span class="tag ' + (TONE[p.status] || 'plain') + '">' + esc(p.status) + '</span>' +
              (p.deadline && p.status !== 'done' ? countdownTag(p.deadline) : '') +
              '<span class="tag plain">' + done + '/' + ps.length + ' steps</span>' +
            '</div></div>' +
          (p.description ? '<p class="mx-body">' + esc(p.description) + '</p>' : '') +
          '<div class="mx-prog"><i style="width:' + pct + '%"></i></div>' +
          (ps.length ? '<ul class="mx-sublist">' + ps.map(function (s) {
            return '<li class="mx-subrow' + (s.done ? ' is-done' : '') + '">' +
              '<label><input type="checkbox" data-ps-toggle="' + esc(s.id) + '"' + (s.done ? ' checked' : '') + '><span>' + esc(s.title) + '</span></label>' +
              '<button type="button" class="mx-btn-xs is-del" data-ps-del="' + esc(s.id) + '" aria-label="Delete step">×</button>' +
            '</li>';
          }).join('') + '</ul>' : '<p class="mx-muted">Add your first milestone below.</p>') +
          '<form class="mx-inline-form" data-ps-form="' + esc(p.id) + '">' +
            '<input class="mx-input" type="text" maxlength="160" placeholder="Add milestone step…" aria-label="Milestone step">' +
            '<button type="submit" class="btn sm butter">Add step</button>' +
          '</form>' +
          '<div class="mx-card-actions">' +
            '<select class="mx-select" style="width:auto;padding:4px 8px;font-size:.76rem" data-pr-status="' + esc(p.id) + '" aria-label="Project status">' +
              ['active', 'paused', 'done'].map(function (st) { return '<option value="' + st + '"' + (p.status === st ? ' selected' : '') + '>' + st.charAt(0).toUpperCase() + st.slice(1) + '</option>'; }).join('') +
            '</select>' +
            '<button type="button" class="mx-btn-xs is-del" data-pr-del="' + esc(p.id) + '">Delete project</button>' +
          '</div></article>';
      }).join('');
    }

    async function load() {
      var uid = encodeURIComponent(user.uid);
      var out = await Promise.all([
        apiList('zefox_projects?user_id=eq.' + uid + '&order=created_at.desc&limit=100', user),
        apiList('zefox_project_steps?user_id=eq.' + uid + '&order=sort_order.asc,created_at.asc&limit=1000', user),
      ]);
      projects = out[0]; steps = out[1]; render();
    }

    $$('[data-pr-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        filter = b.dataset.prFilter;
        $$('[data-pr-filter]').forEach(function (x) { x.classList.toggle('on', x === b); });
        render();
      });
    });

    $('#pr-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var title = $('#pr-title').value.trim();
      if (!title) { setMsg('pr-msg', 'Project title is required.', true); return; }
      setMsg('pr-msg', '');
      var payload = {
        user_id: user.uid, title: title.slice(0, 140), area: $('#pr-area').value.trim().slice(0, 40),
        deadline: $('#pr-deadline').value || null, description: $('#pr-desc').value.trim().slice(0, 4000), status: 'active',
      };
      try {
        var out = await api('POST', 'zefox_projects', user, payload, 'return=representation');
        e.target.reset();
        if (out.queued) setMsg('pr-msg', 'Saved offline — will sync when online.');
        else { await load(); setMsg('pr-msg', 'Project created.'); }
      } catch (err) { setMsg('pr-msg', 'Could not create project — try again.', true); }
    });

    list.addEventListener('submit', async function (e) {
      var f = e.target.closest('[data-ps-form]');
      if (!f) return;
      e.preventDefault();
      var inp = f.querySelector('input');
      var title = (inp.value || '').trim();
      if (!title) return;
      try {
        var out = await api('POST', 'zefox_project_steps', user, { user_id: user.uid, project_id: Number(f.dataset.psForm), title: title.slice(0, 160), done: false }, 'return=representation');
        inp.value = '';
        if (!out.queued) await load();
      } catch (err) {}
    });

    list.addEventListener('change', async function (e) {
      var cb = e.target.closest('[data-ps-toggle]');
      if (cb) {
        var s = steps.find(function (x) { return String(x.id) === cb.dataset.psToggle; });
        if (!s) return;
        try {
          await api('PATCH', 'zefox_project_steps?id=eq.' + encodeURIComponent(s.id), user, { done: cb.checked }, 'return=minimal');
          s.done = cb.checked; render();
        } catch (err) { cb.checked = !cb.checked; }
        return;
      }
      var sel = e.target.closest('[data-pr-status]');
      if (sel) {
        var p = projects.find(function (x) { return String(x.id) === sel.dataset.prStatus; });
        if (!p) return;
        try {
          await api('PATCH', 'zefox_projects?id=eq.' + encodeURIComponent(p.id), user, { status: sel.value }, 'return=minimal');
          p.status = sel.value; render();
        } catch (err) {}
      }
    });

    list.addEventListener('click', async function (e) {
      var sd = e.target.closest('[data-ps-del]');
      if (sd) {
        try {
          await api('DELETE', 'zefox_project_steps?id=eq.' + encodeURIComponent(sd.dataset.psDel), user, undefined, 'return=minimal');
          steps = steps.filter(function (x) { return String(x.id) !== sd.dataset.psDel; }); render();
        } catch (err) {}
        return;
      }
      var pd = e.target.closest('[data-pr-del]');
      if (pd) {
        try {
          await api('DELETE', 'zefox_projects?id=eq.' + encodeURIComponent(pd.dataset.prDel), user, undefined, 'return=minimal');
          projects = projects.filter(function (x) { return String(x.id) !== pd.dataset.prDel; });
          steps = steps.filter(function (x) { return String(x.project_id) !== pd.dataset.prDel; }); render();
        } catch (err) {}
      }
    });

    window.addEventListener('zefox:offline-synced', load);
    load();
  }

  /* ==================== 4. TRAVEL ==================== */
  function bootTravel(root, user) {
    var trips = [];
    var items = [];
    var list = $('#tr-list');
    var empty = $('#tr-empty');

    function render() {
      empty.hidden = trips.length > 0;
      list.innerHTML = trips.map(function (tr) {
        var ti = items.filter(function (i) { return String(i.trip_id) === String(tr.id); });
        var packed = ti.filter(function (i) { return i.packed; }).length;
        var pct = ti.length ? Math.round((packed / ti.length) * 100) : 0;
        var span = fmtDate(tr.start_date) + (tr.end_date ? (' → ' + fmtDate(tr.end_date)) : '');
        return '<article class="lite-card mx-card" data-tr-id="' + esc(tr.id) + '">' +
          '<div class="mx-card-top">' +
            '<div><h3>' + esc(tr.title) + '</h3>' +
            '<span class="mx-muted">' + (tr.destination ? (esc(tr.destination) + ' · ') : '') + esc(span) + (Number(tr.budget_inr) > 0 ? (' · Budget ' + fmtInr(tr.budget_inr)) : '') + '</span></div>' +
            '<div class="mx-meta">' + countdownTag(tr.start_date) + '<span class="tag sage">' + packed + '/' + ti.length + ' packed</span></div>' +
          '</div>' +
          (tr.notes ? '<p class="mx-body">' + esc(tr.notes) + '</p>' : '') +
          '<div class="mx-prog"><i style="width:' + pct + '%"></i></div>' +
          (ti.length ? '<ul class="mx-sublist">' + ti.map(function (it) {
            return '<li class="mx-subrow' + (it.packed ? ' is-done' : '') + '">' +
              '<label><input type="checkbox" data-ti-toggle="' + esc(it.id) + '"' + (it.packed ? ' checked' : '') + '><span>' + esc(it.label) + '</span></label>' +
              '<div class="mx-subrow-act">' +
                '<span class="tag plain">' + esc(it.category || 'Essentials') + '</span>' +
                '<button type="button" class="mx-btn-xs is-del" data-ti-del="' + esc(it.id) + '" aria-label="Remove item">×</button>' +
              '</div></li>';
          }).join('') + '</ul>' : '<p class="mx-muted">Add packing items below (ID card, charger, clothes, tickets…).</p>') +
          '<form class="mx-inline-form" data-ti-form="' + esc(tr.id) + '">' +
            '<input class="mx-input" type="text" maxlength="120" placeholder="Add packing item…" aria-label="Packing item">' +
            '<select class="mx-select" aria-label="Category"><option>Essentials</option><option>Clothes</option><option>Documents</option><option>Electronics</option><option>Medicine</option></select>' +
            '<button type="submit" class="btn sm butter">Add item</button>' +
          '</form>' +
          '<div class="mx-card-actions">' +
            '<a class="mx-btn-xs" href="budget.html" style="text-decoration:none">Log expense in Budget</a>' +
            '<button type="button" class="mx-btn-xs is-del" data-tr-del="' + esc(tr.id) + '">Delete trip</button>' +
          '</div></article>';
      }).join('');
    }

    async function load() {
      var uid = encodeURIComponent(user.uid);
      var out = await Promise.all([
        apiList('zefox_trips?user_id=eq.' + uid + '&order=start_date.asc&limit=100', user),
        apiList('zefox_trip_items?user_id=eq.' + uid + '&order=created_at.asc&limit=1000', user),
      ]);
      trips = out[0]; items = out[1]; render();
    }

    $('#tr-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var title = $('#tr-title').value.trim();
      var start = $('#tr-start').value;
      if (!title || !start) { setMsg('tr-msg', 'Trip name and start date are required.', true); return; }
      setMsg('tr-msg', '');
      var payload = {
        user_id: user.uid, title: title.slice(0, 120), destination: $('#tr-dest').value.trim().slice(0, 100),
        start_date: start, end_date: $('#tr-end').value || null,
        budget_inr: Math.max(0, Number($('#tr-budget').value) || 0),
        notes: $('#tr-notes').value.trim().slice(0, 2000), status: 'planned',
      };
      try {
        var out = await api('POST', 'zefox_trips', user, payload, 'return=representation');
        e.target.reset();
        if (out.queued) setMsg('tr-msg', 'Saved offline — will sync when online.');
        else { await load(); setMsg('tr-msg', 'Trip added.'); }
      } catch (err) { setMsg('tr-msg', 'Could not save trip — try again.', true); }
    });

    list.addEventListener('submit', async function (e) {
      var f = e.target.closest('[data-ti-form]');
      if (!f) return;
      e.preventDefault();
      var inp = f.querySelector('input');
      var sel = f.querySelector('select');
      var label = (inp.value || '').trim();
      if (!label) return;
      try {
        var out = await api('POST', 'zefox_trip_items', user, { user_id: user.uid, trip_id: Number(f.dataset.tiForm), label: label.slice(0, 120), category: sel.value, packed: false }, 'return=representation');
        inp.value = '';
        if (!out.queued) await load();
      } catch (err) {}
    });

    list.addEventListener('change', async function (e) {
      var cb = e.target.closest('[data-ti-toggle]');
      if (!cb) return;
      var it = items.find(function (x) { return String(x.id) === cb.dataset.tiToggle; });
      if (!it) return;
      try {
        await api('PATCH', 'zefox_trip_items?id=eq.' + encodeURIComponent(it.id), user, { packed: cb.checked }, 'return=minimal');
        it.packed = cb.checked; render();
      } catch (err) { cb.checked = !cb.checked; }
    });

    list.addEventListener('click', async function (e) {
      var id = e.target.closest('[data-ti-del]');
      if (id) {
        try {
          await api('DELETE', 'zefox_trip_items?id=eq.' + encodeURIComponent(id.dataset.tiDel), user, undefined, 'return=minimal');
          items = items.filter(function (x) { return String(x.id) !== id.dataset.tiDel; }); render();
        } catch (err) {}
        return;
      }
      var td = e.target.closest('[data-tr-del]');
      if (td) {
        try {
          await api('DELETE', 'zefox_trips?id=eq.' + encodeURIComponent(td.dataset.trDel), user, undefined, 'return=minimal');
          trips = trips.filter(function (x) { return String(x.id) !== td.dataset.trDel; });
          items = items.filter(function (x) { return String(x.trip_id) !== td.dataset.trDel; }); render();
        } catch (err) {}
      }
    });

    window.addEventListener('zefox:offline-synced', load);
    load();
  }

  function init() {
    var nt = $('#mod-notes'), ex = $('#mod-exams'), pr = $('#mod-projects'), tr = $('#mod-travel');
    if (!(nt || ex || pr || tr)) return;
    if (typeof window.LIFEOS_ON_AUTH !== 'function') return;
    window.LIFEOS_ON_AUTH(function (user) {
      if (nt) bootNotes(nt, user);
      if (ex) bootExams(ex, user);
      if (pr) bootProjects(pr, user);
      if (tr) bootTravel(tr, user);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
