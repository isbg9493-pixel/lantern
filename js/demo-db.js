/**
 * 열두 등불 — 데모용 가짜 저장소 (서버 없이 이 브라우저 안에서만 돈다)
 *
 * 왜 있나: 선생님이 진짜 반 자료를 건드리지 않고 5일 치를 미리 돌려 볼 수 있게(demo.html), 그리고 화면 시험(tools/e2e.py)에 쓰려고.
 *  - 자료는 localStorage('lt_demo') 에 두고, 같은 브라우저의 다른 탭(학생·교실·교사 화면)과 BroadcastChannel 로 맞춘다.
 *  - 시계도 가짜다: localStorage('lt_demo_shift') 만큼 밀린 시각 → [다음 날로] 단추가 하루를 넘긴다.
 *  - 보안 규칙은 흉내 내지 않는다(누구나 읽고 쓴다). 규칙 시험은 tools/test.cjs 가 진짜 규칙 파일로 한다.
 *  - 한계: 두 탭이 0.1초 안에 잇달아 쓰면 앞의 것이 덮일 수 있다(localStorage 는 탭 사이에 조금 늦게 퍼진다). 사람이 누르는 속도에서는 괜찮다.
 * node 에서도 불러 쓴다(tools/sim5.mjs) — 그때는 store 를 넘겨 localStorage 대신 쓴다.
 */
import { ymd, addDays, DAY, KST, avgProblem } from './calc.js';

const NAMES = ['강하늘', '김나래', '김도윤', '박다온', '박서준', '서유나', '손지호', '송아린', '신우진', '안소율', '오태양', '유하람', '윤채원', '이든솔', '이서아', '장한결', '정마루', '최보늬'];
/** 가짜 학생 성향: 꾸준히 6 · 보통 8 · 가끔 4 (PLAN §8-3) */
export const PROFILE = (i) => (i < 6 ? 'steady' : i < 14 ? 'normal' : 'rare');
const P = { steady: { duty: 0.97, quest: 0.95 }, normal: { duty: 0.8, quest: 0.7 }, rare: { duty: 0.45, quest: 0.3 } };

const mem = { v: null };
const hasLS = typeof localStorage !== 'undefined';
const lsStore = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const memStore = () => { const m = {}; return { get: (k) => (k in m ? m[k] : null), set: (k, v) => { m[k] = v; } }; };

