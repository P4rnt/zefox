/* Friendly line-art illustrations for the auth preview panels. */

const INK = '#141414';
const P = {
  butter: '#fbe9a6', blush: '#f9d9e1', sage: '#d7ecdc', peach: '#fbe0c6',
  sky: '#dce9fb', lav: '#e5e0fb', coral: '#f9b8ae', paper: '#fdf9f0', white: '#ffffff',
};

/* A student sitting cross-legged with a planner — the "calm study" scene */
export function artStudy() {
  const bg = P.white;
  return `
  <svg viewBox="0 0 360 280" role="img" aria-label="A student planning their day with Personal Life OS">
    <rect x="8" y="10" width="344" height="260" rx="26" fill="${bg}" stroke="${INK}" stroke-width="2"/>
    <!-- soft blobs -->
    <path d="M74 214c-26 0-46-18-46-42s20-44 48-44c10-20 34-32 58-26 20 5 34 20 38 38 24 2 44 18 44 40 0 22-18 34-44 34H74z" fill="${P.sage}" stroke="${INK}" stroke-width="2"/>
    <circle cx="298" cy="72" r="30" fill="${P.butter}" stroke="${INK}" stroke-width="2"/>
    <!-- sparkles -->
    <path d="M300 62v20M290 72h20" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M56 62l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9z" fill="${P.blush}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <!-- floor shadow -->
    <ellipse cx="180" cy="236" rx="98" ry="10" fill="${P.paper}" stroke="${INK}" stroke-width="2"/>
    <!-- legs (crossed) -->
    <path d="M120 200c8-16 30-22 46-14l14 14-30 24c-16 6-34-6-30-24z" fill="${P.peach}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M240 200c-8-16-30-22-46-14l-14 14 30 24c16 6 34-6 30-24z" fill="${P.peach}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <!-- torso -->
    <path d="M142 132c0-14 16-24 38-24s38 10 38 24l-8 62c-2 12-14 18-30 18s-28-6-30-18l-8-62z" fill="${P.blush}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <!-- heart on tee -->
    <path d="M180 168c-10-7-16-12-16-19a8.6 8.6 0 0116-4 8.6 8.6 0 0116 4c0 7-6 12-16 19z" fill="${P.white}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <!-- arms holding planner -->
    <path d="M142 140c-18 6-28 20-26 38 2 14 12 22 24 24" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M218 140c18 6 28 20 26 38-2 14-12 22-24 24" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <!-- planner (tablet/book) in lap -->
    <rect x="142" y="186" width="76" height="44" rx="8" fill="${P.white}" stroke="${INK}" stroke-width="2.4"/>
    <rect x="152" y="196" width="26" height="6" rx="3" fill="${P.butter}" stroke="${INK}" stroke-width="1.8"/>
    <rect x="152" y="208" width="44" height="5" rx="2.5" fill="${P.sky}" stroke="${INK}" stroke-width="1.6"/>
    <rect x="152" y="218" width="34" height="5" rx="2.5" fill="${P.sage}" stroke="${INK}" stroke-width="1.6"/>
    <!-- head -->
    <circle cx="180" cy="92" r="32" fill="${P.butter}" stroke="${INK}" stroke-width="2.4"/>
    <path d="M150 86c0-22 14-36 30-36s30 14 30 36c-8-8-18-12-30-12s-22 4-30 12z" fill="${INK}"/>
    <circle cx="169" cy="94" r="3" fill="${INK}"/><circle cx="191" cy="94" r="3" fill="${INK}"/>
    <path d="M170 106c6 6 14 6 20 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`;
}

