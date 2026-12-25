/**
 * 열두 등불 — 마을 3D (three.js 0.160, vendor/)
 *
 *   const V = createVillage(canvas, stage, { tv, onTalk(key), onNear(key|null) })
 *   V.setGauge(p)            등불 밝기 0~1 → 불빛·하늘·안개·창문 불이 따라 바뀐다
 *   V.setState({marks:{npc:'todo'}, gate:보임, gateOpen, lit, pillars:[밝기 0~1 ×4]})
 *   V.setPlayer(캐릭터 번호) · V.joy(x, y)(-1~1, 조이스틱) · V.start() · V.stop() · V.dispose()
 *   key = 마을 사람 키(hanul·geul…) | 'lantern' | 'gate'
 *
 * 이 파일은 Firebase 를 모른다. 글을 읽고 쓰는 창은 app.js 가 2D 로 띄운다(여기서는 이름표만).
 * 걷기 어려운 학생을 위해 사람·건물을 누르면 알아서 걸어간다.
 */
import * as THREE from 'three';
import { makeChar, poseChar } from './chara.js';

const C = (h) => new THREE.Color(h);
const NIGHT = C(0x1c2a52), DUSK = C(0xf0b27a), GROUND_N = C(0x2c4257), GROUND_D = C(0x7fa36b);
const toonGrad = (() => { let g = null; return () => { if (!g) { g = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat); g.minFilter = g.magFilter = THREE.NearestFilter; g.needsUpdate = true; } return g; }; })();
const toon = (c, o) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: toonGrad() }, o));
const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x || 0, y || 0, z || 0); return o; };
const cyl = (r1, r2, h, n, m, x, y, z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), m); o.position.set(x || 0, y || 0, z || 0); return o; };
const cone = (r, h, n, m, x, y, z) => { const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, n), m); o.position.set(x || 0, y || 0, z || 0); return o; };

function textSprite(text, o) {
  o = o || {};
  const cv = document.createElement('canvas'), fs = o.size || 44, pad = 18;
  let c = cv.getContext('2d'); c.font = '700 ' + fs + 'px Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  cv.width = Math.ceil(c.measureText(text).width) + pad * 2; cv.height = fs + pad;
  c = cv.getContext('2d'); c.font = '700 ' + fs + 'px Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  c.fillStyle = o.bg || 'rgba(20,28,52,.78)'; const r = cv.height / 2;
  c.beginPath(); c.moveTo(r, 0); c.lineTo(cv.width - r, 0); c.arc(cv.width - r, r, r, -Math.PI / 2, Math.PI / 2); c.lineTo(r, cv.height); c.arc(r, r, r, Math.PI / 2, -Math.PI / 2); c.fill();
  c.fillStyle = o.fg || '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, cv.width / 2, cv.height / 2 + 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
  const k = (o.h || 0.55) / cv.height; s.scale.set(cv.width * k, cv.height * k, 1);
  return s;
}
function glowSprite(color) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,236,170,1)'); g.addColorStop(0.3, color || 'rgba(242,169,59,.6)'); g.addColorStop(1, 'rgba(242,169,59,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
}
function markSprite() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d');
  c.fillStyle = '#F2A93B'; c.beginPath(); c.arc(48, 48, 40, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke();
  c.fillStyle = '#2A1C05'; c.font = '900 60px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 48, 52);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(0.9, 0.9, 1); return s;
}

