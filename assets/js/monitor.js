/* Personal Life OS — lightweight client error monitoring (Step 13).
   Sends a small, anonymous report to zefox_client_errors (Supabase REST, insert-only for anon).
   - no cookies, no user id, no free-form user input; page name + message + source + line + UA capped server-side.
   - best-effort: never throws, never blocks the page, one report per unique message per session, max 8 per page load.
   - skip localhost/file previews so dev noise does not pollute the production table. */
(function () {
  if (/(^|\.)localhost$|^127\.0\.0\.1$|^0\.0\.0\.0$/.test(location.hostname) || location.protocol === 'file:') return;
  if (/Google-Read-Aloud|Googlebot|bingbot|DuckDuckBot|Slurp|YandexBot|Baiduspider/i.test(navigator.userAgent || '')) return;
  function cfg() { var c = window.LIFEOS_SUPABASE; return c && c.url && c.key ? c : null; }

  var seen = {};
  var sent = 0;
  var MAX = 8;

  function clean(v, n) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 200);
  }

  function report(message, source, line) {
    try {
      var c = cfg();
      if (!c) return;
      var key = clean(message, 120);
      if (!key || seen[key] || sent >= MAX) return;
      seen[key] = 1;
      sent++;
      var payload = {
        page: clean(location.pathname.split('/').pop() || 'index', 80),
        message: clean(message, 500),
        source: clean(source, 200) || null,
        line: Number(line) > 0 ? Math.min(Number(line), 999999) : null,
        user_agent: clean(navigator.userAgent, 300),
      };
      fetch(c.url.replace(/\/$/, '') + '/rest/v1/zefox_client_errors', {
        method: 'POST',
        headers: { apikey: c.key, Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(function () {});
    } catch (_e) { /* monitoring must never break the page */ }
  }

  window.addEventListener('error', function (e) {
    if (!e) return;
    if (e.target && e.target !== window && (e.target.src || e.target.href)) {
      // failed asset (script/img/font) — report as an asset error
      report('asset failed: ' + clean(e.target.tagName, 12), e.target.src || e.target.href, 0);
      return;
    }
    report(e.message || 'script error', e.filename || '', e.lineno);
  }, true);

  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    report('unhandled rejection: ' + (r && (r.message || r.code || r)) , (r && r.stack ? clean(r.stack, 200) : ''), 0);
  });

  window.zefoxReportError = report; /* manual hook for caught-then-important errors */
})();