/* Offline + sync scene: a phone with a cloud and little arrows */
export function artOffline() {
  return `
  <svg viewBox="0 0 360 280" role="img" aria-label="Works offline and syncs when you are back online">
    <rect x="8" y="10" width="344" height="260" rx="26" fill="${P.white}" stroke="${INK}" stroke-width="2"/>
    <circle cx="292" cy="70" r="32" fill="${P.sky}" stroke="${INK}" stroke-width="2"/>
    <!-- cloud with clock -->
    <path d="M84 112c-22 0-38-14-38-32 0-16 12-28 28-30 6-18 26-28 44-22 16 5 26 18 28 32 18 2 32 14 32 30 0 14-14 22-34 22H84z" fill="${P.butter}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="118" cy="84" r="15" fill="${P.white}" stroke="${INK}" stroke-width="2.2"/>
    <path d="M118 76v9l6 4" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <!-- phone -->
    <rect x="146" y="106" width="86" height="150" rx="18" fill="${P.paper}" stroke="${INK}" stroke-width="2.6"/>
    <rect x="156" y="124" width="66" height="112" rx="10" fill="${P.white}" stroke="${INK}" stroke-width="2"/>
    <rect x="178" y="111" width="22" height="5" rx="2.5" fill="${INK}"/>
    <rect x="165" y="136" width="48" height="18" rx="6" fill="${P.sage}" stroke="${INK}" stroke-width="1.8"/>
    <rect x="165" y="160" width="48" height="18" rx="6" fill="${P.blush}" stroke="${INK}" stroke-width="1.8"/>
    <rect x="165" y="184" width="48" height="18" rx="6" fill="${P.sky}" stroke="${INK}" stroke-width="1.8"/>
    <rect x="165" y="208" width="30" height="16" rx="8" fill="${P.ink || INK}"/>
    <!-- sync arrows -->
    <path d="M262 150a30 30 0 00-26-18" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M238 122l-6 10 11 4" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M60 180a30 30 0 0026 18" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M84 208l6-10-11-4" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- sparkles -->
    <path d="M62 214l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9z" fill="${P.blush}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
  </svg>`;
}

/* Privacy scene: shield + lock + leaf */
export function artShield() {
  return `
  <svg viewBox="0 0 360 280" role="img" aria-label="Private by design — your data stays yours">
    <rect x="8" y="10" width="344" height="260" rx="26" fill="${P.white}" stroke="${INK}" stroke-width="2"/>
    <circle cx="76" cy="74" r="34" fill="${P.blush}" stroke="${INK}" stroke-width="2"/>
    <circle cx="290" cy="206" r="30" fill="${P.butter}" stroke="${INK}" stroke-width="2"/>
    <!-- shield -->
    <path d="M180 40l74 26v62c0 48-32 82-74 100-42-18-74-52-74-100V66l74-26z" fill="${P.sage}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M180 60l56 20v48c0 38-24 66-56 82-32-16-56-44-56-82V80l56-20z" fill="${P.white}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <!-- lock -->
    <rect x="154" y="128" width="52" height="42" rx="10" fill="${P.butter}" stroke="${INK}" stroke-width="2.6"/>
    <path d="M165 128v-12a15 15 0 0130 0v12" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="180" cy="146" r="5" fill="${INK}"/>
    <path d="M180 148v10" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <!-- little notes -->
    <rect x="246" y="60" width="58" height="22" rx="11" fill="${P.sky}" stroke="${INK}" stroke-width="2"/>
    <text x="275" y="75" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="${INK}">No ads</text>
    <rect x="56" y="178" width="82" height="22" rx="11" fill="${P.peach}" stroke="${INK}" stroke-width="2"/>
    <text x="97" y="193" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="${INK}">DPDP-ready</text>
    <!-- sparkles -->
    <path d="M310 120l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9z" fill="${P.lav}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M52 116l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9z" fill="${P.butter}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
  </svg>`;
}

/* Small avatar bubbles used as floating decoration */
export function artAvatar(kind = 'a') {
  if (kind === 'a') {
    return `<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${P.butter}"/><circle cx="20" cy="17" r="7" fill="${P.white}" stroke="${INK}" stroke-width="2"/><path d="M8 36c2-8 7-11 12-11s10 3 12 11" fill="${P.white}" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><circle cx="17.5" cy="17" r="1.3" fill="${INK}"/><circle cx="22.5" cy="17" r="1.3" fill="${INK}"/></svg>`;
  }
  return `<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${P.sky}"/><path d="M10 18c0-8 5-13 10-13s10 5 10 13" fill="${INK}"/><circle cx="20" cy="19" r="7" fill="${P.white}" stroke="${INK}" stroke-width="2"/><path d="M8 36c2-8 7-11 12-11s10 3 12 11" fill="${P.sky}" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><circle cx="17.5" cy="19" r="1.3" fill="${INK}"/><circle cx="22.5" cy="19" r="1.3" fill="${INK}"/></svg>`;
}
