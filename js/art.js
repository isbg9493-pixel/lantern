/**
 * 열두 등불 — 그림 (그림 파일 없이 SVG 로 그린다)
 *   avatar(npc 키, {sleep})  → 대화 창의 얼굴 그림
 *   scene(이름, {p})         → 컷신·교실 화면의 큰 그림 (p = 등불 밝기 0~1)
 * 색은 css/app.css 의 변수와 같은 값을 쓴다: 밤하늘 #1B2A4A · 등불 #F2A93B · 민트 #5BB8A6 · 종이 #FBF7EE
 */
const SKIN = '#F6D2B0';
const face = (eyes, mouth) => `<circle cx="48" cy="52" r="24" fill="${SKIN}"/>${eyes}${mouth}`;
const EYE = '<circle cx="39" cy="52" r="3" fill="#3A2A22"/><circle cx="57" cy="52" r="3" fill="#3A2A22"/>';
const EYE_SLEEP = '<path d="M35 53q4 3 8 0M53 53q4 3 8 0" stroke="#3A2A22" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
const SMILE = '<path d="M41 61q7 6 14 0" stroke="#3A2A22" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
const CHEEK = '<circle cx="33" cy="59" r="4" fill="#F4A6A0" opacity=".6"/><circle cx="63" cy="59" r="4" fill="#F4A6A0" opacity=".6"/>';

