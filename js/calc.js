/**
 * 열두 등불 — 불씨·등불 계산 (화면 없음, node 시험 가능)
 *
 * 불씨는 따로 저장하지 않고 '이미 있는 기록'을 매번 센다.
 *   🔥 책임 = 체크보드에서 그날 채운 칸 (체크보드 studentDay 와 같은 계산 → 모둠 점수와 어긋나지 않는다)
 *   📘 지혜 = 등불 배움 퀘스트 완수(lantern/done) 가운데 그날 한 것
 *   💛 마음 = 마음 퀘스트 완수 가운데 그날 한 것
 *   🤝 협동 = 개인이 벌 수 없다. 모둠 전원 보너스 + 전원 달성 문
 * CC = 체크보드 common.js 의 도구(studentDay·offDay·absentOn). 브라우저는 window, node 는 globalThis 에서 받는다.
 */
export const KST = 9 * 3600e3, DAY = 86400e3;
const pad2 = (n) => String(n).padStart(2, '0');
/** ms → 한국 날짜 'YYYY-MM-DD' (기기 시간대와 상관없이) */
export const ymd = (ms) => new Date(ms + KST).toISOString().slice(0, 10);
/** 'YYYY-MM-DD' + n일 */
export function addDays(d, n) {
  const t = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)) + n * DAY;
  const x = new Date(t);
  return x.getUTCFullYear() + '-' + pad2(x.getUTCMonth() + 1) + '-' + pad2(x.getUTCDate());
}
export const DEFAULT_CAP = { duty: 3, wis: 2, heart: 1 };
export const capOf = (cfg) => Object.assign({}, DEFAULT_CAP, (cfg && cfg.cap) || {});
export const capSum = (cfg) => { const c = capOf(cfg); return c.duty + c.wis + c.heart; };

/** 등불 목표 기본값: 인원 × 일수 × 개인 상한 × 60% 를 50 단위로 내림 (18명 5일 = 324 → 300) */
export function defaultTarget(n, days, cfg) {
  return Math.max(50, Math.floor((n * days * capSum(cfg) * 0.6) / 50) * 50);
}

/** 스테이지의 등교일 목록 — start 부터 쉬는 날(주말·공휴일·meta.off)을 건너뛰며 days + ext 개 */
export function schoolDays(cfg, meta, CC) {
  const out = []; if (!cfg || !/^\d{4}-\d{2}-\d{2}$/.test(cfg.start || '')) return out;
  const want = Math.max(1, Math.min(60, (Number(cfg.days) || 5) + (Number(cfg.ext) || 0)));
  let d = cfg.start, guard = 0;
  while (out.length < want && guard++ < 400) {
    if (!CC.offDay(d, { off: (meta || {}).off })) out.push(d);
    d = addDays(d, 1);
  }
  return out;
}
/**
 * 오늘이 스테이지의 몇 번째 날인가
 *  idx  : 1부터. 시작 전이면 0. 쉬는 날·끝난 뒤에는 '지금까지 지난 등교일 수'
 *  live : 오늘이 스테이지 등교일인가(불씨를 낼 수 있는 날)
 *  over : 마지막 날이 지났는가
 */
export function dayInfo(cfg, meta, today, CC) {
  const list = schoolDays(cfg, meta, CC);
  const idx = list.filter((d) => d <= today).length;
  return { list, idx, live: list.indexOf(today) >= 0, over: list.length > 0 && today > list[list.length - 1], last: list[list.length - 1] || '' };
}

/** 퀘스트 완수 기록이 그날 불씨로 인정되는가 (교사가 돌려보낸 것 back 은 빼고) */
function doneOn(rec, date) { return !!rec && !rec.back && Number(rec.at) > 0 && ymd(Number(rec.at)) === date; }

/**
 * 학생 한 명의 그날 불씨
 *  ctx = {CC, cfg, quests, boards, checks, days, skip, att, done}
 *  → {duty, wis, heart, sum, abs(결석), dutyGot(상한 전), dutyMax(그날 채울 칸)}
 */