/* ---------- 건물: 한옥 마을 (선생님이 준 3월 배경 그림을 따라 — 기와지붕·나무 기둥·흰 벽·돌 기단). type 마다 한 덩어리, 문이 +z 를 본다 ---------- */
const TILE = 0x3e4b5e, TILE_D = 0x2c3644, WOOD = 0x5e4230, WALL = 0xefe5d0, STONE = 0x9a927f, PAPER_OFF = 0x2a3350, PAPER_ON = 0xffd98a;
/** 기와지붕: 네모뿔대(넓은 처마) + 처마 밑 판 + 용마루 */
function hanokRoof(g, w, d, y, hgt) {
  const k = Math.SQRT2 / 2, top = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 1, hgt, 4), toon(TILE));
  top.rotation.y = Math.PI / 4; top.scale.set(w * k, 1, d * k); top.position.y = y + hgt / 2; g.add(top);
  g.add(box(w * 1.02, 0.16, d * 1.02, toon(TILE_D), 0, y - 0.02, 0));
  g.add(box(w * 0.36, 0.2, 0.34, toon(TILE_D), 0, y + hgt + 0.06, 0));
}
/** 한옥 몸채: 돌 기단 + 흰 벽 + 네 귀 기둥 + 지붕. 창호(창문)는 wins 에 넣어 등불 단계에 따라 불이 켜진다 */
function hanokBody(g, wins, w, d, wallH, o) {
  o = o || {};
  g.add(box(w + 1.2, 0.5, d + 1.2, toon(STONE), 0, 0.25, 0));
  g.add(box(w, wallH, d, toon(o.wall || WALL), 0, 0.5 + wallH / 2, 0));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => g.add(box(0.3, wallH, 0.3, toon(WOOD), a * (w / 2), 0.5 + wallH / 2, b * (d / 2))));
  g.add(box(w + 0.1, 0.26, d + 0.1, toon(WOOD), 0, 0.5 + wallH + 0.05, 0));
  hanokRoof(g, w + 2.6, d + 2.6, 0.5 + wallH + 0.18, o.roofH || 1.9);
  g.add(box(1.5, 0.25, 0.9, toon(STONE), o.doorX || 0, 0.12, d / 2 + 0.9));                       // 디딤돌
  g.add(box(1.25, wallH * 0.78, 0.1, toon(WOOD), o.doorX || 0, 0.5 + wallH * 0.39, d / 2 + 0.03));      // 문
}
function paperWin(g, wins, x, y, z, w, hgt) {
  const m = new THREE.MeshBasicMaterial({ color: PAPER_OFF }); g.add(box(w, hgt, 0.08, m, x, y, z)); wins.push(m);
  g.add(box(w + 0.16, 0.08, 0.1, toon(WOOD), x, y + hgt / 2, z + 0.01)); g.add(box(w + 0.16, 0.08, 0.1, toon(WOOD), x, y - hgt / 2, z + 0.01)); g.add(box(0.07, hgt, 0.1, toon(WOOD), x, y, z + 0.01));
}
function jar(g, x, z, k) { const j = new THREE.Mesh(new THREE.SphereGeometry(0.42 * (k || 1), 12, 10), toon(0x5a4034)); j.scale.y = 1.15; j.position.set(x, 0.48 * (k || 1), z); g.add(j); g.add(cyl(0.22 * (k || 1), 0.26 * (k || 1), 0.12, 10, toon(0x3f2d25), x, 0.95 * (k || 1), z)); }
function building(type, wins) {
  const g = new THREE.Group(), stone = toon(STONE);
  if (type === 'house') {                 // 촌장 집: 큰 한옥 + 마루(할머니가 앉는 자리)
    hanokBody(g, wins, 6.4, 4.6, 2.7); paperWin(g, wins, -2.1, 2.1, 2.34, 1.2, 1.1); paperWin(g, wins, 2.1, 2.1, 2.34, 1.2, 1.1);
    g.add(box(2.6, 0.3, 1.1, toon(WOOD), -2.2, 0.62, 3.4)); jar(g, 2.6, 3.3, 1); jar(g, 3.4, 3.1, 0.75);
  } else if (type === 'tower') {          // 종각: 기둥 넷 위에 지붕, 가운데 큰 종
    g.add(box(4.6, 0.7, 4.6, stone, 0, 0.35, 0));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => g.add(cyl(0.2, 0.22, 3.6, 8, toon(WOOD), a * 1.7, 2.5, b * 1.7)));
    g.add(box(4, 0.26, 4, toon(WOOD), 0, 4.35, 0)); hanokRoof(g, 6.2, 6.2, 4.5, 2);
    const bell = new THREE.Group(); bell.position.y = 4.2; bell.add(cyl(0.55, 0.95, 1.7, 14, toon(0xb98a3a), 0, -1.1, 0)); bell.add(cyl(0.98, 0.98, 0.14, 14, toon(0x8a6424), 0, -1.95, 0)); bell.add(cyl(0.08, 0.08, 0.4, 6, toon(WOOD), 0, -0.1, 0)); g.add(bell); g.userData.bell = bell;
    g.add(box(4.6, 0.12, 0.12, toon(WOOD), 0, 1.5, 1.9)); g.add(box(4.6, 0.12, 0.12, toon(WOOD), 0, 1.5, -1.9));
  } else if (type === 'school') {         // 글방: 옆으로 긴 한옥 + 초록 현판
    hanokBody(g, wins, 7.4, 4.2, 2.5); paperWin(g, wins, -2.5, 2, 2.14, 1.4, 1); paperWin(g, wins, 2.5, 2, 2.14, 1.4, 1);
    g.add(box(2, 0.6, 0.1, toon(0x2b6f63), 0, 3.05, 2.2)); g.add(box(1.4, 0.7, 0.9, toon(WOOD), -3, 0.85, 3.2));   // 현판 · 앉은뱅이 책상
  } else if (type === 'shop') {           // 셈 가게: 한옥 + 좌판·천막·항아리
    hanokBody(g, wins, 5.4, 4.2, 2.5, { doorX: -1.6 }); paperWin(g, wins, 1.2, 2, 2.14, 2, 1);
    const aw = box(3.4, 0.14, 1.7, toon(0xd9743a), 1.2, 2.75, 3); aw.rotation.x = 0.3; g.add(aw);
    g.add(box(3.2, 0.9, 1, toon(WOOD), 1.2, 0.7, 3.1)); [-1, 0, 1].forEach((i) => g.add(cyl(0.26, 0.3, 0.42, 10, toon([0xd9a441, 0xb5564a, 0x5bb8a6][i + 1]), 1.2 + i * 0.9, 1.36, 3.1)));
    jar(g, -3.3, 2.9, 0.9);
  } else if (type === 'workshop') {       // 지도 공방: 한옥 + 걸어 둔 큰 지도·두루마리
    hanokBody(g, wins, 5.4, 4.2, 2.5, { doorX: -1.5 }); paperWin(g, wins, 1.5, 2, 2.14, 1.5, 1);
    g.add(box(0.1, 2, 0.1, toon(WOOD), 3.3, 1, 3.2)); g.add(box(0.1, 2, 0.1, toon(WOOD), 4.9, 1, 3.2)); g.add(box(1.7, 1.2, 0.06, toon(0xf5ebd3), 4.1, 1.35, 3.2));
    const roll = cyl(0.2, 0.2, 1.8, 10, toon(0xf5ebd3), 2.2, 0.75, 3.3); roll.rotation.z = Math.PI / 2; g.add(roll);
  } else if (type === 'gate') {           // 모두의 문: 돌문
    g.add(box(1, 5, 1.2, stone, -2, 2.5, 0)); g.add(box(1, 5, 1.2, stone, 2, 2.5, 0)); g.add(box(5.4, 1.1, 1.3, stone, 0, 5.4, 0));
    const door = box(3, 4.9, 0.3, new THREE.MeshBasicMaterial({ color: 0x3a3f4d }), 0, 2.45, 0); g.add(door); g.userData.door = door;
    const gl = glowSprite(); gl.scale.set(0.1, 0.1, 1); gl.position.set(0, 2.6, 0.6); g.add(gl); g.userData.glow = gl;
  }
  return g;
}