const AV = {
  aron: () => `<path d="M48 14c10 14 22 22 22 40a22 22 0 0 1-44 0c0-10 6-14 9-22 4 6 7 6 8 2 1-6 2-12 5-20z" fill="#F2A93B"/>
    <path d="M48 36c6 8 12 12 12 22a12 12 0 0 1-24 0c0-8 8-12 12-22z" fill="#FFE08A"/>
    <circle cx="43" cy="58" r="2.6" fill="#3A2A22"/><circle cx="53" cy="58" r="2.6" fill="#3A2A22"/><path d="M44 64q4 4 8 0" stroke="#3A2A22" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  dasom: (o) => `<circle cx="48" cy="24" r="11" fill="#D9D5E3"/>${face(o.sleep ? EYE_SLEEP : EYE, SMILE)}
    <path d="M24 50c0-18 10-26 24-26s24 8 24 26c-6-10-14-14-24-14s-18 4-24 14z" fill="#D9D5E3"/>${CHEEK}
    <path d="M30 82c4-8 12-10 18-10s14 2 18 10z" fill="#8E79B8"/>`,
  hanul: () => `${face(EYE, SMILE)}<path d="M24 46c2-16 12-22 24-22s22 6 24 22c-8-6-16-8-24-8s-16 2-24 8z" fill="#3E5F9E"/>
    <rect x="22" y="42" width="52" height="6" rx="3" fill="#2C4677"/><path d="M38 64q10 5 20 0" stroke="#5A4030" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M30 82c4-8 12-10 18-10s14 2 18 10z" fill="#5B8DD9"/>`,
  geul: () => `<path d="M22 70c-4-30 8-48 26-48s30 18 26 48c-4-6-6-14-6-22H28c0 8-2 16-6 22z" fill="#3F3A4A"/>${face(EYE, SMILE)}
    <path d="M26 46c4-12 12-18 22-18s18 6 22 18c-8-4-14-6-22-6s-14 2-22 6z" fill="#3F3A4A"/>
    <circle cx="39" cy="52" r="7" fill="none" stroke="#2B6F63" stroke-width="2"/><circle cx="57" cy="52" r="7" fill="none" stroke="#2B6F63" stroke-width="2"/><path d="M46 52h4" stroke="#2B6F63" stroke-width="2"/>
    <path d="M30 82c4-8 12-10 18-10s14 2 18 10z" fill="#5BB8A6"/>`,
  doto: () => `<path d="M26 34l-4-16 14 8zM70 34l4-16-14 8z" fill="#A9682F"/><circle cx="48" cy="52" r="25" fill="#C98A4B"/>
    <ellipse cx="48" cy="60" rx="15" ry="12" fill="#F3DDBF"/>${EYE}<ellipse cx="48" cy="58" rx="3" ry="2.2" fill="#3A2A22"/>
    <path d="M43 64q5 4 10 0" stroke="#3A2A22" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="45.5" y="64" width="5" height="5" rx="1" fill="#fff"/>
    <circle cx="31" cy="60" r="5" fill="#F4A6A0" opacity=".55"/><circle cx="65" cy="60" r="5" fill="#F4A6A0" opacity=".55"/>`,
  // 새싹 숲 사람들 — 뿔 달린 쪽(뿔이 할머니·도담), 날개 달린 쪽(나래), 둘 다 있는 새순
  tori: () => `${face(EYE, SMILE)}${CHEEK}<path d="M24 44c2-16 12-22 24-22s22 6 24 22c-7-7-15-9-24-9s-17 2-24 9z" fill="#8A5A34"/><circle cx="38" cy="30" r="7" fill="none" stroke="#C9A23B" stroke-width="3"/><circle cx="58" cy="30" r="7" fill="none" stroke="#C9A23B" stroke-width="3"/><path d="M45 30h6" stroke="#C9A23B" stroke-width="3"/>
    <path d="M30 82c4-8 12-10 18-10s14 2 18 10z" fill="#C98A4B"/>`,
  narae: () => `<path d="M17 56c-10-5-11-17-4-22 2 9 6 13 11 15z" fill="#D6ECFB" stroke="#8FBDE0" stroke-width="1.5"/><path d="M79 56c10-5 11-17 4-22-2 9-6 13-11 15z" fill="#D6ECFB" stroke="#8FBDE0" stroke-width="1.5"/>${face(EYE, SMILE)}${CHEEK}<path d="M24 46c0-18 12-24 24-24s24 6 24 24c-6-8-14-11-24-11s-18 3-24 11z" fill="#3E2C22"/><path d="M30 82c4-8 12-10 18-10s14 2 18 10z" fill="#7FB7E6"/>`,
  ikki: () => `${face(EYE, SMILE)}<path d="M22 44c2-18 14-24 26-24s24 6 26 24c-8-5-16-7-26-7s-18 2-26 7z" fill="#5E8A4A"/><path d="M18 45h60" stroke="#4A6F3A" stroke-width="5" stroke-linecap="round"/><path d="M38 62q10 7 20 0" stroke="#6B4A34" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M30 82c4-8 12-10 18-10s14 2 18 10z" fill="#6FA05A"/>`,
  ppul: () => `<path d="M33 27l-5-15 12 9z" fill="#EADBA8" stroke="#B9A56A" stroke-width="1.5"/><path d="M63 27l5-15-12 9z" fill="#EADBA8" stroke="#B9A56A" stroke-width="1.5"/><circle cx="48" cy="24" r="10" fill="#E6E0EE"/>${face(EYE, SMILE)}<path d="M26 44c2-14 10-20 22-20s20 6 22 20c-7-5-14-7-22-7s-15 2-22 7z" fill="#E6E0EE"/><path d="M30 82c4-8 12-10 18-10s14 2 18 10z" fill="#B9A2D8"/>`,
  saesun: () => `<path d="M33 27l-5-15 12 9z" fill="#EADBA8" stroke="#B9A56A" stroke-width="1.5"/><path d="M63 27l5-15-12 9z" fill="#EADBA8" stroke="#B9A56A" stroke-width="1.5"/><path d="M17 56c-10-5-11-17-4-22 2 9 6 13 11 15z" fill="#D6ECFB" stroke="#8FBDE0" stroke-width="1.5"/><path d="M79 56c10-5 11-17 4-22-2 9-6 13-11 15z" fill="#D6ECFB" stroke="#8FBDE0" stroke-width="1.5"/>${face(EYE, SMILE)}${CHEEK}<path d="M26 44c2-14 10-20 22-20s20 6 22 20c-7-6-14-8-22-8s-15 2-22 8z" fill="#6B4A34"/><path d="M48 20c-1-8 3-12 9-13-1 7-4 11-9 13z" fill="#8FD06A"/><path d="M30 82c4-8 12-10 18-10s14 2 18 10z" fill="#9FD070"/>`,
  dodam: () => `<path d="M33 27l-5-15 12 9z" fill="#EADBA8" stroke="#B9A56A" stroke-width="1.5"/><path d="M63 27l5-15-12 9z" fill="#EADBA8" stroke="#B9A56A" stroke-width="1.5"/>${face(EYE, SMILE)}${CHEEK}<path d="M26 44c2-14 10-20 22-20s20 6 22 20c-7-6-14-8-22-8s-15 2-22 8z" fill="#C47A3A"/><path d="M30 82c4-8 12-10 18-10s14 2 18 10z" fill="#E0A060"/>`,
  mir: () => `${face(EYE, SMILE)}${CHEEK}<path d="M18 44c6-18 18-24 30-24s24 6 30 24c-10-6-20-8-30-8s-20 2-30 8z" fill="#D9B36A"/><path d="M14 46h68" stroke="#B98F45" stroke-width="5" stroke-linecap="round"/>
    <path d="M30 82c4-8 12-10 18-10s14 2 18 10z" fill="#4FA3C7"/>`,
  sol: () => `${face(EYE, '')}<path d="M28 60c2 16 10 24 20 24s18-8 20-24c-6 5-12 7-20 7s-14-2-20-7z" fill="#EDEDED"/><path d="M41 63q7 4 14 0" stroke="#B9B9B9" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M26 40c2-12 10-18 22-18s20 6 22 18c-8-3-14-4-22-4s-14 1-22 4z" fill="#EDEDED"/><path d="M30 82c4-8 12-10 18-10s14 2 18 10z" fill="#7C9A6A"/>`,
  garam: () => `${face(EYE, '')}<path d="M26 58c0 18 10 26 22 26s22-8 22-26c-6 6-14 8-22 8s-16-2-22-8z" fill="#F2F2F2"/>
    <path d="M40 62q8 5 16 0" stroke="#B9B9B9" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M20 44h56l-8-6c-2-10-10-16-20-16s-18 6-20 16z" fill="#6F8499"/><rect x="20" y="42" width="56" height="5" rx="2.5" fill="#56697C"/>`
};
/** 얼굴 그림 SVG (96×96) */
// SVG 안의 id(그라데이션·오려 내기)는 그릴 때마다 새 이름을 준다 — 같은 id 가 숨겨진 칸(display:none)에 먼저 있으면 브라우저가 그것을 집어 그림이 안 나온다
let UID = 0;
export function avatar(key, o) {
  const f = AV[key] || AV.aron, id = 'av' + (++UID);
  return `<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="48" cy="48" r="46" fill="#FFF6E2"/><clipPath id="${id}"><circle cx="48" cy="48" r="46"/></clipPath><g clip-path="url(#${id})">${f(o || {})}</g></svg>`;
}

