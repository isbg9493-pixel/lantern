/**
 * 열두 등불 — 체크보드(학급 허브) 연결
 *
 * 등불은 자기 Firebase 가 없다. 체크보드 프로젝트 안의 lantern/ 경로를 쓰고, 로그인·명단·MKL 도 체크보드 것을 그대로 쓴다.
 *  - 진짜 모드: wonri-engine 의 bank-client.js(공용 로그인·적립 규약)로 연결하고, 같은 앱(mkl-hub)의 DB 를 함께 쓴다.
 *  - 데모 모드(주소에 ?demo=1): 이 브라우저 안의 가짜 저장소(demo-db.js). 진짜 반 자료를 건드리지 않는다.
 * 화면 코드는 Firebase SDK 를 직접 부르지 않고 HUB 만 쓴다.
 */
import { HUB_DEFAULT, SDK, BANK_APP } from './config.js';
import { ymd } from './calc.js';

const Q = new URLSearchParams(location.search);
export const HUB = {
  demo: Q.get('demo') === '1', ready: false, err: '',
  uid: '', sid: null, name: '', no: 0, roster: [], rmap: {}, isT: false, CC: null, bank: null,
  now: () => Date.now(), today: () => ymd(HUB.now())
};

/* 체크보드의 계산 도구(studentDay·offDay·absentOn)를 불러온다 — 같은 주소 아래 형제 저장소, 못 받으면 넣어 둔 사본 */
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { s.remove(); rej(new Error('load ' + src)); }; document.head.appendChild(s); });
}
async function loadCC() {
  if (typeof window.studentDay !== 'function') {
    try { await loadScript('../classcheck/js/common.js'); if (typeof window.studentDay !== 'function') throw new Error('old'); }
    catch (e) { await loadScript('vendor/cc-common.js'); }
  }
  return { studentDay: window.studentDay, offDay: window.offDay, absentOn: window.absentOn, cellScore: window.cellScore };
}
function pickCode() {
  const ok = (c) => String(c || '').trim().split('.').length === 3;
  const q = Q.get('fb'); let saved = '';
  try { saved = localStorage.getItem('cc_fb') || ''; } catch (e) {}
  return ok(q) ? q : ok(saved) ? saved : HUB_DEFAULT;
}
const engineBase = () => new URL('../wonri-engine/v1/', location.href).href;

export async function initHub() {
  HUB.CC = await loadCC();
  if (HUB.demo) await initDemo(); else await initReal();
  HUB.ready = true;
  return HUB;
}

/* ---------- 진짜 모드 ---------- */
async function initReal() {
  const B = await import(engineBase() + 'bank-client.js');
  const h = await B.connectHub(pickCode(), { sdk: SDK });
  const [F, D] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-database.js')]);
  const db = D.getDatabase(F.getApp('mkl-hub'));
  const R = (p) => (p ? D.ref(db, p) : D.ref(db));
  Object.assign(HUB, {
    bank: h, lib: B, uid: h.uid, now: h.now,
    on: (p, cb, onErr) => D.onValue(R(p), (s) => cb(s.val()), (e) => { console.warn('[HUB.on]', p, e && e.code); if (onErr) onErr(e); }),
    get: (p) => D.get(R(p)).then((s) => s.val()),
    set: (p, v) => D.set(R(p), v),
    update: (o) => D.update(R(), o),
    remove: (p) => D.remove(R(p))
  });
  await loadRoster();
  const sid = await h.resume();
  if (sid) await enter(sid);
  HUB.isT = await h.isTeacher();
}
async function loadRoster() {
  const r = HUB.bank ? await HUB.bank.roster() : [];
  HUB.roster = r; HUB.rmap = {}; r.forEach((x) => { HUB.rmap[x.sid] = x; });
}
async function enter(sid) {
  HUB.sid = sid; const me = HUB.rmap[sid] || {};
  HUB.name = me.name || ''; HUB.no = me.no || 0;
  if (HUB.bank) await HUB.bank.start(sid);
}
export const hasPin = (sid) => (HUB.demo ? Promise.resolve(true) : HUB.bank.hasPin(sid));
/** → true | 'easy'(너무 쉬운 번호) | 'wrong' */
export async function login(sid, pin) {
  if (HUB.demo) { try { sessionStorage.setItem('lt_demo_as', sid); } catch (e) {} await enter(sid); return true; }
  const h = HUB.bank;
  if (await h.hasPin(sid)) { await h.login(sid, pin); if (!(await h.probe(sid))) return 'wrong'; }
  else {
    if (HUB.lib.isEasyPin(pin)) return 'easy';
    if ((await h.createPin(sid, pin)) !== true) { await h.login(sid, pin); if (!(await h.probe(sid))) return 'wrong'; }
  }
  await enter(sid);
  return true;
}
export async function logout() {
  if (HUB.demo) { try { sessionStorage.removeItem('lt_demo_as'); } catch (e) {} } else if (HUB.bank) await HUB.bank.logout();
  HUB.sid = null; HUB.name = ''; HUB.no = 0;
}
export async function teacherLogin(pw) {
  if (HUB.demo) { HUB.isT = true; return true; }
  HUB.isT = await HUB.bank.teacherLogin(pw);
  return HUB.isT;
}
/** 퀘스트 완수 MKL +1 (하루 상한은 체크보드 은행이 지킨다). 은행이 꺼져 있거나 규칙이 옛것이면 조용히 0 */
export async function earn(title, qid) {
  if (HUB.demo || !HUB.bank || !HUB.sid) return { got: 0, reason: 'off' };
  try { return await HUB.bank.earn(BANK_APP, 1, ('🏮 ' + title).slice(0, 40), BANK_APP + ':' + qid); }
  catch (e) { return { got: 0, reason: 'denied' }; }
}

/* ---------- 데모 모드 ---------- */
async function initDemo() {
  const M = await import('./demo-db.js');
  const DB = M.createDemoDB();
  if (DB.empty()) await M.seed(DB);
  M.ensureSchoolDay(DB, HUB.CC.offDay, DB.peek('meta'));
  Object.assign(HUB, {
    db: DB, demoLib: M, uid: 'demo', now: DB.now,
    on: (p, cb) => DB.on(p, cb), get: DB.get, set: DB.set, update: DB.update, remove: DB.remove
  });
  const r = DB.peek('roster') || {};
  HUB.roster = Object.keys(r).map((sid) => ({ sid, no: r[sid].no, name: r[sid].name })).sort((a, b) => a.no - b.no);
  HUB.rmap = {}; HUB.roster.forEach((x) => { HUB.rmap[x.sid] = x; });
  let as = Q.get('as') || '';
  try { as = as || sessionStorage.getItem('lt_demo_as') || ''; } catch (e) {}
  if (as === 't') HUB.isT = true;
  else if (HUB.rmap[as]) await login(as, '');
}
