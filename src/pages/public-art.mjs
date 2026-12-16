/* Friendly line-art illustrations for the auth preview panels (v2, refined). */

const INK = '#141414';
const P = {
  butter: '#fbe9a6', blush: '#f9d9e1', sage: '#d7ecdc', peach: '#fbe0c6',
  sky: '#dce9fb', lav: '#e5e0fb', coral: '#f9b8ae', paper: '#fdf9f0', white: '#ffffff',
};
const FRAME = `<rect x="8" y="10" width="344" height="260" rx="26" fill="${P.white}" stroke="${INK}" stroke-width="2.4"/>`;

/* Planner-page scene: a tidy day card with ticked tasks, time blocks and a pencil */
export function artStudy() {
  return `
  <svg viewBox="0 0 360 280" role="img" aria-label="A tidy daily planner page with ticked tasks and time blocks">
    ${FRAME}
    <!-- soft background shapes -->
    <circle cx="296" cy="64" r="30" fill="${P.butter}" stroke="${INK}" stroke-width="2"/>
    <path d="M287 55v18M278 64h18" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="52" cy="222" r="24" fill="${P.sage}" stroke="${INK}" stroke-width="2"/>
    <path d="M52 74l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9z" fill="${P.blush}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>

    <!-- planner page -->
    <rect x="86" y="42" width="188" height="196" rx="16" fill="${P.paper}" stroke="${INK}" stroke-width="2.8"/>
    <rect x="96" y="52" width="168" height="176" rx="10" fill="${P.white}" stroke="${INK}" stroke-width="2"/>
    <!-- spiral rings -->
    <g fill="${P.paper}" stroke="${INK}" stroke-width="2.2">
      <rect x="108" y="34" width="10" height="22" rx="5" fill="${P.butter}"/>
      <rect x="134" y="34" width="10" height="22" rx="5" fill="${P.blush}"/>
      <rect x="160" y="34" width="10" height="22" rx="5" fill="${P.sage}"/>
      <rect x="186" y="34" width="10" height="22" rx="5" fill="${P.sky}"/>
      <rect x="212" y="34" width="10" height="22" rx="5" fill="${P.peach}"/>
      <rect x="238" y="34" width="10" height="22" rx="5" fill="${P.lav}"/>
    </g>
    <!-- header -->
    <text x="112" y="84" font-family="Arial Black, Arial, Helvetica, sans-serif" font-size="19" font-weight="900" fill="${INK}" letter-spacing="-0.5">TODAY</text>
    <text x="112" y="100" font-family="Arial, Helvetica, sans-serif" font-size="10.5" font-weight="700" fill="#6b675f">WED · 16 DEC</text>
    <rect x="208" y="70" width="44" height="18" rx="9" fill="${P.butter}" stroke="${INK}" stroke-width="1.8"/>
    <text x="230" y="83" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="9.5" font-weight="700" fill="${INK}">3 of 5</text>
    <path d="M110 112h140" stroke="${INK}" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/>

    <!-- task checklist -->
    <g font-family="Arial, Helvetica, sans-serif" font-size="11" font-weight="600" fill="${INK}">
      <rect x="112" y="126" width="15" height="15" rx="4.5" fill="${P.sage}" stroke="${INK}" stroke-width="1.8"/>
      <path d="M115.5 133.5l3 3 5.5-6" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="136" y="138">Thermo unit 3</text>

      <rect x="112" y="152" width="15" height="15" rx="4.5" fill="${P.sage}" stroke="${INK}" stroke-width="1.8"/>
      <path d="M115.5 159.5l3 3 5.5-6" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="136" y="164">Physics record</text>

      <rect x="112" y="178" width="15" height="15" rx="4.5" fill="${P.white}" stroke="${INK}" stroke-width="1.8"/>
      <text x="136" y="190">Plan tomorrow</text>

      <rect x="112" y="204" width="15" height="15" rx="4.5" fill="${P.white}" stroke="${INK}" stroke-width="1.8"/>
      <text x="136" y="216">Read 20 pages</text>
    </g>

    <!-- time blocks on the right edge of page -->
    <rect x="242" y="124" width="14" height="30" rx="5" fill="${P.butter}" stroke="${INK}" stroke-width="1.8"/>
    <rect x="242" y="160" width="14" height="22" rx="5" fill="${P.sky}" stroke="${INK}" stroke-width="1.8"/>
    <rect x="242" y="188" width="14" height="34" rx="5" fill="${P.blush}" stroke="${INK}" stroke-width="1.8"/>

    <!-- pencil -->
    <g transform="rotate(32 300 196)">
      <rect x="292" y="150" width="16" height="80" rx="3" fill="${P.peach}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M292 230l8 16 8-16z" fill="${P.butter}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <rect x="292" y="150" width="16" height="12" rx="3" fill="${P.blush}" stroke="${INK}" stroke-width="2.4"/>
    </g>

    <!-- little clock -->
    <circle cx="66" cy="140" r="22" fill="${P.white}" stroke="${INK}" stroke-width="2.4"/>
    <path d="M66 128v13l8 5" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <!-- plant pot bottom-left -->
    <path d="M56 246c-6-14 4-24 14-24s16 10 10 24z" fill="${P.sage}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <rect x="50" y="246" width="32" height="16" rx="5" fill="${P.peach}" stroke="${INK}" stroke-width="2.2"/>
  </svg>`;
}

