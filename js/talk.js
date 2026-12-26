/**
 * 열두 등불 — 대화·컷신 재생기
 *   play(lines, stage, vars)   아래 대화 창: 얼굴 + 이름 + 글(한 글자씩) → 눌러서 넘김 → 끝나면 풀리는 약속
 *   cutscene(frames)           화면 전체 그림 + 자막 → 눌러서 넘김 (frame.bg 가 있으면 마을 배경 그림, 없으면 art.js 의 SVG)
 *                              frame.world = {mode, W, at} 이면 대륙 지도 위를 카메라가 움직인다(worldcut.js) — 이어지는 world 장면은 같은 지도를 그대로 쓴다
 * 글은 2D 패널에만 쓴다(3D 위에 띄우지 않는다). [건너뛰기]가 늘 있다.
 */
import { h, esc, SFX } from './ui.js';
import { avatar, scene, paint } from './art.js';
import { makeWorld } from './worldcut.js';

const fill = (t, vars) => String(t).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
let busy = null;

export function play(lines, stage, vars, opt) {
  if (!lines || !lines.length) return Promise.resolve();
  if (busy) busy();                                   // 앞 대화가 남아 있으면 바로 끝낸다
  opt = opt || {};
  return new Promise((done) => {
    const box = h('<div class="talk" role="dialog" aria-label="대화"><button class="talk-skip">건너뛰기</button><div class="talk-card"><div class="talk-face"></div><div class="talk-body"><b class="talk-name"></b><p class="talk-text" aria-live="polite"></p></div><span class="talk-next" aria-hidden="true">▼</span></div></div>');
    const face = box.querySelector('.talk-face'), nm = box.querySelector('.talk-name'), tx = box.querySelector('.talk-text');
    let i = -1, timer = 0, full = '', shown = 0;
    const end = () => { clearInterval(timer); box.remove(); busy = null; done(); };
    busy = end;
    const show = () => {
      const l = lines[i], npc = (stage.npcs || {})[l.who] || { name: '' };
      face.innerHTML = avatar(l.who, { sleep: opt.sleep }); nm.textContent = npc.name + (npc.job ? ' · ' + npc.job : '');
      full = fill(l.t, vars); shown = 0; tx.textContent = '';
      clearInterval(timer);
      if (window.__LT_AUTO) { tx.textContent = full; shown = full.length; return; }
      timer = setInterval(() => { shown++; tx.textContent = full.slice(0, shown); if (shown % 3 === 0) SFX.talk(); if (shown >= full.length) clearInterval(timer); }, 28);
    };
    const next = () => {
      if (shown < full.length) { clearInterval(timer); shown = full.length; tx.textContent = full; return; }   // 글이 다 안 나왔으면 먼저 다 보여 준다
      i++; if (i >= lines.length) return end(); show();
    };
    box.querySelector('.talk-card').addEventListener('click', next);
    box.querySelector('.talk-skip').addEventListener('click', (e) => { e.stopPropagation(); end(); });
    box.tabIndex = -1;
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); next(); } else if (e.key === 'Escape') { e.stopPropagation(); end(); } });      // 키보드: Space·Enter 다음, Esc 건너뛰기 (마을까지 올라가 다시 말을 걸지 않게 막는다)
    document.body.appendChild(box); box.focus();
    i = 0; show();
  });
}

export function cutscene(frames, vars) {
  if (!frames || !frames.length) return Promise.resolve();
  return new Promise((done) => {
    const box = h('<div class="cut" role="dialog" aria-label="이야기"><div class="cut-art"></div><div class="cut-top"></div><div class="cut-cap"><p></p><div class="row between"><button class="btn cut-skip">건너뛰기</button><span class="cut-dots" aria-hidden="true"></span><button class="btn primary cut-next">다음</button></div></div></div>');
    const art = box.querySelector('.cut-art'), top = box.querySelector('.cut-top'), cap = box.querySelector('p'), dots = box.querySelector('.cut-dots'), nx = box.querySelector('.cut-next');
    let i = 0, world = null;
    const end = () => { if (world) world.stop(); box.classList.remove('show'); setTimeout(() => box.remove(), 250); done(); };
    const show = () => {
      const f = frames[i];
      if (f.world) {      // 대륙 장면: 처음 한 번만 만들고, 다음 장면은 카메라만 옮긴다
        if (!world) { art.className = 'cut-art'; world = makeWorld(art, f.world.W); void art.offsetWidth; art.classList.add('in'); }
        world.go(f.world.mode, f.world.at);
      } else {
      if (world) { world.stop(); world = null; }
      // 그림: 세 폭(imgs) | 그림 한 장(img — 그대로) | 마을 배경(bg — 등불 밝기 p) | art.js 의 SVG
      art.innerHTML = f.imgs ? '<div class="cut-tri">' + f.imgs.map((u) => '<i><img src="' + u + '" alt=""></i>').join('') + '</div>' : f.img ? '<div class="cut-img"><img src="' + f.img + '" alt=""></div>' : f.bg ? paint(f.bg, f.o && f.o.p != null ? f.o.p : 1) : scene(f.art, f.o);
      art.className = 'cut-art' + (f.fx ? ' fx-' + f.fx : ''); if (f.glow) art.insertAdjacentHTML('beforeend', '<i class="cut-glow" style="left:' + f.glow[0] + '%;top:' + f.glow[1] + '%"></i>');
      void art.offsetWidth; art.classList.add('in');
      }
      top.innerHTML = f.title ? '<b>' + esc(f.title) + '</b>' + (f.sub ? '<span>' + esc(f.sub) + '</span>' : '') : ''; top.className = 'cut-top' + (f.title ? ' on' : '') + (f.world ? ' brief' : '');
      cap.innerHTML = esc(fill(f.t, vars)).split('\n').map((l, j) => '<span style="animation-delay:' + (0.25 + j * 0.45) + 's">' + l + '</span>').join('');
      dots.innerHTML = frames.map((x, j) => '<i class="' + (j === i ? 'on' : '') + '"></i>').join(''); nx.textContent = i === frames.length - 1 ? (frames[i].last || '시작하기') : '다음';
    };
    nx.addEventListener('click', () => { SFX.tap(); i++; if (i >= frames.length) end(); else show(); });
    box.querySelector('.cut-skip').addEventListener('click', end);
    box.tabIndex = -1; box.addEventListener('keydown', (e) => { if (e.target.tagName === 'BUTTON') return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); nx.click(); } });
    document.body.appendChild(box); requestAnimationFrame(() => box.classList.add('show')); box.focus();
    show();
  });
}
export { fill };
