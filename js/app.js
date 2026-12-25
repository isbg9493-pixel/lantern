/**
 * 열두 등불 — 학생 화면
 *
 * 흐름(PLAN §3):  boot → 체크보드 로그인(이어짐 | 이름 → 비밀번호) → 캐릭터 고르기(처음만) → 오프닝(처음만)
 *                → 🗺️ 세계 지도 ─[열린 마을]→ 🏘️ 마을(3D | 간단 보기) → 사람에게 말 걸기 → 퀘스트 → 불씨
 * 학생이 읽는 것: lantern/cfg·pub·quests(반 공용) + 자기 기록(done·me·vote·letter·fb) + 자기 체크(체크보드). 남의 기록은 읽지 않는다.
 * 화면 글은 존댓말, 5학년이 읽을 수 있게. 마을 사람 대사만 말투를 살린다(stages/*.js).
 */
import { HUB, initHub, login, logout, hasPin, earn } from './hub.js';
import { $, esc, nl2br, h, toast, sheet, ask, SFX, store, dayLabel, FUEL } from './ui.js';
import { play, cutscene } from './talk.js';
import { avatar, scene, paint as bgArt } from './art.js';
import { drawMap } from './map2d.js';
import { WORLD, stageOf, bgOf } from '../stages/index.js';
import { studentFuel, dayInfo, capOf, avgProblem } from './calc.js';

const A = {
  cfg: undefined, pub: null, quests: {}, done: {}, me: undefined, vote: null, letter: null, fb: null, legacy: {}, hist: {}, boards: {}, meta: {},
  my: { checks: {}, days: {}, skip: {} }, stage: null, V: null, VM: null, view: store.get('view', 'map'), simple: store.get('simple', false),
  near: null, talking: false, denied: false, booted: false, got: {}
};
window.__A = A;   // 시험·디버그용

/* ================= 시작 ================= */
boot();
async function boot() {
  try { await initHub(); }
  catch (e) { console.error(e); $('boot').innerHTML = '<div class="boot-card"><h1>🏮 열두 등불</h1><p>연결하지 못했어요.<br>인터넷을 확인하고 다시 열어 주세요.</p><button class="btn primary" onclick="location.reload()">다시 열기</button></div>'; return; }
  if (HUB.demo) document.body.classList.add('is-demo');
  if (HUB.sid) enter(); else showLogin();
}

/* ---------- 로그인 (체크보드와 같은 이름·비밀번호) ---------- */
function showLogin() {
  $('boot').hidden = true; $('main').hidden = true; const el = $('login'); el.hidden = false;
  el.innerHTML = '<div class="login-card"><div class="login-art">' + bgArt(bgOf('s01'), 0.55) + '</div><h1>열두 등불</h1><p class="sub">내 이름을 눌러 주세요</p><div class="name-grid">' +
    HUB.roster.map((r) => '<button class="name-btn" data-s="' + r.sid + '"><i>' + r.no + '</i>' + esc(r.name) + '</button>').join('') + '</div>' +
    (HUB.roster.length ? '' : '<p class="note">아직 명단이 없어요. 선생님께 알려 주세요.</p>') + '<p class="note">체크보드와 같은 비밀번호를 써요.</p></div>';
  el.querySelectorAll('.name-btn').forEach((b) => b.addEventListener('click', () => pinFlow(b.dataset.s)));
}
async function pinFlow(sid) {
  SFX.tap();
  if (HUB.demo) { await login(sid, ''); return enter(); }
  const isNew = !(await hasPin(sid)), name = (HUB.rmap[sid] || {}).name || '';
  let first = '';
  const s = sheet('<h2 class="sh-title">' + esc(name) + '</h2><p class="pin-msg" id="pinMsg"></p><div class="pin-dots" id="pinDots"><i></i><i></i><i></i><i></i></div><div class="pin-pad" id="pinPad">' +
    [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '←'].map((k) => (k === '' ? '<span></span>' : '<button class="pin-key" data-k="' + k + '">' + k + '</button>')).join('') + '</div><button class="btn ghost wide" data-close>다른 이름 고르기</button>', { cls: 'small' });
  const msg = s.el.querySelector('#pinMsg'), dots = [...s.el.querySelectorAll('#pinDots i')]; let v = '';
  const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('bad', !!bad); };
  say(isNew ? '처음이에요. 비밀번호 숫자 4개를 정해요.' : '비밀번호 숫자 4개를 눌러요.');
  const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < v.length));
  const fail = (t) => { v = ''; paint(); say(t, true); SFX.wrong(); s.el.classList.add('shake'); setTimeout(() => s.el.classList.remove('shake'), 400); };
  s.el.querySelectorAll('.pin-key').forEach((b) => b.addEventListener('click', async () => {
    const k = b.dataset.k; SFX.tap();
    if (k === '←') { v = v.slice(0, -1); return paint(); }
    if (v.length >= 4) return; v += k; paint(); if (v.length < 4) return;
    if (isNew && !first) { first = v; v = ''; paint(); return say('한 번 더 눌러요.'); }
    if (isNew && first !== v) { first = ''; return fail('두 번이 달라요. 처음부터 다시 정해요.'); }
    say('확인하고 있어요…');
    const r = await login(sid, v);
    if (r === true) { s.close(); enter(); }
    else if (r === 'easy') { first = ''; fail('너무 쉬운 번호예요. 다른 번호로 정해요.'); }
    else fail(isNew ? '이미 비밀번호가 있어요. 그 번호를 눌러요.' : '비밀번호가 달라요. 다시 눌러요.');
  }));
}