/* Offline + sync scene: a phone with a cloud, clock and sync arrows */
export function artOffline() {
  return `
  <svg viewBox="0 0 360 280" role="img" aria-label="Works offline and syncs when you are back online">
    ${FRAME}
    <circle cx="294" cy="70" r="32" fill="${P.sky}" stroke="${INK}" stroke-width="2"/>
    <path d="M286 62v16M278 70h16" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <!-- cloud with clock -->
    <path d="M84 114c-22 0-38-14-38-32 0-16 12-28 28-30 6-18 26-28 44-22 16 5 26 18 28 32 18 2 32 14 32 30 0 14-14 22-34 22H84z" fill="${P.butter}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="120" cy="86" r="15" fill="${P.white}" stroke="${INK}" stroke-width="2.2"/>
    <path d="M120 78v9l6 4" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <!-- phone -->
    <rect x="146" y="106" width="86" height="150" rx="18" fill="${P.paper}" stroke="${INK}" stroke-width="2.6"/>
    <rect x="156" y="124" width="66" height="112" rx="10" fill="${P.white}" stroke="${INK}" stroke-width="2"/>
    <rect x="178" y="111" width="22" height="5" rx="2.5" fill="${INK}"/>
    <rect x="165" y="136" width="48" height="18" rx="6" fill="${P.sage}" stroke="${INK}" stroke-width="1.8"/>
    <rect x="165" y="160" width="48" height="18" rx="6" fill="${P.blush}" stroke="${INK}" stroke-width="1.8"/>
    <rect x="165" y="184" width="48" height="18" rx="6" fill="${P.sky}" stroke="${INK}" stroke-width="1.8"/>
    <rect x="165" y="208" width="30" height="16" rx="8" fill="${INK}"/>
    <!-- sync arrows: right (cloud → phone) and left (phone → cloud) -->
    <path d="M270 146c-4-16-18-26-34-26" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M236 120l-9 1 4 8" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M118 196c-16 6-24 20-24 36" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M94 232l1-9 8 4" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- sparkles -->
    <path d="M62 218l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9z" fill="${P.blush}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
  </svg>`;
}

/* Privacy scene: shield + lock + friendly labels */
export function artShield() {
  return `
  <svg viewBox="0 0 360 280" role="img" aria-label="Private by design — your data stays yours">
    ${FRAME}
    <circle cx="76" cy="72" r="32" fill="${P.blush}" stroke="${INK}" stroke-width="2"/>
    <circle cx="292" cy="208" r="28" fill="${P.butter}" stroke="${INK}" stroke-width="2"/>
    <!-- shield -->
    <path d="M180 40l74 26v62c0 48-32 82-74 100-42-18-74-52-74-100V66l74-26z" fill="${P.sage}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M180 60l56 20v48c0 38-24 66-56 82-32-16-56-44-56-82V80l56-20z" fill="${P.white}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <!-- lock -->
    <rect x="154" y="128" width="52" height="42" rx="10" fill="${P.butter}" stroke="${INK}" stroke-width="2.6"/>
    <path d="M165 128v-12a15 15 0 0130 0v12" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="180" cy="146" r="5" fill="${INK}"/>
    <path d="M180 148v10" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <!-- little notes -->
    <rect x="246" y="58" width="62" height="24" rx="12" fill="${P.sky}" stroke="${INK}" stroke-width="2"/>
    <text x="277" y="74" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="700" fill="${INK}">No ads</text>
    <rect x="52" y="178" width="88" height="24" rx="12" fill="${P.peach}" stroke="${INK}" stroke-width="2"/>
    <text x="96" y="194" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11.5" font-weight="700" fill="${INK}">DPDP-ready</text>
    <!-- sparkles -->
    <path d="M310 118l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9z" fill="${P.lav}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M52 112l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9z" fill="${P.butter}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
  </svg>`;
}

/* Small avatar bubbles used as floating decoration */
export function artAvatar(kind = 'a') {
  if (kind === 'a') {
    return `<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${P.butter}"/><circle cx="20" cy="17" r="7" fill="${P.white}" stroke="${INK}" stroke-width="2"/><path d="M8 36c2-8 7-11 12-11s10 3 12 11" fill="${P.white}" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><circle cx="17.5" cy="17" r="1.3" fill="${INK}"/><circle cx="22.5" cy="17" r="1.3" fill="${INK}"/></svg>`;
  }
  return `<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${P.sky}"/><path d="M10 18c0-8 5-13 10-13s10 5 10 13" fill="${INK}"/><circle cx="20" cy="19" r="7" fill="${P.white}" stroke="${INK}" stroke-width="2"/><path d="M8 36c2-8 7-11 12-11s10 3 12 11" fill="${P.sky}" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><circle cx="17.5" cy="19" r="1.3" fill="${INK}"/><circle cx="22.5" cy="19" r="1.3" fill="${INK}"/></svg>`;
}
