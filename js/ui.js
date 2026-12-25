/**
 * 열두 등불 — 화면 공통 도구 (학생·교실·교사 화면이 함께 쓴다)
 *   $ · esc · h(글자 → 요소) · toast · sheet(아래에서 올라오는 창) · ask(확인 창) · SFX(파일 없는 효과음) · store(이 기기 기억)
 * 사용자 글을 innerHTML 에 넣을 때는 반드시 esc 를 거친다.
 */
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nl2br = (s) => esc(s).replace(/\n/g, '<br>');
export function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

export const store = {
  get(k, d) { try { const v = localStorage.getItem('lt_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('lt_' + k, JSON.stringify(v)); } catch (e) {} }
};

let toastT = 0;
export function toast(msg, ms) {
  let t = document.querySelector('.toast');
  if (!t) { t = h('<div class="toast" role="status" aria-live="polite"></div>'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms || 2600);
}

/**
 * 창 띄우기 → {el, close}
 *  html: 창 안 내용, opt.wide: 넓은 창, opt.lock: 바깥을 눌러도 안 닫힘, opt.onClose
 */
export function sheet(html, opt) {
  opt = opt || {};
  const back = h('<div class="sheet-back"><div class="sheet' + (opt.wide ? ' wide' : '') + (opt.cls ? ' ' + opt.cls : '') + '" role="dialog" aria-modal="true"></div></div>');
  const el = back.firstElementChild; el.innerHTML = html;
  let closed = false;
  const close = (v) => { if (closed) return; closed = true; back.classList.remove('show'); setTimeout(() => back.remove(), 180); if (opt.onClose) opt.onClose(v); };
  back.addEventListener('pointerdown', (e) => { if (e.target === back && !opt.lock) close(); });
  el.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => close()));
  back.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !opt.lock) { e.stopPropagation(); close(); } });      // 키보드: Esc 로 닫기
  document.body.appendChild(back); el.tabIndex = -1; if (!el.querySelector('input, textarea')) el.focus({ preventScroll: true });
  requestAnimationFrame(() => back.classList.add('show'));
  return { el, close };
}
/** 누른 키 이름(소문자). 글자 키는 자판 '자리'(e.code)로 읽는다 — 한글 입력 상태에서는 e.key 가 'ㅈ'·'ㅁ' 이라 WASD 가 안 먹었다(2026-12-25 맥북) */
export function keyOf(e) {
  const c = e.code || '';
  if (/^Key[A-Z]$/.test(c)) return c.slice(3).toLowerCase();
  if (c === 'Space') return ' ';
  if (c === 'ShiftLeft' || c === 'ShiftRight') return 'shift';
  return String(e.key || '').toLowerCase();
}
/** 확인 창 → true/false */
export function ask(msg, okText, danger) {
  if (window.__LT_AUTO) return Promise.resolve(true);        // 시험용: 늘 '예'
  return new Promise((res) => {
    const s = sheet('<p class="ask-msg">' + nl2br(msg) + '</p><div class="row end"><button class="btn ghost" data-v="0">아니요</button><button class="btn ' + (danger ? 'danger' : 'primary') + '" data-v="1">' + esc(okText || '네') + '</button></div>',
      { lock: true, cls: 'small', onClose: (v) => res(!!v) });
    s.el.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => s.close(b.dataset.v === '1')));
  });
}

/** 한 줄 입력 창 → 글 | null(취소). 브라우저 기본 prompt 는 아이패드에서 투박하고 전체 화면이 풀려서 쓰지 않는다 */
export function input(msg, def, max) {
  if (window.__LT_AUTO) return Promise.resolve(def || '');
  return new Promise((res) => {
    const s = sheet('<p class="ask-msg">' + nl2br(msg) + '</p><input class="f-in" id="inV" maxlength="' + (max || 60) + '" value="' + esc(def || '') + '"><div class="row end" style="margin-top:14px"><button class="btn ghost" data-v="0">취소</button><button class="btn primary" data-v="1">확인</button></div>',
      { lock: true, cls: 'small', onClose: (v) => res(v == null ? null : v) });
    const i = s.el.querySelector('#inV'); setTimeout(() => { i.focus(); i.select(); }, 50);
    s.el.querySelector('[data-v="0"]').addEventListener('click', () => s.close(null));
    s.el.querySelector('[data-v="1"]').addEventListener('click', () => s.close(i.value.trim()));
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') s.close(i.value.trim()); });
  });
}

/* ---------- 효과음 (WebAudio, 파일 없음) ---------- */
let AC = null;
const ac = () => { if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); } if (AC && AC.state === 'suspended') AC.resume(); return AC; };
function tone(f, t0, dur, type, vol) {
  const a = ac(); if (!a || SFX.mute) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.value = f;
  g.gain.setValueAtTime(0, a.currentTime + t0); g.gain.linearRampToValueAtTime(vol || 0.14, a.currentTime + t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + t0 + dur);
  o.connect(g); g.connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + dur + 0.05);
}
export const SFX = {
  mute: store.get('mute', false),
  tap() { tone(520, 0, 0.07, 'triangle', 0.07); },
  talk() { tone(380 + Math.random() * 60, 0, 0.05, 'triangle', 0.04); },
  ember() { tone(660, 0, 0.14, 'sine'); tone(990, 0.09, 0.22, 'sine'); },                      // 불씨 톡
  wrong() { tone(220, 0, 0.18, 'triangle', 0.1); },
  door() { [196, 247, 294].forEach((f, i) => tone(f, i * 0.22, 0.9, 'sine', 0.13)); },         // 문 열림
  bell() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.28, 1.6, 'sine', 0.16)); },   // 점등 종소리
  toggle() { SFX.mute = !SFX.mute; store.set('mute', SFX.mute); return SFX.mute; }
};

/** 숫자가 차오르는 연출 */
export function countUp(el, to, ms) {
  const from = Number(el.dataset.n) || 0; el.dataset.n = to;
  if (window.__LT_AUTO || from === to) { el.textContent = to; return; }
  const t0 = performance.now(), d = ms || 900;
  (function step(t) { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); })(t0);
}
/** 4/7(월) 같은 날짜 글 */
export function dayLabel(d) { const x = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)); return (x.getMonth() + 1) + '/' + x.getDate() + '(' + '일월화수목금토'[x.getDay()] + ')'; }
export const FUEL = { duty: ['🔥', '책임'], wis: ['📘', '지혜'], heart: ['💛', '마음'], team: ['🤝', '협동'] };