/* ---------- 입장: 자료 듣기 ---------- */
function enter() {
  $('boot').hidden = false; $('boot').innerHTML = '<div class="boot-card"><div class="spin"></div><p>마을로 가는 중이에요…</p></div>'; $('login').hidden = true;
  const sid = HUB.sid, L = (p, set, key, fatal) => HUB.on(p, (v) => { set(v); A.got[key] = true; changed(); }, () => { A.got[key] = true; if (fatal) A.denied = true; changed(); });
  L('lantern/cfg', (v) => { A.cfg = v || null; A.stage = v ? stageOf(v.stage) : null; }, 'cfg', true);
  L('lantern/pub', (v) => { A.pub = v || null; }, 'pub');
  L('lantern/quests', (v) => { A.quests = v || {}; }, 'quests');
  L('lantern/done/' + sid, (v) => { A.done = v || {}; }, 'done');
  L('lantern/me/' + sid, (v) => { A.me = v || {}; }, 'me');
  L('lantern/vote/' + sid, (v) => { A.vote = v || null; }, 'vote');
  L('lantern/letter/' + sid, (v) => { A.letter = v || null; }, 'letter');
  L('lantern/fb/' + sid, (v) => { A.fb = v || null; }, 'fb');
  L('lantern/legacy', (v) => { A.legacy = v || {}; }, 'legacy');
  L('lantern/hist', (v) => { A.hist = v || {}; }, 'hist');
  L('meta', (v) => { A.meta = v || {}; }, 'meta');
  L('boards', (v) => { A.boards = v || {}; watchBoards(); }, 'boards');
  setInterval(() => { watchBoards(); changed(); }, 60000);     // 자정이 지나면 '오늘'이 바뀐다
  setTimeout(() => { ['cfg', 'me', 'quests', 'done', 'boards', 'meta', 'pub'].forEach((k) => { A.got[k] = true; }); changed(); }, 6000);
}
/* 오늘 내가 할 보드(매일 보드 + 오늘 날짜 과제)의 '내 체크'만 듣는다 → 🔥 책임 불씨 */
const bOff = {}; let bDay = '';
function watchBoards() {
  const sid = HUB.sid, day = HUB.today();
  if (day !== bDay) { Object.keys(bOff).forEach((k) => { bOff[k](); delete bOff[k]; }); A.my = { checks: {}, days: {}, skip: {} }; bDay = day; }
  const want = Object.keys(A.boards).filter((b) => { const x = A.boards[b]; return x && !(x.pubAt > HUB.now()) && (x.daily ? !x.archived : x.date === day); });
  Object.keys(bOff).forEach((b) => { if (want.indexOf(b) < 0) { bOff[b](); delete bOff[b]; delete A.my.checks[b]; delete A.my.days[b]; } });
  want.forEach((b) => {
    if (bOff[b]) return;
    const daily = !!A.boards[b].daily;
    const o1 = HUB.on(daily ? 'days/' + b + '/' + day + '/' + sid : 'checks/' + b + '/' + sid, (v) => {
      if (daily) { if (v) A.my.days[b] = { [day]: { [sid]: v } }; else delete A.my.days[b]; } else { if (v) A.my.checks[b] = { [sid]: v }; else delete A.my.checks[b]; }
      changed();
    }, () => {});
    const o2 = HUB.on('skip/' + b + '/' + sid, (v) => { if (v) A.my.skip[b] = { [sid]: true }; else delete A.my.skip[b]; changed(); }, () => {});
    bOff[b] = () => { o1(); o2(); };
  });
}

let chT = 0;
function changed() { clearTimeout(chT); chT = setTimeout(route, 60); }
const ready = () => ['cfg', 'me', 'quests', 'done', 'boards', 'meta'].every((k) => A.got[k]);

/* ================= 계산 도우미 ================= */
const info = () => (A.cfg ? dayInfo(A.cfg, A.meta, HUB.today(), HUB.CC) : { list: [], idx: 0, live: false, over: false });
const dayDef = () => { const d = ((A.stage || {}).test || {}).days || [], i = info().idx; return d[Math.min(d.length, Math.max(1, i)) - 1] || null; };
/** 퀘스트 정의: 스테이지 파일 + 선생님이 더한 것(lantern/quests 에만 있음) */
function qdef(qid) {
  const s = (A.stage || {}).quests || {}, d = A.quests[qid];
  if (s[qid]) return Object.assign({ id: qid }, s[qid], d ? { day: d.day || s[qid].day, on: d.on } : { on: s[qid].kind === 'duty' });
  if (d) return { id: qid, day: d.day, npc: d.npc || 'aron', kind: d.kind, type: d.proof === 'text' ? 'text' : 'check', title: d.title, text: d.text || '', on: d.on, custom: true, min: 2, max: 200,
    talk: [{ who: d.npc || 'aron', t: '부탁이 하나 있어요.\n' + (d.title || '') }], talkDone: [{ who: d.npc || 'aron', t: '고마워요! 불씨가 하나 생겼어요.' }] };
  return null;
}
const isDone = (q) => (q.type === 'vote' ? !!A.vote : q.type === 'fb' ? !!A.fb : !!(A.done[q.id] && !A.done[q.id].back));
/** 오늘까지 열린 퀘스트 (날짜순) */
function openQuests() {
  const idx = info().idx, ids = Object.keys((A.stage || {}).quests || {}).concat(Object.keys(A.quests).filter((k) => !((A.stage || {}).quests || {})[k]));
  return ids.map(qdef).filter((q) => q && q.kind !== 'duty' && q.on === true && Number(q.day) <= idx).sort((a, b) => a.day - b.day);
}
function myFuel() {
  const sid = HUB.sid, cap = capOf(A.cfg);
  const f = studentFuel({ CC: HUB.CC, cfg: A.cfg, quests: A.quests, boards: A.boards, checks: A.my.checks, days: A.my.days, skip: A.my.skip, done: { [sid]: A.done } }, sid, HUB.today());
  return Object.assign(f, { cap, capSum: cap.duty + cap.wis + cap.heart });
}
const gauge = () => { const p = A.pub || {}, t = Number((A.cfg || {}).target) || Number(p.target) || 1; return { total: Number(p.total) || 0, target: t, p: Math.min(1, (Number(p.total) || 0) / t) }; };
const seen = (k) => !!((A.me || {}).seen || {})[k];
const markSeen = (k) => { A.me = A.me || {}; A.me.seen = Object.assign({}, A.me.seen, { [k]: true }); return HUB.set('lantern/me/' + HUB.sid + '/seen/' + k, true).catch(() => {}); };
const vars = () => ({ n: (A.pub || {}).n || HUB.roster.length, name: HUB.name });

/* ================= 길 찾기(어느 화면을 보여 줄까) ================= */
let routing = false, again = false;
async function route() {
  if (!ready()) return;
  if (routing) { again = true; if (!$('main').hidden) paint(); return; }   // 이야기를 보는 중에도 숫자는 바로 고친다
  routing = true;
  try {
    if (A.denied) return wall('🛡️', '선생님께 알려 주세요', '마을 문이 잠겨 있어요.\n선생님이 체크보드에서 규칙을 새로 게시하면 열려요.');
    if (!A.cfg || !A.stage) return wall('🌫️', '아직 마을이 열리지 않았어요', '선생님이 문을 열면 시작해요.');
    if (!A.me.ch) { await pickChar(true); }
    if (!seen('op')) { $('boot').hidden = true; await cutscene(withBg(A.stage.opening), vars()); await markSeen('op'); }
    showMain();
    await storyBeats();
  } finally { routing = false; if (again) { again = false; changed(); } }
}
/** 컷신 장면 가운데 마을이 나오는 것(arrive·village)은 이 마을의 배경 그림으로 바꾼다 — arrive 는 아직 불이 꺼진 저녁 */
const withBg = (frames) => frames.map((f) => (f.art === 'arrive' ? Object.assign({}, f, { bg: bgOf(A.cfg.stage), o: { p: 0.12 } }) : f.art === 'village' ? Object.assign({}, f, { bg: bgOf(A.cfg.stage) }) : f));
function wall(icon, title, text) {
  $('main').hidden = true; $('login').hidden = true; const b = $('boot'); b.hidden = false;
  b.innerHTML = '<div class="boot-card"><div class="wall-ic">' + icon + '</div><h1>' + esc(title) + '</h1><p>' + nl2br(text) + '</p><button class="btn ghost" id="wallOut">다른 이름으로 들어가기</button></div>';
  $('wallOut').addEventListener('click', async () => { await logout(); location.reload(); });
}

