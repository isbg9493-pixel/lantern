/**
 * 열두 등불 — 마을 3D (three.js 0.160, vendor/)
 *
 *   const V = createVillage(canvas, stage, { tv, ch, onTalk(key), onNear(key|null), onKey(이름) })
 *   V.setGauge(p)            등불 밝기 0~1 → 불빛·하늘·안개·창문 불이 따라 바뀐다
 *   V.setState({marks:{npc:'todo'}, gate:보임, gateOpen, lit, pillars:[밝기 0~1 ×4]})
 *   V.setPlayer(캐릭터 번호) · V.joy(x, y)(-1~1, 조이스틱) · V.goTo(key) · V.start() · V.stop() · V.dispose()
 *   key = 마을 사람 키(hanul·geul…) | 'lantern' | 'gate'
 *
 * 2026-12-25 리모델링: 선생님이 준 3월 배경 그림(assets/bg/m03.webp)을 3D 로 옮겼다.
 *   - 땅에 높낮이가 있다(뒤로 갈수록 높아지는 언덕, 앞은 냇물과 나무다리). 집은 돌 축대 위에 앉고 돌계단으로 걸어 오른다(terr·walkY·moveTo — 계단으로만 오르내림).
 *   - 둥근 돌 광장(돌 무늬는 캔버스에 그린 그림 한 장) · 한가운데 돌 화톳불 · 그 옆 큰 등불 · 깃대 · 네 석등(우리 반 4원칙)
 *   - 처마 끝이 들린 기와지붕 · 창호 · 처마 밑 초롱 · 기와 얹은 돌담 · 장독 · 벚나무 · 먼 산 · 노을 하늘 · 별 · 잊음안개
 *   - 건물·사람 자리는 스테이지 파일(stages/sNN.js 의 places·npcs·layout)이 정한다. 마을마다 다르게 놓는다.
 * 움직이지 않는 것은 색(재질)별로 한 덩어리로 합쳐 그린다(아이패드에서도 가볍게) → 새 물건은 B.box·B.cyl… 로 더한다.
 * 이 파일은 Firebase 를 모른다. 글을 읽고 쓰는 창은 app.js 가 2D 로 띄운다(여기서는 이름표만).
 * 조작: 조이스틱(V.joy) · 키보드(WASD·방향키 걷기, Q·E 둘러보기) · 사람·건물·땅을 누르면 알아서 걸어간다.
 */
import * as THREE from 'three';
import { makeChar, poseChar } from './chara.js';
import { keyOf } from './ui.js';

const C = (h) => new THREE.Color(h);
const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const rnd = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const toonGrad = (() => { let g = null; return () => { if (!g) { g = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 195, 195, 195, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat); g.minFilter = g.magFilter = THREE.NearestFilter; g.needsUpdate = true; } return g; }; })();
const toon = (c, o) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: toonGrad() }, o));

const TILE = 0x414d61, TILE_D = 0x2b3442, WOOD = 0x6a4a34, WOOD_D = 0x4a3426, WALL = 0xf0e6d2, STONE = 0xa39b88, PAPER_OFF = 0x3a4263, PAPER_ON = 0xffd98a, LAMP_OFF = 0x6b5a3a;

/* ---------- 작은 그림들(캔버스) ---------- */
function canvasTex(w, h, draw, o) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; Object.assign(t, o || {}); return t;
}
const tileTex = () => canvasTex(64, 64, (c) => {      // 기와: 세로 골 + 가로 이음매
  c.fillStyle = '#4b586d'; c.fillRect(0, 0, 64, 64);
  const g = c.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(0.28, 'rgba(255,255,255,.16)'); g.addColorStop(0.5, 'rgba(255,255,255,.2)'); g.addColorStop(0.78, 'rgba(0,0,0,.1)'); g.addColorStop(1, 'rgba(0,0,0,.42)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64); c.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < 64; y += 16) c.fillRect(0, y, 64, 2);
}, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
const stoneTex = () => canvasTex(256, 256, (c) => {     // 막돌 쌓기
  c.fillStyle = '#5d584d'; c.fillRect(0, 0, 256, 256); const R = rnd(7), cols = ['#b4ac98', '#a59d89', '#c0b8a4', '#978f7d', '#aea592'];
  for (let row = 0; row < 6; row++) { let x = -R() * 30; const y = row * 42.6 + 3, hh = 37; while (x < 256) { const w = 34 + R() * 44; c.fillStyle = cols[(R() * cols.length) | 0]; rr(c, x + 2, y, w - 4, hh, 9); c.fill(); if (x + w > 256) { rr(c, x + 2 - 256, y, w - 4, hh, 9); c.fill(); } x += w; } }
}, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
const latticeTex = () => canvasTex(128, 128, (c) => {   // 창호(한지 + 나무 살)
  c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#4a3426';
  c.fillRect(0, 0, 128, 8); c.fillRect(0, 120, 128, 8); c.fillRect(0, 0, 8, 128); c.fillRect(120, 0, 8, 128); c.fillRect(60, 0, 8, 128);
  [22, 44, 84, 106].forEach((x) => c.fillRect(x, 0, 3, 128)); [34, 64, 94].forEach((y) => c.fillRect(0, y, 128, 3));
});
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }

function textSprite(text, o) {
  o = o || {};
  const cv = document.createElement('canvas'), fs = o.size || 44, pad = 18, font = '700 ' + fs + 'px Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  let c = cv.getContext('2d'); c.font = font;
  cv.width = Math.ceil(c.measureText(text).width) + pad * 2; cv.height = fs + pad;
  c = cv.getContext('2d'); c.font = font;
  c.fillStyle = o.bg || 'rgba(20,28,52,.78)'; rr(c, 0, 0, cv.width, cv.height, cv.height / 2); c.fill();
  c.fillStyle = o.fg || '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, cv.width / 2, cv.height / 2 + 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
  const k = (o.h || 0.55) / cv.height; s.scale.set(cv.width * k, cv.height * k, 1);
  return s;
}
function softTex(inner, mid, outer) {
  return canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(0.35, mid); g.addColorStop(1, outer); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
}
function glowSprite(tex) { return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); }
function markSprite() {
  const t = canvasTex(96, 96, (c) => { c.fillStyle = '#F2A93B'; c.beginPath(); c.arc(48, 48, 40, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#2A1C05'; c.font = '900 60px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 48, 52); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(0.95, 0.95, 1); return s;
}

/* ---------- 한 덩어리로 합치기: 움직이지 않는 것은 재질별로 모아 한 번에 그린다 ---------- */
function makeBatch(matOf) {
  const bins = new Map(), stack = [new THREE.Matrix4()], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const unit = { box: new THREE.BoxGeometry(1, 1, 1) };
  const put = (key, geo, x, y, z, ry, rx, rz, sx, sy, sz) => {
    e.set(rx || 0, ry || 0, rz || 0, 'YXZ'); q.setFromEuler(e); m4.compose(v.set(x || 0, y || 0, z || 0), q, sc.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz)); m4.premultiply(stack[stack.length - 1]);
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()); g.applyMatrix4(m4);
    if (!bins.has(key)) bins.set(key, []); bins.get(key).push(g);
  };
  const B = {
    /** 지금부터 더하는 것은 (x,y,z) 로 옮기고 ry 만큼 돌린 자리 기준 */
    push(x, y, z, ry) { e.set(0, ry || 0, 0); q.setFromEuler(e); const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1)); stack.push(stack[stack.length - 1].clone().multiply(m)); },
    pop() { stack.pop(); },
    box(key, w, h, d, x, y, z, ry, rx, rz) { put(key, unit.box, x, y, z, ry, rx, rz, w, h, d); },
    cyl(key, r1, r2, h, n, x, y, z, rx, rz) { put(key, new THREE.CylinderGeometry(r1, r2, h, n), x, y, z, 0, rx, rz); },
    cone(key, r, h, n, x, y, z, ry) { put(key, new THREE.ConeGeometry(r, h, n), x, y, z, ry); },
    ball(key, r, x, y, z, sx, sy, sz) { put(key, new THREE.IcosahedronGeometry(r, 1), x, y, z, 0, 0, 0, sx, sy, sz); },
    geo(key, g, x, y, z, ry) { put(key, g, x, y, z, ry); },
    /** 모은 것을 재질별 한 덩어리로 만들어 scene 에 넣는다 */
    build(scene) {
      bins.forEach((list, key) => {
        let n = 0; list.forEach((g) => { n += g.attributes.position.count; });
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
        const mat = matOf(key), tri = mat.userData && mat.userData.tri;
        list.forEach((g) => {
          const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
          if (tri) { const k = mat.userData.tri; for (let i = 0; i < c; i++) { const px = pos[(o + i) * 3], py = pos[(o + i) * 3 + 1], pz = pos[(o + i) * 3 + 2], ax = Math.abs(nor[(o + i) * 3]), ay = Math.abs(nor[(o + i) * 3 + 1]), az = Math.abs(nor[(o + i) * 3 + 2]); uv[(o + i) * 2] = (ax > ay && ax > az ? pz : px) * k; uv[(o + i) * 2 + 1] = (ay > ax && ay > az ? pz : py) * k; } }   // 돌: 크기와 상관없이 무늬가 고르게
          else if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
          o += c; g.dispose();
        });
        const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        const mesh = new THREE.Mesh(G, mat); mesh.matrixAutoUpdate = false; scene.add(mesh);
      });
      bins.clear();
    }
  };
  return B;
}

