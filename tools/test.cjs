/**
 * 열두 등불 — 계산·규칙 시험 (화면 없음).  node tools/test.cjs → 마지막 줄 '모두 통과'
 *  ① 불씨 계산(calc.js): 상한 · 모둠 보너스 · 전원 달성 문 · 결석 · 해당 없음 · 돌려보냄 · 쉬는 날 · 연장
 *  ② 5일 돌려 보기: 가짜 반 18명을 씨앗 30개로 돌려 '목표를 채우는 날'이 4~5일째에 모이는지
 *  ③ 보안 규칙: 체크보드 저장소(../classcheck)의 진짜 database.rules.json 을 targaryen 으로 돌려 본다 (npm i targaryen --no-save)
 *     — 체크보드 저장소가 옆에 없으면 이 저장소의 rules.lantern.json 만 모양 검사를 하고 건너뛴다
 */
const fs = require('fs'), path = require('path');
let fails = 0, n = 0;
const ok = (name, cond) => { n++; if (!cond) { fails++; console.log('  ✗ ' + name); } else console.log('  ✓ ' + name); };
const ROOT = path.join(__dirname, '..');

(async () => {
  await import(path.join(ROOT, 'vendor/cc-common.js'));
  const CC = { studentDay: globalThis.studentDay, offDay: globalThis.offDay, absentOn: globalThis.absentOn };
  const C = await import(path.join(ROOT, 'js/calc.js'));
  const D = await import(path.join(ROOT, 'js/demo-db.js'));
  const { stageOf } = await import(path.join(ROOT, 'stages/index.js'));
  const st = stageOf('s01');

  console.log('① 불씨 계산');
  const roster = {}, groups = { g1: { name: '1모둠', members: {} }, g2: { name: '2모둠', members: {} } };
  ['s01', 's02', 's03', 's04', 's05', 's06'].forEach((s, i) => { roster[s] = { no: i + 1, name: 'n' + i, active: true }; groups[i < 3 ? 'g1' : 'g2'].members[s] = true; });
  const day1 = '2026-12-28', day2 = '2026-12-29', at = (d, h) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8), h || 3);   // UTC 3시 = 한국 12시
  const cfg = { start: '2026-12-25', days: 5, ext: 0, target: 100, cap: { duty: 3, wis: 2, heart: 1 }, gateDay: 2, open: true };
  const quests = { q1: { day: 1, kind: 'wis', on: true }, q2: { day: 1, kind: 'wis', on: true }, q3: { day: 1, kind: 'wis', on: true }, h1: { day: 1, kind: 'heart', on: true }, h2: { day: 1, kind: 'heart', on: true }, v: { day: 1, kind: 'none', on: true } };
  const boards = { milk: { daily: true, kind: 'hw' }, food: { daily: true, kind: 'hw' }, hw1: { kind: 'hw', date: day1 }, nt1: { kind: 'notice', date: day1, items: { i1: 'a', i2: 'b' } }, hw2: { kind: 'hw', date: day2 } };
  const mk = () => ({ CC, cfg: JSON.parse(JSON.stringify(cfg)), meta: {}, roster, months: { '2026-12': { groups } }, quests, boards, checks: {}, days: {}, skip: {}, att: {}, done: {}, today: day2 });
  const info = C.dayInfo(cfg, {}, day1, CC);
  ok('성탄절·주말은 건너뛴다: 12/25 시작 → 1일째는 12/28', info.list[0] === day1 && info.list.length === 5 && info.list[4] === '2027-01-04' && info.idx === 1 && info.live);   // 1/1 신정, 1/2~3 주말
  ok('쉬는 날에는 live 가 아니다', C.dayInfo(cfg, {}, '2026-12-26', CC).live === false && C.dayInfo(cfg, {}, '2026-12-26', CC).idx === 0);
  ok('선생님이 넣은 쉬는 날(meta.off)도 건너뛴다', C.schoolDays(cfg, { off: '2026-12-29 재량휴업일' }, CC)[1] === '2026-12-30');
  ok('연장하면 하루 늘어난다', C.schoolDays(Object.assign({}, cfg, { ext: 1 }), {}, CC).length === 6);
  ok('목표 기본값 18명 5일 = 300', C.defaultTarget(18, 5) === 300 && C.defaultTarget(25, 20) === 1800);

  let x = mk();
  x.days = { milk: { [day1]: { s01: { d: true }, s02: { d: true } } }, food: { [day1]: { s01: { d: true } } } };
  x.checks = { hw1: { s01: { d: true } }, nt1: { s01: { i: { i1: true, i2: true } } } };
  let f = C.studentFuel(x, 's01', day1);
  ok('책임 불씨는 하루 3개까지 (채운 칸 5 → 3)', f.duty === 3 && f.dutyGot === 5 && f.dutyMax === 5);
  x.done = { s01: { q1: { at: at(day1) }, q2: { at: at(day1) }, q3: { at: at(day1) }, h1: { at: at(day1) }, h2: { at: at(day1) }, v: { at: at(day1) } } };
  f = C.studentFuel(x, 's01', day1);
  ok('지혜 2 · 마음 1 까지, 투표(none)는 불씨가 아니다 → 하루 최대 6', f.wis === 2 && f.heart === 1 && f.sum === 6);
  x.done.s01.q1.back = '다시'; x.done.s01.q2.back = '다시';
  ok('선생님이 돌려보낸 퀘스트는 빠진다', C.studentFuel(x, 's01', day1).wis === 1);
  ok('다른 날 한 퀘스트는 그날 불씨', C.studentFuel(x, 's01', day2).wis === 0);
  x.done.s01.q1 = { at: at(day1, 16) };   // UTC 16시 = 한국 다음 날 새벽 1시
  ok('한국 시각으로 날짜를 센다(밤 1시는 다음 날)', C.studentFuel(x, 's01', day2).wis === 1);
  x.skip = { milk: { s02: true } };
  ok('해당 없음 보드는 그 학생 칸에서 빠진다', C.studentFuel(x, 's02', day1).dutyMax === 4 && C.studentFuel(x, 's02', day1).duty === 0);

  // 모둠 보너스·문
  x = mk(); x.today = day2;
  const all = (d, who) => { const o = {}; who.forEach((s) => { o[s] = { d: true }; }); return o; };
  x.days = { milk: { [day1]: all(day1, ['s01', 's02', 's03', 's04']), [day2]: all(day2, ['s01', 's02', 's03', 's04', 's05']) } };
  let r = C.compute(x);
  ok('모둠 모두가 불씨를 내면 모둠원 수만큼 🤝 (1모둠 3명)', r.days[day1].team === 3 && r.days[day1].grp.g1 && !r.days[day1].grp.g2 && r.days[day1].none.length === 2);
  ok('1일째에는 문이 안 열린다(gateDay 2)', !r.days[day1].gate);
  ok('한 명이라도 빠지면 문이 안 열린다', !r.gateDate && r.days[day2].team === 3);
  x.att = { [day2]: { s06: { t: 'abs', r: 'sick' } } };
  r = C.compute(x);
  ok('결석한 학생은 분모에서 뺀다 → 2모둠도 🤝, 문도 열림(+출석 5)', r.days[day2].present === 5 && r.days[day2].grp.g2 && r.gateDate === day2 && r.days[day2].team === 3 + 2 + 5);
  ok('합계 = 책임 + 지혜 + 마음 + 협동', r.total === r.kind.duty + r.kind.wis + r.kind.heart + r.kind.team && r.kind.duty === 9 && r.kind.team === 13);
  x.att[day2].s06 = { t: 'late', r: 'sick' };
  ok('지각은 출석으로 본다(문 다시 닫힘)', !C.compute(x).gateDate);
  const pub = C.pubOf(r, x.cfg, { pillars: C.pillarTally({ s01: { p: { at: 1, v: 'b2h4' } }, s02: { p: { at: 1, v: 'b2h1' } }, s03: { p: { at: 1, v: 'zz' } } }, 'p') });
  ok('발표(pub)에는 학생 이름·개인 기록이 없다', !/s0[1-6]/.test(JSON.stringify(Object.assign({}, pub, { pillars: null }))) && pub.total === r.total && pub.pillars.best[2] === 2 && pub.pillars.hard[4] === 1);
  ok('같은 발표는 다시 올리지 않는다(at 만 다름)', C.samePub(Object.assign({ at: 1 }, pub), Object.assign({ at: 2 }, JSON.parse(JSON.stringify(pub)))) && !C.samePub(pub, Object.assign({}, pub, { total: 1 })));
  const p1 = C.avgProblem('s032026-12-30'), p2 = C.avgProblem('s042026-12-30');
  ok('평균 문제: 숫자 5개 · 합이 5의 배수 · 학생마다 다름', p1.nums.length === 5 && p1.sum % 5 === 0 && p1.avg === p1.sum / 5 && JSON.stringify(p1.nums) !== JSON.stringify(p2.nums) && JSON.stringify(C.avgProblem('s032026-12-30')) === JSON.stringify(p1));
  ok('스테이지 퀘스트마다 대사·종류가 있다', Object.keys(st.quests).every((k) => { const q = st.quests[k]; return q.npc && st.npcs[q.npc] && q.title && q.talk.length && q.talkDone.length && ['duty', 'wis', 'heart', 'none'].includes(q.kind) && (q.kind === 'duty' || q.day >= 1); }));
  const tooLong = []; const scan = (o) => { if (Array.isArray(o)) o.forEach(scan); else if (o && typeof o === 'object') { if (typeof o.t === 'string' && o.who) o.t.split('\n').forEach((l) => { if (l.length > 26 || o.t.split('\n').length > 2) tooLong.push(o.t); }); Object.values(o).forEach(scan); } }; scan(st);
  ok('대사는 두 줄까지, 한 줄 26자 안쪽' + (tooLong.length ? ' → ' + [...new Set(tooLong)].join(' | ') : ''), tooLong.length === 0);

  console.log('② 5일 돌려 보기 (씨앗 30개)');
  const hist = {}, totals = [];
  for (let seed = 1; seed <= 30; seed++) {
    let h = seed * 7919; const rnd = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
    const DB = D.createDemoDB(); await D.seed(DB);
    const start = '2026-12-28', cf = { start, days: 5, ext: 0, target: 300, cap: { duty: 3, wis: 2, heart: 1 }, gateDay: 4, open: true };
    const qs = {}; Object.keys(st.quests).forEach((k) => { const q = st.quests[k]; if (q.kind !== 'duty') qs[k] = { day: q.day, kind: q.kind, on: true }; });
    const dates = C.schoolDays(cf, {}, CC);
    for (let i = 0; i < dates.length; i++) {
      DB.setShift(Date.UTC(+dates[i].slice(0, 4), +dates[i].slice(5, 7) - 1, +dates[i].slice(8), 3) - Date.now());
      await D.simulate(DB, { date: dates[i], idx: i + 1, quests: qs, me: '', rnd, absent: rnd() < 0.3 ? ['s' + String(1 + Math.floor(rnd() * 18)).padStart(2, '0')] : [] });
    }
    const t = DB.peek('');
    const res = C.compute({ CC, cfg: cf, meta: {}, roster: DB.peek('roster'), months: DB.peek('months'), quests: qs, boards: DB.peek('boards'), checks: DB.peek('checks') || {}, days: DB.peek('days') || {}, skip: {}, att: DB.peek('att') || {}, done: (DB.peek('lantern') || {}).done || {}, today: dates[4] });
    let acc = 0, lit = 0; dates.forEach((d, i) => { acc += (res.days[d] || { sum: 0 }).sum; if (!lit && acc >= 300) lit = i + 1; });
    hist[lit] = (hist[lit] || 0) + 1; totals.push(res.total);
  }
  const avg = Math.round(totals.reduce((a, b) => a + b, 0) / totals.length);
  console.log('     목표(300)를 채운 날: ' + JSON.stringify(hist) + ' · 5일 평균 ' + avg + '개 (최소 ' + Math.min(...totals) + ' · 최대 ' + Math.max(...totals) + ')');
  ok('30판 모두 4~5일째에 등불이 켜진다', Object.keys(hist).every((k) => k === '4' || k === '5'));
  ok('가끔 하는 학생만 있는 반(참여 30~45%)은 5일 안에 못 켠다 → 연장이 필요', await (async () => {
    let h = 5; const rnd = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return 0.5 + (h / 4294967296) * 0.5; };   // 난수를 0.5~1 로 → 꾸준한 학생도 가끔만 통과
    const DB = D.createDemoDB(); await D.seed(DB); const cf = { start: '2026-12-28', days: 5, target: 300, gateDay: 4 }, dates = C.schoolDays(cf, {}, CC), qs = { d1_tag: { day: 1, kind: 'wis', on: true } };
    for (let i = 0; i < 5; i++) await D.simulate(DB, { date: dates[i], idx: i + 1, quests: qs, me: '', rnd });
    return C.compute({ CC, cfg: cf, meta: {}, roster: DB.peek('roster'), months: DB.peek('months'), quests: qs, boards: DB.peek('boards'), checks: DB.peek('checks') || {}, days: DB.peek('days') || {}, skip: {}, att: {}, done: (DB.peek('lantern') || {}).done || {}, today: dates[4] }).total < 300;
  })());

  console.log('③ 보안 규칙');
  const snippet = JSON.parse(fs.readFileSync(path.join(ROOT, 'rules.lantern.json'), 'utf8'));
  const ccPath = [path.join(ROOT, '../classcheck/database.rules.json'), process.env.CC_RULES || ''].find((p) => p && fs.existsSync(p));
  let targaryen = null; try { targaryen = require('targaryen'); } catch (e) {}
  if (!ccPath || !targaryen) { console.log('  (건너뜀: ' + (!ccPath ? '옆에 classcheck 저장소가 없음' : 'targaryen 이 없음 — npm i targaryen --no-save') + ')'); ok('rules.lantern.json 모양', !!snippet.lantern.done.$sid.$qid['.write']); }
  else {
    const rules = JSON.parse(fs.readFileSync(ccPath, 'utf8'));
    ok('체크보드 규칙의 lantern 칸 = 이 저장소의 rules.lantern.json', JSON.stringify(rules.rules.lantern) === JSON.stringify(snippet.lantern));
    const now = Date.UTC(2026, 11, 28, 3);
    const base = () => ({ secret: { pin: 'pw' }, hosts: { T: 'pw' }, roster: { s03: { no: 3, name: '김도윤', active: true }, s04: { no: 4, name: '박다온', active: true }, s09: { no: 9, name: '전학', active: false } },
      pins: { s03: '1234', s04: '5678', s09: '1111' }, pinset: { s03: true, s04: true }, bind: { A: { s: 's03', p: '1234' }, B: { s: 's04', p: '5678' }, X: { s: 's03', p: '0000' }, Z: { s: 's09', p: '1111' } },
      lantern: { cfg: { open: true, vote: true, start: '2026-12-28', target: 300 }, quests: { q1: { on: true, kind: 'wis', day: 1 }, q2: { on: false, kind: 'wis', day: 1 } }, pub: { total: 3 }, done: { s04: { q1: { at: now, v: '남의 글' } } } } });
    const db = (d) => targaryen.database(rules, d || base(), now);
    const A = { uid: 'A' }, B = { uid: 'B' }, X = { uid: 'X' }, Z = { uid: 'Z' }, T = { uid: 'T' };
    const R = (who, p, d) => db(d).as(who).read(p, { now }).allowed, W = (who, p, v, d) => db(d).as(who).write(p, v, { now }).allowed, U = (who, o, d) => db(d).as(who).update('/', o, { now }).allowed;   // 규칙의 now 를 시험 시각으로 고정
    ok('학생: 설정·발표·퀘스트 목록은 읽는다', R(A, '/lantern/cfg') && R(A, '/lantern/pub') && R(A, '/lantern/quests') && R(A, '/lantern/legacy') && R(A, '/lantern/hist'));
    ok('로그인 안 하면 아무것도 못 읽는다', !R(null, '/lantern/cfg') && !R(null, '/lantern/pub'));
    ok('학생: 자기 기록만 읽는다 (남의 것·전체는 거절)', R(A, '/lantern/done/s03') && !R(A, '/lantern/done/s04') && !R(A, '/lantern/done') && !R(A, '/lantern') && !R(A, '/lantern/letter') && !R(A, '/lantern/vote/s04') && !R(A, '/lantern/fb/s04'));
    ok('비밀번호가 다른 기기·전학 처리된 학생은 거절', !R(X, '/lantern/done/s03') && !W(X, '/lantern/done/s03/q1', { at: now }) && !W(Z, '/lantern/done/s09/q1', { at: now }));
    ok('학생: 켜진 퀘스트 완수 쓰기', W(A, '/lantern/done/s03/q1', { at: now, v: '나는 길잡이예요.' }) && W(A, '/lantern/done/s03/q1', { at: now, v: 2 }) && W(A, '/lantern/done/s03/q1', { at: now }));
    ok('남인 척·꺼진 퀘스트·없는 퀘스트는 거절', !W(A, '/lantern/done/s04/q1', { at: now }) && !W(A, '/lantern/done/s03/q2', { at: now }) && !W(A, '/lantern/done/s03/zz', { at: now }));
    ok('마을이 닫히면 쓰기 거절', !W(A, '/lantern/done/s03/q1', { at: now }, Object.assign(base(), { lantern: Object.assign(base().lantern, { cfg: { open: false } }) })));
    ok('시각 위조(2분 넘게 어긋남)·모르는 칸·긴 글·back 은 거절', !W(A, '/lantern/done/s03/q1', { at: now - 86400e3 }) && !W(A, '/lantern/done/s03/q1', { at: now + 3600e3 }) && !W(A, '/lantern/done/s03/q1', { at: now, x: 1 }) && !W(A, '/lantern/done/s03/q1', { at: now, v: 'ㄱ'.repeat(301) }) && !W(A, '/lantern/done/s03/q1', { at: now, back: 'x' }) && !W(A, '/lantern/done/s03/q1', { v: 'at 없음' }));
    ok('학생은 자기 기록을 지울 수 없다', !W(A, '/lantern/done/s03/q1', null, Object.assign(base(), { lantern: Object.assign(base().lantern, { done: { s03: { q1: { at: now } } } }) })));
    ok('학생은 설정·발표·퀘스트·물려줄 편지를 못 고친다', !W(A, '/lantern/cfg/target', 1) && !W(A, '/lantern/pub/total', 999) && !W(A, '/lantern/quests/q2/on', true) && !W(A, '/lantern/legacy/x', { text: 'a' }) && !W(A, '/lantern/hist/x', 1));
    ok('내 모습·본 장면 저장 (범위 밖은 거절)', W(A, '/lantern/me/s03/ch', 5) && W(A, '/lantern/me/s03/seen/op', true) && W(A, '/lantern/me/s03/seen/d1', true) && !W(A, '/lantern/me/s03/ch', 99) && !W(A, '/lantern/me/s03/seen/op', 'x') && !W(A, '/lantern/me/s03/zz', 1) && !W(A, '/lantern/me/s04/ch', 5));
    ok('투표: 열려 있을 때 a·b 만', W(A, '/lantern/vote/s03', 'a') && W(A, '/lantern/vote/s03', 'b') && !W(A, '/lantern/vote/s03', 'c') && !W(A, '/lantern/vote/s04', 'a') && !W(A, '/lantern/vote/s03', 'a', Object.assign(base(), { lantern: Object.assign(base().lantern, { cfg: { open: true, vote: false } }) })));
    ok('편지 300자·소감 별 1~5', W(A, '/lantern/letter/s03', { text: '아침에 체크보드부터 해.', at: now }) && !W(A, '/lantern/letter/s03', { text: 'ㄱ'.repeat(301), at: now }) && !W(A, '/lantern/letter/s03', { text: '', at: now }) && W(A, '/lantern/fb/s03', { star: 5, text: '', at: now }) && W(A, '/lantern/fb/s03', { star: 3, text: '좋았어요', at: now }) && !W(A, '/lantern/fb/s03', { star: 6, at: now }) && !W(A, '/lantern/fb/s03', { star: 5, at: now, x: 1 }));
    ok('완수 + 편지를 한 번에 쓰기(앱이 쓰는 모양)', U(A, { 'lantern/done/s03/q1': { at: now, v: 'sent' }, 'lantern/letter/s03': { text: '편지 글이에요. 잘 부탁해요.', at: now } }));
    ok('칭찬 쪽지: 기록 + 받는 친구 편지함을 한 번에(체크보드 우체통 규칙)', U(A, { 'portal/praise/Lx1': { from: 's03', to: 's04', text: '준비물을 빌려줘서 고마웠어.', at: now, st: 'sent' }, 'portal/inbox/s04/Lx1': { text: '준비물을 빌려줘서 고마웠어.', from: '김도윤', at: now } })
      && !U(A, { 'portal/praise/Lx2': { from: 's04', to: 's03', text: '남인 척 보내기', at: now, st: 'sent' }, 'portal/inbox/s03/Lx2': { text: '남인 척 보내기', from: '박다온', at: now } }));
    ok('교사: 전부 읽고, 시작·돌려보내기·되살리기·마무리를 쓴다', R(T, '/lantern') && R(T, '/checks') && R(T, '/days') && R(T, '/att') && R(T, '/skip')
      && U(T, { 'lantern/cfg': { open: true, start: '2026-12-28', days: 5, target: 300, cap: { duty: 3, wis: 2, heart: 1 } }, 'lantern/quests': { d1_tag: { day: 1, npc: 'aron', kind: 'wis', title: '길잡이 이름표', on: true, order: 0 } }, 'lantern/done': null, 'lantern/vote': null, 'lantern/letter': null, 'lantern/fb': null, 'lantern/pub': null, 'lantern/me': null })
      && W(T, '/lantern/done/s04/q1/back', '조금 더 정성껏 써 볼까요?') && W(T, '/lantern/done/s04/q1/back', null) && W(T, '/lantern/pub', { total: 10, at: now, days: { '2026-12-28': { sum: 10 } } }) && W(T, '/lantern/cfg/lit', now) && W(T, '/lantern/legacy/g1', { text: '편지', from: '2026 길잡이단', at: now })
      && U(T, { 'lantern/hist/S2026/s01': { lit: now, total: 300, vote: 'a' }, 'archive/S2026/lantern/s01': { cfg: { open: true } }, 'lantern/cfg/open': false }));
    ok('학생 화면이 읽는 체크보드 자료: 보드·반 설정·명단 + 자기 체크·해당 없음 (남의 체크는 거절)', R(A, '/boards') && R(A, '/meta') && R(A, '/roster') && R(A, '/days/milk/2026-12-28/s03') && R(A, '/checks/hw1/s03') && R(A, '/skip/milk/s03') && !R(A, '/checks/hw1/s04') && !R(A, '/days/milk/2026-12-28/s04') && !R(A, '/att') && !R(A, '/checks'));
    ok('교사 정산이 읽는 자료: 명단·모둠·보드·체크·출석', R(T, '/roster') && R(T, '/months') && R(T, '/boards') && R(T, '/meta') && R(T, '/checks') && R(T, '/days') && R(T, '/att') && R(T, '/skip'));
    ok('돌려보내는 까닭은 60자까지', !W(T, '/lantern/done/s04/q1/back', 'ㄱ'.repeat(61)));
    ok('돌려보낸 뒤 학생이 다시 내면 back 이 사라진다', W(B, '/lantern/done/s04/q1', { at: now, v: '다시 썼어요.' }, Object.assign(base(), { lantern: Object.assign(base().lantern, { done: { s04: { q1: { at: now - 100, v: 'ㅋㅋ', back: '다시' } } } }) })));
  }
  console.log('\n' + (fails ? '실패 ' + fails + '개 / ' + n : '모두 통과 (' + n + '개)'));
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