/* ---------- 캐릭터 고르기 ---------- */
async function pickChar(first) {
  $('boot').hidden = true;
  let thumbs = {};
  try { A.VM = A.VM || await import('./village.js'); thumbs = A.VM.charThumbs([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 160); } catch (e) { console.warn(e); }
  return new Promise((res) => {
    let pick = A.me.ch || ((HUB.no - 1) % 12) + 1;
    const s = sheet('<h2 class="sh-title">' + (first ? '길잡이 모습을 골라요' : '모습 바꾸기') + '</h2><p class="sh-sub">' + esc(HUB.name) + ' 길잡이님, 마을에서 이 모습으로 다녀요.</p><div class="ch-grid">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => '<button class="ch-btn" data-n="' + n + '" aria-label="' + n + '번 모습">' + (thumbs[n] ? '<img alt="" src="' + thumbs[n] + '">' : '<b>' + n + '</b>') + '</button>').join('') +
      '</div><button class="btn primary wide" id="chOk">이 모습으로 할게요</button>', { lock: first, onClose: () => res() });
    const paint = () => s.el.querySelectorAll('.ch-btn').forEach((b) => b.classList.toggle('on', +b.dataset.n === pick));
    s.el.querySelectorAll('.ch-btn').forEach((b) => b.addEventListener('click', () => { pick = +b.dataset.n; SFX.tap(); paint(); }));
    s.el.querySelector('#chOk').addEventListener('click', async () => { A.me.ch = pick; await HUB.set('lantern/me/' + HUB.sid + '/ch', pick).catch(() => toast('저장하지 못했어요. 다시 해 볼까요?')); if (A.V) A.V.setPlayer(pick); s.close(); });
    paint();
  });
}

/* ================= 본 화면 ================= */
function showMain() {
  $('boot').hidden = true; $('login').hidden = true; $('main').hidden = false;
  if (!A.booted) { A.booted = true; bindMain(); }
  if (A.view === 'town') showTown(); else showMap();
  paint();
}
function bindMain() {
  $('btnMap').addEventListener('click', () => { SFX.tap(); showMap(); });
  $('btnTodo').addEventListener('click', () => { SFX.tap(); todoSheet(); });
  $('btnDiary').addEventListener('click', () => { SFX.tap(); diarySheet(); });
  $('btnMenu').addEventListener('click', () => { SFX.tap(); menuSheet(); });
  $('pill').addEventListener('click', () => { SFX.tap(); gaugeSheet(); });
  $('fuel').addEventListener('click', () => { SFX.tap(); fuelSheet(); });
  $('talkBtn').addEventListener('click', () => { if (A.near) onTalk(A.near); });
  bindJoy(); bindKeys();
}
/* ---------- 키보드 (컴퓨터·키보드 붙인 패드) ----------
   마을: WASD·방향키 걷기, Q·E 둘러보기, Shift 달리기, Space·Enter 말 걸기 (걷기·말 걸기는 village.js 가 받는다)
   여기서는 화면을 바꾸는 키만: M 지도 ↔ 마을, T 오늘 할 일, 지도에서 Enter·Space 들어가기. 글을 쓰는 중이거나 창이 떠 있으면 아무것도 안 한다 */
const uiBusy = () => A.talking || !!document.querySelector('.sheet-back, .talk, .cut');
function bindKeys() {
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) document.body.classList.add('kbd');
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('#top button, #dock button, #talkBtn'); if (b) b.blur(); });      // 누른 단추에 초점이 남으면 Space 가 그 단추를 또 누른다
  window.addEventListener('keydown', (e) => {
    if ($('main').hidden || e.repeat || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test((e.target || {}).tagName || '') || uiBusy()) return;
    const k = e.key.toLowerCase();
    if (k === 'm') { SFX.tap(); if (A.view === 'map') showTown(); else showMap(); }
    else if (k === 't') { SFX.tap(); todoSheet(); }
    else if ((k === 'enter' || k === ' ') && A.view === 'map') { e.preventDefault(); SFX.tap(); showTown(); }
    else return;
    document.body.classList.add('kbd');
  });
}
function showMap() {
  A.view = 'map'; store.set('view', 'map'); if (A.V) A.V.stop();
  document.body.dataset.view = 'map'; paint();
}
async function showTown() {
  A.view = 'town'; store.set('view', 'town'); document.body.dataset.view = A.simple ? 'list' : 'town';
  if (!A.simple) {
    try {
      A.VM = A.VM || await import('./village.js');
      if (!A.VM.webglOK()) throw new Error('no webgl');
      if (!A.V) A.V = A.VM.createVillage($('gl'), A.stage, { ch: A.me.ch, onTalk, onNear: (k) => { A.near = k; paintNear(); }, busy: uiBusy, onKey: () => document.body.classList.add('kbd') });
      A.V.start();
    } catch (e) { console.warn('[3D] 간단 보기로 바꿉니다', e); A.simple = true; document.body.dataset.view = 'list'; }
  }
  paint();
}

