/* Personal Life OS — Service Worker (PWA, Step 14).
   - Precache: the app shell pages + core CSS/JS/fonts/icons (so the site opens offline).
   - Navigations: network-first, fall back to the cached page, then offline.html.
   - Static assets: stale-while-revalidate (fast paint, refresh in background).
   - API calls (Supabase / Firebase / Edge Functions): never cached — network only.
   Bump CACHE whenever the precache list or strategy changes. */
const CACHE = 'zefox-pwa-v16';
const OFFLINE = 'offline.html';

/* App shell: public + signed-in pages that make sense to open offline. */
const PRECACHE_PAGES = [
  'index.html', 'offline.html', 'download.html', 'demo.html', 'features.html', 'faq.html', 'pricing.html',
  'login.html', 'signup.html', 'privacy.html', 'terms.html', 'children-privacy.html',
  'today.html', 'quest.html', 'quests.html', 'focus.html', 'progress.html',
  'timetable.html', 'tasks.html', 'study.html', 'habits.html',
  'attendance.html', 'budget.html', 'insights.html', 'assistant.html',
  'notes.html', 'exams.html', 'projects.html', 'travel.html', 'account.html', 'onboarding.html',
  'calendar.html', 'goals.html', 'vision.html', 'meals.html', 'routines.html', 'journal.html',
  'cleaning.html', 'selfcare.html', 'toolkit.html', 'reminders.html', 'customize.html',
  'community.html', 'share.html', 'sitemap.html',
];
const PRECACHE_ASSETS = [
  'assets/css/tokens.css', 'assets/css/main.css', 'assets/css/components.css',
  'assets/css/public.css', 'assets/css/quest.css', 'assets/css/quest2.css', 'assets/css/screen.css', 'assets/css/community.css', 'assets/css/public-android.css', 'assets/css/android.css', 'assets/css/sitemap.css', 'assets/css/assistant.css', 'assets/css/modules-extra.css',
  'assets/js/site-config.js', 'assets/js/monitor.js', 'assets/js/public.js',
  'assets/js/auth.js', 'assets/js/offline-db.js', 'assets/js/app-lite.js', 'assets/js/quest-core.js', 'assets/js/quest.js', 'assets/js/quest2.js', 'assets/js/quest-modules.js', 'assets/js/assistant-core.js', 'assets/js/assistant.js', 'assets/js/modules-extra.js', 'assets/js/demo.js', 'assets/js/onboarding-v2.js', 'assets/js/site.js', 'assets/js/icons.js',
  'assets/js/community-core.js', 'assets/js/community.js', 'assets/js/design.js', 'assets/js/sitemap.js',
  'assets/js/modules.js', 'assets/js/samples.js', 'assets/js/screen-render.js',
  'assets/img/favicon.svg', 'assets/img/logo-mark.svg', 'assets/img/pwa-192.png', 'assets/img/pwa-512.png',
  'assets/img/apple-touch-icon.png', 'assets/img/android/android-icon-192.png', 'assets/img/android/android-mark-512.png',
  'assets/fonts/archivo-black-400.woff2', 'assets/fonts/space-grotesk-400.woff2',
  'assets/fonts/space-grotesk-500.woff2', 'assets/fonts/playfair-700.woff2',
  'assets/fonts/caveat-700.woff2',
  'assets/media/share-video.mp4', 'assets/media/share-video-poster.png',
];
const PRECACHE = [...PRECACHE_PAGES, ...PRECACHE_ASSETS];

/* Requests we must never serve from cache (auth + data). */
const NETWORK_ONLY = [
  'supabase.co', 'googleapis.com', 'firebaseio.com', 'identitytoolkit',
  '/rest/v1/', '/functions/v1/', '/auth/', 'api.resend.com', '/downloads/',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // addAll fails the whole install if one file 404s — add individually, best-effort.
    await Promise.all(PRECACHE.map(async (url) => {
      try { await cache.add(new Request(url, { cache: 'reload' })); } catch (_e) { /* optional */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE && k.startsWith('zefox-')).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

function isNetworkOnly(url) {
  return NETWORK_ONLY.some((part) => url.includes(part));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return; // never cache POST/PATCH/DELETE (writes go straight to Supabase/Firebase)
  const url = req.url;
  if (!url.startsWith(self.location.origin)) return; // cross-origin: let the browser handle it
  if (isNetworkOnly(url)) return;

  /* Page navigations: network-first → cached page → offline fallback */
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(CACHE);
        cache.put(stripQuery(req), fresh.clone()).catch(() => {});
        return fresh;
      } catch (_e) {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(stripQuery(req), { ignoreSearch: true });
        if (hit) return hit;
        const off = await cache.match(OFFLINE);
        if (off) return off;
        return new Response('<h1>You are offline</h1><p>Reconnect to open this page.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }

  /* Static assets (same-origin CSS/JS/fonts/icons/images/media): stale-while-revalidate */
  if (/\.(?:css|js|woff2?|png|jpe?g|svg|webp|ico|json|mp3|mp4|webm)$/i.test(new URL(url).pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') cache.put(req, res.clone()).catch(() => {});
        return res;
      }).catch(() => null);
      return cached || (await network) || new Response('', { status: 504 });
    })());
  }
});

function stripQuery(req) {
  const u = new URL(req.url);
  u.search = '';
  return new Request(u.toString(), { method: 'GET' });
}