export function createDemoDB(store) {
  store = store || (hasLS ? lsStore : memStore());
  let tree = null;
  const subs = new Set();
  const load = () => { try { tree = JSON.parse(store.get('lt_demo') || 'null'); } catch (e) { tree = null; } if (!tree || typeof tree !== 'object') tree = {}; };
  const save = () => store.set('lt_demo', JSON.stringify(tree));
  load();
  const keys = (p) => String(p || '').split('/').filter(Boolean);
  const at = (p) => { let o = tree; for (const k of keys(p)) { if (o == null || typeof o !== 'object') return null; o = o[k]; } return o === undefined ? null : o; };
  const clean = (v) => {            // Firebase 처럼: null·빈 객체는 지운다
    if (v === null || v === undefined) return null;
    if (typeof v !== 'object') return v;
    const o = {}; Object.keys(v).forEach((k) => { const c = clean(v[k]); if (c !== null) o[k] = c; });
    return Object.keys(o).length ? o : null;
  };
  const put = (p, v) => {
    const ks = keys(p); v = clean(JSON.parse(JSON.stringify(v === undefined ? null : v)));
    if (!ks.length) { tree = v || {}; return; }
    const path = [tree]; let o = tree;
    for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null || typeof o[ks[i]] !== 'object') { if (v === null) return; o[ks[i]] = {}; } o = o[ks[i]]; path.push(o); }
    if (v === null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v;
    for (let i = path.length - 1; i > 0; i--) if (!Object.keys(path[i]).length) delete path[i - 1][ks[i - 1]];   // 빈 가지 치우기
  };
  // 다른 탭이 쓴 것을 따라가기: BroadcastChannel 알림은 localStorage 값보다 먼저 올 수 있다(탭마다 프로세스가 달라 값이 조금 늦게 퍼진다)
  // → 알림을 받으면 조금 뒤에도 다시 읽고, 값이 실제로 도착했다는 신호인 storage 이벤트도 듣는다
  let chan = null;
  const sync = () => { load(); fire(); };
  try { if (typeof BroadcastChannel !== 'undefined') { chan = new BroadcastChannel('lt_demo'); chan.onmessage = () => { sync(); setTimeout(sync, 80); setTimeout(sync, 400); }; } } catch (e) {}
  try { if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('storage', (e) => { if (e.key === 'lt_demo' || e.key === null) sync(); }); } catch (e) {}
  function fire() { subs.forEach((s) => { const j = JSON.stringify(at(s.p)); if (j !== s.last) { s.last = j; try { s.cb(JSON.parse(j)); } catch (e) { console.error(e); } } }); }
  const commit = () => { save(); fire(); if (chan) try { chan.postMessage(1); } catch (e) {} };

  const DB = {
    shift: () => Number(store.get('lt_demo_shift')) || 0,
    setShift(ms) { store.set('lt_demo_shift', String(ms)); if (chan) try { chan.postMessage(1); } catch (e) {} },
    now: () => Date.now() + DB.shift(),
    // 쓰기 전에는 꼭 저장소에서 다시 읽는다 — 다른 탭이 방금 쓴 것을 내 옛 사본으로 덮어쓰지 않게
    get: async (p) => { load(); return JSON.parse(JSON.stringify(at(p))); },
    peek: (p) => at(p),
    set: async (p, v) => { load(); put(p, v); commit(); },
    update: async (o) => { load(); Object.keys(o).forEach((k) => put(k, o[k])); commit(); },
    remove: async (p) => { load(); put(p, null); commit(); },
    on(p, cb) { const s = { p, cb, last: undefined }; subs.add(s); setTimeout(() => { if (!subs.has(s)) return; s.last = JSON.stringify(at(p)); cb(JSON.parse(s.last)); }, 0); return () => subs.delete(s); },
    reload() { load(); fire(); },
    empty: () => !at('roster'),
    reset() { tree = {}; save(); store.set('lt_demo_shift', '0'); seed(DB); }      // 먼저 비운 것을 저장해야 seed 의 '다시 읽기'가 옛 자료를 되살리지 않는다
  };
  return DB;
}

/** 가짜 반 만들기: 18명 · 모둠 4개 · 매일 보드 둘(우유·잔반) — 과제 보드는 날마다 simulate 가 만든다 */
export function seed(DB) {
  const o = { meta: { name: '5학년 1반 (데모)', grade: 5 }, 'bank/apps/lantern': { name: '🏮 열두 등불', cap: 3, max: 1, on: true, order: 11 } };
  const month = ymd(DB.now()).slice(0, 7);
  NAMES.forEach((n, i) => {
    const sid = 's' + String(i + 1).padStart(2, '0');
    o['roster/' + sid] = { no: i + 1, name: n, active: true };
    o['months/' + month + '/groups/g' + ((i % 4) + 1) + '/members/' + sid] = true;
  });
  [1, 2, 3, 4].forEach((g) => { o['months/' + month + '/groups/g' + g + '/name'] = g + '모둠'; });
  o['boards/milk'] = { title: '우유', kind: 'hw', daily: true, emoji: '🥛', done: '🐮', order: 1, created: DB.now() - DAY };
  o['boards/food'] = { title: '잔반 통과', kind: 'hw', daily: true, emoji: '🍚', done: '😋', order: 2, created: DB.now() - DAY };
  Object.keys(o).forEach((k) => { /* update 는 비동기지만 여기서는 바로 반영돼도 된다 */ });
  return DB.update(o);
}

/** 그날의 과제 보드(없으면 만든다) → bid */
export async function ensureHw(DB, date) {
  const bid = 'hw' + date.replace(/-/g, '');
  if (!DB.peek('boards/' + bid)) await DB.set('boards/' + bid, { title: date.slice(5).replace('-', '/') + ' 과제', kind: 'hw', date, month: date.slice(0, 7), emoji: '📝', done: '✅', order: 0, created: DB.now() });
  return bid;
}

