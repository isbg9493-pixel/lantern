/**
 * 열두 등불 — 정산 (교사로 들어온 기기: 교실 화면·교사 화면이 함께 쓴다)
 *
 * 하는 일: 체크보드 기록(체크·출석·모둠)과 등불 기록(퀘스트 완수)을 듣고 → calc.compute 로 세어 → 학생이 보는 요약 lantern/pub 에 올린다.
 * 학생은 남의 기록을 못 읽으므로, 이 기기가 열려 있어야 반 등불이 움직인다(체크보드 모둠 점수 발표와 같은 방식).
 * 닫혀 있던 동안의 기록은 지워지지 않고, 다음에 열 때 날짜별로 한꺼번에 맞춰진다.
 *
 * 진행 표시(문 열기·점등·투표 결과)는 lantern/cfg 에 둔다 — pub 은 이 파일이 통째로 다시 쓰기 때문.
 */
import { HUB } from './hub.js';
import { compute, pubOf, samePub, pillarTally, voteTally, defaultTarget, dayInfo, ymd, groupsFor, roleOf, dayOfChapter } from './calc.js';
import { stageOf } from '../stages/index.js';

export const S = { cfg: null, meta: {}, roster: {}, months: {}, quests: {}, boards: {}, checks: {}, days: {}, skip: {}, att: {}, done: {}, vote: {}, letter: {}, fb: {}, legacy: {}, pub: null, res: null, stage: null, got: {}, denied: false };
const PATHS = { meta: 'meta', roster: 'roster', months: 'months', boards: 'boards', checks: 'checks', days: 'days', skip: 'skip', att: 'att' };
let timer = 0, cb = null, offs = [];

export function startSync(onChange) {
  cb = onChange; stopSync();
  Object.keys(PATHS).forEach((k) => offs.push(HUB.on(PATHS[k], (v) => { S[k] = v || {}; S.got[k] = true; kick(); }, () => { S.got[k] = true; S.denied = true; kick(); })));
  offs.push(HUB.on('lantern', (v) => {
    v = v || {};
    S.cfg = v.cfg || null; S.quests = v.quests || {}; S.done = v.done || {}; S.vote = v.vote || {}; S.letter = v.letter || {}; S.fb = v.fb || {}; S.legacy = v.legacy || {}; S.pub = v.pub || null;
    S.stage = S.cfg ? stageOf(S.cfg.stage) : null; S.got.lantern = true; kick();
  }, () => { S.got.lantern = true; S.denied = true; kick(); }));
  // 날짜가 바뀌면(자정) 다시 센다
  offs.push((() => { const t = setInterval(kick, 60000); return () => clearInterval(t); })());
}
export function stopSync() { offs.forEach((f) => { try { f(); } catch (e) {} }); offs = []; clearTimeout(timer); }
export const loaded = () => ['meta', 'roster', 'months', 'boards', 'checks', 'days', 'skip', 'att', 'lantern'].every((k) => S.got[k]);

function kick() { clearTimeout(timer); timer = setTimeout(run, 500); }
async function run() {
  if (!loaded()) { if (cb) cb(S); return; }
  if (S.cfg && S.cfg.start && !S.denied) {
    S.res = compute({ CC: HUB.CC, cfg: S.cfg, meta: S.meta, roster: S.roster, months: S.months, quests: S.quests, boards: S.boards, checks: S.checks, days: S.days, skip: S.skip, att: S.att, done: S.done, today: HUB.today() });
    const extra = { pillars: pillarTally(S.done, roleOf(S.stage, 'pillar')), letters: Object.keys(S.letter).length };
    { // 옛 등불지기 터: 모둠마다 [석등을 맡은 사람 수, 모둠 인원] — 누가 했는지는 올리지 않는다
      const g = groupsFor(S.months, HUB.today()), grp = {}; Object.keys(g).forEach((gid) => { const ms = Object.keys((g[gid] || {}).members || {}).filter((sid) => S.roster[sid] && S.roster[sid].active !== false); if (ms.length) grp[gid] = [ms.filter((sid) => { const d = (S.done[sid] || {})[roleOf(S.stage, 'group')]; return d && !d.back; }).length, ms.length]; });
      if (Object.keys(grp).length) extra.grp = grp; }
    if (S.cfg.voteRes) extra.vote = voteTally(S.vote);
    const next = pubOf(S.res, S.cfg, extra);
    if (!samePub(next, S.pub)) { next.at = HUB.now(); try { await HUB.set('lantern/pub', next); } catch (e) { console.warn('[sync] 발표 실패', e); } }
  } else S.res = null;
  if (cb) cb(S);
}
export const recompute = () => run();