/* ---------- 큰 그림 ---------- */
const rnd = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
function stars(n, seed, w, h) { const r = rnd(seed); let s = ''; for (let i = 0; i < n; i++) s += `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="${(0.6 + r() * 1.4).toFixed(1)}" fill="#fff" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`; return s; }
const glow = (x, y, r, a) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gl)" opacity="${a}"/>`;
const DEFS = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0F1830"/><stop offset="1" stop-color="#24365F"/></linearGradient>
  <radialGradient id="gl"><stop offset="0" stop-color="#FFE08A" stop-opacity="1"/><stop offset=".35" stop-color="#F2A93B" stop-opacity=".55"/><stop offset="1" stop-color="#F2A93B" stop-opacity="0"/></radialGradient>
  <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B3A66"/><stop offset=".6" stop-color="#C97B5A"/><stop offset="1" stop-color="#F5C27A"/></linearGradient></defs>`;
const LAND = 'M90 330c30-70 110-120 210-130 60-70 170-90 260-60 80 0 150 40 170 110 30 60-10 130-90 150-90 40-220 40-320 20-110 0-220-20-230-90z';
const DOTS = [[190, 330], [270, 270], [230, 210], [330, 190], [420, 170], [520, 180], [470, 250], [400, 310], [500, 340], [590, 300], [640, 230], [650, 170]];
const house = (x, y, s, c, lit) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-22" y="-26" width="44" height="26" fill="${c}"/><path d="M-28-26L0-48 28-26z" fill="#152038"/><rect x="-6" y="-18" width="12" height="12" rx="2" fill="${lit ? '#FFD77A' : '#0F1830'}"/></g>`;
function village(p) {
  const lit = (t) => p >= t;
  return `<path d="M0 360q200-40 400-20t400-10v120H0z" fill="#16233F"/>
    ${house(150, 372, 1.3, '#22345A', lit(0.25))}${house(250, 366, 1, '#1E2E52', lit(0.5))}${house(560, 362, 1.1, '#1E2E52', lit(0.5))}${house(660, 370, 1.35, '#22345A', lit(0.75))}
    <g transform="translate(330 360)"><rect x="-14" y="-90" width="28" height="90" fill="#22345A"/><path d="M-20-90L0-118 20-90z" fill="#152038"/><rect x="-6" y="-80" width="12" height="16" rx="6" fill="${lit(0.25) ? '#FFD77A' : '#0F1830'}"/></g>`;
}
function bigLantern(x, y, p) {
  const a = 0.25 + p * 0.75;
  return `${glow(x, y - 70, 60 + p * 170, a)}<rect x="${x - 6}" y="${y - 60}" width="12" height="60" fill="#3A2F2A"/><rect x="${x - 26}" y="${y - 6}" width="52" height="10" rx="3" fill="#4A3D36"/>
    <rect x="${x - 20}" y="${y - 96}" width="40" height="40" rx="6" fill="#3A2F2A"/><rect x="${x - 14}" y="${y - 90}" width="28" height="28" rx="4" fill="#FFE08A" opacity="${a}"/>
    <path d="M${x - 24} ${y - 96}L${x} ${y - 116}L${x + 24} ${y - 96}z" fill="#2A211D"/>`;
}
const fogBand = (y, o) => `<ellipse cx="400" cy="${y}" rx="520" ry="70" fill="#C9D2E6" opacity="${o}"/>`;

