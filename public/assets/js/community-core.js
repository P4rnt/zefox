/* Personal Life OS — Study Communities + Share: pure logic (no DOM, no network, no storage).
   Works in the browser (window.ZefoxCommunityCore) and in Node (module.exports) for unit tests.

   A "community" is a small study group (max 30 members) created by any user, joined with a 6-character
   invite code. The leaderboard ranks members by the study minutes they log. Study statuses are short
   posts (text + minutes + subject + mood) visible to that community.

   Everything here is LOCAL-FIRST: the state object lives in the browser (or in the local preview
   server's JSON file) and nothing in this file talks to the network. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZefoxCommunityCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var STATE_VERSION = 1;
  var APP_LINK = 'https://p4rnt.github.io/zefox/';
  var CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0, 1 — easy to read aloud
  var LIMITS = {
    nameMin: 2, nameMax: 40, membersMax: 30, communitiesMax: 20,
    minutesMin: 1, minutesMax: 720, statusMin: 2, statusMax: 140,
    studyPerCommunity: 400, statusesPerCommunity: 120, subjectMax: 40, userMax: 60,
  };
  var MOODS = ['\uD83D\uDE80', '\uD83D\uDD25', '\uD83D\uDE0C', '\uD83E\uDD14', '\uD83D\uDE34'];
  var COMMUNITY_EMOJIS = ['\uD83D\uDCDA', '\uD83E\uDD8A', '\uD83D\uDD25', '\uD83C\uDF1F', '\uD83E\uDDE0', '\uD83C\uDF93', '\uD83D\uDCDD', '\u2615'];

  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function err(code, message) {
    var e = new Error(message || code);
    e.code = code;
    return e;
  }

  function isoDate(d) {
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function addDaysISO(dstr, n) {
    var p = String(dstr).split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] || 1));
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function nowISO(now) { return (now ? new Date(now) : new Date()).toISOString(); }

  function rnd() {
    try {
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296;
      }
    } catch (e) { /* fall through */ }
    return Math.random();
  }

  function makeId(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.floor(rnd() * 1679616).toString(36).padStart(4, '0');
  }

  function makeCode() {
    var out = '';
    for (var i = 0; i < 6; i++) out += CODE_ALPHABET[Math.floor(rnd() * CODE_ALPHABET.length)];
    return out;
  }
  function normalizeCode(input) {
    return String(input == null ? '' : input).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  }
  function fmtCode(code) {
    var c = normalizeCode(code);
    return c.length > 3 ? c.slice(0, 3) + '-' + c.slice(3) : c;
  }

  function cleanText(v, max) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
  }

  function emptyState() {
    return { v: STATE_VERSION, rev: 0, users: {}, communities: [], members: [], study: [], statuses: [] };
  }

  function normalizeState(raw) {
    var s = emptyState();
    if (!raw || typeof raw !== 'object') return s;
    if (raw.users && typeof raw.users === 'object') {
      Object.keys(raw.users).forEach(function (id) {
        var u = raw.users[id]; if (!u) return;
        s.users[id] = {
          id: String(u.id || id), name: cleanText(u.name, LIMITS.userMax) || 'Student',
          emoji: String(u.emoji || '\uD83E\uDD8A').slice(0, 8), created_at: u.created_at || nowISO(),
        };
      });
    }
    var arr = function (k) { return Array.isArray(raw[k]) ? raw[k] : []; };
    s.communities = arr('communities').filter(function (c) { return c && c.id && c.code; }).map(function (c) {
      return {
        id: String(c.id), name: cleanText(c.name, LIMITS.nameMax) || 'Study group',
        emoji: String(c.emoji || COMMUNITY_EMOJIS[0]).slice(0, 8), code: normalizeCode(c.code),
        owner_id: String(c.owner_id || ''), goal_minutes: Math.max(0, Math.min(6000, Number(c.goal_minutes) || 0)),
        created_at: c.created_at || nowISO(),
      };
    }).filter(function (c) { return c.code.length === 6; });
    var cids = {};
    s.communities.forEach(function (c) { cids[c.id] = true; });
    s.members = arr('members').filter(function (m) { return m && cids[m.community_id] && s.users[m.user_id]; }).map(function (m) {
      return { community_id: String(m.community_id), user_id: String(m.user_id), role: m.role === 'owner' ? 'owner' : 'member', joined_at: m.joined_at || nowISO() };
    });
    s.study = arr('study').filter(function (r) { return r && cids[r.community_id] && s.users[r.user_id]; }).map(function (r) {
      return {
        id: String(r.id || makeId('st')), community_id: String(r.community_id), user_id: String(r.user_id),
        date: String(r.date || nowISO()).slice(0, 10), minutes: Math.max(1, Math.min(LIMITS.minutesMax, Math.round(Number(r.minutes) || 0))),
        subject: cleanText(r.subject, LIMITS.subjectMax) || null, created_at: r.created_at || nowISO(),
      };
    });
    s.statuses = arr('statuses').filter(function (p) { return p && cids[p.community_id] && s.users[p.user_id]; }).map(function (p) {
      return {
        id: String(p.id || makeId('ps')), community_id: String(p.community_id), user_id: String(p.user_id),
        text: cleanText(p.text, LIMITS.statusMax), minutes: Math.max(0, Math.min(LIMITS.minutesMax, Math.round(Number(p.minutes) || 0))),
        subject: cleanText(p.subject, LIMITS.subjectMax) || null, mood: String(p.mood || MOODS[0]).slice(0, 8),
        date: String(p.date || p.created_at || nowISO()).slice(0, 10), created_at: p.created_at || nowISO(),
      };
    });
    s.rev = Math.max(0, Math.floor(Number(raw.rev) || 0));
    return s;
  }

  /* ---------- identity ---------- */
  function makeUser(input, now) {
    input = input || {};
    var name = cleanText(input.name, LIMITS.userMax);
    if (name.length < LIMITS.nameMin) throw err('name-short', 'Please enter your name (at least 2 letters).');
    var id = String(input.id || makeId('u'));
    return { id: id, name: name, emoji: String(input.emoji || '\uD83E\uDD8A').slice(0, 8), created_at: input.created_at || nowISO(now) };
  }
  function ensureUser(state, user, now) {
    var u = state.users[user.id];
    if (!u) {
      state.users[user.id] = {
        id: user.id, name: cleanText(user.name, LIMITS.userMax) || 'Student',
        emoji: String(user.emoji || '\uD83E\uDD8A').slice(0, 8), created_at: user.created_at || nowISO(now),
      };
    } else if (user.name && cleanText(user.name, LIMITS.userMax) !== u.name) {
      u.name = cleanText(user.name, LIMITS.userMax);
    }
    return state.users[user.id];
  }

  /* ---------- communities ---------- */
  function communityByCode(state, code) {
    var want = normalizeCode(code);
    if (want.length !== 6) return null;
    for (var i = 0; i < state.communities.length; i++) if (state.communities[i].code === want) return state.communities[i];
    return null;
  }
  function roleOf(state, communityId, userId) {
    for (var i = 0; i < state.members.length; i++) {
      var m = state.members[i];
      if (m.community_id === communityId && m.user_id === userId) return m.role;
    }
    return null;
  }
  function createCommunity(state, user, input, now) {
    input = input || {};
    var name = cleanText(input.name, LIMITS.nameMax);
    if (name.length < LIMITS.nameMin) throw err('name-short', 'Community name is too short.');
    if (name.length > LIMITS.nameMax) throw err('name-long', 'Community name is too long.');
    var s = clone(state);
    var mine = s.members.filter(function (m) { return m.user_id === user.id && m.role === 'owner'; }).length;
    if (mine >= LIMITS.communitiesMax) throw err('limit', 'You already own ' + LIMITS.communitiesMax + ' communities.');
    ensureUser(s, user, now);
    var code = normalizeCode(input.code || '');
    if (!code) {
      do { code = makeCode(); } while (communityByCode(s, code));
    } else if (code.length !== 6) throw err('code-invalid', 'Invite code must be 6 letters/numbers.');
    else if (communityByCode(s, code)) throw err('code-taken', 'That code is already in use.');
    var c = {
      id: makeId('c'), name: name, emoji: String(input.emoji || COMMUNITY_EMOJIS[0]).slice(0, 8),
      code: code, owner_id: user.id, goal_minutes: Math.max(0, Math.min(6000, Math.round(Number(input.goal_minutes) || 0))),
      created_at: nowISO(now),
    };
    s.communities.push(c);
    s.members.push({ community_id: c.id, user_id: user.id, role: 'owner', joined_at: c.created_at });
    s.rev = (s.rev || 0) + 1;
    return { state: s, community: c };
  }
  function joinCommunity(state, user, code, now) {
    var c = communityByCode(state, code);
    if (!c) throw err('code-not-found', 'No community found for that code.');
    if (roleOf(state, c.id, user.id)) throw err('already-member', 'You are already in ' + c.name + '.');
    var count = state.members.filter(function (m) { return m.community_id === c.id; }).length;
    if (count >= LIMITS.membersMax) throw err('full', 'This community is full (' + LIMITS.membersMax + ' members).');
    var s = clone(state);
    ensureUser(s, user, now);
    s.members.push({ community_id: c.id, user_id: user.id, role: 'member', joined_at: nowISO(now) });
    s.rev = (s.rev || 0) + 1;
    return { state: s, community: c };
  }
  function addMember(state, ownerId, communityId, input, now) {
    input = input || {};
    var c = null;
    for (var i = 0; i < state.communities.length; i++) if (state.communities[i].id === communityId) c = state.communities[i];
    if (!c) throw err('not-found', 'Community not found.');
    if (roleOf(state, communityId, ownerId) !== 'owner') throw err('forbidden', 'Only the community owner can add friends.');
    var name = cleanText(input.name, LIMITS.userMax);
    if (name.length < LIMITS.nameMin) throw err('name-short', 'Friend’s name is too short.');
    var email = cleanText(input.email, 80).toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) throw err('email-bad', 'That email does not look right.');
    var count = state.members.filter(function (m) { return m.community_id === communityId; }).length;
    if (count >= LIMITS.membersMax) throw err('full', 'This community is full (' + LIMITS.membersMax + ' members).');
    // Same name already in this community → treat as "send the invite again" instead of a duplicate member.
    for (var j = 0; j < state.members.length; j++) {
      var m = state.members[j];
      if (m.community_id === communityId && state.users[m.user_id] && state.users[m.user_id].name.toLowerCase() === name.toLowerCase()) {
        var dup = clone(state);
        dup.rev = (dup.rev || 0) + 1;
        return { state: dup, member: { user: dup.users[m.user_id], role: m.role }, invited: false, already: true };
      }
    }
    var s = clone(state);
    var u = { id: makeId('u'), name: name, emoji: String(input.emoji || '\uD83E\uDD8A').slice(0, 8), created_at: nowISO(now) };
    s.users[u.id] = u;
    s.members.push({ community_id: communityId, user_id: u.id, role: 'member', joined_at: nowISO(now) });
    s.rev = (s.rev || 0) + 1;
    return { state: s, member: { user: u, role: 'member' }, invited: true, already: false };
  }
  function removeMember(state, ownerId, communityId, userId) {
    if (roleOf(state, communityId, ownerId) !== 'owner') throw err('forbidden', 'Only the owner can remove members.');
    if (ownerId === userId) throw err('forbidden', 'The owner cannot remove themselves — delete the community instead.');
    var s = clone(state);
    s.members = s.members.filter(function (m) { return !(m.community_id === communityId && m.user_id === userId); });
    s.rev = (s.rev || 0) + 1;
    return s;
  }
  function leaveCommunity(state, userId, communityId, now) {
    var c = null;
    for (var i = 0; i < state.communities.length; i++) if (state.communities[i].id === communityId) c = state.communities[i];
    if (!c) throw err('not-found', 'Community not found.');
    if (c.owner_id === userId) throw err('owner-leave', 'You own this community — delete it instead of leaving.');
    if (!roleOf(state, communityId, userId)) throw err('not-member', 'You are not a member of this community.');
    var s = clone(state);
    s.members = s.members.filter(function (m) { return !(m.community_id === communityId && m.user_id === userId); });
    s.rev = (s.rev || 0) + 1;
    return { state: s, community: c, left_at: nowISO(now) };
  }
  function deleteCommunity(state, userId, communityId) {
    var c = null;
    for (var i = 0; i < state.communities.length; i++) if (state.communities[i].id === communityId) c = state.communities[i];
    if (!c) throw err('not-found', 'Community not found.');
    if (c.owner_id !== userId) throw err('forbidden', 'Only the owner can delete this community.');
    var s = clone(state);
    s.communities = s.communities.filter(function (x) { return x.id !== communityId; });
    s.members = s.members.filter(function (m) { return m.community_id !== communityId; });
    s.study = s.study.filter(function (r) { return r.community_id !== communityId; });
    s.statuses = s.statuses.filter(function (p) { return p.community_id !== communityId; });
    s.rev = (s.rev || 0) + 1;
    return s;
  }
  function communitiesFor(state, userId) {
    var out = [];
    state.members.forEach(function (m) {
      if (m.user_id !== userId) return;
      for (var i = 0; i < state.communities.length; i++) {
        var c = state.communities[i];
        if (c.id !== m.community_id) continue;
        var members = state.members.filter(function (x) { return x.community_id === c.id; });
        out.push({
          community: c, role: m.role, joined_at: m.joined_at,
          memberCount: members.length,
          minutes: state.study.filter(function (r) { return r.community_id === c.id; }).reduce(function (n, r) { return n + r.minutes; }, 0),
        });
      }
    });
    out.sort(function (a, b) { return String(b.community.created_at).localeCompare(String(a.community.created_at)); });
    return out;
  }
  function membersOf(state, communityId) {
    var out = [];
    state.members.forEach(function (m) {
      if (m.community_id !== communityId) return;
      var u = state.users[m.user_id] || { id: m.user_id, name: 'Student', emoji: '\uD83E\uDD8A' };
      out.push({ user: u, role: m.role, joined_at: m.joined_at });
    });
    out.sort(function (a, b) {
      if (a.role !== b.role) return a.role === 'owner' ? -1 : 1;
      return a.user.name.localeCompare(b.user.name);
    });
    return out;
  }

  /* ---------- study minutes + leaderboard ---------- */
  function addStudy(state, user, input, now) {
    input = input || {};
    var mins = Math.round(Number(input.minutes));
    if (!isFinite(mins) || mins < LIMITS.minutesMin || mins > LIMITS.minutesMax) {
      throw err('minutes-range', 'Minutes must be between ' + LIMITS.minutesMin + ' and ' + LIMITS.minutesMax + '.');
    }
    var communityId = String(input.community_id || '');
    var found = null;
    for (var i = 0; i < state.communities.length; i++) if (state.communities[i].id === communityId) found = state.communities[i];
    if (!found) throw err('not-found', 'Community not found.');
    if (!roleOf(state, communityId, user.id)) throw err('not-member', 'Join this community first.');
    var s = clone(state);
    ensureUser(s, user, now);
    var date = String(input.date || isoDate(now ? new Date(now) : new Date())).slice(0, 10);
    var any = s.study.filter(function (r) { return r.community_id === communityId; }).length;
    if (any >= LIMITS.studyPerCommunity) {
      // drop the oldest entry so localStorage never grows without bound
      var oldest = s.study.filter(function (r) { return r.community_id === communityId; })
        .sort(function (a, b) { return String(a.created_at).localeCompare(String(b.created_at)); })[0];
      if (oldest) s.study = s.study.filter(function (r) { return r.id !== oldest.id; });
    }
    var entry = {
      id: String(input.id || makeId('st')), community_id: communityId, user_id: user.id,
      date: date, minutes: mins, subject: cleanText(input.subject, LIMITS.subjectMax) || null,
      created_at: input.created_at || nowISO(now),
    };
    if (input.id && s.study.some(function (r) { return r.id === entry.id; })) {
      return { state: s, entry: entry, duplicate: true }; // idempotent import
    }
    s.study.push(entry);
    s.rev = (s.rev || 0) + 1;
    return { state: s, entry: entry, duplicate: false };
  }
  function periodRange(period, todayISO) {
    var today = String(todayISO || isoDate(new Date())).slice(0, 10);
    if (period === 'all') return { from: '0000-01-01', to: '9999-12-31', label: 'All time' };
    var p = today.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] || 1));
    if (period === 'week') {
      var back = (d.getUTCDay() + 6) % 7; // Monday = start of week
      var from = new Date(d); from.setUTCDate(from.getUTCDate() - back);
      return { from: from.toISOString().slice(0, 10), to: today, label: 'This week' };
    }
    var mFrom = new Date(Date.UTC(p[0], p[1] - 1, 1));
    return { from: mFrom.toISOString().slice(0, 10), to: today, label: 'This month' };
  }
  function minutesByUser(state, communityId, range) {
    var from = (range && range.from) || '0000-01-01';
    var to = (range && range.to) || '9999-12-31';
    var map = {};
    state.study.forEach(function (r) {
      if (r.community_id !== communityId) return;
      if (r.date < from || r.date > to) return;
      map[r.user_id] = (map[r.user_id] || 0) + r.minutes;
    });
    return map;
  }
  function rankLeaderboard(state, communityId, range) {
    var mins = minutesByUser(state, communityId, range);
    var rows = membersOf(state, communityId).map(function (m) {
      return { user: m.user, role: m.role, minutes: mins[m.user.id] || 0 };
    });
    rows.sort(function (a, b) {
      if (b.minutes !== a.minutes) return b.minutes - a.minutes;
      return a.user.name.localeCompare(b.user.name);
    });
    var lastMinutes = null, lastRank = 0;
    rows.forEach(function (r, i) {
      if (r.minutes === lastMinutes) r.rank = lastRank; else { r.rank = i + 1; lastRank = r.rank; lastMinutes = r.minutes; }
      r.hours = Math.round((r.minutes / 60) * 10) / 10;
    });
    return rows;
  }
  function communityMinutes(state, communityId, range) {
    return state.study.filter(function (r) {
      if (r.community_id !== communityId) return false;
      if (!range) return true;
      return r.date >= (range.from || '0000-01-01') && r.date <= (range.to || '9999-12-31');
    }).reduce(function (n, r) { return n + r.minutes; }, 0);
  }

  /* ---------- study statuses ---------- */
  function postStatus(state, user, input, now) {
    input = input || {};
    var text = cleanText(input.text, LIMITS.statusMax);
    if (text.length < LIMITS.statusMin) throw err('text-short', 'Write a short status first (at least 2 characters).');
    var communityId = String(input.community_id || '');
    var found = null;
    for (var i = 0; i < state.communities.length; i++) if (state.communities[i].id === communityId) found = state.communities[i];
    if (!found) throw err('not-found', 'Community not found.');
    if (!roleOf(state, communityId, user.id)) throw err('not-member', 'Join this community first.');
    var s = clone(state);
    ensureUser(s, user, now);
    var st = {
      id: makeId('ps'), community_id: communityId, user_id: user.id, text: text,
      minutes: Math.max(0, Math.min(LIMITS.minutesMax, Math.round(Number(input.minutes) || 0))),
      subject: cleanText(input.subject, LIMITS.subjectMax) || null,
      mood: String(input.mood || MOODS[0]).slice(0, 8),
      date: String(input.date || isoDate(now ? new Date(now) : new Date())).slice(0, 10),
      created_at: nowISO(now),
    };
    s.statuses.push(st);
    var inC = s.statuses.filter(function (p) { return p.community_id === communityId; });
    if (inC.length > LIMITS.statusesPerCommunity) {
      var drop = inC.sort(function (a, b) { return String(a.created_at).localeCompare(String(b.created_at)); });
      var cut = drop.slice(0, inC.length - LIMITS.statusesPerCommunity).map(function (p) { return p.id; });
      s.statuses = s.statuses.filter(function (p) { return cut.indexOf(p.id) < 0; });
    }
    s.rev = (s.rev || 0) + 1;
    return { state: s, status: st };
  }
  function deleteStatus(state, userId, statusId) {
    var hit = null;
    for (var i = 0; i < state.statuses.length; i++) if (state.statuses[i].id === statusId) hit = state.statuses[i];
    if (!hit) return state;
    if (hit.user_id !== userId) throw err('forbidden', 'You can only delete your own status.');
    var s = clone(state);
    s.statuses = s.statuses.filter(function (p) { return p.id !== statusId; });
    s.rev = (s.rev || 0) + 1;
    return s;
  }
  function statusesFor(state, communityId, limit) {
    return state.statuses.filter(function (p) { return p.community_id === communityId; })
      .sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); })
      .slice(0, limit || 40)
      .map(function (p) { return Object.assign({}, p, { user: state.users[p.user_id] || { id: p.user_id, name: 'Student', emoji: '\uD83E\uDD8A' } }); });
  }

  /* ---------- share helpers ---------- */
  function baseLink(appLink) {
    var l = String(appLink || APP_LINK || '').trim();
    return l || APP_LINK;
  }
  /* Invite links land on community.html so the code is already filled in there. */
  function joinLink(code, appLink) {
    var base = baseLink(appLink).replace(/\/?([?#].*)?$/, '/');
    return base + 'community.html?join=' + normalizeCode(code);
  }
  function parseJoinFromUrl(url) {
    var m = String(url || '').match(/[?&#]join=([A-Za-z0-9-]{4,10})/);
    return m ? normalizeCode(m[1]) : '';
  }
  function whatsappUrl(text) {
    return 'https://wa.me/?text=' + encodeURIComponent(String(text || ''));
  }
  function shareAppMessage(appLink) {
    var link = baseLink(appLink);
    var text = 'Personal Life OS by Zefox — one calm planner for study timer, timetable, tasks, habits and budget. Free for students, works offline as an app. Try it: ' + link;
    return { text: text, url: link, wa: whatsappUrl(text) };
  }
  function shareInviteMessage(community, appLink) {
    var link = baseLink(appLink);
    var jl = joinLink(community.code, link);
    var text = 'Join my study community "' + community.name + '" on Personal Life OS. Invite code: ' + fmtCode(community.code) + ' — track study hours together on the leaderboard: ' + jl;
    return { text: text, url: jl, code: fmtCode(community.code), wa: whatsappUrl(text) };
  }
  function shareStatusMessage(status, user, appLink) {
    var link = baseLink(appLink);
    var bits = [String(status && status.mood || '').trim(), (user && user.name ? user.name : 'I') + ' studied' + (status && status.subject ? ' ' + status.subject : '') + (status && status.minutes ? ' for ' + fmtHours(status.minutes) : '') + ' — ' + (status ? status.text : '')].filter(Boolean);
    var text = bits.join(' ').trim() + ' · Personal Life OS ' + link;
    return { text: text, url: link, wa: whatsappUrl(text) };
  }
  function shareRankMessage(entry, community, appLink) {
    var link = baseLink(appLink);
    var text = '\uD83C\uDFC6 I am #' + entry.rank + ' in "' + community.name + '" with ' + fmtHours(entry.minutes) + ' of study on Personal Life OS. Join with code ' + fmtCode(community.code) + ': ' + joinLink(community.code, link);
    return { text: text, url: joinLink(community.code, link), wa: whatsappUrl(text) };
  }
  function fmtHours(minutes) {
    var m = Math.max(0, Math.round(Number(minutes) || 0));
    if (m < 60) return m + 'm';
    var h = Math.floor(m / 60), r = m % 60;
    return r ? h + 'h ' + r + 'm' : h + 'h';
  }
  function fmtDateShort(dstr) {
    var p = String(dstr || '').slice(0, 10).split('-').map(Number);
    if (p.length < 3 || !p[0]) return '';
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  }

  return {
    STATE_VERSION: STATE_VERSION, APP_LINK: APP_LINK, CODE_ALPHABET: CODE_ALPHABET, LIMITS: LIMITS,
    MOODS: MOODS, COMMUNITY_EMOJIS: COMMUNITY_EMOJIS,
    emptyState: emptyState, normalizeState: normalizeState,
    makeUser: makeUser, makeCode: makeCode, normalizeCode: normalizeCode, fmtCode: fmtCode, makeId: makeId,
    communityByCode: communityByCode, roleOf: roleOf,
    createCommunity: createCommunity, joinCommunity: joinCommunity, addMember: addMember,
    removeMember: removeMember, leaveCommunity: leaveCommunity, deleteCommunity: deleteCommunity,
    communitiesFor: communitiesFor, membersOf: membersOf,
    addStudy: addStudy, periodRange: periodRange, minutesByUser: minutesByUser,
    rankLeaderboard: rankLeaderboard, communityMinutes: communityMinutes,
    postStatus: postStatus, deleteStatus: deleteStatus, statusesFor: statusesFor,
    baseLink: baseLink, joinLink: joinLink, parseJoinFromUrl: parseJoinFromUrl,
    whatsappUrl: whatsappUrl, shareAppMessage: shareAppMessage, shareInviteMessage: shareInviteMessage,
    shareStatusMessage: shareStatusMessage, shareRankMessage: shareRankMessage,
    fmtHours: fmtHours, fmtDateShort: fmtDateShort,
    isoDate: isoDate, addDaysISO: addDaysISO,
  };
});