export function studentFuel(ctx, sid, date) {
  const cap = capOf(ctx.cfg), CC = ctx.CC;
  if (ctx.att && CC.absentOn(ctx.att, sid, date)) return { duty: 0, wis: 0, heart: 0, sum: 0, abs: true, dutyGot: 0, dutyMax: 0 };
  const sd = CC.studentDay(ctx.boards || {}, ctx.checks || {}, ctx.days || {}, sid, date, null, ctx.skip || {});
  let wis = 0, heart = 0;
  const mine = (ctx.done || {})[sid] || {};
  Object.keys(mine).forEach((qid) => {
    const q = (ctx.quests || {})[qid]; if (!q || !doneOn(mine[qid], date)) return;
    if (q.kind === 'wis') wis++; else if (q.kind === 'heart') heart++;
  });
  const f = { duty: Math.min(cap.duty, sd.got), wis: Math.min(cap.wis, wis), heart: Math.min(cap.heart, heart), abs: false, dutyGot: sd.got, dutyMax: sd.max };
  f.sum = f.duty + f.wis + f.heart;
  return f;
}

/** 그 날짜에 쓸 모둠: 그 달 모둠, 없으면 가장 가까운 지난달 모둠 (체크보드 T.grpFor 와 같은 생각) */
export function groupsFor(months, date) {
  const m = date.slice(0, 7), ks = Object.keys(months || {}).filter((k) => k <= m && months[k] && months[k].groups).sort();
  return ks.length ? months[ks[ks.length - 1]].groups || {} : {};
}

/**
 * 스테이지 전체 정산
 *  ctx = {CC, cfg, meta, roster, months, quests, boards, checks, days, skip, att, done, today}
 *  → { dates, idx, live, over,
 *      days: {날짜: {duty, wis, heart, team, sum, present(출석 수), none: [불씨 0인 sid], grp: {gid:true}, gate?: true}},
 *      kind: {duty, wis, heart, team}, total, gateDate, per: {sid: {날짜: 불씨}} }
 *  per·none 은 교사 화면만 쓴다(학생에게는 내보내지 않는다).
 */
export function compute(ctx) {
  const CC = ctx.CC, cfg = ctx.cfg || {}, info = dayInfo(cfg, ctx.meta, ctx.today, CC);
  const sids = Object.keys(ctx.roster || {}).filter((s) => ctx.roster[s] && ctx.roster[s].active !== false).sort();
  const out = { dates: info.list, idx: info.idx, live: info.live, over: info.over, days: {}, kind: { duty: 0, wis: 0, heart: 0, team: 0 }, total: 0, gateDate: '', per: {}, n: sids.length };
  sids.forEach((s) => { out.per[s] = {}; });
  const gateFrom = Number(cfg.gateDay) || 0;
  info.list.forEach((date, i) => {
    if (date > ctx.today) return;
    const D = { duty: 0, wis: 0, heart: 0, team: 0, sum: 0, present: 0, none: [], grp: {} };
    const here = [];
    sids.forEach((s) => {
      const f = studentFuel(ctx, s, date); out.per[s][date] = f;
      if (f.abs) return;
      here.push(s); D.present++; D.duty += f.duty; D.wis += f.wis; D.heart += f.heart;
      if (f.sum < 1) D.none.push(s);
    });
    // 🤝 모둠 보너스: 출석한 모둠원 모두가 불씨를 1개 이상 냈으면 출석한 모둠원 수만큼
    const groups = groupsFor(ctx.months, date);
    Object.keys(groups).forEach((gid) => {
      const mem = Object.keys((groups[gid] || {}).members || {}).filter((s) => here.indexOf(s) >= 0);
      if (mem.length && mem.every((s) => out.per[s][date].sum >= 1)) { D.team += mem.length; D.grp[gid] = true; }
    });
    // 🚪 전원 달성 문: 정한 날부터, 출석한 학생 가운데 '채울 칸이 있는' 모두가 책임 불씨를 1개 이상 → 한 번만 +출석 인원
    if (gateFrom && i + 1 >= gateFrom && !out.gateDate) {
      const need = here.filter((s) => out.per[s][date].dutyMax > 0);
      if (need.length && need.every((s) => out.per[s][date].duty >= 1)) { out.gateDate = date; D.gate = true; D.team += D.present; }
    }
    D.sum = D.duty + D.wis + D.heart + D.team;
    out.days[date] = D;
    out.kind.duty += D.duty; out.kind.wis += D.wis; out.kind.heart += D.heart; out.kind.team += D.team; out.total += D.sum;
  });
  return out;
}