/* ---------- 한옥 ---------- */
/** 기와지붕(맞배): 처마 끝이 들리고 지붕면이 살짝 휜다. 처마 높이가 y=0, 가로 w(x) × 세로 d(z) */
function roofGeo(w, d, H, lift) {
  const nx = 12, nz = 8, pos = [], uv = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const s = (i / nx) * 2 - 1, t = (j / nz) * 2 - 1, a = Math.abs(t);
    pos.push(s * w / 2, H * Math.pow(1 - a, 1.35) + lift * Math.pow(Math.abs(s), 2.4) * (0.35 + 0.65 * a), t * d / 2); uv.push((s * w / 2) / 0.62, a * d / 2.2);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** 지붕 옆 세모 벽(합각) */
function gableGeo(d, H) {
  const n = 8, pos = [], idx = [];
  for (let j = 0; j <= n; j++) { const t = (j / n) * 2 - 1; pos.push(0, H * Math.pow(1 - Math.abs(t), 1.35), t * d / 2, 0, -0.05, t * d / 2); }
  for (let j = 0; j < n; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function roof(B, w, d, y, H, lift) {
  B.geo('roof', roofGeo(w, d, H, lift), 0, y, 0);
  B.box(TILE_D, w * 0.96, 0.16, d * 0.9, 0, y - 0.1, 0);                                              // 처마 밑
  const g = gableGeo(d * 0.62, H * 0.66); B.geo('gable', g, -w * 0.4, y + 0.1, 0); B.geo('gable', g, w * 0.4, y + 0.1, 0);
  for (let i = 0; i < 8; i++) { const s = ((i + 0.5) / 8) * 2 - 1; B.box(TILE_D, w / 8 + 0.04, 0.26, 0.42, s * w / 2, y + H + lift * Math.pow(Math.abs(s), 2.4) * 0.35 + 0.06, 0, 0, 0, -Math.sign(s) * Math.pow(Math.abs(s), 1.4) * lift * 0.5); }   // 용마루
}
/** 창호: 등불 단계에 따라 불이 켜지는 네 묶음(win0~3) 가운데 하나 */
function win(B, n, x, y, z, w, h) { B.box('win' + (n % 4), w, h, 0.08, x, y, z); B.box(WOOD_D, w + 0.2, 0.1, 0.12, x, y + h / 2 + 0.05, z); B.box(WOOD_D, w + 0.2, 0.1, 0.12, x, y - h / 2 - 0.05, z); }
/** 처마 밑 초롱 */
function eaveLamp(B, n, x, y, z) { B.cyl(WOOD_D, 0.02, 0.02, 0.5, 4, x, y + 0.42, z); B.cyl('lamp' + (n % 3), 0.2, 0.17, 0.44, 8, x, y, z); B.cyl(WOOD_D, 0.13, 0.13, 0.06, 8, x, y + 0.24, z); B.cyl(WOOD_D, 0.11, 0.11, 0.06, 8, x, y - 0.24, z); }
function jar(B, x, z, k) { k = k || 1; B.ball(0x5e4336, 0.44 * k, x, 0.48 * k, z, 1, 1.15, 1); B.cyl(0x3f2d25, 0.24 * k, 0.28 * k, 0.12 * k, 10, x, 0.98 * k, z); }
/** 한옥 몸채: 낮은 기단 + 흰 벽 + 기둥·들보 + 지붕 + 문. 문이 +z 를 본다. o: {doorX, wall, roofH, lift, n(창 묶음 번호)} */
function hanok(B, w, d, wallH, o) {
  o = o || {}; const by = 0.3, dz = d / 2;
  B.box('stone', w + 1.1, by, d + 1.1, 0, by / 2, 0);
  B.box(o.wall || WALL, w, wallH, d, 0, by + wallH / 2, 0);
  const cols = Math.max(2, Math.round(w / 2.4)); for (let i = 0; i <= cols; i++) { const x = -w / 2 + (w * i) / cols; B.box(WOOD, 0.3, wallH, 0.3, x, by + wallH / 2, dz); B.box(WOOD, 0.3, wallH, 0.3, x, by + wallH / 2, -dz); }
  B.box(WOOD, w + 0.3, 0.26, d + 0.3, 0, by + wallH + 0.05, 0); B.box(WOOD, w + 0.1, 0.16, 0.12, 0, by + 0.5, dz + 0.02);
  roof(B, w + 3, d + 3.2, by + wallH + 0.2, o.roofH || 2, o.lift == null ? 0.9 : o.lift);
  const dx = o.doorX || 0; B.box(WOOD_D, 1.3, wallH * 0.8, 0.12, dx, by + wallH * 0.4, dz + 0.04); B.box(0x8a6a4a, 0.5, wallH * 0.62, 0.05, dx - 0.31, by + wallH * 0.4, dz + 0.11); B.box(0x8a6a4a, 0.5, wallH * 0.62, 0.05, dx + 0.31, by + wallH * 0.4, dz + 0.11);
  B.box('stone', 1.7, 0.2, 0.8, dx, 0.1, dz + 0.9);                                                   // 디딤돌
  return by;
}
/** 돌 축대 + 돌계단 + 축대 끝 낮은 담: 건물이 올라앉는 자리. 위 면이 y=0, 문 쪽이 +z */
function podium(B, w, d, lift, stairX) {
  B.box('stone', w, lift + 3, d, 0, -(lift + 3) / 2, 0);
  B.box(0x8b8474, w + 0.3, 0.14, d + 0.3, 0, -0.03, 0);
  const n = Math.max(1, Math.ceil(lift / 0.3)), sx = stairX || 0;
  for (let i = 0; i < n + 5; i++) B.box(i % 2 ? 0x9d9684 : 0xaaa391, 2.6, 0.3, 0.52, sx, -0.15 - i * 0.3, d / 2 + 0.26 + i * 0.5);   // 계단(땅 밑까지 넉넉히)
  [-1, 1].forEach((s) => { const x0 = sx + s * 1.7, x1 = s * (w / 2 - 0.3), len = Math.abs(x1 - x0); if (len < 1) return; const cx = (x0 + x1) / 2; B.box('stone', len, 0.75, 0.5, cx, 0.37, d / 2 - 0.3); B.box(TILE, len + 0.15, 0.16, 0.86, cx, 0.8, d / 2 - 0.3); B.box(TILE_D, len, 0.14, 0.4, cx, 0.93, d / 2 - 0.3); });
}
const SIZE = { house: [7, 4.8], school: [8, 4.4], shop: [5.6, 4.2], workshop: [5.6, 4.2], hut: [4.4, 3.6], tower: [4.6, 4.6], gate: [5.4, 1.4] };
const padOf = (type) => (!SIZE[type] ? [6, 6] : type === 'tower' ? [5.4, 5.4] : type === 'gate' ? [7, 3] : type === 'hut' ? [SIZE.hut[0] + 2.4, SIZE.hut[1] + 2.6] : [SIZE[type][0] + 3.6, SIZE[type][1] + 4.2]);
/** 건물 한 채를 지금 자리에 짓는다. 돌려주는 값: 이름표 높이 */
function building(B, type, n, lift) {
  const [w, d] = SIZE[type] || SIZE.hut, pad = padOf(type);
  if (type === 'tower') {                 // 종각: 돌 받침 + 기둥 넷 + 지붕 (종은 흔들려야 해서 따로 만든다)
    B.box('stone', pad[0], lift + 3, pad[1], 0, -(lift + 3) / 2 + 0.5, 0); B.box(0x8b8474, pad[0] + 0.3, 0.14, pad[1] + 0.3, 0, 0.5, 0);
    for (let i = 0; i < 6; i++) B.box(i % 2 ? 0x9d9684 : 0xaaa391, 2.4, 0.3, 0.52, 0, 0.35 - i * 0.3, pad[1] / 2 + 0.26 + i * 0.5);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { B.cyl(WOOD, 0.2, 0.23, 3.7, 8, a * 1.7, 2.35, b * 1.7); B.box('stone', 0.6, 0.3, 0.6, a * 1.7, 0.6, b * 1.7); });
    B.box(WOOD, 4.1, 0.28, 4.1, 0, 4.3, 0); B.box(WOOD_D, 4.3, 0.12, 0.12, 0, 1.6, 1.75); B.box(WOOD_D, 4.3, 0.12, 0.12, 0, 1.6, -1.75); B.box(WOOD_D, 0.12, 0.12, 3.6, 1.75, 1.6, 0); B.box(WOOD_D, 0.12, 0.12, 3.6, -1.75, 1.6, 0);
    roof(B, 6.6, 6.6, 4.5, 2.1, 1); return 8.2;
  }
  if (type === 'gate') { B.box('stone', 1.1, 5.2, 1.3, -2.1, 2.6, 0); B.box('stone', 1.1, 5.2, 1.3, 2.1, 2.6, 0); B.box('stone', 5.8, 1.1, 1.4, 0, 5.6, 0); B.box(TILE, 6.4, 0.2, 2, 0, 6.25, 0); B.box(TILE_D, 6, 0.18, 1, 0, 6.42, 0); B.box('stone', 7, 0.5, 3, 0, 0.05, 0); return 7.6; }
  podium(B, pad[0], pad[1], lift, type === 'shop' ? -1.6 : type === 'workshop' ? -1.5 : 0);
  B.push(0, 0, -0.3, 0);
  if (type === 'house') {                 // 촌장 집: 큰 한옥 + 마루와 난간 + 장독대
    const by = hanok(B, w, d, 2.8, { n }); win(B, n, -2.3, by + 1.6, d / 2 + 0.03, 1.3, 1.2); win(B, n + 1, 2.3, by + 1.6, d / 2 + 0.03, 1.3, 1.2);
    B.box(WOOD, 3, 0.16, 1.3, -2.3, 0.62, d / 2 + 0.75); [-3.7, -0.9].forEach((x) => B.box(WOOD_D, 0.16, 0.6, 0.16, x, 0.3, d / 2 + 1.3));
    [-3.7, -2.3, -0.9].forEach((x) => B.box(WOOD_D, 0.1, 0.7, 0.1, x, 1.0, d / 2 + 1.35)); B.box(WOOD_D, 3, 0.1, 0.1, -2.3, 1.35, d / 2 + 1.35); B.box(WOOD_D, 3, 0.07, 0.07, -2.3, 1.0, d / 2 + 1.35);
    jar(B, 2.5, d / 2 + 1.2, 1); jar(B, 3.3, d / 2 + 1.0, 0.78); jar(B, 2.9, d / 2 + 1.9, 0.6);
    [-3.6, -0.6, 0.9, 3.6].forEach((x, i) => eaveLamp(B, n + i, x, by + 2.5, d / 2 + 1.25));
  } else if (type === 'school') {         // 글방: 옆으로 긴 한옥 + 초록 현판 + 앉은뱅이 책상
    const by = hanok(B, w, d, 2.6, { n }); win(B, n, -2.7, by + 1.5, d / 2 + 0.03, 1.5, 1.1); win(B, n + 1, 2.7, by + 1.5, d / 2 + 0.03, 1.5, 1.1);
    B.box(0x2b6f63, 2.2, 0.62, 0.1, 0, by + 2.75, d / 2 + 0.12); B.box(WOOD, 1.5, 0.5, 0.9, -3.2, 0.25, d / 2 + 1.3); B.box(0xf5ebd3, 0.7, 0.05, 0.5, -3.2, 0.53, d / 2 + 1.3);
    [-3.8, 3.8].forEach((x, i) => eaveLamp(B, n + i, x, by + 2.3, d / 2 + 1.2));
  } else if (type === 'shop') {           // 셈 가게: 한옥 + 좌판·차양·항아리
    const by = hanok(B, w, d, 2.6, { doorX: -1.6, n }); win(B, n, 1.2, by + 1.5, d / 2 + 0.03, 2.1, 1.1);
    B.box(0xd9743a, 3.5, 0.12, 1.8, 1.2, 2.75, d / 2 + 1, 0, 0.3); B.box(WOOD_D, 0.1, 2.4, 0.1, -0.4, 1.2, d / 2 + 1.8); B.box(WOOD_D, 0.1, 2.4, 0.1, 2.8, 1.2, d / 2 + 1.8);
    B.box(WOOD, 3.2, 0.9, 1, 1.2, 0.45, d / 2 + 1.2); [0xd9a441, 0xb5564a, 0x5bb8a6].forEach((c, i) => B.cyl(c, 0.26, 0.3, 0.42, 10, 0.3 + i * 0.9, 1.11, d / 2 + 1.2));
    jar(B, -3.4, d / 2 + 0.9, 0.9); eaveLamp(B, n, -3, by + 2.3, d / 2 + 1.2);
  } else if (type === 'workshop') {       // 지도 공방: 한옥 + 걸어 둔 큰 지도·두루마리
    const by = hanok(B, w, d, 2.6, { doorX: -1.5, n }); win(B, n, 1.5, by + 1.5, d / 2 + 0.03, 1.6, 1.1);
    B.box(WOOD_D, 0.1, 2.1, 0.1, 0.4, 1.05, d / 2 + 1.5); B.box(WOOD_D, 0.1, 2.1, 0.1, 2.6, 1.05, d / 2 + 1.5); B.box(WOOD_D, 2.4, 0.1, 0.1, 1.5, 2.1, d / 2 + 1.5); B.box(0xf5ebd3, 1.9, 1.3, 0.05, 1.5, 1.35, d / 2 + 1.5); B.box(0x5bb8a6, 0.7, 0.4, 0.06, 1.2, 1.5, d / 2 + 1.52); B.box(0xd9a441, 0.4, 0.3, 0.06, 2, 1.1, d / 2 + 1.52);
    B.cyl(0xf5ebd3, 0.18, 0.18, 1.6, 10, -3.2, 0.2, d / 2 + 1.2, 0, Math.PI / 2); eaveLamp(B, n, 3, by + 2.3, d / 2 + 1.2);
  } else {                                // 그냥 집(둘러보기만)
    const by = hanok(B, w, d, 2.3, { n, roofH: 1.7, lift: 0.7 }); win(B, n, 1.3, by + 1.35, d / 2 + 0.03, 1.1, 0.9);
  }
  B.pop();
  return type === 'hut' ? 0 : 6.6;
}

function blossom(B, x, y, z, seed) {
  const k = 0.9 + (seed % 3) * 0.14, pink = [0xf4b9d0, 0xf8d0e0, 0xeea5c4];
  B.cyl(0x5a3f30, 0.2 * k, 0.34 * k, 2.4 * k, 6, x, y + 1.2 * k, z);
  [[0, 3.3, 0, 1.6], [-1, 2.8, 0.3, 1.1], [1, 2.9, -0.2, 1.15], [0.2, 2.7, 1, 1], [-0.2, 3.9, -0.5, 0.95]].forEach(([a, b, c, r], i) => B.ball(pink[(i + seed) % 3], r * k, x + a * k, y + b * k, z + c * k, 1, 0.85, 1));
}
function pine(B, x, y, z, seed) {
  const k = 1 + (seed % 5) * 0.16; B.cyl(0x5a4030, 0.22 * k, 0.3 * k, 1.4 * k, 5, x, y + 0.7 * k, z);
  B.cone(0x2d6650, 1.6 * k, 2.5 * k, 6, x, y + 2.4 * k, z, seed); B.cone(0x3a7d60, 1.15 * k, 2.1 * k, 6, x, y + 3.7 * k, z, seed * 2);
}

/* ---------- 숲 마을(4월 새싹 숲 — assets/bg/m04.webp 기준) ---------- */
const LEAF = [0x4f9a55, 0x63b064, 0x3f8448, 0x78bf6a], BUD = [0xb9e08a, 0xd6ef9f, 0x9fd070];
/** 큰 활엽수: 굵은 줄기 + 둥근 잎 덩이 */
function oak(B, x, y, z, seed) {
  const k = 1.1 + (seed % 5) * 0.2; B.cyl(0x6b4a34, 0.36 * k, 0.6 * k, 4.2 * k, 7, x, y + 2.1 * k, z);
  [[0, 5.4, 0, 2.5], [-1.5, 4.5, 0.5, 1.7], [1.6, 4.7, -0.4, 1.8], [0.3, 4.4, 1.6, 1.6], [-0.3, 6.4, -0.8, 1.6]].forEach(([a, b, c, r], i) => B.ball(LEAF[(i + seed) % 4], r * k, x + a * k, y + b * k, z + c * k, 1, 0.82, 1));
}
/** 새순 나무: 작고 연두빛 */
function sapling(B, x, y, z, seed) {
  const k = 0.85 + (seed % 3) * 0.14; B.cyl(0x7a5a3c, 0.14 * k, 0.24 * k, 2 * k, 6, x, y + 1 * k, z);
  [[0, 2.7, 0, 1.25], [-0.8, 2.2, 0.2, 0.85], [0.8, 2.3, -0.2, 0.9], [0.1, 3.4, 0.1, 0.8]].forEach(([a, b, c, r], i) => B.ball(BUD[(i + seed) % 3], r * k, x + a * k, y + b * k, z + c * k, 1, 0.85, 1));
}
const LOG = 0x8a6242, LOG_D = 0x5e4230;
/** 통나무집 몸채: 통나무 벽 + 이끼 낀 뾰족지붕 + 둥근 창 + 굴뚝. 문이 +z */
function cabinBody(B, w, d, hgt, n) {
  B.box('stone', w + 0.6, 0.3, d + 0.6, 0, 0.15, 0); B.box(LOG, w, hgt, d, 0, 0.3 + hgt / 2, 0);
  for (let i = 0; i < Math.floor(hgt / 0.5); i++) { B.box(LOG_D, w + 0.08, 0.06, d + 0.08, 0, 0.55 + i * 0.5, 0); }
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => B.cyl(LOG_D, 0.2, 0.2, hgt + 0.2, 7, a * w / 2, 0.3 + hgt / 2, b * d / 2));
  B.geo('moss', roofGeo(w + 1.6, d + 1.8, hgt * 0.95, 0.15), 0, 0.3 + hgt, 0); B.box(LOG_D, w + 1.2, 0.14, d + 1, 0, 0.26 + hgt, 0);
  const g = gableGeo((d + 1.8) * 0.8, hgt * 0.76); B.geo('gableLog', g, -w / 2 - 0.02, 0.32 + hgt, 0); B.geo('gableLog', g, w / 2 + 0.02, 0.32 + hgt, 0);
  B.box(LOG_D, 1.1, hgt * 0.72, 0.12, -w / 4, 0.3 + hgt * 0.36, d / 2 + 0.04); B.box(0xb98a5a, 0.86, hgt * 0.6, 0.06, -w / 4, 0.3 + hgt * 0.34, d / 2 + 0.1);
  B.cyl('win' + (n % 4), 0.5, 0.5, 0.1, 12, w / 4, 0.3 + hgt * 0.56, d / 2 + 0.03, Math.PI / 2); B.cyl(LOG_D, 0.6, 0.6, 0.06, 12, w / 4, 0.3 + hgt * 0.56, d / 2, Math.PI / 2);
  B.box('stone', 0.7, 1.5, 0.7, w / 4, 0.3 + hgt * 1.55, -d / 5); B.box(0xc7d98a, 1.1, 0.22, 0.34, w / 4, 0.3 + hgt * 0.3, d / 2 + 0.22); [0xf2a6c2, 0xf6d65a, 0xfff6d8].forEach((c, i) => B.ball(c, 0.13, w / 4 - 0.34 + i * 0.34, 0.3 + hgt * 0.3 + 0.2, d / 2 + 0.22));
}
/** 숲 마을 건물 한 채. 돌려주는 값: 이름표 높이 */
function forestBuilding(B, type, n) {
  if (type === 'cabin') { cabinBody(B, 5.2, 4.2, 2.5, n); jar(B, -3.3, 1.6, 0.7); eaveLamp(B, n, 2.9, 2.7, 2.6); return 6.2; }
  if (type === 'mill') {            // 물레방앗간: 통나무집 + 물레 받침(물레바퀴는 돌아야 해서 따로 만든다)
    cabinBody(B, 5.6, 4.4, 2.7, n); B.box(LOG_D, 0.4, 2.6, 0.4, 3.6, 1.3, 0.9); B.box(LOG_D, 0.4, 2.6, 0.4, 3.6, 1.3, -0.9); B.box('stone', 1.4, 0.5, 2.6, 3.6, 0.1, 0); eaveLamp(B, n, -2.9, 2.9, 2.7); return 6.6;
  }
  if (type === 'treehouse') {       // 나무 위 집: 굵은 나무 + 마루 + 작은 집 + 사다리 + 잎
    B.cyl(0x6b4a34, 1.0, 1.5, 9.5, 9, 0, 4.75, 0); [[1.2, 0.5], [-1, 0.9], [0.2, -1.3]].forEach(([a, b]) => B.cone(0x6b4a34, 0.7, 1.6, 6, a, 0.5, b));
    B.cyl(LOG, 3.3, 3.1, 0.3, 10, 0, 4.6, 0); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; if (Math.abs(a - Math.PI / 2) < 0.5) continue; B.box(LOG_D, 0.12, 0.9, 0.12, Math.cos(a) * 3.1, 5.2, Math.sin(a) * 3.1); } B.cyl(LOG_D, 3.14, 3.14, 0.08, 14, 0, 5.62, 0);
    B.push(0, 4.75, -0.6, 0); B.box(LOG, 3.2, 2, 2.6, 0, 1, 0); B.geo('moss', roofGeo(4.4, 3.8, 1.7, 0.1), 0, 2, 0); B.box(LOG_D, 0.8, 1.4, 0.1, -0.7, 0.7, 1.32); B.cyl('win' + (n % 4), 0.38, 0.38, 0.1, 10, 0.8, 1.1, 1.3, Math.PI / 2); B.pop();
    for (let i = 0; i < 9; i++) B.box(LOG_D, 0.9, 0.1, 0.14, 0, 0.5 + i * 0.5, 3.3 - i * 0.04); B.box(LOG, 0.1, 4.8, 0.1, -0.45, 2.4, 3.3); B.box(LOG, 0.1, 4.8, 0.1, 0.45, 2.4, 3.3);
    [[0, 11.5, 0, 3.6], [-2.6, 10, 1, 2.6], [2.7, 10.3, -0.6, 2.7], [0.4, 10, 2.6, 2.4], [-0.6, 13, -1.4, 2.4]].forEach(([a, b, c, r], i) => B.ball(LEAF[(i + n) % 4], r, a, b, c, 1, 0.78, 1));
    eaveLamp(B, n, 2.4, 4, 2.2); eaveLamp(B, n + 1, -2.6, 4, 1.8); return 8.6;
  }
  // 어미나무: 숲에서 가장 큰 나무. 남쪽으로 뻗은 가지에 숲의 등불이 걸린다(등불은 밝기가 바뀌어야 해서 따로 만든다)
  B.cyl(0x5e4230, 2.3, 3.4, 13, 11, 0, 6.5, 0); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.3; B.cone(0x5e4230, 1.5, 3.4, 6, Math.cos(a) * 3.3, 1.2, Math.sin(a) * 3.3); }
  B.cyl(0x5e4230, 0.5, 0.75, 6.4, 7, 0, 8.2, 2.9, 1.15); B.cyl(0x5e4230, 0.4, 0.6, 5.6, 7, -3.2, 9.6, -0.6, 0.2, 1.1); B.cyl(0x5e4230, 0.4, 0.6, 5.6, 7, 3.2, 10, -0.4, -0.2, -1.1);
  [[0, 17, 0, 7], [-5.4, 14.5, 1.4, 5], [5.6, 15, -1, 5.2], [0.6, 14.4, 5.4, 4.6], [-1, 19.5, -3, 4.8], [-3, 13.6, -5, 4.4], [4, 13.8, 4, 4]].forEach(([a, b, c, r], i) => B.ball(LEAF[i % 4], r, a, b, c, 1, 0.74, 1));
  return 9.5;
}
const FOREST = { cabin: [5.2, 4.2], mill: [5.6, 4.4], treehouse: [6.2, 6.2], bigtree: [6.4, 6.4] };