/* ---------- 그리기 ---------- */
function paint() {
  if ($('main').hidden || !A.cfg || !A.stage) return;
  const g = gauge(), inf = info(), d = dayDef(), f = myFuel(), lit = !!A.cfg.lit;
  // 위 줄: 등불 게이지 + 오늘 내 불씨
  const dayTxt = inf.idx ? (inf.over ? '기간 끝' : inf.idx + '일째') : '';
  $('pillName').textContent = '🏮 ' + (innerWidth < 560 && dayTxt ? dayTxt : A.stage.name + (dayTxt ? ' · ' + dayTxt : ''));   // 휴대폰은 좁아서 날짜만
  $('pillBar').style.width = (g.p * 100).toFixed(1) + '%'; $('pillNum').textContent = g.total + ' / ' + g.target;
  $('pill').classList.toggle('full', g.p >= 1);
  $('fuel').innerHTML = '<span>오늘 내 불씨</span><b>' + f.sum + '</b><small>/ ' + f.capSum + '</small>';
  // 아래 단추
  const todo = openQuests().filter((q) => !isDone(q)).length + (inf.live && f.duty < f.cap.duty ? 1 : 0);
  $('todoN').textContent = todo || ''; $('todoN').hidden = !todo;
  $('btnDiary').hidden = !A.cfg.gateOpen;
  // 지도
  if (A.view === 'map') {
    const litMap = {}; Object.keys(A.hist || {}).forEach((se) => Object.keys(A.hist[se] || {}).forEach((st) => { if ((A.hist[se][st] || {}).lit) litMap[st] = true; }));
    if (lit) litMap[A.cfg.stage] = true;
    drawMap($('mapv'), { world: WORLD, open: A.cfg.stage, lit: litMap, p: lit ? 1 : g.p, sub: lit ? '등불이 다시 켜졌어요' : '불씨 ' + g.total + ' / ' + g.target }, () => { SFX.tap(); showTown(); });
  }
  // 마을 3D
  const marks = npcMarks();
  if (A.V && A.view === 'town' && !A.simple) {
    A.V.setGauge(g.p);
    const pl = (A.pub || {}).pillars, mx = pl ? Math.max(1, ...[1, 2, 3, 4].map((i) => (pl.best || {})[i] || 0)) : 1;
    A.V.setState({ marks, gate: inf.idx >= (A.cfg.gateDay || 99), gateOpen: !!A.cfg.gateOpen, lit, pillars: [1, 2, 3, 4].map((i) => (pl ? ((pl.best || {})[i] || 0) / mx : 0) * (inf.idx >= 2 ? 1 : 0)) });
  }
  if (A.view === 'town' && A.simple) paintList(marks, g, d, inf);
  paintNear();
}
function npcMarks() {
  const m = {}, inf = info(), f = myFuel();
  openQuests().forEach((q) => { if (!isDone(q)) m[q.npc] = 'todo'; });
  if (inf.live && f.duty < f.cap.duty) m.hanul = 'todo';
  return m;
}
function paintNear() {
  const b = $('talkBtn'), k = A.view === 'town' && !A.simple && !A.talking ? A.near : null;
  if (!k) { b.hidden = true; return; }
  const n = (A.stage.npcs || {})[k];
  b.textContent = k === 'lantern' ? '🏮 등불 살펴보기' : k === 'gate' ? '🚪 문 살펴보기' : '💬 ' + (n ? n.name : '') + '에게 말 걸기';
  b.hidden = false;
}
/* 간단 보기: 3D 없이 목록으로 (휴대폰·느린 기기·전자칠판) */
function paintList(marks, g, d, inf) {
  const st = A.stage, row = (key, icon, name, sub, mark) => '<button class="p-row" data-k="' + key + '"><span class="p-face">' + icon + '</span><span class="p-txt"><b>' + esc(name) + '</b><small>' + esc(sub) + '</small></span>' + (mark ? '<i class="p-mark">!</i>' : '<i class="p-go">›</i>') + '</button>';
  let html = '<div class="l-art">' + bgArt(bgOf(A.cfg.stage), A.cfg.lit ? 1 : g.p) + '</div><div class="l-body"><h2>' + esc(st.name) + (d ? ' · ' + esc(d.title) : '') + '</h2>';
  html += '<p class="l-sub">' + (A.cfg.lit ? '등불이 다시 켜졌어요.' : inf.live ? '만나고 싶은 사람을 눌러요.' : inf.idx === 0 ? dayLabel(A.cfg.start) + '에 시작해요.' : '오늘은 쉬는 날이에요. 둘러볼 수 있어요.') + '</p><div class="p-list">';
  html += row('lantern', '🏮', '광장 등불', '불씨 ' + g.total + ' / ' + g.target, false);
  Object.keys(st.npcs).forEach((k) => { const n = st.npcs[k]; if (!n.pos && !n.on) return; html += row(k, avatar(k, { sleep: k === 'dasom' && !A.cfg.lit }), n.name, n.job, !!marks[k]); });
  if (inf.idx >= (A.cfg.gateDay || 99)) html += row('gate', '🚪', '모두의 문', A.cfg.gateOpen ? '문이 열렸어요' : '손자국이 가득한 돌문', false);
  html += '</div></div>';
  const el = $('listv'); el.innerHTML = html;
  el.querySelectorAll('.p-row').forEach((b) => b.addEventListener('click', () => { SFX.tap(); onTalk(b.dataset.k); }));
}

/* ---------- 조이스틱 ---------- */
function bindJoy() {
  const j = $('joy'), k = j.firstElementChild; let id = null, cx = 0, cy = 0;
  const set = (x, y) => { k.style.transform = 'translate(' + x * 34 + 'px,' + y * 34 + 'px)'; if (A.V) A.V.joy(x, y); };
  j.addEventListener('pointerdown', (e) => { id = e.pointerId; const r = j.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; try { j.setPointerCapture(id); } catch (x) {} mv(e); });
  const mv = (e) => { if (e.pointerId !== id) return; let x = (e.clientX - cx) / 46, y = (e.clientY - cy) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } set(x, y); };
  j.addEventListener('pointermove', mv);
  const end = (e) => { if (e.pointerId !== id) return; id = null; set(0, 0); };
  j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
}

/* ================= 이야기 진행 ================= */
/* 들어올 때마다 '아직 안 본 장면'을 차례로 보여 준다: 첫 인사 → 오늘의 장면 → 문 열림 → 점등 */
let beating = false;
async function storyBeats() {
  if (beating || A.talking || A.view !== 'town') return; beating = true;
  try {
    const st = A.stage, inf = info(), d = dayDef();
    if (!seen('hello')) { await say(st.hello); await markSeen('hello'); }
    if (d && inf.idx >= 1 && !seen('d' + d.n)) { await say(d.scene); await markSeen('d' + d.n); }
    const step = Math.min(4, Math.floor(gauge().p * 4));
    if (step >= 1 && !seen('st' + step) && st.steps[step]) { toast('🔥 ' + st.steps[step], 3600); SFX.ember(); await markSeen('st' + step); }
    if (A.cfg.gateOpen && !seen('gate')) { await diaryShow(true); await markSeen('gate'); }
    if (A.cfg.lit && !seen('lit')) {
      SFX.bell(); await cutscene(withBg([{ art: 'village', o: { p: 0.3 }, t: '불씨가 한 줄로 광장에 모였어요.' }, { art: 'village', o: { p: 1 }, t: st.name + '의 등불이\n다시 켜졌어요!', last: '할머니 만나기' }]), vars());
      await say(st.finale.granny); await markSeen('lit'); paint();
    }
    if (A.cfg.voteRes && !seen('vres')) { const o = (st.quests.d5_vote || {}).opts || {}, w = o[A.cfg.voteRes]; if (w) toast(w[0] + ' ' + w[1] + '이 열렸어요! 지도를 봐요.', 4200); await markSeen('vres'); }
  } finally { beating = false; }
}
async function say(lines, opt) { A.talking = true; paintNear(); try { await play(lines, A.stage, vars(), opt); } finally { A.talking = false; paintNear(); } }