/**
 * 가짜 학생들이 '오늘' 활동하게 한다 (me 는 빼고 — 그 학생은 사람이 직접 한다)
 *  quests = {qid: {day, kind, on}} (lantern/quests), idx = 오늘이 스테이지 몇 번째 날
 *  rnd = 0~1 난수 함수(시험에서는 씨앗 고정)
 */
export async function simulate(DB, { date, idx, quests, me, rnd, absent }) {
  rnd = rnd || Math.random;
  const pub = DB.peek('lantern/pub') || {}, gp = (Number(pub.total) || 0) / Math.max(1, Number(pub.target) || 1);
  const roster = DB.peek('roster') || {}, hw = await ensureHw(DB, date), now = DB.now(), o = {};
  Object.keys(roster).sort().forEach((sid, i) => {
    if (sid === me || (absent || []).indexOf(sid) >= 0) return;
    const p = P[PROFILE(i)];
    ['milk', 'food'].forEach((b) => { if (rnd() < p.duty) o['days/' + b + '/' + date + '/' + sid] = { d: true, at: now, by: 's' }; });
    if (rnd() < p.duty) o['checks/' + hw + '/' + sid] = { d: true, at: now, by: 's' };
    Object.keys(quests || {}).forEach((qid) => {
      const q = quests[qid]; if (!q || q.on !== true || !(q.kind === 'wis' || q.kind === 'heart') || Number(q.day) > idx) return;
      if (q.need && gp < q.need) return;                      // 아직 안 열린 장소의 퀘스트
      if (DB.peek('lantern/done/' + sid + '/' + qid)) return;
      const late = Number(q.day) < idx;                       // 밀린 퀘스트는 덜 한다
      if (rnd() < p.quest * (late ? 0.5 : 1)) o['lantern/done/' + sid + '/' + qid] = { at: now, v: demoAnswer(qid, sid, rnd) };
    });
    if (idx >= 5) { if (rnd() < p.quest) o['lantern/vote/' + sid] = rnd() < 0.55 ? 'a' : 'b'; if (rnd() < p.quest * 0.8) o['lantern/fb/' + sid] = { star: 3 + Math.floor(rnd() * 3), text: '재미있었어요', at: now }; }
  });
  (absent || []).forEach((sid) => { o['att/' + date + '/' + sid] = { t: 'abs', r: 'sick', at: now }; });
  await DB.update(o);
}
function demoAnswer(qid, sid, rnd) {
  if (qid === 'd2_pillar') return 'b' + (1 + Math.floor(rnd() * 4)) + 'h' + (1 + Math.floor(rnd() * 4));
  if (qid === 'd3_avg') return 1 + Math.floor(rnd() * 3);
  if (qid === 'd3_thanks') return 'sent';
  if (qid === 'd1_tag') return '나는 약속을 잘 지키는 길잡이예요.';
  if (qid === 'd2_word') return '화가 나면 먼저 셋까지 세요.';
  if (qid === 'd4_memory') return ['현장체험학습', '운동회', '모둠 활동', '크리스마스'][Math.floor(rnd() * 4)];
  if (qid === 'd5_letter') return 'sent';
  return 'ok';
}

/** 다음 등교일 아침 9시로 시계를 민다 (offDay = 체크보드의 쉬는 날 함수) */
export function nextSchoolDay(DB, offDay, meta) {
  let d = addDays(ymd(DB.now()), 1), g = 0;
  while (offDay(d, { off: (meta || {}).off }) && g++ < 60) d = addDays(d, 1);
  const target = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8), 9) - KST;   // 한국 시각 아침 9시
  DB.setShift(target - Date.now());
  return d;
}
/** 오늘이 쉬는 날이면 다음 등교일로(데모를 주말에 열어도 바로 해 볼 수 있게) */
export function ensureSchoolDay(DB, offDay, meta) {
  const d = ymd(DB.now());
  if (offDay(d, { off: (meta || {}).off })) return nextSchoolDay(DB, offDay, meta);
  return d;
}
export { avgProblem };