export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}

const RENDS = new WeakMap();
export function createVillage(canvas, stage, opt) {
  opt = opt || {};
  // 구역: 'town'(거점 마을 — 스테이지 파일의 places·layout) 또는 stage.areas[이름]. 마을 사람은 npcs 의 area 로 가른다
  const AREA = opt.area || 'town', DEF = AREA === 'town' ? stage : Object.assign({ places: {}, layout: {} }, (stage.areas || {})[AREA]);
  const L = DEF.layout || {}, R = rnd(20261225 + AREA.length * 7 + AREA.charCodeAt(0));
  const ELDER = (stage.roles || {}).elder || 'dasom';      // 등불이 켜질 때까지 잠들어 있는 사람
  const TR = L.terrain || 'town', CENTER = TR === 'town';      // 광장·화톳불·큰 등불은 한옥 거점 마을에만
  const TH = stage.theme || 'hanok', FLIP = L.flip ? -1 : 1;      // theme: 스테이지의 꾸밈새(hanok 한옥 마을 · forest 숲 마을) / flip: 같은 땅 모양을 좌우로 뒤집어 쓴다
  const treeFar = TH === 'forest' ? oak : pine, treeNear = TH === 'forest' ? sapling : blossom;
  // 그리개는 캔버스마다 하나만 만들어 계속 쓴다 — 장소를 옮길 때마다 새로 만들면 몇 번 뒤에 3D 가 안 뜨는 기기가 있다
  const renderer = RENDS.get(canvas) || new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); RENDS.set(canvas, renderer);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x2a2a55, 24, 80);
  const cam = new THREE.PerspectiveCamera(52, 1, 0.1, 420);
  const hemi = new THREE.HemisphereLight(0x8fa6d9, 0x2a3345, 0.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd9a8, 0.4); sun.position.set(-14, 18, 12); scene.add(sun);

  /* ---------- 땅 높낮이 ---------- */
  const BR = TR === 'town' ? (L.bridge || { x: 2, z0: 20.4, z1: 33.6 }) : { x: 9999, z0: 9999, z1: 10000 }, WATER_Y = -0.6;
  const hills = L.hills || [];
  /** 구역마다 땅 모양이 다르다: river 냇가(서쪽이 물) · pass 굽이굽이 오르는 고갯길 · ruin 숲속 빈터(둘레가 높다) · hill 돌계단 위 마루 */
  const streamX = (z) => 2.2 * Math.sin(z * 0.1);      // 숲 마을 한가운데를 가르는 냇물(어미나무 뿌리에서 솟아 남쪽으로)
  function gyArea(x, z) {
    x *= FLIP; const n = 0.25 * Math.sin(x * 0.23 + 1) * Math.cos(z * 0.19); let h;
    if (TR === 'grove') { const rv = (1 - sm((Math.abs(x - streamX(z)) - 1.5) / 2.2)) * sm((z + 9.5) / 2.5); h = (0.25 + n + 2.6 * sm((Math.hypot(x, z - 4) - 23) / 10)) * (1 - rv) - 1.25 * rv; for (const q of hills) { const d = Math.hypot(x - q.x, z - q.z) / q.r; if (d < 1) h += q.h * sm(1 - d) * (1 - rv); } return h; }
    if (TR === 'river') { const rv = sm((-12 + 3 * Math.sin(z * 0.13) - x) / 4); h = (0.3 + n) * (1 - rv) - 1.3 * rv + 2.6 * sm((-x - 36) / 6) + 1.8 * sm((Math.hypot(x - 8, z) - 27) / 8) * (1 - rv); }
    else if (TR === 'pass') h = 10 * sm((18 - z) / 52) + 3.2 * sm((Math.abs(x - 7 * Math.sin(z * 0.11)) - 6.5) / 7) + n;
    else if (TR === 'ruin') { const r = Math.hypot(x, z); h = 2.8 * sm((r - 15) / 10) + n * sm((r - 6) / 6); }
    else h = 7 * sm((10 - z) / 22) + 2.5 * sm((Math.abs(x) - 9) / 8) + n * 0.6;
    for (const q of hills) { const d = Math.hypot(x - q.x, z - q.z) / q.r; if (d < 1) h += q.h * sm(1 - d); }
    return h;
  }
  function gy(x, z) {
    if (TR !== 'town') return gyArea(x, z);
    const r = Math.hypot(x, z);
    let h = 2.6 * sm((-z - 7) / 17) + 1.3 * sm((Math.abs(x) - 13) / 14) + 0.22 * Math.sin(x * 0.23 + 1) * Math.cos(z * 0.19);
    for (const q of hills) { const d = Math.hypot(x - q.x, z - q.z) / q.r; if (d < 1) h += q.h * sm(1 - d); }
    h *= sm((r - 9.5) / 6);
    const rv = sm((z - 20) / 3.5) * (1 - sm((z - 31) / 4));      // 냇물: 마을 앞을 가로지른다
    return h * (1 - rv) - 1.25 * rv + 1.1 * sm((z - 33) / 6);
  }
  const deckY = (z) => 0.05 + 1.15 * Math.sin(Math.PI * Math.max(0, Math.min(1, (z - BR.z0) / (BR.z1 - BR.z0))));
  /* 축대와 돌계단: 걸어서 오를 수 있다. 계단으로만 오르내리고(한 걸음에 0.55 넘게 높아지거나 낮아지면 막힘), 집 몸채는 못 들어간다 */
  const terr = [];      // {x, z, c, s, hw, hd, top(위 면 높이), sx(계단 가운데), sw(계단 반 너비)}
  function terrY(x, z) {
    let best = -99;
    for (const t of terr) {
      const dx = x - t.x, dz = z - t.z, lx = dx * t.c - dz * t.s, lz = dx * t.s + dz * t.c;
      if (Math.abs(lx) <= t.hw && Math.abs(lz) <= t.hd) best = Math.max(best, t.top);
      else if (Math.abs(lx - t.sx) <= t.sw && lz > t.hd && lz < t.hd + 6) best = Math.max(best, t.top - Math.max(0, lz - t.hd - 0.25) * 0.6);
    }
    return best;
  }
  const decks = L.decks || [];      // 나루터 널판 같은 것: {x0, x1, z0, z1, y}
  let gateWas = false, gridOk = null; const dyn = {};      // 상태에 따라 생기는 널판이 지금 있는가(예: dyn.bridge)
  const deckAt = (x, z) => { for (const d of decks) if ((!d.when || dyn[d.when]) && x >= d.x0 && x <= d.x1 && z >= d.z0 && z <= d.z1) return d.y + (d.when ? Math.sin(((x - d.x0) / (d.x1 - d.x0)) * Math.PI) * 0.35 : 0); return -99; };      // 놓인 다리는 가운데가 살짝 솟았다
  const walkY = (x, z) => { let g = Math.abs(x - BR.x) < 1.5 && z > BR.z0 && z < BR.z1 ? Math.max(gy(x, z), deckY(z)) : gy(x, z); if (decks.length) g = Math.max(g, deckAt(x, z)); return terr.length ? Math.max(g, terrY(x, z)) : g; };

  /* ---------- 재질 ---------- */
  const texTile = tileTex(), texStone = stoneTex(), texLat = latticeTex(), mats = {};
  texStone.anisotropy = 4;
  const named = {
    roof: () => toon(0xffffff, { map: texTile, side: THREE.DoubleSide }),
    stone: () => { const m = toon(0xffffff, { map: texStone }); m.userData.tri = 0.42; return m; },
    gable: () => toon(WALL, { side: THREE.DoubleSide }),
    moss: () => toon(0x6f9a55, { side: THREE.DoubleSide }), gableLog: () => toon(LOG, { side: THREE.DoubleSide }),
    mt1: () => new THREE.MeshBasicMaterial({ fog: false }), mt2: () => new THREE.MeshBasicMaterial({ fog: false }),
    fire: () => new THREE.MeshBasicMaterial({ color: 0x241a14 })
  };
  const matOf = (key) => {
    if (mats[key]) return mats[key];
    let m;
    if (typeof key === 'number') m = toon(key);
    else if (/^win\d$/.test(key)) m = new THREE.MeshBasicMaterial({ map: texLat, color: PAPER_OFF });
    else if (/^lamp\d$/.test(key)) m = new THREE.MeshBasicMaterial({ color: LAMP_OFF });
    else if (/^pil\d$/.test(key)) m = new THREE.MeshBasicMaterial({ color: 0x3a3f4d });
    else m = named[key]();
    return (mats[key] = m);
  };
  const B = makeBatch(matOf);
  const solids = [], picks = [], npcs = {};
  const solidRect = (x, z, hw, hd, ry) => solids.push({ x, z, hw, hd, c: Math.cos(ry || 0), s: Math.sin(ry || 0) });
  const solidDot = (x, z, r) => solids.push({ x, z, r });

  /* ---------- 건물 자리 ---------- */
  const PL = {};
  Object.keys(DEF.places || {}).forEach((id) => { const p = DEF.places[id], ry = THREE.MathUtils.degToRad(p.r || 0), lift = p.lift || 0; PL[id] = { id, p, ry, lift, y: gy(p.x, p.z) + lift, c: Math.cos(ry), s: Math.sin(ry) }; });
  /** 건물 기준 자리(lx, lz) → 마을 자리 */
  const fromPlace = (pl, lx, lz) => [pl.p.x + lx * pl.c + lz * pl.s, pl.p.z - lx * pl.s + lz * pl.c];

  /* ---------- 땅 그림: 풀밭 · 돌 광장 · 돌길 (캔버스 한 장) ---------- */
  const GS = 96, plazaR = 9.2;
  const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(Math.max(8, Math.round(pts.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0) / 0.55)));
  const paths = [];
  Object.values(PL).forEach((pl) => {      // 광장에서 건물 계단 앞까지 살짝 휜 길
    if (pl.p.type === 'hut' || !CENTER) return;
    const pad = padOf(pl.p.type), sx = pl.p.type === 'shop' ? -1.6 : pl.p.type === 'workshop' ? -1.5 : 0, [ex, ez] = fromPlace(pl, sx, pad[1] / 2 + (pl.p.type === 'gate' ? 1 : 2.6)), a = Math.atan2(ex, ez);
    const sxp = Math.sin(a) * (plazaR - 0.6), szp = Math.cos(a) * (plazaR - 0.6), mx = (sxp + ex) / 2, mz = (szp + ez) / 2, k = pl.p.bend == null ? 0.12 : pl.p.bend;
    paths.push({ w: pl.p.type === 'gate' ? 2.2 : 2.6, pts: curve([[sxp, szp], [mx - (ez - szp) * k, mz + (ex - sxp) * k], [ex, ez]]) });
  });
  (L.paths || []).forEach((p) => paths.push({ w: p.w || 2.6, pts: curve(p.pts) }));
  if (CENTER) paths.push({ w: 3, pts: curve([[0.4, plazaR - 0.6], [1.6, 14.5], [BR.x, BR.z0 + 0.6]]) });      // 마을 들머리 → 나무다리
  const groundTex = canvasTex(2048, 2048, (c, W) => {
    const k = W / GS, X = (x) => (x + GS / 2) * k, G = rnd(11);
    c.fillStyle = TH === 'forest' ? '#5c9652' : '#6f9a5c'; c.fillRect(0, 0, W, W);
    for (let i = 0; i < 2600; i++) { const x = G() * W, y = G() * W, r = 10 + G() * 46; c.fillStyle = ['rgba(92,138,78,.28)', 'rgba(132,170,98,.24)', 'rgba(74,120,72,.22)', 'rgba(150,180,104,.18)'][(G() * 4) | 0]; c.beginPath(); c.ellipse(x, y, r, r * (0.5 + G() * 0.5), G() * 3, 0, 7); c.fill(); }
    if (CENTER) { const g = c.createLinearGradient(0, X(19.5), 0, X(23)); g.addColorStop(0, 'rgba(120,110,84,0)'); g.addColorStop(1, 'rgba(120,110,84,.9)'); c.fillStyle = g; c.fillRect(0, X(19.5), W, X(34) - X(19.5)); }   // 냇가 흙
    const cols = ['#a39d91', '#948e81', '#aea89c', '#877f73', '#9b9488', '#b3aa98'];
    const stone = (x, z, w, h, rot) => { c.save(); c.translate(X(x), X(z)); c.rotate(rot); c.fillStyle = cols[(G() * cols.length) | 0]; rr(c, (-w / 2) * k, (-h / 2) * k, w * k, h * k, Math.min(w, h) * k * 0.32); c.fill(); c.strokeStyle = 'rgba(52,46,38,.55)'; c.lineWidth = 2; c.stroke(); c.restore(); };
    c.lineCap = c.lineJoin = 'round';
    paths.forEach((p) => {      // 길: 흙 바탕 + 박석
      c.strokeStyle = TH === 'forest' ? '#8a7450' : '#6d6a5e'; c.lineWidth = (p.w + 0.5) * k; c.beginPath(); p.pts.forEach((v, i) => (i ? c.lineTo(X(v.x), X(v.z)) : c.moveTo(X(v.x), X(v.z)))); c.stroke();
      if (TH === 'forest') { c.strokeStyle = '#a58c62'; c.lineWidth = (p.w - 0.5) * k; c.stroke(); for (let i = 2; i < p.pts.length; i += 3) { const b = p.pts[i]; stone(b.x + (G() - 0.5) * p.w * 0.7, b.z + (G() - 0.5) * p.w * 0.7, 0.28 + G() * 0.2, 0.24 + G() * 0.16, G() * 3); } return; }      // 숲길: 흙길에 자갈 조금
      for (let i = 1; i < p.pts.length; i++) { const a = p.pts[i - 1], b = p.pts[i], rot = Math.atan2(b.z - a.z, b.x - a.x), nx = -(b.z - a.z), nz = b.x - a.x, nl = Math.hypot(nx, nz) || 1, n = Math.round(p.w / 0.66); for (let j = 0; j < n; j++) { const o = ((j + 0.5) / n - 0.5) * p.w + (G() - 0.5) * 0.12; stone(b.x + (nx / nl) * o + (G() - 0.5) * 0.1, b.z + (nz / nl) * o + (G() - 0.5) * 0.1, 0.5 + G() * 0.14, 0.52 + G() * 0.14, rot + (G() - 0.5) * 0.3); } }
    });
    if (TR === 'river') { for (let z = -48; z < 48; z += 0.6) { const bx = -12 + 3 * Math.sin(z * 0.13); c.fillStyle = 'rgba(214,196,150,.8)'; c.fillRect(X(FLIP > 0 ? bx - 6 : -bx - 2.5), X(z), 8.5 * k, 0.7 * k); } }      // 냇가 모래톱
    if (CENTER) {
    c.fillStyle = '#6d6a5e'; c.beginPath(); c.arc(X(0), X(0), (plazaR + 0.25) * k, 0, 7); c.fill();      // 광장: 동심원 박석
    for (let r = plazaR - 0.4; r > 4.8; r -= 0.74) { const n = Math.round((2 * Math.PI * r) / 1.02), off = G() * 6; for (let i = 0; i < n; i++) { const a = off + (i / n) * Math.PI * 2; stone(Math.sin(a) * r, Math.cos(a) * r, 0.62 + G() * 0.1, 0.9 + G() * 0.08, -a + (G() - 0.5) * 0.08); } }
    c.fillStyle = '#5f8a52'; c.beginPath(); c.arc(X(0), X(0), 4.55 * k, 0, 7); c.fill(); c.fillStyle = 'rgba(132,170,98,.5)'; for (let i = 0; i < 60; i++) { const a = G() * 7, r = G() * 4.3; c.beginPath(); c.arc(X(Math.sin(a) * r), X(Math.cos(a) * r), 8 + G() * 10, 0, 7); c.fill(); }
    { const r = 4.55, n = 30; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; stone(Math.sin(a) * r, Math.cos(a) * r, 0.5, 0.9, -a); } }
    }
    for (let i = 0; i < 520; i++) { const a = G() * 7, r = 5 + G() * 34, x = Math.sin(a) * r, z = Math.cos(a) * r; if (CENTER && (r < plazaR + 0.6 || z > 20)) continue; c.fillStyle = ['#f6d65a', '#fff6d8', '#f2a6c2', '#f6d65a'][(G() * 4) | 0]; c.beginPath(); c.arc(X(x), X(z), 2.2 + G() * 1.8, 0, 7); c.fill(); }   // 들꽃
  });
  groundTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const groundM = toon(0xffffff, { map: groundTex });
  const ground = (() => {
    const n = 88, pos = [], uv = [], idx = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * GS, z = (j / n - 0.5) * GS; pos.push(x, gy(x, z), z); uv.push(i / n, 1 - j / n); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundM); scene.add(m); return m;
  })();
  // 먼 땅(성긴 그물, 무늬 없음): 가까운 땅 바깥을 산 밑까지 잇는다
  const farM = toon(0x5f8a52);
  { const n = 64, W2 = 320, pos = [], idx = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * W2, z = (j / n - 0.5) * W2; pos.push(x, gy(x, z) - 0.15, z); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * W2, z = ((j + 0.5) / n - 0.5) * W2; if (Math.abs(x) < GS / 2 - 5 && Math.abs(z) < GS / 2 - 5) continue; const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, farM)); }
  const waterM = new THREE.MeshBasicMaterial({ color: 0x2c4a86, transparent: true, opacity: 0.88 }); { const w = new THREE.Mesh(new THREE.PlaneGeometry(330, 330), waterM); w.rotation.x = -Math.PI / 2; w.position.set(0, WATER_Y, 0); scene.add(w); }

  /* ---------- 하늘 · 별 · 먼 산 ---------- */
  const skyU = { top: { value: C(0x1b2350) }, mid: { value: C(0x5a3f7d) }, hor: { value: C(0xe08a62) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; varying float h; void main(){ vec3 c = mix(mix(hor, mid, smoothstep(-0.02, 0.2, h)), top, smoothstep(0.14, 0.62, h)); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}' }));
  scene.add(sky);
  const starM = new THREE.PointsMaterial({ color: 0xfff3d0, size: 1.9, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false });
  { const p = []; for (let i = 0; i < 280; i++) { const a = R() * Math.PI * 2, e = 0.18 + R() * 1.3; p.push(Math.cos(a) * Math.cos(e) * 280, Math.sin(e) * 280, Math.sin(a) * Math.cos(e) * 280); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); sky.add(new THREE.Points(g, starM)); }
  [['mt1', 86, 15, 24, 30], ['mt2', 132, 13, 44, 46]].forEach(([key, rad, n, hh, rr0], ri) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + ri * 0.4 + R() * 0.2, hgt = hh * (0.7 + R() * 0.6), r0 = rr0 * (0.8 + R() * 0.5); B.cone(key, r0, hgt, 6, Math.cos(a) * rad, hgt / 2 - 3, Math.sin(a) * rad, R() * 3); } });

  /* ---------- 광장 한가운데: 돌 화톳불(불씨) + 큰 등불 + 깃대 ----------
     거점 마을에만 있다. 다른 구역에서는 통째로 땅속 깊이 내려 둔다(밝기 계산 코드가 이 물건들을 쓰므로 만들기는 한다) */
  const CG = new THREE.Group(); CG.position.y = CENTER ? 0 : -500; scene.add(CG); B.push(0, CENTER ? 0 : -500, 0, 0);
  const cDot = (x, z, r) => { if (CENTER) solidDot(x, z, r); };
  const LX = 3.1, LZ = -0.7;      // 큰 등불 자리
  for (let row = 0; row < 2; row++) for (let i = 0; i < 12; i++) { const a = ((i + row * 0.5) / 12) * Math.PI * 2; B.box(i % 2 ? 0x8d8679 : 0x9d9688, 0.92, 0.5, 0.55, Math.sin(a) * 1.65, 0.25 + row * 0.5, Math.cos(a) * 1.65, a); }
  B.cyl('fire', 1.45, 1.45, 0.3, 16, 0, 0.75, 0); [0.6, -0.5, 1.9].forEach((r, i) => B.cyl(WOOD_D, 0.14, 0.14, 1.7, 6, (i - 1) * 0.4, 1.0, 0, Math.PI / 2 - 0.25, r));
  const flames = [[0.5, 0.3, 1.5], [-0.5, -0.3, 1.25], [0.1, -0.6, 1.05], [-0.2, 0.6, 1.3]].map(([x, z, hgt], i) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.4, hgt, 7), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb347 : 0xf2793b })); f.position.set(x, 0.9 + hgt / 2, z); f.userData.h = hgt; CG.add(f); return f; });
  const texGlow = softTex('rgba(255,236,170,1)', 'rgba(242,169,59,.6)', 'rgba(242,169,59,0)');
  const fireGlow = glowSprite(texGlow); fireGlow.position.set(0, 1.6, 0); CG.add(fireGlow);
  const fireLight = new THREE.PointLight(0xff9a4a, 6, 26, 1.7); fireLight.position.set(0, 2.2, 0); CG.add(fireLight);
  const EMB = 40, embPos = new Float32Array(EMB * 3), embSeed = []; for (let i = 0; i < EMB; i++) embSeed.push([R() * 6.28, 0.4 + R() * 1.3, R(), 0.5 + R()]);
  const embG = new THREE.BufferGeometry(); embG.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  const embM = new THREE.PointsMaterial({ color: 0xffc56b, size: 0.34, map: texGlow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); CG.add(new THREE.Points(embG, embM));
  // 큰 등불: 돌 받침 + 나무 기둥 + 등집(네 면이 밝아진다) + 작은 기와지붕
  B.push(LX, 0, LZ, 0.5);
  B.box('stone', 1.5, 0.4, 1.5, 0, 0.2, 0); B.box('stone', 1.05, 0.35, 1.05, 0, 0.55, 0); B.cyl(WOOD, 0.24, 0.3, 3.1, 8, 0, 2.25, 0);
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => B.box(WOOD, 0.14, 0.6, 0.14, a * 0.36, 3.75, b * 0.36, 0, b * 0.5, -a * 0.5));
  B.box(WOOD_D, 1.7, 0.16, 1.7, 0, 4.05, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => B.box(WOOD_D, 0.14, 1.3, 0.14, a * 0.66, 4.78, b * 0.66)); B.box(WOOD_D, 1.56, 0.14, 1.56, 0, 5.46, 0);
  B.geo('roof', roofGeo(2.9, 2.9, 0.85, 0.3), 0, 5.52, 0); B.box(TILE_D, 2.7, 0.12, 2.6, 0, 5.46, 0); B.ball(TILE_D, 0.2, 0, 6.5, 0);
  B.pop();
  const orbM = new THREE.MeshBasicMaterial({ color: 0x5a4a30, map: texLat });
  { const o = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.24, 1.22), orbM); o.position.set(LX, 4.78, LZ); o.rotation.y = 0.5; CG.add(o); }
  const lampGlow = glowSprite(texGlow); lampGlow.position.set(LX, 4.8, LZ); CG.add(lampGlow);
  const lamp = new THREE.PointLight(0xffc56b, 0, 70, 1.6); lamp.position.set(LX, 5.2, LZ); CG.add(lamp);
  cDot(0, 0, 1.95); cDot(LX, LZ, 0.8);
  // 깃대와 깃발 — "이 마을을 지켜 낸 사람들"
  const FX = -2.9, FZ = -0.5; B.cyl(WOOD, 0.1, 0.14, 8.4, 8, FX, 4.2, FZ); B.box('stone', 0.8, 0.4, 0.8, FX, 0.2, FZ); B.box(WOOD_D, 1.5, 0.08, 0.08, FX + 0.6, 7.9, FZ); cDot(FX, FZ, 0.5);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.25, 10, 1), toon(0xffffff, { side: THREE.DoubleSide, map: canvasTex(128, 70, (c) => { c.fillStyle = '#2f3f73'; c.fillRect(0, 0, 128, 70); c.fillStyle = '#F2A93B'; c.fillRect(0, 0, 128, 6); c.fillRect(0, 64, 128, 6); c.beginPath(); c.moveTo(64, 12); c.quadraticCurveTo(84, 36, 74, 50); c.quadraticCurveTo(64, 60, 54, 50); c.quadraticCurveTo(44, 36, 64, 12); c.fill(); c.fillStyle = '#FFE9A8'; c.beginPath(); c.ellipse(64, 46, 6, 9, 0, 0, 7); c.fill(); }) })); flag.position.set(FX + 1.35, 7.2, FZ); CG.add(flag); const flag0 = flag.geometry.attributes.position.array.slice();
  // 네 석등 (우리 반 4원칙) — 불집이 밝아진다
  const PILS = [45, 135, 225, 315].map((d) => { const a = THREE.MathUtils.degToRad(d); return [Math.sin(a) * 6.7, Math.cos(a) * 6.7]; });
  PILS.forEach(([x, z], i) => {
    B.box('stone', 0.9, 0.3, 0.9, x, 0.15, z); B.cyl(0x9d9688, 0.2, 0.26, 1.5, 8, x, 1.05, z); B.box(0x8d8679, 0.8, 0.16, 0.8, x, 1.88, z); B.box('pil' + i, 0.56, 0.56, 0.56, x, 2.24, z);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => B.box(0x7c766b, 0.1, 0.56, 0.1, x + a * 0.29, 2.24, z + b * 0.29)); B.box(TILE, 1.05, 0.14, 1.05, x, 2.6, z); B.cone(TILE_D, 0.62, 0.5, 4, x, 2.9, z, Math.PI / 4);
    const t = textSprite(String(i + 1), { size: 40, h: 0.46, bg: 'rgba(20,28,52,.7)' }); t.position.set(x, 3.75, z); CG.add(t); cDot(x, z, 0.6);
  });
  { const pk = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 7.6, 10), new THREE.MeshBasicMaterial({ visible: false })); pk.position.set(1.3, 3.6, -0.3); pk.userData.key = 'lantern'; CG.add(pk); picks.push(pk); }
  B.pop();
  if (!CENTER) picks.length = 0;

  /* ---------- 건물 · 담 · 장독 · 나무 ---------- */
  const labels = []; let bell = null, gateG = null, gateDoorM = null, gateGlow = null, wn = 0, millWheel = null, lamp2 = null, glow2 = null;
  let LC = CENTER ? { x: 1.2, z: -0.3, lim: 6.2 } : null;      // 등불 자리(말 걸 수 있는 곳). 숲 마을은 어미나무가 정한다
  const addPick0 = (key, x, y, z, r, hh) => { const pk = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hh, 8), new THREE.MeshBasicMaterial({ visible: false })); pk.position.set(x, y + hh / 2, z); pk.userData.key = key; scene.add(pk); picks.push(pk); };
  Object.values(PL).forEach((pl) => {
    const p = pl.p, pad = padOf(p.type);
    if (p.type === 'gate') {              // 모두의 문은 나타났다 사라져야 해서 따로 그린다
      gateG = new THREE.Group(); gateG.position.set(p.x, gy(p.x, p.z), p.z); gateG.rotation.y = pl.ry; gateG.visible = false; scene.add(gateG);
      const GB = makeBatch(matOf); building(GB, 'gate', 0, 0); GB.build(gateG);
      gateDoorM = new THREE.MeshBasicMaterial({ color: 0x3a3f4d }); const door = new THREE.Mesh(new THREE.BoxGeometry(3.1, 5, 0.3), gateDoorM); door.position.set(0, 2.6, 0); gateG.add(door);
      gateGlow = glowSprite(texGlow); gateGlow.scale.set(0.1, 0.1, 1); gateGlow.position.set(0, 2.8, 0.7); gateG.add(gateGlow);
      const pk = new THREE.Mesh(new THREE.BoxGeometry(5.8, 6.4, 1.8), new THREE.MeshBasicMaterial({ visible: false })); pk.position.y = 3.2; pk.userData.key = 'gate'; gateG.add(pk); picks.push(pk);
      solids.push({ x: p.x, z: p.z, hw: 3.2, hd: 1.1, c: pl.c, s: pl.s, gate: true }); return;
    }
    if (FOREST[p.type]) {
      B.push(p.x, pl.y, p.z, pl.ry); const top = forestBuilding(B, p.type, wn); wn += 2; B.pop(); const [fw, fd] = FOREST[p.type];
      if (p.type === 'treehouse' || p.type === 'bigtree') solidDot(p.x, p.z, p.type === 'bigtree' ? 3.6 : 1.7); else solidRect(p.x, p.z, fw / 2 + 0.4, fd / 2 + 0.4, pl.ry);
      if (p.type === 'mill') { const wheel = millWheel = new THREE.Group(); const [wx, wz] = fromPlace(pl, 3.6, 0); wheel.position.set(wx, pl.y + 1.5, wz); wheel.rotation.y = pl.ry; const WB = makeBatch(matOf); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; WB.box(LOG, 0.16, 3.6, 0.5, 0, 0, 0, 0, a); WB.box(LOG_D, 0.9, 0.12, 0.8, 0, Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0, a); } WB.cyl(LOG_D, 0.3, 0.3, 1.2, 8, 0, 0, 0, 0, Math.PI / 2); WB.build(wheel); wheel.children.forEach((c) => { c.matrixAutoUpdate = false; }); scene.add(wheel); }
      if (p.type === 'bigtree') {      // 숲의 등불: 어미나무 가지에 걸린 큰 종이 등 — 밝기는 광장 등불과 같은 값을 쓴다
        const [lx, lz] = fromPlace(pl, 0, 5.4), ly = pl.y + 5.2; LC = { x: lx, z: lz, lim: 5.4 };
        const lg = new THREE.Group(); lg.position.set(lx, ly, lz); scene.add(lg); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.7, 1.7, 10), orbM); lg.add(body);
        [0.95, -0.95].forEach((y) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 10), toon(LOG_D)); c.position.y = y; lg.add(c); }); const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5), toon(LOG_D)); rope.position.y = 2.1; lg.add(rope);
        lamp2 = new THREE.PointLight(0xffc56b, 0, 60, 1.6); lamp2.position.set(lx, ly, lz); scene.add(lamp2); glow2 = glowSprite(texGlow); glow2.position.set(lx, ly, lz); scene.add(glow2);
        addPick0('lantern', lx, pl.y, lz, 2.6, 8);
      }
      if (p.label) { const lb = textSprite(p.label, { h: 0.66, bg: 'rgba(251,247,238,.94)', fg: '#22262E' }); lb.position.set(p.x, pl.y + top + 0.9, p.z); scene.add(lb); labels.push(lb); }
      return;
    }
    B.push(p.x, pl.y, p.z, pl.ry); const top = building(B, p.type, wn, pl.lift); wn += 2; B.pop();
    { const tw = p.type === 'tower', sx = p.type === 'shop' ? -1.6 : p.type === 'workshop' ? -1.5 : 0, hw = pad[0] / 2, hd = pad[1] / 2, [bw, bd] = SIZE[p.type] || SIZE.hut;
      terr.push({ x: p.x, z: p.z, c: pl.c, s: pl.s, hw, hd, top: pl.y + (tw ? 0.5 : 0), sx, sw: tw ? 1.2 : 1.3 });
      if (tw) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const [x, z] = fromPlace(pl, a * 1.7, b * 1.7); solidDot(x, z, 0.3); });      // 종각은 기둥 사이로 들어가 종 밑에 설 수 있다
      else {
        const [bx, bz] = fromPlace(pl, 0, -0.3); solidRect(bx, bz, bw / 2 + 0.35, bd / 2 + 0.35, pl.ry);                                              // 집 몸채
        [-1, 1].forEach((sd) => { const x0 = sx + sd * 1.7, x1 = sd * (hw - 0.3), len = Math.abs(x1 - x0); if (len < 1) return; const [wx, wz] = fromPlace(pl, (x0 + x1) / 2, hd - 0.3); solidRect(wx, wz, len / 2, 0.1, pl.ry); });   // 축대 앞 낮은 담
      } }
    if (p.type === 'tower') { bell = new THREE.Group(); bell.position.set(p.x, pl.y + 4.3, p.z); bell.rotation.y = pl.ry; const bm = toon(0xb98a3a), b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 1.7, 14), bm); b1.position.y = -1.15; bell.add(b1); const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.99, 0.99, 0.14, 14), toon(0x8a6424)); b2.position.y = -2; bell.add(b2); scene.add(bell); }
    if (p.label) { const lb = textSprite(p.label, { h: 0.66, bg: 'rgba(251,247,238,.94)', fg: '#22262E' }); lb.position.set(p.x, pl.y + top + 0.9, p.z); scene.add(lb); labels.push(lb); }
  });
  (L.walls || []).forEach(([x1, z1, x2, z2]) => {      // 기와 얹은 돌담
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, len = Math.hypot(x2 - x1, z2 - z1), ry = Math.atan2(-(z2 - z1), x2 - x1), y = Math.max(gy(x1, z1), gy(x2, z2), gy(cx, cz));
    B.push(cx, y, cz, ry); B.box('stone', len, 2.6, 0.6, 0, -0.2, 0); B.box(TILE, len + 0.2, 0.18, 1, 0, 1.16, 0); B.box(TILE_D, len + 0.1, 0.16, 0.46, 0, 1.3, 0); B.pop(); solidRect(cx, cz, len / 2, 0.45, ry);
  });
  (L.jars || []).forEach(([x, z, k]) => { B.push(x, gy(x, z), z, 0); jar(B, 0, 0, k || 1); B.pop(); solidDot(x, z, 0.5 * (k || 1)); });
  (L.blossoms || []).forEach(([x, z], i) => { treeNear(B, x, gy(x, z), z, i); solidDot(x, z, 0.6); });
  (L.oaks || []).forEach(([x, z], i) => { oak(B, x, gy(x, z), z, i + 2); solidDot(x, z, 0.9); });
  (L.rocks || []).forEach(([x, z, k]) => { B.ball(0x8d8679, k || 0.7, x, gy(x, z) + 0.1, z, 1.3, 0.7, 1); solidDot(x, z, (k || 0.7) * 1.1); });
  const lampAt = (x, z, ry, n) => { B.push(x, gy(x, z), z, ry); B.cyl(WOOD, 0.08, 0.1, 2.5, 6, 0, 1.25, 0); B.box(WOOD, 0.9, 0.08, 0.08, 0.36, 2.4, 0); B.cyl(WOOD_D, 0.015, 0.015, 0.3, 4, 0.7, 2.25, 0); B.box('lamp' + (n % 3), 0.34, 0.44, 0.34, 0.7, 1.9, 0); B.box(TILE_D, 0.44, 0.07, 0.44, 0.7, 2.15, 0); B.box(WOOD_D, 0.38, 0.05, 0.38, 0.7, 1.66, 0); B.pop(); solidDot(x, z, 0.3); };
  (L.lamps || []).forEach(([x, z, r], i) => lampAt(x, z, THREE.MathUtils.degToRad(r || 0), i));
  if (L.sign) { const s = L.sign, ry = THREE.MathUtils.degToRad(s.r || 0); B.push(s.x, gy(s.x, s.z), s.z, ry); B.box(WOOD_D, 0.16, 1.9, 0.16, -1, 0.95, 0); B.box(WOOD_D, 0.16, 1.9, 0.16, 1, 0.95, 0); B.box(WOOD, 2.5, 0.95, 0.12, 0, 1.4, 0); B.pop(); const tx = canvasTex(512, 196, (c) => { c.fillStyle = '#fff3d8'; c.font = '700 96px Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s.text || stage.name, 256, 104, 480); }); const t = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.88), new THREE.MeshBasicMaterial({ map: tx, transparent: true })); t.position.set(s.x + Math.sin(ry) * 0.08, gy(s.x, s.z) + 1.4, s.z + Math.cos(ry) * 0.08); t.rotation.y = ry; scene.add(t); solidDot(s.x, s.z, 1); }
  // 나무다리 (마을 들머리)
  if (CENTER) { const n = 12, len = BR.z1 - BR.z0; for (let i = 0; i < n; i++) { const z = BR.z0 + ((i + 0.5) / n) * len, sl = Math.atan2(deckY(z + 0.3) - deckY(z - 0.3), 0.6); B.box(i % 2 ? 0x7a5236 : 0x8a5f40, 2.8, 0.16, len / n + 0.12, BR.x, deckY(z) - 0.1, z, 0, -sl); if (i % 2 === 0) [-1, 1].forEach((s) => { B.box(0x9a3b2e, 0.14, 1, 0.14, BR.x + s * 1.35, deckY(z) + 0.4, z); }); [-1, 1].forEach((s) => B.box(0x9a3b2e, 0.1, 0.1, len / n + 0.14, BR.x + s * 1.35, deckY(z) + 0.85, z, 0, -sl)); } [BR.z0 + 2.5, BR.z1 - 2.5].forEach((z) => [-1, 1].forEach((s) => B.cyl(WOOD_D, 0.16, 0.16, 2.6, 6, BR.x + s * 1.2, -0.9, z))); }
  // 솔숲: 걸어 다니는 곳 바깥을 두른다
  /** 걸을 수 있는 둘레 안으로 끌어온다 (구역마다 다르다) */
  const BD = L.bound || { rx: 24, rz: 24, cx: 0, cz: 0 };
  function bound(x, z) {
    if (TR === 'pass') { z = Math.max(-33, Math.min(21, z)); const cx = FLIP * 7 * Math.sin(z * 0.11); return [Math.max(cx - 6.3, Math.min(cx + 6.3, x)), z]; }
    const e = ((x - BD.cx) / BD.rx) ** 2 + ((z - BD.cz) / BD.rz) ** 2; if (e > 1) { const k = 1 / Math.sqrt(e); x = BD.cx + (x - BD.cx) * k; z = BD.cz + (z - BD.cz) * k; } return [x, z];
  }
  if (!CENTER) {      // 숲: 걷는 곳 바깥을 두른다(물속은 빼고). 고갯길은 길 따라 벚나무
    for (let i = 0; i < 230; i++) { const x = (R() - 0.5) * 92, z = (R() - 0.5) * 92, [bx, bz] = bound(x, z), d = Math.hypot(bx - x, bz - z); if (d < (TH === 'forest' ? 3.6 : 1.5) || gy(x, z) < WATER_Y + 0.4 || Math.hypot(x - (L.start || [0, 0])[0], z - (L.start || [0, 0])[1]) < 11) continue; if (TR === 'pass' && d < 7 && i % 2) treeNear(B, x, gy(x, z) - 0.1, z, i); else treeFar(B, x, gy(x, z) - 0.1, z, i); }
  }
  const inWalk = (x, z) => (x / 30.5) ** 2 + ((z + 4.5) / 27.5) ** 2 < 1;
  for (let i = 0; i < (CENTER ? 150 : 0); i++) { const a = R() * Math.PI * 2, r = 30 + R() * 16, x = Math.cos(a) * r * 1.02, z = Math.sin(a) * r * 0.92 - 3; if (inWalk(x * 0.94, z * 0.94) || (z > 19 && z < 34) || Math.abs(x) > 46 || Math.abs(z) > 46) continue; pine(B, x, gy(x, z) - 0.1, z, i); }
  for (let i = 0; i < 70; i++) { const a = R() * Math.PI * 2, r = 48 + R() * 28, x = Math.cos(a) * r, z = Math.sin(a) * r; if (CENTER && z > 18 && z < 35) continue; if (gy(x, z) < WATER_Y + 0.4) continue; treeFar(B, x, gy(x, z) - 0.2, z, i + 1); }
  for (let i = 0; i < (CENTER ? 26 : 0); i++) { const x = -44 + i * 3.5 + R() * 2, z = 35 + R() * 8; if (Math.abs(x - BR.x) > 3) pine(B, x, gy(x, z) - 0.1, z, i + 3); }
  /* ---------- 구역 소품 · 나가는 길 · 찾을 것 · 석등 터 ---------- */
  const shafts = []; let shaftT = null; const shaftTex = () => shaftT || (shaftT = canvasTex(32, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,244,190,0)'); g.addColorStop(0.25, 'rgba(255,244,190,.5)'); g.addColorStop(1, 'rgba(255,244,190,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 128); const h2 = c.createLinearGradient(0, 0, 32, 0); h2.addColorStop(0, 'rgba(0,0,0,1)'); h2.addColorStop(0.5, 'rgba(0,0,0,0)'); h2.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = h2; c.fillRect(0, 0, 32, 128); }));      // 나무 사이로 드는 빛줄기
  const things = {};      // 말 걸 수 있는 것들(사람 빼고): {x, z, lim(닿는 거리), on()(지금 있는가)}
  const addPick = (key, x, y, z, r, hh) => { const pk = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hh, 8), new THREE.MeshBasicMaterial({ visible: false })); pk.position.set(x, y + hh / 2, z); pk.userData.key = key; scene.add(pk); picks.push(pk); return pk; };
  const whenG = {};      // 상태(예: bridge)가 켜져야 보이는 널판 묶음
  decks.forEach((d) => {
    if (d.when) {          // 끊어진 다리: 양 끝 기둥과 첫 널판은 늘 있고, 가운데는 다리가 놓이면 나타난다
      const w = d.x1 - d.x0, zc = (d.z0 + d.z1) / 2, dd = d.z1 - d.z0, G = new THREE.Group(), GB = makeBatch(matOf), n = Math.round(w / 0.8); G.visible = false; scene.add(G); (whenG[d.when] = whenG[d.when] || []).push(G);
      for (let i = 0; i < n; i++) { const x = d.x0 + ((i + 0.5) / n) * w, arch = Math.sin(((i + 0.5) / n) * Math.PI) * 0.35, edge = i < 2 || i >= n - 2; (edge ? B : GB).box(i % 2 ? 0x8a5f40 : 0x9a6c4a, w / n + 0.04, 0.16, dd, x, d.y - 0.08 + (edge ? 0 : arch), zc); }
      [d.x0 + 0.2, d.x1 - 0.2].forEach((x) => [d.z0, d.z1].forEach((z) => { B.cyl(LOG_D, 0.16, 0.18, 1.7, 7, x, d.y + 0.5, z); B.ball(0xf2a93b, 0.16, x, d.y + 1.45, z); }));
      [d.z0, d.z1].forEach((z) => { for (let i = 2; i < n - 2; i += 2) GB.box(LOG_D, 0.1, 0.9, 0.1, d.x0 + ((i + 0.5) / n) * w, d.y + 0.5 + Math.sin(((i + 0.5) / n) * Math.PI) * 0.35, z); GB.box(LOG_D, w - 3, 0.08, 0.08, (d.x0 + d.x1) / 2, d.y + 1.2, z); });
      GB.build(G); return;
    }
    const w = d.x1 - d.x0, dd = d.z1 - d.z0, n = Math.max(2, Math.round(w / 0.9)); for (let i = 0; i < n; i++) B.box(i % 2 ? 0x7a5236 : 0x8a5f40, w / n + 0.04, 0.16, dd, d.x0 + ((i + 0.5) / n) * w, d.y - 0.08, (d.z0 + d.z1) / 2); for (let i = 0; i <= n; i += 3) [d.z0 + 0.15, d.z1 - 0.15].forEach((z) => B.cyl(WOOD_D, 0.14, 0.14, 2.6, 6, d.x0 + (i / n) * w, d.y - 1.1, z));
  });
  (L.props || []).forEach(([type, x, z, r, k]) => {
    const y = Math.max(gy(x, z), type === 'boat' ? WATER_Y : -9), ry = THREE.MathUtils.degToRad(r || 0); k = k || 1; B.push(x, y, z, ry);
    if (type === 'boat') { B.box(0x7a5236, 1.5, 0.5, 4.2, 0, 0.15, 0); B.box(0x5e4230, 1.7, 0.14, 4.4, 0, 0.44, 0); B.box(0x8a5f40, 1.2, 0.1, 0.4, 0, 0.5, -0.8); B.cyl(WOOD_D, 0.05, 0.05, 3.4, 5, 0.9, 0.7, 0.3, 1.2); }
    else if (type === 'reeds') { for (let i = 0; i < 9; i++) { const a = i * 2.4, rr0 = 0.25 + (i % 3) * 0.3; B.cone(i % 2 ? 0x8aa85a : 0x6f9148, 0.09, 1.3 + (i % 4) * 0.25, 4, Math.cos(a) * rr0, 0.7, Math.sin(a) * rr0); if (i % 3 === 0) B.cyl(0x6b4a2e, 0.07, 0.07, 0.34, 5, Math.cos(a) * rr0, 1.5, Math.sin(a) * rr0); } }
    else if (type === 'steps') { for (let i = 0; i < 6; i++) B.box(i % 2 ? 0x9d9684 : 0xaaa391, 3.4 * k, 0.3, 0.7, 0, 0.1 + i * 0.26, -i * 0.62); }
    else if (type === 'altar') { B.box('stone', 3.2, 0.5, 3.2, 0, 0.25, 0); B.box('stone', 2.2, 0.5, 2.2, 0, 0.75, 0); B.box(0x8d8679, 1.2, 0.9, 1.2, 0, 1.45, 0); B.box(TILE, 1.7, 0.16, 1.7, 0, 1.98, 0); }
    else if (type === 'crate') { B.box(0x8a6a4a, 0.9 * k, 0.8 * k, 0.9 * k, 0, 0.4 * k, 0); B.box(WOOD_D, 0.96 * k, 0.1, 0.96 * k, 0, 0.8 * k, 0); }
    else if (type === 'stump') { B.cyl(0x6a4a34, 0.5 * k, 0.6 * k, 0.6, 9, 0, 0.3, 0); B.cyl(0xc9a878, 0.46 * k, 0.46 * k, 0.04, 9, 0, 0.61, 0); }
    else if (type === 'mushroom') { [[0, 0, 1], [0.5, 0.3, 0.7], [-0.4, 0.4, 0.55]].forEach(([a, b, m], i) => { B.cyl(0xf3ead6, 0.1 * m * k, 0.13 * m * k, 0.5 * m * k, 6, a * k, 0.25 * m * k, b * k); B.ball([0xd9564a, 0xe8a23b, 0xd9564a][i], 0.34 * m * k, a * k, 0.52 * m * k, b * k, 1, 0.6, 1); }); }
    else if (type === 'log') { B.cyl(0x6b4a34, 0.42 * k, 0.48 * k, 3.4 * k, 8, 0, 0.42 * k, 0, 0, Math.PI / 2); B.cyl(0xc9a878, 0.4 * k, 0.4 * k, 0.04, 8, 1.72 * k, 0.42 * k, 0, 0, Math.PI / 2); B.ball(0x63b064, 0.3 * k, -0.6 * k, 0.8 * k, 0.1, 1.6, 0.4, 1); }
    else if (type === 'shaft') { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: shaftTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, rotation: 0.22 })); sp.position.set(x, y + 9 * k, z); sp.scale.set(5 * k, 20 * k, 1); scene.add(sp); shafts.push(sp); }
    else if (type === 'ruinwall') { B.box('stone', 3.6 * k, 1.5, 0.6, 0, 0.6, 0); B.box('stone', 1.4, 0.8, 0.6, -1.1 * k, 1.7, 0); B.box(0x8d8679, 0.9, 0.4, 0.7, 1.6 * k, 0.2, 0.9, 0.5); }
    B.pop(); if (type !== 'reeds' && type !== 'steps' && type !== 'shaft' && type !== 'mushroom') solidDot(x, z, type === 'boat' ? 1.3 : type === 'altar' ? 2.1 : type === 'ruinwall' ? 1.6 * k : 0.6 * k);
  });
  // 나가는 길: 길 양쪽 돌탑 + 나무 길잡이 팻말 + 이름표. 아직 안 열린 길은 안개가 막고 있다
  const exitsV = {};
  (L.exits || []).forEach((e) => {
    const y = walkY(e.x, e.z), ry = THREE.MathUtils.degToRad(e.r || 0); B.push(e.x, y, e.z, ry);
    [-1.9, 1.9].forEach((x, j) => { [[0.62, 0.3], [0.5, 0.78], [0.4, 1.2], [0.3, 1.56], [0.2, 1.84]].forEach(([r, yy], i) => B.ball([0x9d9688, 0x8d8679, 0xaaa391][(i + j) % 3], r, x, yy, 0, 1, 0.72, 1)); });      // 돌탑 둘
    B.cyl(WOOD, 0.09, 0.11, 2.6, 6, 2.9, 1.3, 0.3); B.box(WOOD, 1.5, 0.42, 0.1, 2.9, 2.2, 0.3, 0.5); B.box('lamp1', 0.3, 0.38, 0.3, 2.9, 2.85, 0.3); B.box(TILE_D, 0.4, 0.07, 0.4, 2.9, 3.08, 0.3); B.pop();
    const mk = (t, bg, fg) => { const sp = textSprite(t, { h: 0.62, bg, fg }); sp.position.set(e.x, y + 3.6, e.z); scene.add(sp); return sp; };
    const open = mk('➜ ' + e.label, 'rgba(242,169,59,.96)', '#2A1C05'), shut = mk('🔒 ' + e.label, 'rgba(20,28,52,.82)', '#D5D0E6');
    const fog = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex('rgba(226,220,246,.95)', 'rgba(200,196,232,.6)', 'rgba(200,196,232,0)'), transparent: true, depthWrite: false, fog: false })); fog.position.set(e.x, y + 1.9, e.z); fog.scale.set(7, 5, 1); scene.add(fog);
    const glow = glowSprite(softTex('rgba(255,236,170,.9)', 'rgba(242,169,59,.45)', 'rgba(242,169,59,0)')); glow.position.set(e.x, y + 0.6, e.z); glow.scale.set(2.6, 1.6, 1); scene.add(glow);
    exitsV[e.to] = { open, shut, fog, glow }; things['to:' + e.to] = { x: e.x, z: e.z, lim: 3.4, on: () => true }; addPick('to:' + e.to, e.x, y, e.z, 2, 4);
  });
  // 찾을 것: 반짝이는 두루마리 — 찾으면 사라진다
  const findsV = {};
  (L.finds || []).forEach((f, i) => {
    const y = walkY(f.x, f.z), g = new THREE.Group(); g.position.set(f.x, y + 0.5, f.z);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 10), toon(0xf5ebd3)); roll.rotation.z = Math.PI / 2; g.add(roll); const band = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10), toon(0xb5564a)); band.rotation.z = Math.PI / 2; g.add(band);
    const gl = glowSprite(softTex('rgba(255,250,210,1)', 'rgba(255,220,120,.5)', 'rgba(255,220,120,0)')); gl.scale.set(1.9, 1.9, 1); g.add(gl); scene.add(g);
    findsV[f.id] = { g, y: y + 0.5, ph: i * 1.7 }; things['find:' + f.id] = { x: f.x, z: f.z, lim: 2.4, on: () => g.visible }; addPick('find:' + f.id, f.x, y, f.z, 0.9, 1.6);
  });
  // 석등 터: 쓰러져 가는 석등 — 불집이 밝아진다(setState 의 pillars 를 같이 쓴다)
  (L.spots || []).forEach((sp, i) => {
    const y = gy(sp.x, sp.z); B.push(sp.x, y, sp.z, 0.3 * i);
    B.box('stone', 1, 0.3, 1, 0, 0.15, 0); B.cyl(0x9d9688, 0.22, 0.28, 1.5, 8, 0, 1.05, 0, 0, 0.06 * (i % 2 ? 1 : -1)); B.box(0x8d8679, 0.86, 0.16, 0.86, 0, 1.88, 0); B.box('pil' + (i % 4), 0.6, 0.6, 0.6, 0, 2.26, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => B.box(0x7c766b, 0.1, 0.6, 0.1, a * 0.31, 2.26, b * 0.31)); B.box(TILE, 1.1, 0.14, 1.1, 0, 2.64, 0, 0, 0, 0.12); B.box(0x8d8679, 0.5, 0.3, 0.4, 0.9, 0.15, 0.6, 0.7); B.pop();
    const t = textSprite(sp.label || String(i + 1), { size: 40, h: 0.46, bg: 'rgba(20,28,52,.7)' }); t.position.set(sp.x, y + 3.5, sp.z); scene.add(t); solidDot(sp.x, sp.z, 0.7);
    things['spot:' + sp.id] = { x: sp.x, z: sp.z, lim: 2.8, on: () => true }; addPick('spot:' + sp.id, sp.x, y, sp.z, 1, 3);
  });
  B.build(scene);

  /* ---------- 잊음안개: 등불이 밝아질수록 걷힌다 ---------- */
  const texMist = softTex('rgba(214,208,236,.55)', 'rgba(190,186,224,.26)', 'rgba(190,186,224,0)');
  const mists = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + R(), r = 13 + R() * 22, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texMist, transparent: true, depthWrite: false, fog: false })); const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.85 - 2; s.position.set(x, gy(x, z) + 1.4 + R() * 1.4, z); const k = 13 + R() * 10; s.scale.set(k, k * 0.42, 1); s.userData = { x, sp: 0.2 + R() * 0.35, ph: R() * 6 }; scene.add(s); mists.push(s); }

  /* ---------- 마을 사람 ---------- */
  Object.keys(stage.npcs || {}).forEach((k) => {
    const n = stage.npcs[k]; let x, z, y, ry, sx, sz; if ((n.area || 'town') !== AREA) return;
    if (n.on && PL[n.on]) { const pl = PL[n.on]; [x, z] = fromPlace(pl, n.l[0], n.l[1]); y = n.up != null ? pl.y + n.up : gy(x, z); ry = pl.ry + THREE.MathUtils.degToRad(n.turn || 0); [sx, sz] = n.stand ? fromPlace(pl, n.stand[0], n.stand[1]) : fromPlace(pl, n.l[0], n.l[1] + 2); }
    else if (n.pos) { x = n.pos[0]; z = n.pos[1]; y = walkY(x, z); const d = Math.hypot(x, z) || 1; if (n.stand) { sx = n.stand[0]; sz = n.stand[1]; } else { sx = x - (x / d) * 2; sz = z - (z / d) * 2; } ry = Math.atan2(sx - x, sz - z); }
    else return;
    const c = makeChar(n.ch || 1, 12); c.bib.visible = false; c.root.scale.setScalar(1.25); c.root.position.set(x, y, z); c.root.rotation.y = ry; scene.add(c.root);
    const tag = textSprite(n.name, { h: 0.52 }); tag.position.set(x, y + 2.8, z); scene.add(tag);
    const mark = markSprite(); mark.position.set(x, y + 3.7, z); mark.visible = false; scene.add(mark);
    const pk = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.2, 8), new THREE.MeshBasicMaterial({ visible: false })); pk.position.set(x, y + 1.6, z); pk.userData.key = k; scene.add(pk); picks.push(pk);
    solidDot(x, z, 0.75);
    npcs[k] = { c, mark, tag, x, z, y, sx, sz, far: !!(n.pos && n.stand) };
  });
  const sleepZ = textSprite('z Z', { h: 0.5, bg: 'rgba(0,0,0,0)', fg: '#cfd8ff' });      // 촌장 할머니는 처음에 잠들어 있다
  if (npcs[ELDER]) { sleepZ.position.set(npcs[ELDER].x + 0.6, npcs[ELDER].y + 3.1, npcs[ELDER].z); scene.add(sleepZ); }

  // 아롱 (불씨 정령) — 길잡이 어깨 위를 따라다닌다
  const aron = new THREE.Group(); aron.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe08a })));
  const aFl = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 8), new THREE.MeshBasicMaterial({ color: 0xf2a93b })); aFl.position.y = 0.26; aron.add(aFl); const aG = glowSprite(texGlow); aG.scale.set(1.5, 1.5, 1); aron.add(aG);
  aron.add(new THREE.PointLight(0xffc56b, 1.4, 9, 1.8)); scene.add(aron);

  // 길잡이(나)
  let me = null;
  const ST = L.start || (CENTER ? [BR.x, BR.z0 - 1.2] : [0, 0]);
  const P = { x: ST[0], z: ST[1], y: 0, yaw: L.face == null ? Math.PI : THREE.MathUtils.degToRad(L.face), way: [], goal: null, moving: false, stuck: 0 };
  P.y = walkY(P.x, P.z);
  function setPlayer(ch) {
    if (opt.tv) return;
    if (me) scene.remove(me.root);
    me = makeChar(Math.max(1, Number(ch) || 1), 12); me.bib.visible = false; me.root.scale.setScalar(1.15); scene.add(me.root);
  }
  setPlayer(opt.ch || 1);

  /* ---------- 상태 ---------- */
  const st = { p: 0, tp: 0, marks: {}, gate: false, gateOpen: false, lit: false, pillars: [0, 0, 0, 0], exits: {}, found: {} };
  function setGauge(p) { st.tp = Math.max(0, Math.min(1, p || 0)); }
  function setState(s) {
    Object.assign(st, s || {});
    Object.keys(npcs).forEach((k) => { npcs[k].mark.visible = !!(st.marks || {})[k]; });
    if (gateG) gateG.visible = !!st.gate;
    Object.keys(exitsV).forEach((k) => { const e = exitsV[k], on = !!(st.exits || {})[k]; e.open.visible = e.glow.visible = on; e.shut.visible = e.fog.visible = !on; });
    Object.keys(findsV).forEach((k) => { findsV[k].g.visible = !(st.found || {})[k]; });
    if (Object.keys(whenG).some((k) => dyn[k] !== !!st[k]) || !!st.gate !== gateWas) { gridOk = null; gateWas = !!st.gate; }      // 다리·문이 생기면 길을 다시 센다
    Object.keys(whenG).forEach((k) => { dyn[k] = !!st[k]; whenG[k].forEach((g) => { g.visible = !!st[k]; }); });
    if (npcs[ELDER]) { const c = npcs[ELDER].c; c.eyes.visible = !!st.lit; c.sleep.visible = !st.lit; sleepZ.visible = !st.lit; }
  }
  setState({});
  const SKY = TH === 'forest' ? { top: [C(0x12283e), C(0x4a9bd0)], mid: [C(0x24545a), C(0xa6dcc6)], hor: [C(0x6f9a5a), C(0xfff0b8)] } : { top: [C(0x151c44), C(0x3c4f9a)], mid: [C(0x4b3876), C(0xb98bb8)], hor: [C(0xc9704f), C(0xffc98f)] }, tmp = C(0), tmp2 = C(0);
  const GND_N = C(0x7486c4), WHITE = C(0xffffff), WAT = [C(0x2c4a86), C(0x58b4c4)], MT = TH === 'forest' ? [C(0x1c423f), C(0x5a9a80)] : [C(0x2b2a5c), C(0x5d6f9e)];
  function applyLook(dt) {
    st.p += (st.tp - st.p) * Math.min(1, dt * 1.5);
    const p = st.lit ? 1 : st.p;
    ['top', 'mid', 'hor'].forEach((k) => skyU[k].value.copy(SKY[k][0]).lerp(SKY[k][1], p));
    tmp.copy(skyU.hor.value).lerp(skyU.mid.value, 0.55); scene.fog.color.copy(tmp); scene.fog.near = (opt.tv ? 44 : 26) + p * 34; scene.fog.far = (opt.tv ? 120 : 84) + p * 90;
    matOf('mt1').color.copy(MT[0]).lerp(MT[1], p).lerp(tmp, 0.3); matOf('mt2').color.copy(MT[0]).lerp(MT[1], p).lerp(tmp, 0.62);
    starM.opacity = 1 - p * 0.85;
    hemi.intensity = 1.25 + p * 0.6; hemi.color.setRGB(0.56 + p * 0.44, 0.65 + p * 0.3, 0.85 + p * 0.1); sun.intensity = 0.6 + p * 1.1;
    groundM.color.copy(GND_N).lerp(WHITE, p * 0.9); farM.color.copy(tmp2.set(0x5f8a52)).multiply(groundM.color); waterM.color.copy(WAT[0]).lerp(WAT[1], p);
    orbM.color.setRGB(0.5 + p * 0.5, 0.42 + p * 0.5, 0.28 + p * 0.3, THREE.SRGBColorSpace);
    lamp.intensity = 5 + p * 38; if (lamp2) { lamp2.intensity = 8 + p * 46; const g2 = 3.4 + p * 8; glow2.scale.set(g2, g2, 1); glow2.material.opacity = 0.4 + p * 0.5; }
    shafts.forEach((sp, i) => { sp.material.opacity = 0.1 + p * 0.3 + Math.sin(t * 0.6 + i) * 0.04; }); const gs = 3.2 + p * 9; lampGlow.scale.set(gs, gs, 1); lampGlow.material.opacity = 0.35 + p * 0.5;
    fireLight.intensity = 9 + p * 26 + Math.sin(t * 9) * 1.5; const fs = 3 + p * 3; fireGlow.scale.set(fs, fs, 1); fireGlow.material.opacity = 0.5 + p * 0.3;
    const step = Math.floor(p * 4 + 0.001);
    for (let i = 0; i < 4; i++) if (mats['win' + i]) mats['win' + i].color.setHex(step > i ? PAPER_ON : PAPER_OFF);
    for (let i = 0; i < 3; i++) if (mats['lamp' + i]) mats['lamp' + i].color.setHex(step > i ? 0xffd98a : LAMP_OFF);
    flames.forEach((f, i) => { const k = 0.4 + p * 0.8 + Math.sin(t * (7 + i) + i * 2) * 0.09; f.scale.set(0.7 + p * 0.5, k, 0.7 + p * 0.5); f.position.y = 0.9 + (f.userData.h * k) / 2; });
    for (let i = 0; i < 4; i++) { const v = st.lit ? 1 : Math.max(0, Math.min(1, st.pillars[i] || 0)); matOf('pil' + i).color.setRGB(0.23 + v * 0.77, 0.25 + v * 0.6, 0.3 + v * 0.1, THREE.SRGBColorSpace); }
    if (gateG && gateG.visible) { gateDoorM.color.setHex(st.gateOpen ? 0xffe9a8 : 0x3a3f4d); const s = st.gateOpen ? 7.5 : 0.1; gateGlow.scale.set(s, s, 1); }
    mists.forEach((m) => { m.material.opacity = (1 - p) * 0.85; m.position.x = m.userData.x + Math.sin(t * m.userData.sp * 0.3 + m.userData.ph) * 3; });
    for (let i = 0; i < EMB; i++) { const [a, r, ph, sp] = embSeed[i], u = (t * 0.22 * sp + ph) % 1; embPos[i * 3] = Math.sin(a + u * 3) * r * (0.3 + u); embPos[i * 3 + 1] = 1.2 + u * (5 + p * 6); embPos[i * 3 + 2] = Math.cos(a + u * 2) * r * (0.3 + u); }
    embG.attributes.position.needsUpdate = true; embM.opacity = 0.5 + p * 0.5;
    const fa = flag.geometry.attributes.position.array; for (let i = 0; i < fa.length; i += 3) { const u = (flag0[i] + 1.15) / 2.3; fa[i + 2] = Math.sin(t * 3 + u * 5) * 0.16 * u; fa[i + 1] = flag0[i + 1] - u * u * 0.22; } flag.geometry.attributes.position.needsUpdate = true;
  }

  /* ---------- 움직임 ---------- */
  const J = { x: 0, y: 0 }, keys = {};
  let camYaw = P.yaw, camPitch = 0.4, camDist = 10;
  function collide(x, z) {
    for (let pass = 0; pass < 2; pass++) for (const s of solids) {
      if (s.gate && !st.gate) continue;
      const dx = x - s.x, dz = z - s.z;
      if (s.r) { const d = Math.hypot(dx, dz), min = s.r + 0.45; if (d < min && d > 0.0001) { x = s.x + (dx / d) * min; z = s.z + (dz / d) * min; } continue; }
      let lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; const hw = s.hw + 0.45, hd = s.hd + 0.45;
      if (Math.abs(lx) < hw && Math.abs(lz) < hd) { if (hw - Math.abs(lx) < hd - Math.abs(lz)) lx = (lx < 0 ? -1 : 1) * hw; else lz = (lz < 0 ? -1 : 1) * hd; x = s.x + lx * s.c + lz * s.s; z = s.z - lx * s.s + lz * s.c; }
    }
    // 마을 둘레: 솔숲 안쪽까지, 냇물은 다리 위로만
    if (!CENTER) return bound(x, z);
    const onBr = Math.abs(x - BR.x) < 1.5 && z > BR.z0 - 1.5;      // 다리 위는 둘레 밖이어도 걸을 수 있다
    const e = onBr ? 0 : (x / 30) ** 2 + ((z + 4.5) / 27) ** 2; if (e > 1) { const k = 1 / Math.sqrt(e); x *= k; z = (z + 4.5) * k - 4.5; }
    if (z > BR.z0 - 0.3) { if (Math.abs(x - BR.x) < 1.5 && P.z > BR.z0 - 1.2) x = Math.max(BR.x - 1, Math.min(BR.x + 1, x)); else z = BR.z0 - 0.3; }
    if (z > BR.z0 + 5.5) z = BR.z0 + 5.5;
    return [x, z];
  }
  const STEP = 0.55;
  /** (ox,oz) 에서 (nx,nz) 로 한 걸음: 물건에 밀리고, 축대 턱처럼 높이가 확 달라지면 옆으로 미끄러지거나 멈춘다 */
  function moveTo(ox, oz, nx, nz) {
    const y0 = walkY(ox, oz), ok = (x, z) => { const y = walkY(x, z); return Math.abs(y - y0) <= STEP && (CENTER || y > WATER_Y + 0.1); };      // 냇물에는 못 들어간다
    let [x, z] = collide(nx, nz); if (ok(x, z)) return [x, z];
    [x, z] = collide(nx, oz); if (ok(x, z) && Math.abs(x - ox) > 1e-4) return [x, z];
    [x, z] = collide(ox, nz); if (ok(x, z) && Math.abs(z - oz) > 1e-4) return [x, z];
    return [ox, oz];
  }
  const blocked = (x0, z0, x1, z1) => { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.5); let py = walkY(x0, z0); for (let i = 1; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n, [cx, cz] = collide(x, z), y = walkY(x, z); if (Math.hypot(cx - x, cz - z) > 0.08 || Math.abs(y - py) > STEP || (!CENTER && y <= WATER_Y + 0.1)) return true; py = y; } return false; };
  /* 길 찾기: 걷는 곳을 1.5m 칸으로 나눠 A* 로 찾고, 곧게 갈 수 있는 칸은 건너뛴다. 칸이 걸을 수 있는지는 처음 물을 때 한 번만 센다 */
  const GN = 64, GC = 1.5, G0 = -48;      // 0 모름 · 1 걸을 수 있음 · 2 막힘
  const cellOf = (v) => Math.max(0, Math.min(GN - 1, Math.floor((v - G0) / GC))), cen = (i) => G0 + (i + 0.5) * GC;
  const okCell = (i, j) => { if (!gridOk) gridOk = new Int8Array(GN * GN); const k = j * GN + i; if (!gridOk[k]) { const x = cen(i), z = cen(j), [cx, cz] = collide(x, z); gridOk[k] = Math.hypot(cx - x, cz - z) < 0.3 && (CENTER || Math.min(walkY(x, z), walkY(x + 0.6, z), walkY(x - 0.6, z), walkY(x, z + 0.6), walkY(x, z - 0.6)) > WATER_Y + 0.3) ? 1 : 2; } return gridOk[k] === 1; };
  const stepOk = (i, j, a, b) => okCell(a, b) && Math.abs(walkY(cen(i), cen(j)) - walkY(cen(a), cen(b))) <= 0.95 && (i === a || j === b || (okCell(a, j) && okCell(i, b)));
  function findPath(tx, tz) {
    let si = cellOf(P.x), sj = cellOf(P.z), ti = cellOf(tx), tj = cellOf(tz);
    const nearOk = (i, j) => { if (okCell(i, j)) return [i, j]; for (let r = 1; r <= 2; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const x = i + a, z = j + b; if (x >= 0 && z >= 0 && x < GN && z < GN && okCell(x, z)) return [x, z]; } return null; };
    const S0 = nearOk(si, sj), T0 = nearOk(ti, tj); if (!S0 || !T0) return null; [si, sj] = S0; [ti, tj] = T0;
    const g = new Float32Array(GN * GN).fill(1e9), from = new Int32Array(GN * GN).fill(-1), open = [[0, si, sj]]; g[sj * GN + si] = 0; let found = false, guard = 0;
    while (open.length && guard++ < 6000) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[bi][0]) bi = k; const [, i, j] = open.splice(bi, 1)[0];
      if (i === ti && j === tj) { found = true; break; }
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= GN || z >= GN || !stepOk(i, j, x, z)) continue; const ng = g[j * GN + i] + (a && b ? 1.41 : 1); if (ng < g[z * GN + x]) { g[z * GN + x] = ng; from[z * GN + x] = j * GN + i; open.push([ng + Math.hypot(ti - x, tj - z), x, z]); } }
    }
    if (!found) return null;
    const cells = []; for (let k = tj * GN + ti; k >= 0 && k !== sj * GN + si; k = from[k]) cells.push([cen(k % GN), cen(Math.floor(k / GN))]); cells.reverse(); cells.push([tx, tz]);
    const way = []; let px = P.x, pz = P.z, idx = 0;      // 곧게 갈 수 있는 데까지 건너뛴다
    while (idx < cells.length) { let far = idx; for (let k = Math.min(cells.length - 1, idx + 14); k > idx; k--) if (!blocked(px, pz, cells[k][0], cells[k][1])) { far = k; break; } way.push(cells[far]); [px, pz] = cells[far]; idx = far + 1; }
    return way;
  }
  /** 걸어갈 길: 바로 갈 수 있으면 곧장, 건물에 막히면 광장을 거쳐서 */
  function route(tx, tz) {
    if (!blocked(P.x, P.z, tx, tz)) return [[tx, tz]];
    if (TR === 'pass') { const way = [], dir = tz < P.z ? -1 : 1; for (let z = P.z + dir * 4; dir * (tz - z) > 3; z += dir * 4) way.push([FLIP * 7 * Math.sin(z * 0.11), z]); way.push([tx, tz]); return way; }      // 고갯길: 굽은 길 한가운데를 따라간다
    { const way = findPath(tx, tz); if (way) return way; }      // 집·냇물·축대를 돌아가는 길
    if (!CENTER) return [[tx, tz]];
    const ring = (x, z) => { const d = Math.hypot(x, z) || 1; return [(x / d) * 8.2, (z / d) * 8.2]; }, way = [];
    const [ax, az] = ring(P.x, P.z), [bx, bz] = ring(tx, tz);
    if (Math.hypot(P.x, P.z) > 8.6 && blocked(P.x, P.z, bx, bz)) way.push([ax, az]);
    if (Math.hypot(tx, tz) > 8.6) way.push([bx, bz]);
    way.push([tx, tz]); return way;
  }
  const standPoint = (key) => {      // 누른 사람·건물 앞에 설 자리
    if (key === 'lantern' && LC) { const a = Math.atan2(P.x - LC.x, P.z - LC.z), r = LC.lim - 1; return [LC.x + Math.sin(a) * r, LC.z + Math.cos(a) * r]; }
    if (key === 'gate' && PL.gate) return fromPlace(PL.gate, 0, 3.8);
    if (npcs[key]) return [npcs[key].sx, npcs[key].sz];
    if (things[key]) { const th = things[key], d = Math.hypot(P.x - th.x, P.z - th.z) || 1, gap = Math.min(d, 1.5); return [th.x + ((P.x - th.x) / d) * gap, th.z + ((P.z - th.z) / d) * gap]; }
    return [P.x, P.z];
  };
  function goTo(key) { const [x, z] = standPoint(key); P.way = route(x, z); P.goal = key; P.stuck = 0; }
  let near = null, t = 0;
  function nearest() {      // 가까이 있는 '말 걸 수 있는 것' 하나 (거리 ÷ 닿는 거리 가 가장 작은 것)
    let best = null, bs = 1;
    const chk = (key, x, z, lim) => { const s = Math.hypot(P.x - x, P.z - z) / lim; if (s < bs) { bs = s; best = key; } };
    Object.keys(npcs).forEach((k) => { const n = npcs[k]; if (n.far) { chk(k, n.sx, n.sz, 2.8); chk(k, n.x, n.z, 2.8); } else chk(k, (n.x + n.sx) / 2, (n.z + n.sz) / 2, 3.6); });      // far: 건너편에 선 사람 — 말 거는 자리가 따로 있다
    if (LC) chk('lantern', LC.x, LC.z, LC.lim);
    Object.keys(things).forEach((k) => { const th = things[k]; if (th.on()) chk(k, th.x, th.z, th.lim); });
    if (st.gate && PL.gate) chk('gate', PL.gate.p.x, PL.gate.p.z, 6);
    return best;
  }
  function stepPlayer(dt) {
    if (!me) return;
    const mx = J.x + ((keys.d || keys.arrowright) ? 1 : 0) - ((keys.a || keys.arrowleft) ? 1 : 0);
    const mz = J.y + ((keys.s || keys.arrowdown) ? 1 : 0) - ((keys.w || keys.arrowup) ? 1 : 0);
    if (keys.q) camYaw += dt * 1.9; if (keys.e) camYaw -= dt * 1.9;
    let vx = 0, vz = 0;
    if (Math.hypot(mx, mz) > 0.12) {
      P.way = []; P.goal = null;
      // 카메라가 보는 쪽이 '앞'(위 화살표·조이스틱 위) — 앞 = (sin, cos), 오른쪽 = (-cos, sin)
      const l = Math.min(1, Math.hypot(mx, mz)) / (Math.hypot(mx, mz) || 1), sy = Math.sin(camYaw), cy = Math.cos(camYaw);
      vx = (-mz * sy - mx * cy) * l; vz = (-mz * cy + mx * sy) * l;
    } else if (P.way.length) {
      const [tx, tz] = P.way[0], dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz), last = P.way.length === 1;
      if (d < (last ? 0.3 : 1.2)) { P.way.shift(); P.stuck = 0; if (!P.way.length) { const g = P.goal; P.goal = null; if (g && opt.onTalk) opt.onTalk(g); } }
      else { vx = dx / d; vz = dz / d; }
    }
    P.moving = Math.hypot(vx, vz) > 0.05;
    if (P.moving) {
      const sp = keys.shift ? 9 : 6.4, ox = P.x, oz = P.z, nx = P.x + vx * sp * dt, nz = P.z + vz * sp * dt, [cx, cz] = moveTo(ox, oz, nx, nz);
      P.x = cx; P.z = cz;      // 막히면 물건에 밀려 미끄러진다(돌아가는 길은 findPath 가 미리 잡는다)
      if (P.way.length) {      // 한참 못 나아가면: 거의 다 왔으면 말을 걸고, 아니면 멈춘다(제자리걸음 방지)
        P.stuck = Math.hypot(P.x - ox, P.z - oz) < sp * dt * 0.25 ? P.stuck + dt : Math.max(0, P.stuck - dt);
        if (P.stuck > 1.4) { const [tx, tz] = P.way[P.way.length - 1], g = P.goal, ok = Math.hypot(tx - P.x, tz - P.z) < 5; P.way = []; P.goal = null; P.stuck = 0; if (g && ok && opt.onTalk) opt.onTalk(g); }
      }
      const ty = Math.atan2(vx, vz); let dy = ty - P.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; P.yaw += dy * Math.min(1, dt * 12);
    }
    P.y += (walkY(P.x, P.z) - P.y) * Math.min(1, dt * 14);
    me.root.position.set(P.x, P.y, P.z); me.root.rotation.y = P.yaw; poseChar(me, P.moving ? 'run' : 'idle', t, dt);
    const n = nearest(); if (n !== near) { near = n; if (opt.onNear) opt.onNear(near); }
  }
  const camTo = new THREE.Vector3(); let dbg = null;
  function stepCam(dt) {
    sky.position.copy(cam.position);
    if (dbg) { cam.position.set(dbg[0], dbg[1], dbg[2]); cam.lookAt(dbg[3], dbg[4], dbg[5]); sky.position.copy(cam.position); return; }
    if (opt.tv) { const a = t * 0.05 + 0.5; cam.position.set(Math.sin(a) * 40, 20, Math.cos(a) * 40); cam.lookAt(0, 3, 0); return; }   // 교실 화면: 지붕 위로 천천히 돈다
    const cx = P.x - Math.sin(camYaw) * Math.cos(camPitch) * camDist, cz = P.z - Math.cos(camYaw) * Math.cos(camPitch) * camDist;
    const cy = Math.max(P.y + 1.6 + Math.sin(camPitch) * camDist, Math.max(walkY(cx, cz), WATER_Y) + 1.2);      // 언덕·물속으로 들어가지 않게
    cam.position.lerp(camTo.set(cx, cy, cz), Math.min(1, dt * 7)); cam.lookAt(P.x, P.y + 2.7, P.z);   // 조금 위를 봐서 길잡이는 화면 아래쪽에, 등불은 위 줄에 안 가리게
  }

  /* ---------- 입력: 끌기 = 둘러보기, 톡 = 그리로 가기, 키보드 = 걷기 ---------- */
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let drag = null;
  const down = (e) => { drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, id: e.pointerId }; try { canvas.setPointerCapture(e.pointerId); } catch (x) {} };
  const move = (e) => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
    if (opt.tv) return; camYaw -= dx * 0.006; camPitch = Math.max(0.1, Math.min(1.1, camPitch + dy * 0.004)); };
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
    if (opt.tv || d.moved > 10 || performance.now() - d.t > 450) return;
    const r = canvas.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, cam);
    const hit = ray.intersectObjects(picks.filter((p) => (p.userData.key !== 'gate' || st.gate) && (!things[p.userData.key] || things[p.userData.key].on())), false)[0];
    if (hit) { goTo(hit.object.userData.key); return; }
    const g = ray.intersectObject(ground, false)[0]; if (g) { const [x, z] = collide(g.point.x, g.point.z); P.way = route(x, z); P.goal = null; P.stuck = 0; }
  };
  const wheel = (e) => { if (opt.tv) return; e.preventDefault(); camDist = Math.max(6, Math.min(16, camDist + Math.sign(e.deltaY) * 0.8)); };
  const MOVE = /^(w|a|s|d|q|e|shift|arrowup|arrowdown|arrowleft|arrowright)$/;
  const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || (e.target && e.target.isContentEditable);
  const kd = (e) => {
    if (opt.tv || !running || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (opt.busy && opt.busy()) { for (const k in keys) keys[k] = false; return; }      // 창·대화가 떠 있으면 걷지 않는다
    const k = keyOf(e);      // 한글 입력 상태에서도 자판 자리로 읽는다
    if (MOVE.test(k)) { keys[k] = true; if (k.startsWith('arrow')) e.preventDefault(); if (opt.onKey) opt.onKey('move'); return; }
    if ((k === ' ' || k === 'enter' || k === 'f') && !e.repeat && (e.target || {}).tagName !== 'BUTTON') { e.preventDefault(); if (near && opt.onTalk) opt.onTalk(near); }
  };
  const ku = (e) => { keys[keyOf(e)] = false; };
  const blur = () => { for (const k in keys) keys[k] = false; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; }); canvas.addEventListener('wheel', wheel, { passive: false });
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);

  function resize() {
    const w = canvas.clientWidth || canvas.parentElement.clientWidth || 800, hgt = canvas.clientHeight || canvas.parentElement.clientHeight || 600;
    renderer.setSize(w, hgt, false); cam.aspect = w / hgt; cam.fov = w < hgt ? 66 : 52; cam.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  let raf = 0, last = 0, running = false;
  function tick(dt) {
    t += dt; stepPlayer(dt); stepCam(dt); applyLook(dt);
    Object.keys(npcs).forEach((k) => { const n = npcs[k]; poseChar(n.c, 'idle', t, dt); n.c.root.position.y = n.y; if (n.mark.visible) n.mark.position.y = n.y + 3.7 + Math.sin(t * 3 + n.x) * 0.14; });
    if (opt.tv || !me) { const a = t * 0.8; aron.position.set(1.2 + Math.sin(a) * 4, 5 + Math.sin(t * 2) * 0.3, Math.cos(a) * 4); if (!CENTER) aron.position.y += gy(0, 0); }
    else { const tx = P.x + Math.sin(P.yaw + 2.2) * 0.75, tz = P.z + Math.cos(P.yaw + 2.2) * 0.75; aron.position.lerp(camTo.set(tx, P.y + 2.25 + Math.sin(t * 2.4) * 0.12, tz), Math.min(1, dt * 5)); }
    aFl.scale.y = 1 + Math.sin(t * 9) * 0.18;
    Object.keys(findsV).forEach((k) => { const f = findsV[k]; if (f.g.visible) { f.g.position.y = f.y + Math.sin(t * 2.2 + f.ph) * 0.14; f.g.rotation.y = t * 1.2 + f.ph; } });
    Object.keys(exitsV).forEach((k) => { const e = exitsV[k], near2 = cam.position.distanceTo(e.open.position) < 9; e.open.material.opacity = e.shut.material.opacity = near2 ? 0 : 1; });      // 이름표가 카메라 코앞이면 화면을 덮는다
    if (millWheel) millWheel.rotateX(dt * (0.5 + st.p * 0.9));
    if (bell) bell.rotation.z = Math.sin(t * 1.3) * (0.03 + st.p * 0.16);
  }
  function frame(now) {
    if (!running) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; tick(dt); renderer.render(scene, cam);
  }
  const V = {
    setGauge, setState, setPlayer, resize, goTo,
    joy(x, y) { J.x = x; J.y = y; },
    start() { if (running) return; running = true; last = performance.now(); resize(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); blur(); },
    /** 한 장만 그리기(시험·멈춘 화면용) */
    renderOnce(dt) { resize(); for (let i = 0; i < 40; i++) tick(dt || 0.05); renderer.render(scene, cam); },
    /** 살펴보기용(tools/village.html): 카메라를 한 자리에 세운다. 값을 안 주면 풀린다 */
    debugCam(a) { dbg = a || null; },
    info: () => ({ way: P.way, P: { x: P.x, z: P.z, y: P.y }, npcs: Object.fromEntries(Object.keys(npcs).map((k) => [k, [npcs[k].x, npcs[k].z, npcs[k].sx, npcs[k].sz]])), calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
    near: () => near,
    /** 살펴보기·시험용: 길잡이를 옮겨 놓기 / 그 자리로 곧장 걷게 하기 */
    put(x, z) { P.x = x; P.z = z; P.y = walkY(x, z); P.way = []; }, walkTo(x, z) { P.way = [[x, z]]; P.goal = null; P.stuck = 0; },
    dispose() {
      // 장소를 옮길 때마다 새로 짓는다 → 땅 그림(2048²)·덩어리 모양을 꼭 비운다(안 비우면 몇 번 옮긴 뒤 3D 가 안 뜬다)
      const tex = new Set(); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach((m) => { if (m.map) tex.add(m.map); if (m.gradientMap && m.gradientMap !== toonGrad()) tex.add(m.gradientMap); m.dispose(); }); });
      tex.forEach((t) => t.dispose()); renderer.renderLists.dispose();
      V.stop(); window.removeEventListener('resize', resize); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur); renderer.info.reset(); }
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
