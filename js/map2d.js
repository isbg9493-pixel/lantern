/**
 * 열두 등불 — 세계 지도 (2D, 가로 16:10)
 *   drawMap(el, { world, open: 지금 열린 마을 id, lit: {id:true} 등불을 켠 마을, p: 지금 마을 등불 밝기 0~1, sub: 열린 마을 아래 한 줄 }, onEnter(id))
 *
 * 2026-12-25 새로 지음: 선생님이 준 전체 지도 그림을 그대로 깔지 않고 재료로 써서 게임 지도로 다시 짰다(tools/build-map.py).
 *  - 바탕 assets/map/sea.webp : 전체 지도 그림의 색을 크게 번지게 한 '안개 낀 대륙'(위는 밤하늘, 아래는 봄 들판)
 *  - 마을 섬 assets/map/iMM.webp : 월별 배경 그림 가운데를 구름처럼 풀리는 덩어리로 오린 것(달 번호)
 *  - 이음길: 3월 시작 마을(왼쪽 아래)에서 지그재그로 올라가 2월 이음의 문(맨 위)까지. 등불을 켠 마을까지는 금빛, 그 뒤는 흐린 점선
 *  - 마을 상태: lit(등불 켬 — 제 색 + 금빛) · can(지금 열린 마을 — 깜빡이는 등불, 누르면 들어감) · fog(아직 — 잊음안개에 잠겨 흐림)
 * 자리(stages/index.js 의 x·y)는 1600×1000 판 위의 비율(0~1). 글씨·섬 크기는 지도 너비를 따라간다(.wm 의 font-size = 너비 ÷ 100 → em).
 * 지도는 높이에 맞추고, 휴대폰처럼 좁으면 옆으로 민다. 모양이 같으면 다시 그리지 않고 밝기만 고친다(깜빡임·밀어 둔 자리 지키기).
 */
import { esc } from './ui.js';

const VW = 1600, VH = 1000;
/** 마을 가운데를 잇는 부드러운 길 한 토막(i → i+1) */
function seg(P, i) {
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], k = 0.2;
  return 'M' + p1[0].toFixed(0) + ' ' + p1[1].toFixed(0) + 'C' + (p1[0] + (p2[0] - p0[0]) * k).toFixed(0) + ' ' + (p1[1] + (p2[1] - p0[1]) * k).toFixed(0) + ' ' + (p2[0] - (p3[0] - p1[0]) * k).toFixed(0) + ' ' + (p2[1] - (p3[1] - p1[1]) * k).toFixed(0) + ' ' + p2[0].toFixed(0) + ' ' + p2[1].toFixed(0);
}
let lastKey = '', ro = null;
export function drawMap(el, st, onEnter) {
  const W = st.world, litOf = (w) => !!(st.lit || {})[w.id], p = Math.max(0.12, st.p || 0).toFixed(3);
  const key = st.open + '|' + W.filter(litOf).map((w) => w.id).join(',');
  const cur = el.querySelector('.wm');
  if (cur && key === lastKey) { cur.style.setProperty('--p', p); const s = cur.querySelector('.mnode.can .isl-sub'); if (s && st.sub != null) s.textContent = st.sub; return; }
  lastKey = key;
  const P = W.map((w) => [w.x * VW, w.y * VH]);
  let roads = ''; for (let i = 0; i < W.length - 1; i++) roads += '<path class="' + (litOf(W[i]) ? 'rd on' : 'rd') + '" d="' + seg(P, i) + '"/>';
  const nodes = W.map((w) => {
    const lit = litOf(w), can = w.id === st.open && !!w.file, cls = 'mnode isl' + (can ? ' can' : '') + (lit ? ' lit' : '') + (!can && !lit ? ' fog' : '') + (w.id === 's12' ? ' big' : '');
    const pos = 'left:' + (w.x * 100).toFixed(2) + '%;top:' + (w.y * 100).toFixed(2) + '%', mm = String(w.month).padStart(2, '0');
    const inner = '<span class="isl-art"><img src="assets/map/i' + mm + '.webp" alt="" decoding="async" loading="lazy"></span>' + (can && !lit ? '<i class="mn-ring"></i>' : '') + (can || lit ? '<i class="mn-lamp">🏮</i>' : '<i class="isl-mist"></i>') +
      '<span class="isl-tag"><b>' + esc(w.name) + '</b><small>' + w.month + '월 · ' + esc(w.virtue) + '</small>' + (can ? '<em class="isl-sub">' + esc(st.sub || '') + '</em><strong>들어가기 ›</strong>' : '') + '</span>';
    return can ? '<button class="' + cls + '" data-id="' + w.id + '" style="' + pos + '" aria-label="' + esc(w.name) + ' 들어가기">' + inner + '</button>' : '<div class="' + cls + '" style="' + pos + '">' + inner + '</div>';
  }).join('');
  const done = W.filter(litOf).length;
  el.innerHTML = '<div class="map-svg wm" style="--p:' + p + '" role="group" aria-label="다온 대륙 지도"><img class="wm-sea" src="assets/map/sea.webp" alt="">' +
    '<svg class="wm-road" viewBox="0 0 ' + VW + ' ' + VH + '" preserveAspectRatio="none" aria-hidden="true">' + roads + '</svg>' +
    '<i class="wm-fog a"></i><i class="wm-fog b"></i>' + nodes +
    '<div class="wm-title"><b>다온 대륙</b><span>열두 달 이음길</span><small>🏮 켠 등불 ' + done + ' / ' + W.length + '</small></div></div>';
  const wm = el.querySelector('.wm');
  el.querySelectorAll('.mnode.can').forEach((g) => g.addEventListener('click', () => onEnter(g.dataset.id)));
  // 글씨·섬 크기가 지도 너비를 따라가게 + 열린 마을이 보이게(휴대폰은 옆으로 미는 지도)
  const fit = () => { wm.style.fontSize = (wm.clientWidth / 100).toFixed(2) + 'px'; };
  const focus = () => { fit(); const n = el.querySelector('.mnode.can') || el.querySelector('.mnode.lit'); if (n) el.scrollLeft = Math.max(0, n.offsetLeft - el.clientWidth * 0.5); };
  if (ro) ro.disconnect(); if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(el); } else window.addEventListener('resize', fit);
  focus(); requestAnimationFrame(focus);
}