/* ---------- 말 걸기 ---------- */
async function onTalk(key) {
  if (A.talking) return;
  const st = A.stage, inf = info();
  if (key === 'lantern') { await say(st.lantern); return gaugeSheet(); }
  if (key === 'gate') {
    if (A.cfg.gateOpen) return diaryShow(false);
    return say((A.pub || {}).gateDate ? st.gate.ready : st.gate.wait, null);
  }
  if (key === 'dasom') return say(A.cfg.lit ? st.finale.awake : st.sleeping, { sleep: !A.cfg.lit });
  const mine = openQuests().filter((q) => q.npc === key), todo = mine.filter((q) => !isDone(q));
  const duty = key === 'hanul' ? qdef('duty') : null;
  if (todo.length === 1 && !duty) return runQuest(todo[0]);
  if (!todo.length && !duty) {
    const last = mine[mine.length - 1];
    return say(last ? last.talkDone : [{ who: key, t: inf.idx === 0 ? '어서 오렴. 곧 할 일이 생길 거야.' : '오늘은 부탁할 일이 없어.\n내일 또 들러 주렴.' }]);
  }
  // 부탁이 여럿이면 고르게 한다
  const list = (duty ? [duty] : []).concat(todo);
  if (list.length === 1) return runQuest(list[0]);
  const s = sheet('<h2 class="sh-title">' + esc(st.npcs[key].name) + '의 부탁</h2><div class="q-list">' + list.map(qCard).join('') + '</div>');
  bindCards(s);
}
const KIND = { duty: ['🔥', '책임'], wis: ['📘', '지혜'], heart: ['💛', '마음'], none: ['🗳️', '함께'] };
function qCard(q) {
  const done = q.kind === 'duty' ? myFuel().duty >= capOf(A.cfg).duty : isDone(q), n = (A.stage.npcs || {})[q.npc] || {}, k = KIND[q.kind] || KIND.none;
  const late = q.kind !== 'duty' && Number(q.day) < info().idx && !done;
  return '<button class="q-card' + (done ? ' done' : '') + '" data-q="' + q.id + '"><span class="q-face">' + avatar(q.npc) + '</span><span class="q-txt"><b>' + esc(q.title) + '</b><small>' + esc(n.name || '') + ' · ' + k[0] + ' ' + k[1] + (late ? ' · 밀린 일' : '') +
    (q.kind === 'duty' ? ' · ' + myFuel().duty + '/' + capOf(A.cfg).duty : '') + '</small></span><i class="q-st">' + (done ? '✓ 완수' : '하러 가기') + '</i></button>';
}
function bindCards(s) { s.el.querySelectorAll('.q-card').forEach((b) => b.addEventListener('click', () => { SFX.tap(); s.close(); runQuest(qdef(b.dataset.q)); })); }

/* ================= 퀘스트 ================= */
async function runQuest(q) {
  if (!q) return;
  const inf = info(), done = q.kind !== 'duty' && isDone(q);
  if (done) { await say(q.talkDone); return doneSheet(q); }
  if (!(q.kind === 'duty' && myFuel().duty >= 1)) await say(q.talk);     // 불씨 당번은 오늘 하나라도 했으면 인사를 건너뛴다
  if (!A.cfg.open) return toast('지금은 마을이 닫혀 있어요.');
  if (!inf.live && q.kind !== 'none') return toast(inf.idx === 0 ? dayLabel(A.cfg.start) + '부터 할 수 있어요.' : '오늘은 쉬는 날이에요. 학교 가는 날에 해요.');
  const F = FORMS[q.type] || FORMS.check; F(q);
}
function head(q) {
  const k = KIND[q.kind] || KIND.none;
  return '<div class="qh"><span class="q-face">' + avatar(q.npc) + '</span><div><span class="chip k-' + q.kind + '">' + k[0] + ' ' + k[1] + ' 불씨</span><h2 class="sh-title">' + esc(q.title) + '</h2></div></div><p class="q-text">' + nl2br(q.text || '') + '</p>';
}
/** 완수 저장 (창을 닫기 전) → 저장하기 전의 내 불씨를 돌려준다 */
async function saveDone(q, v, extra) {
  const rec = { at: HUB.now() }; if (v != null) rec.v = v;
  const before = myFuel();
  await HUB.update(Object.assign({ ['lantern/done/' + HUB.sid + '/' + q.id]: rec }, extra || {}));
  A.done = Object.assign({}, A.done, { [q.id]: rec });
  return before;
}
/** 창을 닫은 뒤: 불씨 연출 → MKL → 마무리 대사 */
async function celebrate(q, before) {
  const capped = (q.kind === 'wis' && before.wis >= before.cap.wis) || (q.kind === 'heart' && before.heart >= before.cap.heart);
  SFX.ember(); ember(capped ? '오늘 ' + KIND[q.kind][1] + ' 불씨는 다 모았어요' : KIND[q.kind][0] + ' ' + KIND[q.kind][1] + ' 불씨 +1');
  earn(q.title, q.id).then((r) => { if (r && r.got > 0) setTimeout(() => toast('💰 MKL +' + r.got), 1400); });
  paint(); await say(q.talkDone);
}
/** 폼에서 쓰는 한 줄: 저장하고, 끝나면 축하 */
const complete = (q, v, extra) => saveDone(q, v, extra).then((bf) => () => celebrate(q, bf));
function ember(text) {
  const e = h('<div class="ember"><i>🔥</i><b>' + esc(text) + '</b></div>'); document.body.appendChild(e); setTimeout(() => e.remove(), 1900);
}
/* 폼 창을 띄울 때마다: 무언가 고치면 앞의 오류 글을 지운다 */
document.addEventListener('input', (e) => { const sh = e.target.closest && e.target.closest('.sheet'); const er = sh && sh.querySelector('.f-err'); if (er) er.hidden = true; });
document.addEventListener('click', (e) => { const o = e.target.closest && e.target.closest('.opt, .fr, .pickchip, .vote, .star'); const sh = o && o.closest('.sheet'); const er = sh && sh.querySelector('.f-err'); if (er) er.hidden = true; });
const fail = (s, m) => { const el = s.el.querySelector('.f-err'); if (el) { el.textContent = m; el.hidden = false; } SFX.wrong(); };
const busyBtn = (b, on) => { b.disabled = on; b.classList.toggle('busy', on); };
/** 저장(fn) → 창 닫기 → fn 이 돌려준 '뒤풀이'(연출·대사). 저장이 안 되면 창을 그대로 두고 알린다 */
async function guard(s, btn, fn) {
  busyBtn(btn, true); let after = null;
  try { after = await fn(); } catch (e) { console.warn(e); busyBtn(btn, false); fail(s, '저장하지 못했어요. 잠시 뒤에 다시 눌러 주세요.'); return false; }
  s.close(); if (typeof after === 'function') await after();
  return true;
}
const textForm = (q, ph) => '<textarea class="f-ta" id="fT" maxlength="' + (q.max || 200) + '" placeholder="' + esc(ph || q.hint || '') + '" rows="4"></textarea><div class="f-foot"><span class="f-err" hidden></span><span class="f-cnt" id="fC">0 / ' + (q.max || 200) + '</span></div>';
function bindCount(s, q) { const t = s.el.querySelector('#fT'), c = s.el.querySelector('#fC'); const up = () => { c.textContent = t.value.trim().length + ' / ' + (q.max || 200); }; t.addEventListener('input', up); up(); return t; }
const okBtn = (t) => '<button class="btn primary wide" id="fOk">' + (t || '다 했어요') + '</button>';

