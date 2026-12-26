/**
 * 열두 등불 — 세계 지도 (2D, 세로로 긴 여정 지도)
 *   drawMap(el, { world, open: 지금 열린 마을 id, lit: {id:true} 등불을 켠 마을, p: 지금 마을 등불 밝기 0~1, sub: 열린 마을 아래 한 줄,
 *                 all: true 면 파일이 있는 다른 마을도 누를 수 있다(데모 구경) }, onEnter(id))
 *
 * 2026-12-26 다시 지음 — 선생님이 준 전체 지도를 읽고 그 뜻대로:
 *  - 대륙은 세로로 긴 한 장(assets/map/world.webp, tools/build-map.py). 맨 아래 3월 시작 마을에서 금빛 이음길이 갈지자로 올라가 맨 위 2월 이음의 문에서 끝난다.
 *  - 마을은 따로 뜬 섬이 아니라 땅에 이어 붙은 그림. 지도는 위아래로 밀어서 본다(들어오면 지금 마을이 보이는 곳부터).
 *  - 이음길: 등불을 켠 마을까지는 금빛, 그 뒤는 흐린 점선.
 *  - 마을 상태: lit(등불 켬) · can(지금 열린 마을 — 깜빡이는 등불 + [들어가기]) · fog(아직 — 잊음안개에 잠김) · peek(데모: 구경할 수 있는 다른 마을)
 * 자리(stages/index.js 의 x·y)는 그림 위의 비율(0~1). 글씨·등불 크기는 지도 너비를 따라간다(.wm 의 font-size = 너비 ÷ 100 → em).
 * 모양이 같으면 다시 그리지 않고 밝기만 고친다(깜빡임·밀어 둔 자리 지키기).
 * 오프닝(worldcut.js)도 같은 그림·같은 길(roads)·같은 이름표(tagHtml)를 쓴다.
 */
import { esc } from './ui.js';

export const VW = 1500, VH = 2750, MAP_IMG = 'assets/map/world.webp';
/** 마을 가운데를 잇는 부드러운 길 한 토막(i → i+1) */
function seg(P, i) {
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], k = 0.2;
  return 'M' + p1[0].toFixed(0) + ' ' + p1[1].toFixed(0) + 'C' + (p1[0] + (p2[0] - p0[0]) * k).toFixed(0) + ' ' + (p1[1] + (p2[1] - p0[1]) * k).toFixed(0) + ' ' + (p2[0] - (p3[0] - p1[0]) * k).toFixed(0) + ' ' + (p2[1] - (p3[1] - p1[1]) * k).toFixed(0) + ' ' + p2[0].toFixed(0) + ' ' + p2[1].toFixed(0);
}
/** 길 토막들(SVG path 글). on(i) 가 참이면 금빛 */
export function roads(W, on) {
  const P = W.map((w) => [w.x * VW, w.y * VH]); let s = '';
  for (let i = 0; i < W.length - 1; i++) s += '<path class="' + (on(i) ? 'rd on' : 'rd') + '" data-i="' + i + '" pathLength="100" d="' + seg(P, i) + '"/>';
  return '<svg class="wm-road" viewBox="0 0 ' + VW + ' ' + VH + '" preserveAspectRatio="none" aria-hidden="true">' + s + '</svg>';
}
export const posOf = (w) => 'left:' + (w.x * 100).toFixed(2) + '%;top:' + (w.y * 100).toFixed(2) + '%';
/** 작은 등 하나(CSS 로 그린다 — 켜짐/꺼짐은 부모의 상태 이름으로) */
export const LAMP = '<i class="lamp" aria-hidden="true"></i>';

let lastKey = '', ro = null;
export function drawMap(el, st, onEnter) {
  const W = st.world, litOf = (w) => !!(st.lit || {})[w.id], p = Math.max(0.12, st.p || 0).toFixed(3);
  const key = st.open + '|' + (st.all ? 'all|' : '') + W.filter(litOf).map((w) => w.id).join(',');
  const cur = el.querySelector('.wm');
  if (cur && key === lastKey) { cur.style.setProperty('--p', p); const s = cur.querySelector('.mnode.can .isl-sub'); if (s && st.sub != null) s.textContent = st.sub; return; }
  lastKey = key;
  const nodes = W.map((w) => {
    const lit = litOf(w), can = w.id === st.open && !!w.file, peek = !can && !!st.all && !!w.file;
    const cls = 'mnode' + (can ? ' can' : '') + (lit ? ' lit' : '') + (peek ? ' peek' : '') + (!can && !lit && !peek ? ' fog' : '') + (w.x > 0.5 ? ' rt' : ' lf');
    const inner = (can || lit || peek ? '' : '<i class="mn-mist"></i>') + (can && !lit ? '<i class="mn-ring"></i>' : '') + LAMP +
      '<span class="isl-tag"><b>' + esc(w.name) + '</b><small>' + w.month + '월 · ' + esc(w.virtue) + '</small>' +
      (can ? '<em class="isl-sub">' + esc(st.sub || '') + '</em><strong>들어가기 ›</strong>' : peek ? '<strong>구경하기 ›</strong>' : '') + '</span>';
    return can || peek ? '<button class="' + cls + '" data-id="' + w.id + '" style="' + posOf(w) + '" aria-label="' + esc(w.name) + (can ? ' 들어가기' : ' 구경하기') + '">' + inner + '</button>' : '<div class="' + cls + '" style="' + posOf(w) + '">' + inner + '</div>';
  }).join('');
  const done = W.filter(litOf).length;
  el.innerHTML = '<div class="map-svg wm" style="--p:' + p + '" role="group" aria-label="다온 대륙 지도"><img class="wm-sea" src="' + MAP_IMG + '" srcset="assets/map/world_s.webp 750w, ' + MAP_IMG + ' 1500w" sizes="(max-width: 1200px) 100vw, 1200px" alt="">' +
    roads(W, (i) => litOf(W[i])) + nodes +
    '<div class="wm-title"><b>다온 대륙</b><span>열두 달 이음길</span><small>🏮 켠 등불 ' + done + ' / ' + W.length + '</small></div></div>';
  const wm = el.querySelector('.wm');
  el.querySelectorAll('button.mnode').forEach((g) => g.addEventListener('click', () => onEnter(g.dataset.id)));
  // 글씨·등불 크기가 지도 너비를 따라가게 + 지금 마을이 보이는 곳부터
  const fit = () => { wm.style.fontSize = (wm.clientWidth / 100).toFixed(2) + 'px'; };
  const focus = () => { fit(); const n = el.querySelector('.mnode.can') || el.querySelector('.mnode.lit'); if (n) el.scrollTop = Math.max(0, n.offsetTop - el.clientHeight * 0.55); };
  if (ro) ro.disconnect(); if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(el); } else window.addEventListener('resize', fit);
  focus(); requestAnimationFrame(focus); wm.querySelector('.wm-sea').addEventListener('load', focus, { once: true });
}