function tree(seed) {
  const g = new THREE.Group(), k = 0.8 + (seed % 5) * 0.12;
  g.add(cyl(0.22, 0.3, 1.4, 6, toon(0x6a4a30), 0, 0.7, 0));
  g.add(cone(1.5, 2.4, 7, toon(0x2f6b4f), 0, 2.4, 0)); g.add(cone(1.1, 2, 7, toon(0x3a8060), 0, 3.6, 0));
  g.scale.setScalar(k); return g;
}
/** 벚나무 (3월 그림의 분홍 꽃나무) */
function blossom(seed) {
  const g = new THREE.Group(), pink = [0xf4b9d0, 0xf8d0e0, 0xeea5c4];
  g.add(cyl(0.2, 0.32, 2.2, 6, toon(0x5a3f30), 0, 1.1, 0));
  [[0, 3.1, 0, 1.5], [-0.9, 2.6, 0.3, 1.05], [0.9, 2.7, -0.2, 1.1], [0.2, 2.5, 0.9, 0.95], [-0.2, 3.7, -0.5, 0.9]].forEach(([x, y, z, r], i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), toon(pink[(i + seed) % 3])); b.position.set(x, y, z); g.add(b); });
  g.scale.setScalar(0.9 + (seed % 3) * 0.12); return g;
}
/** 길가 초롱(작은 등) — lamps 에 넣어 등불 단계에 따라 켜진다 */
function lampPost(lamps) {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x6b5a3a });
  g.add(cyl(0.07, 0.09, 2.2, 6, toon(WOOD), 0, 1.1, 0)); g.add(box(0.7, 0.07, 0.07, toon(WOOD), 0.3, 2.15, 0)); g.add(box(0.3, 0.4, 0.3, m, 0.58, 1.82, 0)); g.add(box(0.36, 0.06, 0.36, toon(TILE_D), 0.58, 2.05, 0));
  lamps.push(m); return g;
}

export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}