const FORMS = {
  /* 🔥 책임: 체크보드에서 저절로 센다 — 여기서는 지금 몇 개인지와 가는 길만 */
  duty(q) {
    const f = myFuel(), c = f.cap.duty;
    const s = sheet(head(q) + '<div class="duty-box"><div class="duty-dots">' + Array.from({ length: c }, (x, i) => '<i class="' + (i < f.duty ? 'on' : '') + '">🔥</i>').join('') + '</div><p>' +
      (f.duty >= c ? '오늘 책임 불씨를 다 모았어요!' : f.duty ? '오늘 ' + f.duty + '개 모았어요. ' + (c - f.duty) + '개 더 모을 수 있어요.' : '아직 오늘 체크한 일이 없어요.') + '</p></div>' +
      (HUB.demo ? '<button class="btn primary wide" id="demoChk">(데모) 오늘 할 일 하나 체크하기</button>' : '<a class="btn primary wide" href="../classcheck/" target="_blank" rel="noopener">✅ 체크보드 열기</a>') + '<button class="btn ghost wide" data-close>닫기</button>');
    const d = s.el.querySelector('#demoChk');
    if (d) d.addEventListener('click', async () => { await demoCheckOne(); s.close(); SFX.ember(); ember('🔥 책임 불씨 +1'); say(q.talkDone); });
  },
  tag(q) { return FORMS.text(q); },
  text(q) {
    const s = sheet(head(q) + textForm(q) + okBtn()), t = bindCount(s, q), b = s.el.querySelector('#fOk');
    b.addEventListener('click', () => { const v = t.value.trim(); if (v.length < (q.min || 2)) return fail(s, (q.min || 2) + '글자 이상 적어 주세요.'); guard(s, b, () => complete(q, v)); });
  },
  check(q) {
    const s = sheet(head(q) + '<span class="f-err" hidden></span>' + okBtn('했어요') + '<button class="btn ghost wide" data-close>나중에 할게요</button>'), b = s.el.querySelector('#fOk');
    b.addEventListener('click', () => guard(s, b, () => complete(q, 'ok')));
  },
  /* 기둥 둘 고르기 → 'b2h4' */
  pick2(q) {
    const P = A.stage.pillars, opts = (name) => '<div class="opt-col" data-g="' + name + '">' + P.map((p, i) => '<button class="opt" data-v="' + (i + 1) + '"><i>' + (i + 1) + '</i>' + esc(p) + '</button>').join('') + '</div>';
    const s = sheet(head(q) + '<h3 class="f-q">' + esc(q.askA) + '</h3>' + opts('b') + '<h3 class="f-q">' + esc(q.askB) + '</h3>' + opts('h') + '<span class="f-err" hidden></span>' + okBtn()), pick = { b: 0, h: 0 }, b = s.el.querySelector('#fOk');
    s.el.querySelectorAll('.opt-col').forEach((col) => col.querySelectorAll('.opt').forEach((o) => o.addEventListener('click', () => { SFX.tap(); pick[col.dataset.g] = +o.dataset.v; col.querySelectorAll('.opt').forEach((x) => x.classList.toggle('on', x === o)); })));
    b.addEventListener('click', () => { if (!pick.b || !pick.h) return fail(s, '두 가지를 모두 골라 주세요.'); guard(s, b, () => complete(q, 'b' + pick.b + 'h' + pick.h)); });
  },
  /* 평균 문제 — 학생·날짜마다 숫자가 다르다. 틀려도 다시 풀 수 있고, 맞히면 완수 */
  avg(q) {
    const pr = avgProblem(HUB.sid + HUB.today()), days = ['월', '화', '수', '목', '금']; let tries = 0;
    const s = sheet(head(q) + '<div class="avg-row">' + pr.nums.map((n, i) => '<div class="avg-cell"><small>' + days[i] + '</small><b>' + n + '</b><i>개</i></div>').join('') + '</div>' +
      '<label class="f-lab" for="fN">하루 평균은 몇 개일까요?</label><div class="num-row"><input class="f-num" id="fN" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off"><span>개</span></div><p class="f-hint" id="fH" hidden></p><span class="f-err" hidden></span>' + okBtn('답 내기')), b = s.el.querySelector('#fOk'), inp = s.el.querySelector('#fN'), hint = s.el.querySelector('#fH');
    b.addEventListener('click', () => {
      const v = Number(inp.value); if (!inp.value.trim() || !isFinite(v)) return fail(s, '숫자를 적어 주세요.');
      tries++;
      if (v !== pr.avg) { SFX.wrong(); hint.hidden = false; hint.textContent = tries === 1 ? '음, 다 더한 다음 날 수(5)로 나눠 볼래? 다시 해 보자.' : '다 더하면 ' + pr.sum + '개야. 이걸 5로 나누면?'; inp.value = ''; inp.focus(); return; }
      guard(s, b, () => complete(q, tries));
    });
  },
  /* 칭찬 쪽지 — 체크보드 칭찬 우체통 규칙 그대로(기록 praise + 받는 친구 편지함 inbox 를 한 번에) */
  praise(q) {
    const friends = HUB.roster.filter((r) => r.sid !== HUB.sid);
    const s = sheet(head(q) + '<h3 class="f-q">누구에게 보낼까요?</h3><div class="fr-grid">' + friends.map((r) => '<button class="fr" data-s="' + r.sid + '">' + esc(r.name) + '</button>').join('') + '</div><h3 class="f-q">무엇이 고마웠나요?</h3>' + textForm(q, '예: 내가 준비물을 안 가져왔을 때 빌려줘서 고마웠어.') +
      '<p class="f-note">친구의 체크보드 칭찬 우체통에 내 이름으로 도착해요. 선생님도 볼 수 있어요.</p>' + okBtn('쪽지 보내기')), t = bindCount(s, q), b = s.el.querySelector('#fOk'); let to = '';
    s.el.querySelectorAll('.fr').forEach((x) => x.addEventListener('click', () => { SFX.tap(); to = x.dataset.s; s.el.querySelectorAll('.fr').forEach((y) => y.classList.toggle('on', y === x)); }));
    b.addEventListener('click', () => {
      const v = t.value.trim(); if (!to) return fail(s, '받을 친구를 골라 주세요.'); if (v.length < (q.min || 5)) return fail(s, (q.min || 5) + '글자 이상 적어 주세요.');
      const pid = 'L' + HUB.now().toString(36) + Math.random().toString(36).slice(2, 6), now = HUB.now();
      guard(s, b, async () => {
        await HUB.update({ ['portal/praise/' + pid]: { from: HUB.sid, to, text: v, at: now, st: 'sent' }, ['portal/inbox/' + to + '/' + pid]: { text: v, from: HUB.name, at: now } });
        return complete(q, 'sent');
      });
    });
  },
  /* 고르거나 직접 쓰기 */
  memory(q) {
    const s = sheet(head(q) + '<div class="chip-grid">' + (q.opts || []).map((o) => '<button class="pickchip" data-v="' + esc(o) + '">' + esc(o) + '</button>').join('') + '</div><label class="f-lab" for="fT">직접 쓰기</label><input class="f-in" id="fT" maxlength="' + (q.max || 60) + '" placeholder="다른 일이 있으면 여기에 적어요"><span class="f-err" hidden></span>' + okBtn()), b = s.el.querySelector('#fOk'), t = s.el.querySelector('#fT'); let pick = '';
    s.el.querySelectorAll('.pickchip').forEach((x) => x.addEventListener('click', () => { SFX.tap(); pick = x.dataset.v; t.value = ''; s.el.querySelectorAll('.pickchip').forEach((y) => y.classList.toggle('on', y === x)); }));
    t.addEventListener('input', () => { if (t.value) { pick = ''; s.el.querySelectorAll('.pickchip').forEach((y) => y.classList.remove('on')); } });
    b.addEventListener('click', () => { const v = (t.value.trim() || pick); if (v.length < (q.min || 2)) return fail(s, '하나를 고르거나 적어 주세요.'); guard(s, b, () => complete(q, v)); });
  },
  /* 다음 길잡이에게 — 편지는 lantern/letter 에(선생님만 읽음), 완수 기록에는 '보냄'만 */
  letter(q) {
    const s = sheet(head(q) + textForm(q, '예: 아침에 체크보드부터 하면 하루가 편해. 그리고…') + '<p class="f-note">선생님이 읽고, 고른 편지는 이름 없이 다음 길잡이들에게 전해져요.</p>' + okBtn('편지 맡기기')), t = bindCount(s, q), b = s.el.querySelector('#fOk');
    if (A.letter && A.letter.text) { t.value = A.letter.text; t.dispatchEvent(new Event('input')); }
    b.addEventListener('click', () => { const v = t.value.trim(); if (v.length < (q.min || 10)) return fail(s, (q.min || 10) + '글자 이상 적어 주세요.'); guard(s, b, () => complete(q, 'sent', { ['lantern/letter/' + HUB.sid]: { text: v, at: HUB.now() } })); });
  },
  vote(q) {
    if (!A.cfg.vote) return toast('투표가 끝났어요.');
    const o = q.opts, s = sheet(head(q) + '<div class="vote-row">' + ['a', 'b'].map((k) => '<button class="vote" data-v="' + k + '"><i>' + o[k][0] + '</i><b>' + esc(o[k][1]) + '</b><small>' + esc(o[k][2]) + '</small></button>').join('') + '</div><p class="f-note">누가 무엇을 골랐는지는 아무도 볼 수 없어요. 결과는 선생님이 발표해요.</p><span class="f-err" hidden></span>' + okBtn('이 길로 정할게요')), b = s.el.querySelector('#fOk'); let v = A.vote || '';
    const pt = () => s.el.querySelectorAll('.vote').forEach((x) => x.classList.toggle('on', x.dataset.v === v));
    s.el.querySelectorAll('.vote').forEach((x) => x.addEventListener('click', () => { SFX.tap(); v = x.dataset.v; pt(); })); pt();
    b.addEventListener('click', () => { if (!v) return fail(s, '길을 하나 골라 주세요.'); guard(s, b, async () => { await HUB.set('lantern/vote/' + HUB.sid, v); A.vote = v; return () => { SFX.ember(); paint(); return say(q.talkDone); }; }); });
  },
  fb(q) {
    const s = sheet(head(q) + '<div class="stars" id="fS">' + [1, 2, 3, 4, 5].map((n) => '<button class="star" data-n="' + n + '" aria-label="별 ' + n + '개">★</button>').join('') + '</div>' + textForm({ max: 200 }, '좋았던 점, 불편했던 점을 적어 주세요.') + okBtn('보내기')), t = bindCount(s, { max: 200 }), b = s.el.querySelector('#fOk'); let n = 0;
    s.el.querySelectorAll('.star').forEach((x) => x.addEventListener('click', () => { SFX.tap(); n = +x.dataset.n; s.el.querySelectorAll('.star').forEach((y) => y.classList.toggle('on', +y.dataset.n <= n)); }));
    b.addEventListener('click', () => { if (!n) return fail(s, '별을 눌러 주세요.'); guard(s, b, async () => { const v = { star: n, text: t.value.trim(), at: HUB.now() }; await HUB.set('lantern/fb/' + HUB.sid, v); A.fb = v; return () => { paint(); return say(q.talkDone); }; }); });
  }
};
/* 데모에서만: 체크보드가 없으니 오늘 보드 하나를 대신 체크한다 */
async function demoCheckOne() {
  const day = HUB.today(), sid = HUB.sid, hw = await HUB.demoLib.ensureHw(HUB.db, day);
  const list = [['days/milk/' + day + '/' + sid, !!(A.my.days.milk)], ['days/food/' + day + '/' + sid, !!(A.my.days.food)], ['checks/' + hw + '/' + sid, !!(A.my.checks[hw])]].filter((x) => !x[1]);
  if (list.length) await HUB.set(list[0][0], { d: true, at: HUB.now(), by: 's' });
}
/* 이미 한 퀘스트: 내가 낸 것을 다시 보여 준다 (선생님이 돌려보냈으면 그 까닭도) */
function doneSheet(q) {
  const r = A.done[q.id] || {}, v = q.type === 'vote' ? '' : q.type === 'pick2' ? '' : typeof r.v === 'string' && r.v !== 'sent' && r.v !== 'ok' ? r.v : '';
  sheet(head(q) + '<div class="done-box">✓ 완수했어요' + (v ? '<p class="done-v">' + nl2br(v) + '</p>' : '') + '</div><button class="btn ghost wide" data-close>닫기</button>');
}