const SC = {
  continent: () => `<rect width="800" height="450" fill="url(#sky)"/>${stars(70, 7, 800, 300)}<path d="${LAND}" fill="#1F3257"/><path d="${LAND}" fill="none" stroke="#3B5384" stroke-width="2"/>
    <path d="M190 330L270 270 230 210 330 190 420 170 520 180 470 250 400 310 500 340 590 300 640 230 650 170" fill="none" stroke="#F2A93B" stroke-width="2.5" stroke-dasharray="2 9" stroke-linecap="round" opacity=".8"/>
    ${DOTS.map(([x, y]) => glow(x, y, 26, 0.95) + `<circle cx="${x}" cy="${y}" r="4.5" fill="#FFE9A8"/>`).join('')}`,
  fog: () => `<rect width="800" height="450" fill="url(#sky)"/>${stars(30, 7, 800, 200)}<path d="${LAND}" fill="#18274A"/>
    ${DOTS.map(([x, y], i) => (i === 0 ? glow(x, y, 26, 0.9) + `<circle cx="${x}" cy="${y}" r="4.5" fill="#FFE9A8"/>` : `<circle cx="${x}" cy="${y}" r="4" fill="#56648A"/>`)).join('')}
    ${fogBand(150, 0.34)}${fogBand(240, 0.42)}${fogBand(60, 0.25)}<ellipse cx="640" cy="330" rx="330" ry="80" fill="#C9D2E6" opacity=".38"/>`,
  ember: () => `<rect width="800" height="450" fill="#0C1326"/>${glow(400, 250, 210, 0.7)}<path d="M320 300h160l-16 46H336z" fill="#3A2F2A"/><rect x="306" y="292" width="188" height="14" rx="7" fill="#4A3D36"/>
    <path d="M400 190c18 26 40 40 40 70a40 40 0 0 1-80 0c0-18 12-26 16-40 8 10 14 10 16 2 2-10 4-18 8-32z" fill="#F2A93B"/><path d="M400 232c10 14 22 22 22 38a22 22 0 0 1-44 0c0-14 14-22 22-38z" fill="#FFE08A"/>`,
  arrive: () => `<rect width="800" height="450" fill="url(#sky)"/>${stars(50, 3, 800, 240)}${village(0)}${bigLantern(450, 372, 0.08)}
    ${[0, 1, 2, 3, 4].map((i) => `<g transform="translate(${40 + i * 22} ${402 - (i % 2) * 6})"><circle r="7" cy="-22" fill="#F6D2B0"/><rect x="-6" y="-16" width="12" height="16" rx="5" fill="${['#5BB8A6', '#F2A93B', '#5B8DD9', '#E58C8C', '#B9A2D8'][i]}"/></g>`).join('')}`,
  // 교실 화면·점등식: p 에 따라 마을이 밝아진다
  village: (o) => { const p = Math.max(0, Math.min(1, o.p || 0)); return `<rect width="800" height="450" fill="url(#sky)"/><rect width="800" height="450" fill="url(#dusk)" opacity="${(p * 0.85).toFixed(2)}"/>${stars(60, 5, 800, 220)}${village(p)}${bigLantern(450, 372, p)}
    ${p < 0.9 ? fogBand(120, 0.3 * (1 - p)) + fogBand(300, 0.22 * (1 - p)) : ''}`; },
  gate: (o) => `<rect width="800" height="450" fill="#101A33"/>${glow(400, 250, o.open ? 260 : 90, o.open ? 0.8 : 0.3)}
    <path d="M250 420V180a150 150 0 0 1 300 0v240z" fill="#3B3F4D"/><path d="M276 420V186a124 124 0 0 1 248 0v234z" fill="${o.open ? '#FFE9A8' : '#2A2D38'}"/>
    ${o.open ? '' : [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<path d="M${312 + (i % 3) * 58} ${220 + Math.floor(i / 3) * 62}c4-10 14-10 18 0v16c0 10-18 10-18 0z" fill="#4A4F60"/>`).join('')}`,
  diary: () => `<rect width="800" height="450" fill="#101A33"/>${glow(400, 220, 260, 0.45)}<g transform="rotate(-3 400 225)"><rect x="210" y="60" width="380" height="330" rx="8" fill="#F5EBD3"/><path d="M210 60h380v20H210z" fill="#E3D4B3"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M250 ${130 + i * 40}h${[300, 240, 280, 200, 260, 120][i]}" stroke="#C9B78F" stroke-width="3" stroke-linecap="round"/>`).join('')}</g>`
};
/** 큰 그림 SVG (800×450) */
export function scene(name, o) {
  const f = SC[name] || SC.village, u = '_' + (++UID);
  const body = (DEFS + f(o || {})).replace(/id="(sky|gl|dusk)"/g, 'id="$1' + u + '"').replace(/url\(#(sky|gl|dusk)\)/g, 'url(#$1' + u + ')');
  return `<svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;
}

/**
 * 마을 배경 그림(assets/bg/) 한 장 — 등불 밝기 p(0~1)에 따라 어둑한 밤에서 원래 색으로 살아난다.
 * 색을 바꾸는 것은 CSS(.bgp, app.css): --p 하나만 넘긴다. 그림을 못 받으면 뒤의 밤하늘 색만 보인다.
 */
export function paint(url, p, alt) {
  const v = Math.max(0, Math.min(1, p == null ? 1 : p));
  return `<div class="bgp" style="--p:${v.toFixed(3)}"><img src="${url}" alt="${alt || ''}" decoding="async"><i class="bgp-night"></i><i class="bgp-fog"></i></div>`;
}