/** 학생에게 내보낼 요약(lantern/pub) — 이름·개인 기록이 들어가지 않는다 */
/** 이야기는 다섯 '장'으로 흐른다. 기간(days)이 5일이면 하루에 한 장, 20일이면 나흘에 한 장 — 장 ↔ 날 바꾸기 */
export const CHAPTERS = 5;
export const chapterOf = (idx, days) => Math.max(1, Math.min(CHAPTERS, Math.floor(((Math.max(1, idx) - 1) * CHAPTERS) / Math.max(CHAPTERS, Number(days) || CHAPTERS)) + 1));
export const dayOfChapter = (c, days) => 1 + Math.floor(((Math.max(1, c) - 1) * Math.max(CHAPTERS, Number(days) || CHAPTERS)) / CHAPTERS);
/** 스테이지마다 다른 이름(종지기·촌장·모둠 퀘스트·투표·기둥 퀘스트)을 한곳에서 찾는다: stage.roles, 없으면 시작 마을 것 */
export const roleOf = (stage, k) => ((stage || {}).roles || {})[k] || { duty: 'hanul', elder: 'dasom', group: 'a3_ruin', vote: 'd5_vote', pillar: 'd2_pillar' }[k];

export function pubOf(res, cfg, extra) {
  const days = {};
  Object.keys(res.days).forEach((d) => { const x = res.days[d]; days[d] = { sum: x.sum, duty: x.duty, wis: x.wis, heart: x.heart, team: x.team, present: x.present, grp: Object.keys(x.grp).length ? x.grp : null, gate: x.gate || null }; });
  const target = Math.max(1, Number(cfg.target) || 1);
  return Object.assign({ total: res.total, target, kind: res.kind, days, n: res.n, gateDate: res.gateDate || null, step: Math.min(4, Math.floor((res.total / target) * 4)) }, extra || {});
}

/** 두 발표가 같은 내용인가(다르면 다시 올린다) — at 은 견주지 않는다 */
export function samePub(a, b) {
  const strip = (x) => { const y = Object.assign({}, x || {}); delete y.at; return JSON.stringify(sortKeys(y)); };
  return strip(a) === strip(b);
}
function sortKeys(v) {
  if (v === null || typeof v !== 'object') return v === undefined ? null : v;
  if (Array.isArray(v)) return v.map(sortKeys);
  const o = {}; Object.keys(v).sort().forEach((k) => { if (v[k] !== null && v[k] !== undefined) o[k] = sortKeys(v[k]); });
  return o;
}

/** 평균 문제(도토의 셈 가게): 학생·날짜마다 다른 숫자 5개, 합이 5로 나누어떨어진다 */
export function avgProblem(seedStr) {
  let h = 2166136261; for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  const rnd = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
  const nums = [0, 0, 0, 0].map(() => 8 + Math.floor(rnd() * 9));     // 8~16
  const s4 = nums.reduce((a, b) => a + b, 0);
  let last = 8 + Math.floor(rnd() * 9);
  last += (5 - ((s4 + last) % 5)) % 5;                                 // 합을 5의 배수로
  nums.push(last);
  const sum = s4 + last;
  return { nums, sum, avg: sum / 5 };
}

/** 2일째 기둥 고르기 집계 — v = 'b2h4'(가장 튼튼한 기둥 2번, 어려웠던 기둥 4번) → {best:{1:n..}, hard:{1:n..}} (이름 없음) */
export function pillarTally(done, qid) {
  const t = { best: { 1: 0, 2: 0, 3: 0, 4: 0 }, hard: { 1: 0, 2: 0, 3: 0, 4: 0 } };
  Object.keys(done || {}).forEach((sid) => {
    const r = (done[sid] || {})[qid]; const m = r && !r.back && /^b([1-4])h([1-4])$/.exec(String(r.v || ''));
    if (m) { t.best[m[1]]++; t.hard[m[2]]++; }
  });
  return t;
}
export function voteTally(vote) {
  const t = { a: 0, b: 0 };
  Object.keys(vote || {}).forEach((s) => { if (vote[s] === 'a') t.a++; else if (vote[s] === 'b') t.b++; });
  return t;
}