/* ---------- 스테이지 관리 (교사) ---------- */
export function activeStudents() { return Object.keys(S.roster || {}).filter((s) => S.roster[s] && S.roster[s].active !== false).sort(); }
/** 다음 등교일(오늘이 등교일이면 오늘) */
export function nextSchool(from) {
  let d = from || HUB.today(), g = 0;
  const add = (x) => { const t = Date.UTC(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8)) + 86400e3; return new Date(t).toISOString().slice(0, 10); };
  while (HUB.CC.offDay(d, { off: (S.meta || {}).off }) && g++ < 60) d = add(d);
  return d;
}
/** 스테이지의 기본 퀘스트 → lantern/quests 에 넣을 모양 (규칙이 '켜진 퀘스트만 완수 가능'을 확인하려고 DB 에 둔다) */
export function seedQuests(stage, days) {
  const o = {};
  Object.keys(stage.quests).forEach((qid, i) => { const q = stage.quests[qid]; if (q.kind === 'duty') return; o[qid] = { day: dayOfChapter(q.day, days), npc: q.npc, kind: q.kind, title: q.title, on: true, order: i }; if (q.area) o[qid].need = ((stage.areas || {})[q.area] || {}).need || 0; });      // need: 그 장소 길이 열리는 등불 비율(데모의 가짜 친구들이 본다)
  return o;
}
/** 테스트 시작: 설정·퀘스트를 쓰고 지난 기록을 비운다(물려받은 편지 legacy 와 지난 이야기 hist 는 남긴다) */
export async function startStage({ stageId, start, days, target }) {
  const stage = stageOf(stageId), n = activeStudents().length;
  const cfg = { season: 'S' + start.slice(0, 4), stage: stageId, mode: 'test', start, days, ext: 0, target: target || defaultTarget(n, days), cap: { duty: 3, wis: 2, heart: 1 }, gateDay: dayOfChapter(4, days), open: true, vote: true, at: HUB.now() };
  await HUB.update({ 'lantern/cfg': cfg, 'lantern/quests': seedQuests(stage, days), 'lantern/done': null, 'lantern/vote': null, 'lantern/letter': null, 'lantern/fb': null, 'lantern/pub': null, 'lantern/me': null });
}
export const setCfg = (o) => { const u = {}; Object.keys(o).forEach((k) => { u['lantern/cfg/' + k] = o[k]; }); return HUB.update(u); };
/** 오늘이 몇 번째 날인지 */
export const today = () => (S.cfg ? dayInfo(S.cfg, S.meta, HUB.today(), HUB.CC) : { list: [], idx: 0, live: false, over: false });
/** 지금 켤 수 있는 진행 단추들 */
export function ceremony() {
  const c = S.cfg || {}, r = S.res || { total: 0 }, tg = Number(c.target) || 1;
  return { gate: !!(r.gateDate && !c.gateOpen), light: r.total >= tg && !c.lit, vote: !!c.lit && !c.voteRes && Object.keys(S.vote).length > 0 };
}
/** 스테이지 마무리: 다음 스테이지가 읽을 흔적(hist)을 남기고, 기록을 archive 로 옮긴 뒤 닫는다 */
export async function finishStage() {
  const c = S.cfg; if (!c) return;
  const v = voteTally(S.vote), u = {};
  u['lantern/hist/' + c.season + '/' + c.stage] = { lit: c.lit || null, total: (S.res || {}).total || 0, target: c.target, vote: c.voteRes || null, a: v.a, b: v.b, n: activeStudents().length, at: HUB.now() };
  u['archive/' + c.season + '/lantern/' + c.stage] = { cfg: c, done: S.done || null, letter: S.letter || null, fb: S.fb || null, vote: S.vote || null };
  u['lantern/cfg/open'] = false; u['lantern/cfg/vote'] = false;
  await HUB.update(u);
}
export { ymd };