export function createVillage(canvas, stage, opt) {
  opt = opt || {};
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene(); scene.background = NIGHT.clone(); scene.fog = new THREE.Fog(NIGHT.clone(), 16, 62);
  const cam = new THREE.PerspectiveCamera(52, 1, 0.1, 200);
  const hemi = new THREE.HemisphereLight(0x8fa6d9, 0x2a3345, 0.7); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd9a8, 0.3); sun.position.set(-12, 18, 10); scene.add(sun);

  // 땅·광장·길
  const groundM = toon(GROUND_N.clone()); const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48), groundM); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(7.2, 40), toon(0x8f897c)); plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.02; scene.add(plaza);
  const pathM = toon(0x7d7668);
  { const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.5, 40), toon(0x6f6a60)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.035; scene.add(ring); const r2 = new THREE.Mesh(new THREE.RingGeometry(6.9, 7.25, 40), toon(0x6f6a60)); r2.rotation.x = -Math.PI / 2; r2.position.y = 0.035; scene.add(r2); }
  const wins = [], lamps = [], solids = [{ x: 0, z: 0, r: 3.1 }, { x: 3.4, z: 3.4, r: 0.5 }, { x: -3.4, z: 3.4, r: 0.5 }, { x: -3.4, z: -3.4, r: 0.5 }, { x: 3.4, z: -3.4, r: 0.5 }], picks = [], npcs = {}, tags = [];

  // 🏮 광장 한가운데: 돌 화톳불(불씨) 위로 솟은 큰 등불 — 3월 그림의 화톳불과 석등을 하나로 모았다
  const L = new THREE.Group(); scene.add(L);
  L.add(cyl(2.7, 3, 0.9, 20, toon(0x7c766b), 0, 0.45, 0)); L.add(cyl(2.2, 2.2, 0.2, 20, toon(0x3a342e), 0, 0.86, 0));
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; const sb = box(0.95, 0.5, 0.5, toon(i % 2 ? 0x8d8679 : 0x9a9386), Math.cos(a) * 2.75, 0.95, Math.sin(a) * 2.75); sb.rotation.y = -a + Math.PI / 2; L.add(sb); }
  [0.6, -0.5, 1.9].forEach((r, i) => { const lg = cyl(0.16, 0.16, 1.9, 6, toon(0x4a3426), 0, 1.05, 0); lg.rotation.set(Math.PI / 2, 0, r); lg.position.x = (i - 1) * 0.5; L.add(lg); });
  const flames = [[0.9, 0.5, 1.5], [-0.8, -0.6, 1.2], [0.2, -1.1, 1.05], [-0.4, 1.0, 1.3]].map(([x, z, hgt], i) => { const f = cone(0.42, hgt, 7, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb347 : 0xf2793b }), x, 1 + hgt / 2, z); L.add(f); return f; });
  L.add(cyl(0.3, 0.42, 3.4, 10, toon(WOOD), 0, 2.6, 0));
  L.add(box(1.6, 1.5, 1.6, toon(0x4a3426), 0, 4.9, 0)); L.add(box(1.9, 0.14, 1.9, toon(WOOD), 0, 4.1, 0));
  { const k = Math.SQRT2 / 2, rf = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1, 1.1, 4), toon(TILE)); rf.rotation.y = Math.PI / 4; rf.scale.set(3 * k, 1, 3 * k); rf.position.y = 6.25; L.add(rf); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), toon(TILE_D)); knob.position.y = 6.9; L.add(knob); }
  const orbM = new THREE.MeshBasicMaterial({ color: 0x5a4a30 });
  [[0.81, 0], [-0.81, 0], [0, 0.81], [0, -0.81]].forEach(([x, z]) => { L.add(box(x ? 0.04 : 1.2, 1.15, x ? 1.2 : 0.04, orbM, x, 4.9, z)); });
  const lampGlow = glowSprite(); lampGlow.position.y = 4.9; L.add(lampGlow);
  const lamp = new THREE.PointLight(0xffc56b, 0, 60, 1.6); lamp.position.y = 5; L.add(lamp);
  // 깃대와 깃발 (삼일절 — "이 마을을 지켜 낸 사람들")
  { const fp = new THREE.Group(); fp.position.set(-4.6, 0, 3.4); fp.add(cyl(0.09, 0.12, 7, 8, toon(WOOD), 0, 3.5, 0)); const fl = box(1.9, 1.1, 0.05, toon(0xf3ede0), 1, 6.3, 0); fl.rotation.z = -0.08; fp.add(fl); scene.add(fp); solids.push({ x: -4.6, z: 3.4, r: 0.4 }); }
  // 네 기둥 (우리 반 4원칙) — 글자 띠가 밝아진다
  const pillarM = [];
  [[2.1, 2.1], [-2.1, 2.1], [-2.1, -2.1], [2.1, -2.1]].forEach(([x, z], i) => {
    L.add(box(0.7, 0.4, 0.7, toon(0x7c766b), x + Math.sign(x) * 1.3, 0.2, z + Math.sign(z) * 1.3)); L.add(box(0.5, 2.4, 0.5, toon(0x9a9386), x + Math.sign(x) * 1.3, 1.5, z + Math.sign(z) * 1.3));
    const m = new THREE.MeshBasicMaterial({ color: 0x3a3f4d }); pillarM.push(m);
    L.add(box(0.62, 0.55, 0.62, m, x + Math.sign(x) * 1.3, 2.9, z + Math.sign(z) * 1.3)); L.add(box(0.8, 0.14, 0.8, toon(TILE_D), x + Math.sign(x) * 1.3, 3.25, z + Math.sign(z) * 1.3));
    const t = textSprite(String(i + 1), { size: 40, h: 0.42, bg: 'rgba(20,28,52,.0)', fg: '#fff' }); t.position.set(x + Math.sign(x) * 1.3, 3.8, z + Math.sign(z) * 1.3); L.add(t);
  });
  const lampPick = cyl(3.3, 3.3, 7.4, 10, new THREE.MeshBasicMaterial({ visible: false }), 0, 3.5, 0); lampPick.userData.key = 'lantern'; L.add(lampPick); picks.push(lampPick);

  // 건물과 길
  const places = {};
  Object.keys(stage.places || {}).forEach((id) => {
    const p = stage.places[id], b = building(p.type, wins); b.position.set(p.x, 0, p.z); b.rotation.y = THREE.MathUtils.degToRad(p.r || 0); scene.add(b); places[id] = b;
    if (p.type !== 'gate') {
      solids.push({ x: p.x, z: p.z, r: p.type === 'tower' ? 3.1 : 4.2 });
      const len = Math.hypot(p.x, p.z) - 10, a = Math.atan2(p.x, p.z);
      const road = box(1.9, 0.04, len, pathM, Math.sin(a) * (7 + len / 2), 0.03, Math.cos(a) * (7 + len / 2)); road.rotation.y = a; scene.add(road);
      const lp = lampPost(lamps), lr = 7.2 + len * 0.45; lp.position.set(Math.sin(a) * lr + Math.cos(a) * 1.5, 0, Math.cos(a) * lr - Math.sin(a) * 1.5); lp.rotation.y = a + Math.PI / 2; scene.add(lp);
      const lb = textSprite(p.label, { h: 0.6, bg: 'rgba(251,247,238,.92)', fg: '#22262E' }); lb.position.set(p.x, p.type === 'tower' ? 7.6 : 6.2, p.z); scene.add(lb);
    } else {
      b.visible = false; solids.push({ x: p.x, z: p.z, r: 2.6, gate: true });
      const pk = box(5.4, 6, 1.6, new THREE.MeshBasicMaterial({ visible: false }), 0, 3, 0); pk.userData.key = 'gate'; b.add(pk); picks.push(pk);
    }
  });
  // 나무 — 둘레에 고리로, 건물·길을 피해서
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + (i % 3) * 0.05, r = 24 + (i % 4) * 2.6, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const t = tree(i * 7 + 3); t.position.set(x, 0, z); scene.add(t);
  }
  [[19, 16], [-19, 16], [19, -12], [-19, -12]].forEach(([x, z], i) => { const t = tree(i + 2); t.position.set(x, 0, z); scene.add(t); solids.push({ x, z, r: 0.9 }); });
  [[7.5, -10.5], [-7.5, -10.5], [20, 3], [-20, 3.5], [14, 19], [-14, 19], [17, -15], [-16, -16]].forEach(([x, z], i) => { const t = blossom(i); t.position.set(x, 0, z); scene.add(t); solids.push({ x, z, r: 0.7 }); });

  // 마을 사람
  Object.keys(stage.npcs || {}).forEach((k) => {
    const n = stage.npcs[k]; if (!n.pos) return;
    const c = makeChar(n.ch || 1, 12); c.bib.visible = false; c.root.scale.setScalar(1.25);
    c.root.position.set(n.pos[0], 0, n.pos[1]); c.root.rotation.y = Math.atan2(-n.pos[0], -n.pos[1]);
    scene.add(c.root);
    const tag = textSprite(n.name, { h: 0.5 }); tag.position.set(n.pos[0], 2.75, n.pos[1]); scene.add(tag);
    const mark = markSprite(); mark.position.set(n.pos[0], 3.6, n.pos[1]); mark.visible = false; scene.add(mark);
    const pk = cyl(1.1, 1.1, 3, 8, new THREE.MeshBasicMaterial({ visible: false }), n.pos[0], 1.5, n.pos[1]); pk.userData.key = k; scene.add(pk); picks.push(pk);
    solids.push({ x: n.pos[0], z: n.pos[1], r: 0.75 });
    npcs[k] = { c, mark, tag, x: n.pos[0], z: n.pos[1] };
  });
  // 촌장 할머니는 처음에 잠들어 있다
  const sleepZ = textSprite('z Z', { h: 0.5, bg: 'rgba(0,0,0,0)', fg: '#cfd8ff' });
  if (npcs.dasom) { sleepZ.position.set(npcs.dasom.x + 0.6, 3.1, npcs.dasom.z); scene.add(sleepZ); }

  // 아롱 (불씨 정령) — 길잡이 어깨 위를 따라다닌다
  const aron = new THREE.Group(); const aCore = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe08a })); aron.add(aCore);
  const aFl = cone(0.17, 0.4, 8, new THREE.MeshBasicMaterial({ color: 0xf2a93b }), 0, 0.26, 0); aron.add(aFl); const aG = glowSprite(); aG.scale.set(1.5, 1.5, 1); aron.add(aG);
  const aLight = new THREE.PointLight(0xffc56b, 1.4, 9, 1.8); aron.add(aLight); scene.add(aron);

  // 길잡이(나)
  let me = null;
  const P = { x: 0, z: 12, yaw: Math.PI, tx: null, tz: null, goal: null, moving: false };
  function setPlayer(ch) {
    if (opt.tv) return;
    if (me) scene.remove(me.root);
    me = makeChar(Math.max(1, Number(ch) || 1), 12); me.bib.visible = false; me.root.scale.setScalar(1.15); scene.add(me.root);
  }
  setPlayer(opt.ch || 1);

  /* ---------- 상태 ---------- */
  const st = { p: 0, tp: 0, marks: {}, gate: false, gateOpen: false, lit: false, pillars: [0, 0, 0, 0] };
  function setGauge(p) { st.tp = Math.max(0, Math.min(1, p || 0)); }
  function setState(s) {
    Object.assign(st, s || {});
    Object.keys(npcs).forEach((k) => { npcs[k].mark.visible = !!(st.marks || {})[k]; });
    if (places.gate) places.gate.visible = !!st.gate;
    if (npcs.dasom) { const c = npcs.dasom.c; c.eyes.visible = !!st.lit; c.sleep.visible = !st.lit; sleepZ.visible = !st.lit; }
  }
  setState({});
  function applyLook(dt) {
    st.p += (st.tp - st.p) * Math.min(1, dt * 1.5);
    const p = st.lit ? 1 : st.p, sky = NIGHT.clone().lerp(DUSK, p * 0.92);
    scene.background.copy(sky); scene.fog.color.copy(sky); scene.fog.near = (opt.tv ? 30 : 16) + p * 30; scene.fog.far = (opt.tv ? 90 : 62) + p * 70;
    hemi.intensity = 1.25 + p * 0.55; sun.intensity = 0.55 + p * 0.9;
    groundM.color.copy(GROUND_N).lerp(GROUND_D, p * 0.85);
    orbM.color.setRGB(0.42 + p * 0.58, 0.34 + p * 0.56, 0.2 + p * 0.3, THREE.SRGBColorSpace);
    lamp.intensity = 6 + p * 60; const gs = 3 + p * 8; lampGlow.scale.set(gs, gs, 1); lampGlow.material.opacity = 0.35 + p * 0.45;
    const step = Math.floor(p * 4 + 0.001);
    wins.forEach((m, i) => { const on = step > (i % 4); m.color.setHex(on ? PAPER_ON : PAPER_OFF); });
    lamps.forEach((m, i) => { m.color.setHex(step > (i % 3) ? 0xffd98a : 0x6b5a3a); });
    flames.forEach((f, i) => { const k = 0.35 + p * 0.85 + Math.sin(t * (7 + i) + i * 2) * 0.08; f.scale.set(0.7 + p * 0.5, k, 0.7 + p * 0.5); });
    pillarM.forEach((m, i) => { const v = st.lit ? 1 : Math.max(0, Math.min(1, st.pillars[i] || 0)); m.color.setRGB(0.23 + v * 0.77, 0.25 + v * 0.6, 0.3 + v * 0.1, THREE.SRGBColorSpace); });
    const g = places.gate;
    if (g && g.visible) { g.userData.door.material.color.setHex(st.gateOpen ? 0xffe9a8 : 0x3a3f4d); const s = st.gateOpen ? 7 : 0.1; g.userData.glow.scale.set(s, s, 1); }
  }

  /* ---------- 움직임 ---------- */
  const J = { x: 0, y: 0 }, keys = {};
  let camYaw = Math.PI, camPitch = 0.42, camDist = 9.5;
  function collide(x, z) {
    for (const s of solids) {
      if (s.gate && !st.gate) continue;
      const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), min = s.r + 0.45;
      if (d < min && d > 0.0001) { x = s.x + (dx / d) * min; z = s.z + (dz / d) * min; }
    }
    const r = Math.hypot(x, z); if (r > 23) { x *= 23 / r; z *= 23 / r; }
    return [x, z];
  }
  const standPoint = (key) => {      // 누른 사람·건물 앞에 설 자리
    let tx = 0, tz = 0, gap = 2;
    if (key === 'lantern') { let a = Math.atan2(P.x, P.z); const q = Math.round((a - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4; if (Math.abs(a - q) < 0.35) a = q + 0.45; return [Math.sin(a) * 4.9, Math.cos(a) * 4.9]; }   // 네 기둥을 피해서 선다
    if (key === 'gate') { const g = stage.places.gate; tx = g.x; tz = g.z; gap = 3.6; }
    else if (npcs[key]) { tx = npcs[key].x; tz = npcs[key].z; gap = 1.9; }
    const d = Math.hypot(tx, tz) || 1; return [tx - (tx / d) * gap, tz - (tz / d) * gap];
  };
  function goTo(key) { const [x, z] = standPoint(key); P.tx = x; P.tz = z; P.goal = key; }
  let near = null, t = 0;
  function nearest() {      // 가까이 있는 '말 걸 수 있는 것' 하나 (거리 ÷ 닿는 거리 가 가장 작은 것)
    let best = null, bs = 1;
    const chk = (key, x, z, lim) => { const s = Math.hypot(P.x - x, P.z - z) / lim; if (s < bs) { bs = s; best = key; } };
    Object.keys(npcs).forEach((k) => chk(k, npcs[k].x, npcs[k].z, 3.4));
    chk('lantern', 0, 0, 5.4);
    if (st.gate && stage.places.gate) chk('gate', stage.places.gate.x, stage.places.gate.z, 5);
    return best;
  }
  function stepPlayer(dt) {
    if (!me) return;
    let mx = J.x + ((keys.d || keys.arrowright) ? 1 : 0) - ((keys.a || keys.arrowleft) ? 1 : 0);
    let mz = J.y + ((keys.s || keys.arrowdown) ? 1 : 0) - ((keys.w || keys.arrowup) ? 1 : 0);
    let vx = 0, vz = 0;
    if (Math.hypot(mx, mz) > 0.12) {
      P.tx = P.tz = null; P.goal = null;
      // 카메라가 보는 쪽이 '앞'(위 화살표·조이스틱 위) — 앞 = (sin, cos), 오른쪽 = (-cos, sin)
      const l = Math.min(1, Math.hypot(mx, mz)) / (Math.hypot(mx, mz) || 1), sy = Math.sin(camYaw), cy = Math.cos(camYaw);
      vx = (-mz * sy - mx * cy) * l; vz = (-mz * cy + mx * sy) * l;
    } else if (P.tx != null) {
      const dx = P.tx - P.x, dz = P.tz - P.z, d = Math.hypot(dx, dz);
      if (d < 0.25) { const g = P.goal; P.tx = P.tz = null; P.goal = null; if (g && opt.onTalk) opt.onTalk(g); }
      else { vx = dx / d; vz = dz / d; }
    }
    P.moving = Math.hypot(vx, vz) > 0.05;
    if (P.moving) {
      const sp = 6.2, nx = P.x + vx * sp * dt, nz = P.z + vz * sp * dt, [cx, cz] = collide(nx, nz);
      if (P.tx != null && Math.hypot(cx - nx, cz - nz) > 0.01) {      // 가는 길이 막히면 옆으로 살짝 돌아간다
        const [sx, sz] = collide(P.x - vz * sp * dt * 0.9 + vx * sp * dt * 0.4, P.z + vx * sp * dt * 0.9 + vz * sp * dt * 0.4); P.x = sx; P.z = sz;
      } else { P.x = cx; P.z = cz; }
      const ty = Math.atan2(vx, vz); let dy = ty - P.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; P.yaw += dy * Math.min(1, dt * 12);
    }
    me.root.position.set(P.x, 0, P.z); me.root.rotation.y = P.yaw; poseChar(me, P.moving ? 'run' : 'idle', t, dt);
    const n = nearest(); if (n !== near) { near = n; if (opt.onNear) opt.onNear(near); }
  }
  function stepCam(dt) {
    if (opt.tv) { const a = t * 0.06; cam.position.set(Math.sin(a) * 36, 19, Math.cos(a) * 36); cam.lookAt(0, 1.5, 0); return; }   // 교실 화면: 건물 지붕 위로 천천히 돈다
    const cx = P.x - Math.sin(camYaw) * Math.cos(camPitch) * camDist, cz = P.z - Math.cos(camYaw) * Math.cos(camPitch) * camDist, cy = 1.6 + Math.sin(camPitch) * camDist;
    cam.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 7)); cam.lookAt(P.x, 2.7, P.z);   // 조금 위를 봐서 길잡이는 화면 아래쪽에, 등불은 위 줄에 안 가리게
  }

  /* ---------- 입력: 끌기 = 둘러보기, 톡 = 그리로 가기 ---------- */
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let drag = null;
  const down = (e) => { drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, id: e.pointerId }; try { canvas.setPointerCapture(e.pointerId); } catch (x) {} };
  const move = (e) => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
    if (opt.tv) return; camYaw -= dx * 0.006; camPitch = Math.max(0.12, Math.min(1.1, camPitch + dy * 0.004)); };
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
    if (opt.tv || d.moved > 10 || performance.now() - d.t > 450) return;
    const r = canvas.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, cam);
    const hit = ray.intersectObjects(picks.filter((p) => p.userData.key !== 'gate' || st.gate), false)[0];
    if (hit) { goTo(hit.object.userData.key); return; }
    const g = ray.intersectObject(ground, false)[0]; if (g) { const [x, z] = collide(g.point.x, g.point.z); P.tx = x; P.tz = z; P.goal = null; }
  };
  const kd = (e) => { if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) return; keys[e.key.toLowerCase()] = true; };
  const ku = (e) => { keys[e.key.toLowerCase()] = false; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; });
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

  function resize() {
    const w = canvas.clientWidth || canvas.parentElement.clientWidth || 800, hgt = canvas.clientHeight || canvas.parentElement.clientHeight || 600;
    renderer.setSize(w, hgt, false); cam.aspect = w / hgt; cam.fov = w < hgt ? 66 : 52; cam.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  let raf = 0, last = 0, running = false;
  function frame(now) {
    if (!running) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; t += dt;
    stepPlayer(dt); stepCam(dt); applyLook(dt);
    Object.keys(npcs).forEach((k) => { const n = npcs[k]; poseChar(n.c, 'idle', t, dt); if (n.mark.visible) n.mark.position.y = 3.6 + Math.sin(t * 3 + n.x) * 0.14; });
    if (opt.tv || !me) { const a = t * 0.8; aron.position.set(Math.sin(a) * 3.6, 5 + Math.sin(t * 2) * 0.3, Math.cos(a) * 3.6); }
    else { const tx = P.x + Math.sin(P.yaw + 2.2) * 0.75, tz = P.z + Math.cos(P.yaw + 2.2) * 0.75; aron.position.lerp(new THREE.Vector3(tx, 2.25 + Math.sin(t * 2.4) * 0.12, tz), Math.min(1, dt * 5)); }
    aFl.scale.y = 1 + Math.sin(t * 9) * 0.18;
    const bell = places.bell && places.bell.userData.bell; if (bell) bell.rotation.z = Math.sin(t * 1.3) * (0.03 + st.p * 0.16);
    renderer.render(scene, cam);
  }
  const V = {
    setGauge, setState, setPlayer, resize, goTo,
    joy(x, y) { J.x = x; J.y = y; },
    start() { if (running) return; running = true; last = performance.now(); resize(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    /** 한 장만 그리기(시험·멈춘 화면용) */
    renderOnce(dt) { resize(); for (let i = 0; i < 40; i++) { t += dt || 0.05; stepPlayer(0.05); stepCam(0.05); applyLook(0.2); } renderer.render(scene, cam); },
    near: () => near,
    dispose() { V.stop(); window.removeEventListener('resize', resize); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); renderer.dispose(); }
  };
  return V;
}

/** 캐릭터 얼굴 사진(고르기 화면용) → {번호: dataURL}. WebGL 이 안 되면 빈 객체 */
export function charThumbs(nos, size) {
  const out = {}; if (!webglOK()) return out;
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = size || 160;
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(cv.width, cv.height, false);
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8f9c, 1.5)); const d = new THREE.DirectionalLight(0xffffff, 1); d.position.set(2, 4, 5); sc.add(d);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, 1.15, 4.4); cam.lookAt(0, 0.85, 0);
    nos.forEach((no) => { const c = makeChar(no, 12); c.bib.visible = false; poseChar(c, 'idle', 0, 0); c.root.rotation.y = 0.35; sc.add(c.root); r.render(sc, cam); out[no] = cv.toDataURL('image/png'); sc.remove(c.root); });
    r.dispose();
  } catch (e) { console.warn('[thumb]', e); }
  return out;
}
