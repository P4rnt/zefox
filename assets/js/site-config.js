/* Personal Life OS — public site config (safe to ship: project URLs + public/publishable keys).
   Secret keys never go here. Row-level security protects all data server-side. */
window.LIFEOS_SUPABASE = {
  url: 'https://gbrmeyndliitmxhhqydj.supabase.co',
  key: 'sb_publishable_n7uv7KvNo38WvvcEE4WAFQ_u5zwhNf9',
  /* siteUrl: the absolute base for auth email links and shared links. Works on GitHub Pages (/zefox/)
     and on Vercel (root). Inside the Android app the page is served from https://localhost/ — that address
     only exists on the phone, so links shared or emailed from the app must point at the public site. */
  siteUrl: (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || window.androidBridge))
    ? 'https://p4rnt.github.io/zefox/'
    : (typeof location !== 'undefined' && location.hostname.endsWith('github.io'))
      ? location.origin + '/zefox/'
      : ((typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin + '/' : 'https://p4rnt.github.io/zefox/'),
  /* Firebase Authentication (project zefox-1e193) — public web config by design */
  firebase: {
    apiKey: 'AIzaSyBZnQWXV99B8UdOfdT-Xhoojhg2SJyh9hM',
    authDomain: 'zefox-1e193.firebaseapp.com',
    projectId: 'zefox-1e193',
    storageBucket: 'zefox-1e193.firebasestorage.app',
    messagingSenderId: '454565417485',
    appId: '1:454565417485:web:2f9ff1227a97ce9202fb44',
  },
};
