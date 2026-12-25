/**
 * 열두 등불 — 세계 지도 (2D)
 *   drawMap(el, { world, open: 지금 열린 마을 id, lit: {id:true} 등불을 켠 마을, p: 지금 마을 등불 밝기 0~1 }, onEnter(id))
 *
 * 바탕은 선생님이 준 전체 지도 그림(assets/map/world.webp, 세로 864×1152). 그 위에 마을마다 자리(stages/index.js 의 x·y, 0~1)를 얹는다.
 *  - 열린 마을: 깜빡이는 등불 단추(누르면 들어감) · 등불을 켠 마을: 밝은 등불 · 나머지: 그림 그대로
 * 그림이 세로로 길어서 지도는 위아래로 민다. 처음 그릴 때 열린 마을이 보이게 맞추고, 그 뒤에는 밀어 둔 자리를 건드리지 않는다
 * (자료가 올 때마다 다시 그리면 그림이 깜빡이고 자리가 처음으로 돌아가므로, 모양이 같으면 밝기만 고친다).
 */
import { esc } from './ui.js';

let lastKey = '';
export function drawMap(el, st, onEnter) {
  const W = st.world, litOf = (w) => !!(st.lit || {})[w.id];
  const key = st.open + '|' + W.filter(litOf).map((w) => w.id).join(',');
  const cur = el.querySelector('.wm');
  if (cur && key === lastKey) { cur.style.setProperty('--p', Math.max(0.15, st.p || 0).toFixed(3)); return; }
  lastKey = key;
  const nodes = W.map((w, i) => {
    const lit = litOf(w), open = w.id === st.open, can = open && !!w.file, pos = 'left:' + (w.x * 100).toFixed(1) + '%;top:' + (w.y * 100).toFixed(1) + '%';
    if (can) return '<button class="mnode can' + (lit ? ' lit' : '') + '" data-id="' + w.id + '" style="' + pos + '" aria-label="' + esc(w.name) + ' 들어가기"><i class="mn-ring"></i><i class="mn-lamp">🏮</i><b>' + esc(w.name) + '</b></button>';
    if (lit) return '<span class="mnode lit" style="' + pos + '" aria-hidden="true"><i class="mn-lamp">🏮</i></span>';
    return '';      // 아직 안 간 마을은 그림 그대로 둔다(선생님 그림에 열두 마을이 다 그려져 있다)
  }).join('');
  el.innerHTML = '<div class="map-svg wm" style="--p:' + Math.max(0.15, st.p || 0).toFixed(3) + '" role="img" aria-label="다온 대륙 지도"><img src="assets/map/world.webp" alt="" decoding="async">' + nodes + '</div>';
  el.querySelectorAll('.mnode.can').forEach((g) => g.addEventListener('click', () => onEnter(g.dataset.id)));
  // 열린 마을이 화면 가운데쯤 오게 (그림을 받은 뒤 높이가 정해진다)
  const focus = () => { const n = el.querySelector('.mnode.can') || el.querySelector('.mnode.lit'); if (n) el.scrollTop = Math.max(0, n.offsetTop - el.clientHeight * 0.55); };
  const img = el.querySelector('img'); if (img.complete) focus(); else img.addEventListener('load', focus);
  requestAnimationFrame(focus);
}