/* ================= 창들 ================= */
function todoSheet() {
  const inf = info(), d = dayDef(), list = openQuests(), duty = qdef('duty');
  const back = Object.keys(A.done).filter((k) => A.done[k] && A.done[k].back).map((k) => { const q = qdef(k); return q ? '<div class="back-box"><b>' + esc(q.title) + '</b> 다시 해 볼까요?<small>선생님: ' + esc(A.done[k].back) + '</small></div>' : ''; }).join('');
  const s = sheet('<h2 class="sh-title">📜 오늘 할 일</h2><p class="sh-sub">' + (inf.idx === 0 ? dayLabel(A.cfg.start) + '에 시작해요.' : (inf.live ? inf.idx + '일째' : '쉬는 날') + (d ? ' · ' + esc(d.title) : '')) + '</p>' + back +
    '<div class="q-list">' + (inf.idx >= 1 ? qCard(duty) : '') + list.filter((q) => !isDone(q)).map(qCard).join('') + list.filter(isDone).map(qCard).join('') + '</div>' +
    (inf.idx >= 1 ? '' : '<p class="f-note">마을은 미리 둘러볼 수 있어요.</p>'));
  bindCards(s);
}
function gaugeSheet() {
  const g = gauge(), p = A.pub || {}, k = p.kind || {}, mx = Math.max(1, k.duty || 0, k.wis || 0, k.heart || 0, k.team || 0), inf = info();
  const bars = ['duty', 'wis', 'heart', 'team'].map((x) => '<div class="g-row"><span>' + FUEL[x][0] + ' ' + FUEL[x][1] + '</span><div class="g-bar"><i class="k-' + x + '" style="width:' + (((k[x] || 0) / mx) * 100).toFixed(0) + '%"></i></div><b>' + (k[x] || 0) + '</b></div>').join('');
  const days = inf.list.filter((d) => (p.days || {})[d]).map((d, i) => { const x = p.days[d]; return '<li><span>' + (i + 1) + '일째 ' + dayLabel(d) + '</span><b>+' + x.sum + '</b>' + (x.gate ? '<i class="chip k-team">🚪 문</i>' : '') + '</li>'; }).join('');
  sheet('<h2 class="sh-title">🏮 광장 등불</h2><div class="g-big"><div class="g-ring" style="--p:' + (g.p * 100).toFixed(1) + '"><b>' + Math.floor(g.p * 100) + '%</b></div><p>우리 반이 모은 불씨<br><strong>' + g.total + '</strong> / ' + g.target + '</p></div>' + bars +
    (days ? '<ul class="g-days">' + days + '</ul>' : '<p class="f-note">아직 모인 불씨가 없어요. 선생님 화면이 켜지면 반 등불이 움직여요.</p>') +
    '<p class="f-note">🤝 협동 불씨는 모둠 모두가 불씨를 낸 날, 그리고 모두의 문이 열릴 때 생겨요.</p><button class="btn ghost wide" data-close>닫기</button>');
}
function fuelSheet() {
  const f = myFuel(), row = (k) => '<div class="f-row"><span>' + FUEL[k][0] + ' ' + FUEL[k][1] + '</span><div class="f-dots">' + Array.from({ length: f.cap[k] }, (x, i) => '<i class="' + (i < f[k] ? 'on' : '') + '"></i>').join('') + '</div><b>' + f[k] + ' / ' + f.cap[k] + '</b></div>';
  sheet('<h2 class="sh-title">오늘 내 불씨</h2><p class="sh-sub">한 사람이 하루에 낼 수 있는 불씨는 ' + f.capSum + '개까지예요. 여럿이 조금씩 날라야 등불이 켜져요.</p>' + row('duty') + row('wis') + row('heart') +
    '<p class="f-note">🔥 체크보드에서 할 일 해내기 · 📘 배움 퀘스트 · 💛 마음 퀘스트</p><button class="btn ghost wide" data-close>닫기</button>');
}
function diaryShow(first) {
  return new Promise((res) => {
    if (first) SFX.door();
    sheet('<div class="diary"><div class="diary-art">' + scene('gate', { open: true }) + '</div><h2 class="sh-title">📖 문 뒤에서 찾은 일기</h2><p class="diary-text">' + nl2br(A.stage.gate.diary) + '</p></div><button class="btn primary wide" data-close>덮기</button>', { onClose: async () => { if (first) await say(A.stage.gate.after); res(); } });
  });
}
function diarySheet() { if (A.cfg.gateOpen) diaryShow(false); else toast('아직 찾은 일기가 없어요.'); }
function menuSheet() {
  const s = sheet('<h2 class="sh-title">' + esc(HUB.name) + ' 길잡이님</h2><div class="m-list">' +
    '<button class="m-row" id="mSimple">' + (A.simple ? '🏘️ 마을 걸어 다니기(3D)로 보기' : '📋 간단 보기로 바꾸기') + '</button>' +
    '<button class="m-row" id="mChar">🧑 모습 바꾸기</button><button class="m-row" id="mSnd">' + (SFX.mute ? '🔈 소리 켜기' : '🔇 소리 끄기') + '</button>' +
    '<button class="m-row" id="mOp">🎞️ 처음 이야기 다시 보기</button>' +
    (HUB.demo ? '' : '<a class="m-row" href="../classcheck/">✅ 체크보드로 가기</a>') + '<button class="m-row danger" id="mOut">👋 다음 친구에게 넘기기(나가기)</button></div><button class="btn ghost wide" data-close>닫기</button>');
  const on = (id, fn) => s.el.querySelector('#' + id).addEventListener('click', () => { s.close(); fn(); });
  on('mSimple', () => { A.simple = !A.simple; store.set('simple', A.simple); if (A.V && A.simple) A.V.stop(); if (A.view === 'town') showTown(); else paint(); });
  on('mChar', () => pickChar(false)); on('mSnd', () => { toast(SFX.toggle() ? '소리를 껐어요.' : '소리를 켰어요.'); });
  on('mOp', () => cutscene(withBg(A.stage.opening), vars()));
  on('mOut', async () => { if (await ask('이 기기에서 나갈까요?\n다음에 들어올 때 비밀번호를 다시 눌러야 해요.', '나가기')) { await logout(); location.reload(); } });
}

// 마을에 들어설 때·자료가 바뀔 때마다 안 본 장면을 확인한다
let beatT = 0;
function afterPaint() { clearTimeout(beatT); beatT = setTimeout(() => { if (!$('main').hidden) storyBeats(); }, 400); }
new MutationObserver(afterPaint).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
