/**
 * 열두 등불 — 오프닝의 '대륙 장면' (컷신 안에서 지도 위를 카메라가 움직인다)
 *   const w = makeWorld(host, WORLD); w.go(mode, at)
 *
 * 선생님이 준 전체 지도의 뜻을 그대로 움직임으로 옮겼다: 맨 아래 시작 마을에서 금빛 이음길을 따라 열두 마을을 지나 맨 위 이음의 문까지.
 *   tour  : 열두 등불이 모두 켜진 대륙. 시작 마을에서 길을 따라 이음의 문까지 천천히 올라간다(마을마다 이름표).
 *   fog   : 잊음안개가 위에서부터 내려온다. 카메라가 따라 내려오고, 등불이 위에서부터 하나씩 꺼진다. 맨 아래 한 곳만 남는다.
 *   ember : 남은 불씨 하나(at 번째 마을)로 다가간다.
 *   road  : (다음 액트의 오프닝) 앞 마을까지는 켜져 있고, at 번째 마을로 가는 길이 금빛으로 이어지며 안개가 걷힌다.
 * 한 컷신 안에서 장면이 바뀌어도 다시 만들지 않는다 — 카메라가 끊기지 않고 이어진다.
 * 카메라 = .cw-map 의 transform(옮기기 + 크게). 움직임 줄이기를 켠 기기에서는 바로 그 자리로 간다.
 */
import { esc } from './ui.js';
import { roads, posOf, LAMP, MAP_IMG } from './map2d.js';

export function makeWorld(host, W) {
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  host.innerHTML = '<div class="cw"><div class="cw-map"><img src="' + MAP_IMG + '" alt="">' + roads(W, () => true) +
    '<i class="cw-fog"></i><i class="cw-fog2"></i>' +
    W.map((w, i) => '<div class="cw-node' + (w.x > 0.5 ? ' rt' : ' lf') + '" data-i="' + i + '" style="' + posOf(w) + '">' + LAMP + '<span class="cw-tag"><b>' + w.month + '월 ' + esc(w.name) + '</b><small>' + esc(w.virtue) + '</small></span></div>').join('') +
    '</div></div>';
  const cw = host.querySelector('.cw'), map = host.querySelector('.cw-map'), nodes = [].slice.call(host.querySelectorAll('.cw-node')), rds = [].slice.call(host.querySelectorAll('.rd'));
  let mw = 0, mh = 0, last = null, timers = [];
  const size = () => { const vw = cw.clientWidth || innerWidth, vh = cw.clientHeight || innerHeight; mw = Math.max(vw, vh * 0.78); mh = mw * 11 / 6; map.style.width = mw + 'px'; map.style.height = mh + 'px'; map.style.fontSize = (mw / 100).toFixed(2) + 'px'; return [vw, vh]; };
  /** (fx, fy) 가 화면 가운데(조금 위)에 오게. s = 크게 보기, ms = 걸리는 시간 */
  const cam = (fx, fy, s, ms, ease) => {
    const [vw, vh] = size(); last = [fx, fy, s];
    const tx = Math.min(0, Math.max(vw - mw * s, vw / 2 - fx * mw * s)), ty = Math.min(0, Math.max(vh * 0.8 - mh * s, vh * 0.42 - fy * mh * s));      // 맨 아래 마을이 자막에 가리지 않게 아래로는 조금 더 내려간다
    map.style.transition = still || !ms ? 'none' : 'transform ' + ms + 'ms ' + (ease || 'cubic-bezier(.45,.05,.3,1)');
    map.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + s + ')';
  };
  const later = (fn, ms) => timers.push(setTimeout(fn, still ? 0 : ms));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const onResize = () => { if (last) cam(last[0], last[1], last[2], 0); };
  window.addEventListener('resize', onResize);
  const lampDelay = (fn) => nodes.forEach((n, i) => { n.style.transitionDelay = still ? '0s' : fn(W[i], i) + 's'; });
  return {
    go(mode, at) {
      clear(); const me = W[Math.max(0, at || 0)], top = W[W.length - 1];
      cw.className = 'cw m-' + mode;
      { const nx = W[Math.min(W.length - 1, (at || 0) + 1)], f2 = host.querySelector('.cw-fog2'); f2.style.left = (nx.x * 100) + '%'; f2.style.top = (nx.y * 100) + '%'; }      // 바로 옆 마을도 안개에 잠기게
      if (mode === 'tour') {
        lampDelay(() => 0); nodes.forEach((n) => n.classList.add('on')); rds.forEach((r) => r.classList.add('on'));
        cam(W[0].x, W[0].y, 1.12, 0); void map.offsetWidth;
        later(() => cam(0.5, top.y, 1, 15000, 'cubic-bezier(.4,0,.35,1)'), 2400);
      } else if (mode === 'fog') {
        if (!last) cam(0.5, top.y, 1, 0);
        nodes.forEach((n) => n.classList.add('on')); void map.offsetWidth;
        lampDelay((w) => 0.6 + Math.max(0, w.y - top.y) / (W[0].y - top.y) * 6.2);          // 위에서부터 차례로
        nodes.forEach((n, i) => { if (i !== (at || 0)) n.classList.remove('on'); });
        rds.forEach((r) => r.classList.remove('on'));
        later(() => cam(me.x, me.y - 0.03, 1, 8200), 500);
      } else if (mode === 'ember') {
        lampDelay(() => 0); nodes.forEach((n, i) => n.classList.toggle('on', i === (at || 0))); rds.forEach((r) => r.classList.remove('on'));
        if (!last) cam(me.x, me.y - 0.03, 1, 0);
        void map.offsetWidth; cam(me.x, me.y, 1.9, 5200);
      } else if (mode === 'road') {
        const i = Math.max(1, at || 1), prev = W[i - 1];
        lampDelay(() => 0); nodes.forEach((n, j) => n.classList.toggle('on', j < i)); rds.forEach((r, j) => r.classList.toggle('on', j < i - 1));
        cw.style.setProperty('--fy', ((Math.min(prev.y, me.y) - 0.075) * 100).toFixed(1) + '%');
        cam(prev.x, prev.y, 1.5, 0); void map.offsetWidth;
        later(() => { rds[i - 1].classList.add('on', 'draw'); cam(me.x, me.y, 1.5, 5200); }, 900);
        later(() => { nodes[i].classList.add('near'); }, 3600);
      }
    },
    stop() { clear(); window.removeEventListener('resize', onResize); }
  };
}
