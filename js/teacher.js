/**
 * 열두 등불 — 교사 화면
 *
 * 선생님이 하는 일은 적게: 시작(날짜만) → 가끔 들여다보기 → 마무리.
 *  ① 오늘 현황: 불씨가 아직 없는 학생·모둠 (이름은 이 화면에만 나온다)
 *  ② 퀘스트: 켜고 끄기 · 수업 활동을 퀘스트로 더하기 · 학생 글 모아 보기 → [돌려보내기](승인 절차는 없다)
 *  ③ 편지 고르기(다음 길잡이단에게) · 소감 · 설정(목표·연장·마무리)
 * 이 화면이 열려 있는 동안에도 정산(sync.js)이 돈다.
 */
import { HUB, initHub, teacherLogin } from './hub.js';
import { $, esc, nl2br, toast, sheet, ask, input, SFX, dayLabel, FUEL, store } from './ui.js';
import { S, startSync, loaded, today, activeStudents, nextSchool, startStage, setCfg, finishStage, ceremony } from './sync.js';
import { defaultTarget, voteTally, capSum, roleOf } from './calc.js';
import { WORLD } from '../stages/index.js';

const el = $('app'); let pickDay = '', tab = store.get('ttab', 'today');
const nameOf = (sid) => { const r = S.roster[sid] || {}; return (r.no || '') + ' ' + (r.name || sid); };
const Q = HUB.demo ? '?demo=1&as=t' : '';

boot();
async function boot() {
  try { await initHub(); } catch (e) { console.error(e); el.innerHTML = '<div class="card warn"><h2>연결하지 못했어요</h2><p>인터넷을 확인하고 새로 고쳐 주세요.</p></div>'; return; }
  if (!HUB.isT) return askPw();
  startSync(render);
}
function askPw() {
  const s = sheet('<h2 class="sh-title">선생님 확인</h2><p class="sh-sub">체크보드 선생님 비밀번호를 넣어 주세요. 이 기기는 다음부터 묻지 않아요.</p><input class="f-in" id="pw" type="password" autocomplete="current-password" placeholder="비밀번호"><span class="f-err" hidden></span><button class="btn primary wide" id="pwOk">들어가기</button>', { lock: true, cls: 'small' });
  const go = async () => { if (await teacherLogin(s.el.querySelector('#pw').value)) { s.close(); startSync(render); } else { const e = s.el.querySelector('.f-err'); e.hidden = false; e.textContent = '비밀번호가 달라요.'; SFX.wrong(); } };
  s.el.querySelector('#pwOk').addEventListener('click', go); s.el.querySelector('#pw').addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
}

/* ================= 그리기 ================= */
let lastHtml = '';
function render() {
  if (!loaded()) return;
  if (document.querySelector('.sheet-back')) return;          // 창이 떠 있는 동안에는 밑 화면을 다시 그리지 않는다(글 보는 중에 튀지 않게)
  let html = '';
  if (S.denied) html = '<div class="card warn"><h2>🛡️ 체크보드 보안 규칙을 새로 게시해 주세요</h2><p>열두 등불은 체크보드와 같은 Firebase 를 써요. 체크보드 → ⚙️ 설정 → 🔐 보안 규칙에서 [📋 규칙 복사] → Firebase 규칙 화면에 붙여 넣고 [게시]를 누르면 이 화면이 열려요.</p><p style="margin-top:10px"><a class="btn primary" href="../classcheck/teacher.html">체크보드 교사 화면 열기</a></p></div>';
  else if (!S.cfg) html = startCard();
  else html = summary() + tabs() + (tab === 'today' ? todayCard() : tab === 'quest' ? questCard() : tab === 'letter' ? letterCard() : setCard());
  if (html === lastHtml) return; lastHtml = html;
  // 선생님이 적던 칸(퀘스트 더하기·목표 등)은 다시 그려도 그대로 둔다 — 학생 기록이 들어올 때마다 지워지면 안 된다
  const keep = [...el.querySelectorAll('[data-d]')].filter((x) => x.id).map((x) => [x.id, x.value]), foc = document.activeElement && document.activeElement.id;
  const y = window.scrollY; el.innerHTML = html; bind(); window.scrollTo(0, y);
  keep.forEach(([id, v]) => { const x = $(id); if (x) { x.value = v; x.dataset.d = '1'; } });
  if (foc && $(foc) && el.contains($(foc))) $(foc).focus();
}
el.addEventListener('input', (e) => { if (e.target.id) e.target.dataset.d = '1'; });
const clearKept = (ids) => ids.forEach((id) => { const x = $(id); if (x) { x.value = ''; delete x.dataset.d; } });
function startCard() {
  const n = activeStudents().length, start = nextSchool(), tg = defaultTarget(n, 5);
  const stOpts = WORLD.filter((w) => w.file).map((w) => '<option value="' + w.id + '">' + w.month + '월 · ' + esc(w.name) + ' (' + esc(w.virtue) + ')</option>').join('');
  return '<div class="card"><h2>🏮 새 액트 시작하기</h2><div class="form-row"><label>어느 마을<select id="stStage">' + stOpts + '</select></label><span class="small muted" style="align-self:end">시작 마을은 5일 테스트판, 그 뒤 마을은 한 달(등교일 20일쯤)이 기본이에요. 기간을 바꾸면 이야기 다섯 장이 그 기간에 맞춰 나뉘어요.</span></div><p class="muted">"불씨를 물려주는 한 주" — 등교일 5일 동안 반 전체가 등불 하나를 켭니다. 시작하면 학생 화면(index.html)에 마을이 열려요.</p>' +
    '<div class="form-row" style="margin-top:14px"><label>시작하는 날<input type="date" id="stStart" value="' + start + '"></label><label>기간(등교일)<input type="number" id="stDays" min="1" max="25" value="5" style="width:110px"></label><label>등불 목표(불씨)<input type="number" id="stTarget" min="10" value="' + tg + '" style="width:130px"></label><button class="btn primary" id="stGo">시작하기</button></div>' +
    '<p class="small muted" style="margin-top:10px">목표 기본값 = 학생 ' + n + '명 × 5일 × 하루 6개 × 60% (50 단위로 내림). 쉬는 날(주말·공휴일·체크보드에 넣은 쉬는 날)은 건너뜁니다.' + (n ? '' : ' <b style="color:var(--bad)">체크보드에 명단이 없어요.</b>') + '</p></div>' +
    (Object.keys(S.legacy || {}).length ? '<div class="card"><h2>지난 길잡이단이 남긴 편지 <small>' + Object.keys(S.legacy).length + '통</small></h2><p class="muted small">3월 원본을 시작하면 광장 게시판에 붙습니다.</p></div>' : '');
}
function summary() {
  const c = S.cfg, inf = today(), r = S.res || { total: 0, kind: {}, days: {}, n: 0 }, tg = Number(c.target) || 1, ce = ceremony(), w = WORLD.find((x) => x.id === c.stage) || {};
  const state = c.lit ? '등불을 켰어요' : !c.open ? '닫아 둠' : inf.idx === 0 ? dayLabel(c.start) + ' 시작' : inf.over ? '기간이 끝났어요' : inf.live ? inf.idx + '일째 (' + dayLabel(HUB.today()) + ')' : '쉬는 날 · ' + inf.idx + '일 지남';
  const todo = [ce.gate ? '🚪 문을 열 수 있어요' : '', ce.light ? '🏮 점등식을 할 수 있어요' : '', ce.vote ? '🗳️ 투표 결과를 발표할 수 있어요' : '', inf.over && !c.lit && r.total < tg ? '불씨가 ' + (tg - r.total) + '개 모자라요 → 설정에서 하루 연장' : ''].filter(Boolean);
  return '<div class="card"><h2>🏮 ' + esc(w.name || '') + ' <small>' + esc(state) + '</small></h2><div class="kv"><div><small>우리 반 불씨</small><b>' + r.total + ' / ' + tg + '</b></div>' +
    ['duty', 'wis', 'heart', 'team'].map((k) => '<div><small>' + FUEL[k][0] + ' ' + FUEL[k][1] + '</small><b>' + ((r.kind || {})[k] || 0) + '</b></div>').join('') + '</div><div class="bar"><i style="width:' + Math.min(100, (r.total / tg) * 100).toFixed(1) + '%"></i></div>' +
    (todo.length ? '<p><b>지금 할 수 있는 일:</b> ' + todo.map(esc).join(' · ') + ' → 교실 화면에서 단추를 눌러요.</p>' : '') +
    '<div class="row" style="margin-top:12px;flex-wrap:wrap"><a class="btn primary" href="tv.html' + Q + '" target="_blank" rel="noopener">📺 교실 화면 열기</a><a class="btn ghost" href="index.html' + (HUB.demo ? '?demo=1' : '') + '" target="_blank" rel="noopener">학생 화면</a><span class="small muted">교실 화면이나 이 화면이 열려 있는 동안 반 등불이 움직여요.</span></div></div>';
}
function tabs() {
  const fbN = Object.keys(S.fb).length, lN = Object.keys(S.letter).length;
  return '<div class="tabs">' + [['today', '👀 현황'], ['quest', '📜 퀘스트'], ['letter', '💌 편지·소감' + (lN + fbN ? ' ' + (lN + fbN) : '')], ['set', '⚙️ 설정']].map(([k, n]) => '<button class="tab' + (tab === k ? ' on' : '') + '" data-tab="' + k + '">' + n + '</button>').join('') + '</div>';
}
function todayCard() {
  const r = S.res, inf = today(); if (!r || !inf.list.length) return '<div class="card"><p class="muted">아직 기록이 없어요.</p></div>';
  const days = inf.list.filter((d) => d <= HUB.today()); if (!days.length) return '<div class="card"><p class="muted">' + dayLabel(S.cfg.start) + '에 시작해요. 그 전에는 학생들이 마을을 둘러볼 수만 있어요.</p></div>';
  if (days.indexOf(pickDay) < 0) pickDay = days[days.length - 1];
  const D = r.days[pickDay] || { none: [], grp: {}, present: 0, sum: 0 }, sids = activeStudents(), groups = (S.months[pickDay.slice(0, 7)] || {}).groups || {};
  const rows = sids.map((s) => { const f = (r.per[s] || {})[pickDay] || {}; return '<tr class="' + (f.abs ? 'abs' : f.sum ? '' : 'zero') + '"><td>' + esc(nameOf(s)) + '</td>' + (f.abs ? '<td colspan="4">결석</td>' : '<td>' + f.duty + (f.dutyMax ? '<small class="muted"> (' + f.dutyGot + '/' + f.dutyMax + ')</small>' : '') + '</td><td>' + f.wis + '</td><td>' + f.heart + '</td><td><b>' + f.sum + '</b></td>') + '</tr>'; }).join('');
  const gl = Object.keys(groups).map((g) => '<span class="chip ' + (D.grp[g] ? 'k-team' : '') + '">' + esc(groups[g].name || g) + (D.grp[g] ? ' 🤝 모두 해냄' : '') + '</span>').join('');
  return '<div class="card"><h2>👀 날짜별 현황 <small>이름은 이 화면에만 보여요</small></h2><div class="tabs">' + days.map((d, i) => '<button class="tab' + (d === pickDay ? ' on' : '') + '" data-day="' + d + '">' + (i + 1) + '일째 ' + dayLabel(d) + '</button>').join('') + '</div>' +
    '<div class="kv" style="margin-bottom:10px"><div><small>이날 불씨</small><b>+' + D.sum + '</b></div><div><small>출석</small><b>' + D.present + '명</b></div><div><small>🤝 협동</small><b>' + (D.team || 0) + '</b></div>' + (D.gate ? '<div><small>🚪 전원 달성</small><b>열림</b></div>' : '') + '</div>' +
    (D.none.length ? '<p><b>아직 불씨가 없는 학생</b></p><div class="chips" style="margin:6px 0 12px">' + D.none.map((s) => '<span class="chip k-duty">' + esc(nameOf(s)) + '</span>').join('') + '</div>' : '<p style="margin-bottom:12px">✅ 출석한 모두가 불씨를 냈어요.</p>') +
    (gl ? '<div class="chips" style="margin-bottom:12px">' + gl + '</div>' : '<p class="small muted" style="margin-bottom:12px">이 달 모둠이 없어서 모둠 보너스는 계산하지 않았어요(체크보드 → 명단·모둠).</p>') +
    '<div class="tbl-wrap"><table><thead><tr><th>학생</th><th>🔥 책임</th><th>📘 지혜</th><th>💛 마음</th><th>합</th></tr></thead><tbody>' + rows + '</tbody></table></div><p class="small muted" style="margin-top:8px">책임 칸의 (채운 칸/채울 칸)은 체크보드 모둠 점수와 같은 계산이에요. 한 사람은 하루 ' + capSum(S.cfg) + '개까지 냅니다.</p></div>';
}
function questCard() {
  const st = S.stage, inf = today(), n = activeStudents().length, ar = (q) => ((st.quests || {})[q] || {}).area || '', ids = Object.keys(S.quests).sort((a, b) => ((ar(a) ? 1 : 0) - (ar(b) ? 1 : 0)) || (S.quests[a].day - S.quests[b].day) || ((S.quests[a].order || 0) - (S.quests[b].order || 0)));
  const cnt = (q) => activeStudents().filter((s) => { const d = (S.done[s] || {})[q]; return d && !d.back; }).length;
  const rows = ids.map((q) => { const x = S.quests[q], def = (st.quests || {})[q], npc = (st.npcs[x.npc] || {}).name || '', k = FUEL[x.kind] || ['🗳️', '함께'];
    const c = x.kind === 'none' ? (q === roleOf(st, 'vote') ? Object.keys(S.vote).length : Object.keys(S.fb).length) : cnt(q);
    return '<div class="q-row' + (x.on ? '' : ' off') + '"><span class="chip">' + (def && def.area ? '📍 ' + esc(((st.areas || {})[def.area] || {}).name || '장소') : x.day + '일째') + '</span><div class="grow"><b>' + esc(x.title) + '</b><br><small class="muted">' + esc(npc) + ' · ' + k[0] + ' ' + k[1] + (def ? '' : ' · 선생님이 더함') + '</small></div><b>' + c + ' / ' + n + '</b>' +
      (x.kind === 'none' ? '' : '<button class="btn ghost sm" data-ans="' + q + '">글 보기</button>') + '<button class="btn ghost sm" data-tog="' + q + '">' + (x.on ? '끄기' : '켜기') + '</button>' + (def ? '' : '<button class="btn ghost sm" data-del="' + q + '">지우기</button>') + '</div>'; }).join('');
  const npcOpt = Object.keys(st.npcs).filter((k) => k !== roleOf(st, 'elder')).map((k) => '<option value="' + k + '">' + esc(st.npcs[k].name) + '</option>').join('');
  return '<div class="card"><h2>📜 퀘스트 <small>완수한 학생 수 · 승인 절차는 없고, 장난 글만 돌려보내면 돼요</small></h2>' + rows + '</div>' +
    '<div class="card"><h2>＋ 수업 활동을 퀘스트로 더하기</h2><p class="muted small">예: "수학 익힘 42쪽 끝내기", "모둠 발표 준비하기". 학생이 [했어요]를 누르거나 한 줄을 쓰면 불씨가 생겨요.</p>' +
    '<div class="form-row" style="margin-top:10px"><label style="flex:1;min-width:220px">이름<input id="nqT" maxlength="24" placeholder="수학 익힘 42쪽 끝내기"></label><label>부탁하는 사람<select id="nqN">' + npcOpt + '</select></label><label>불씨<select id="nqK"><option value="wis">📘 지혜</option><option value="heart">💛 마음</option></select></label>' +
    '<label>방식<select id="nqP"><option value="none">[했어요] 누르기</option><option value="text">한 줄 쓰기</option></select></label><label>며칠째부터<input id="nqD" type="number" min="1" max="' + Math.max(1, inf.list.length) + '" value="' + Math.max(1, inf.idx) + '" style="width:100px"></label></div>' +
    '<div class="form-row" style="margin-top:10px"><label style="flex:1">설명(학생에게 보이는 글)<input id="nqX" maxlength="120" placeholder="다 풀고 채점까지 하면 눌러요."></label><button class="btn primary" id="nqGo">더하기</button></div></div>';
}
function letterCard() {
  const L = Object.keys(S.letter).sort(), F = Object.keys(S.fb).sort(), avg = F.length ? (F.reduce((a, s) => a + (Number(S.fb[s].star) || 0), 0) / F.length).toFixed(1) : '-', v = voteTally(S.vote);
  const kept = S.legacy || {}, keptText = Object.keys(kept).map((k) => kept[k].text);
  return '<div class="card"><h2>💌 다음 길잡이에게 <small>' + L.length + '통 · 고른 편지만 이름 없이 다음 반에게 남아요</small></h2>' + (L.length ? '<ul class="ans">' + L.map((s) => '<li><b>' + esc(nameOf(s)) + '</b><p>' + nl2br(S.letter[s].text) + '</p>' + (keptText.indexOf(S.letter[s].text) >= 0 ? '<span class="chip k-team">남김</span>' : '<button class="btn ghost sm" data-keep="' + s + '">남기기</button>') + '</li>').join('') + '</ul>' : '<p class="muted">아직 편지가 없어요(5일째 퀘스트).</p>') +
    (Object.keys(kept).length ? '<p class="small muted" style="margin-top:10px">남긴 편지 ' + Object.keys(kept).length + '통 <button class="btn ghost sm" id="legClear">남긴 편지 모두 지우기</button></p>' : '') + '</div>' +
    '<div class="card"><h2>⭐ 길잡이의 한마디 <small>별점 평균 ' + avg + ' · ' + F.length + '명</small></h2>' + (F.length ? '<ul class="ans">' + F.map((s) => '<li><b>' + esc(nameOf(s)) + '</b><p>' + '★'.repeat(Number(S.fb[s].star) || 0) + (S.fb[s].text ? '<br>' + nl2br(S.fb[s].text) : '') + '</p></li>').join('') + '</ul>' : '<p class="muted">아직 소감이 없어요(5일째).</p>') + '</div>' +
    '<div class="card"><h2>🗳️ 어느 길로 갈까 <small>' + (S.cfg.voteRes ? '발표함' : '진행 중 — 누가 무엇을 골랐는지는 보여 주지 않아요') + '</small></h2><div class="kv"><div><small>🌱 숲길</small><b>' + v.a + '</b></div><div><small>🌊 강길</small><b>' + v.b + '</b></div></div></div>';
}
function setCard() {
  const c = S.cfg, inf = today();
  return '<div class="card"><h2>⚙️ 설정</h2><div class="form-row"><label>등불 목표(불씨)<input type="number" id="setT" min="10" value="' + c.target + '" style="width:130px"></label><button class="btn ghost" id="setTGo">목표 바꾸기</button><button class="btn ghost" id="setExt">하루 연장 (지금 ' + inf.list.length + '일)</button><button class="btn ghost" id="setOpen">' + (c.open ? '마을 닫기(쓰기 멈춤)' : '마을 다시 열기') + '</button></div>' +
    '<p class="small muted" style="margin-top:8px">기간: ' + inf.list.map(dayLabel).join(' · ') + '</p></div>' +
    '<div class="card"><h2>🏁 마무리</h2><p class="muted">테스트가 끝나면 [마무리]를 눌러 주세요. 기록을 보관함으로 옮기고, 투표 결과와 남긴 편지는 다음 스테이지가 읽도록 남겨 둡니다.</p><div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn mint" id="setFin">마무리하고 닫기</button><button class="btn danger" id="setReset">처음부터 다시(기록 지움)</button></div></div>';
}

/* ================= 단추 ================= */
function bind() {
  const on = (id, fn) => { const b = $(id); if (b) b.addEventListener('click', fn); };
  el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; store.set('ttab', tab); lastHtml = ''; render(); }));
  el.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => { pickDay = b.dataset.day; lastHtml = ''; render(); }));
  on('stGo', async () => {
    const start = $('stStart').value, days = Math.max(1, Math.min(25, +$('stDays').value || 5)), stageId = ($('stStage') || {}).value || 's01', target = Math.max(10, +$('stTarget').value || 0);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return toast('시작하는 날을 골라 주세요.');
    if (!(await ask(dayLabel(nextSchool(start)) + '부터 등교일 ' + days + '일 동안 진행할까요?\n목표는 불씨 ' + target + '개예요.', '시작하기'))) return;
    try { await startStage({ stageId, start, days, target }); toast('마을이 열렸어요!'); } catch (e) { console.warn(e); toast('저장하지 못했어요. 규칙이 게시됐는지 확인해 주세요.'); }
  });
  el.querySelectorAll('[data-tog]').forEach((b) => b.addEventListener('click', () => HUB.set('lantern/quests/' + b.dataset.tog + '/on', !S.quests[b.dataset.tog].on)));
  el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => { if (await ask('이 퀘스트를 지울까요?\n학생들이 낸 기록은 불씨에서 빠져요.', '지우기', true)) HUB.remove('lantern/quests/' + b.dataset.del); }));
  el.querySelectorAll('[data-ans]').forEach((b) => b.addEventListener('click', () => answers(b.dataset.ans)));
  on('nqGo', async () => {
    const t = $('nqT').value.trim(); if (t.length < 2) return toast('퀘스트 이름을 적어 주세요.');
    const id = 'c' + HUB.now().toString(36);
    await HUB.set('lantern/quests/' + id, { day: Math.max(1, +$('nqD').value || 1), npc: $('nqN').value, kind: $('nqK').value, title: t, text: $('nqX').value.trim(), proof: $('nqP').value, on: true, order: 100 + Object.keys(S.quests).length });
    clearKept(['nqT', 'nqX']); toast('퀘스트를 더했어요.');
  });
  el.querySelectorAll('[data-keep]').forEach((b) => b.addEventListener('click', () => HUB.set('lantern/legacy/' + 'g' + HUB.now().toString(36), { text: S.letter[b.dataset.keep].text, from: S.cfg.season.slice(1) + ' 길잡이단', at: HUB.now() })));
  on('legClear', async () => { if (await ask('남긴 편지를 모두 지울까요?', '지우기', true)) HUB.remove('lantern/legacy'); });
  on('setTGo', () => { const v = Math.max(10, +$('setT').value || 0); setCfg({ target: v }).then(() => toast('목표를 ' + v + '개로 바꿨어요.')); });
  on('setExt', async () => { if (await ask('기간을 하루 늘릴까요?', '늘리기')) setCfg({ ext: (Number(S.cfg.ext) || 0) + 1 }); });
  on('setOpen', () => setCfg({ open: !S.cfg.open }));
  on('setFin', async () => { if (await ask('테스트를 마무리할까요?\n학생들은 더 쓸 수 없고, 마을은 구경만 할 수 있어요.', '마무리')) { await finishStage(); toast('마무리했어요.'); } });
  on('setReset', async () => { if (await ask('지금까지의 등불 기록(퀘스트·투표·편지·소감)을 모두 지우고 시작 화면으로 돌아갈까요?\n체크보드 기록은 그대로예요.', '모두 지우기', true)) { await HUB.update({ 'lantern/cfg': null, 'lantern/quests': null, 'lantern/done': null, 'lantern/vote': null, 'lantern/letter': null, 'lantern/fb': null, 'lantern/pub': null, 'lantern/me': null }); toast('처음으로 돌아갔어요.'); } });
}
/* 학생 글 모아 보기 + 돌려보내기 */
function answers(qid) {
  const x = S.quests[qid], P = (S.stage.pillars || []);
  const show = (v) => { const m = /^b([1-4])h([1-4])$/.exec(String(v == null ? '' : v)); return m ? '잘 지킨 약속: ' + P[m[1] - 1] + '\n어려웠던 약속: ' + P[m[2] - 1] : qid === 'd3_avg' ? v + '번 만에 맞힘' : v === 'sent' || v === 'ok' ? '(완수)' : String(v == null ? '' : v); };
  const body = () => activeStudents().map((s) => { const d = (S.done[s] || {})[qid]; return d ? '<li><b>' + esc(nameOf(s)) + '</b><p>' + nl2br(show(d.v)) + (d.back ? '<br><span class="back">↩️ 돌려보냄: ' + esc(d.back) + '</span>' : '') + '</p>' + (d.back ? '<button class="btn ghost sm" data-un="' + s + '">되살리기</button>' : '<button class="btn ghost sm" data-back="' + s + '">돌려보내기</button>') + '</li>' : ''; }).join('') || '<p class="muted">아직 낸 학생이 없어요.</p>';
  const s = sheet('<h2 class="sh-title">' + esc(x.title) + '</h2><p class="sh-sub">돌려보내면 그 학생의 불씨에서 빠지고, 학생 화면에 까닭과 함께 "다시 해 볼까요?"가 떠요.</p><ul class="ans" id="ansL"></ul><button class="btn ghost wide" data-close>닫기</button>', { wide: true, onClose: () => { lastHtml = ''; render(); } });
  const draw = () => {
    s.el.querySelector('#ansL').innerHTML = body();
    s.el.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', async () => { const why = await input('돌려보내는 까닭을 적어 주세요.\n학생 화면에 그대로 보여요.', '조금 더 정성껏 써 볼까요?', 60); if (why == null) return; await HUB.set('lantern/done/' + b.dataset.back + '/' + qid + '/back', why.slice(0, 60) || '다시 해 볼까요?'); setTimeout(draw, 300); }));
    s.el.querySelectorAll('[data-un]').forEach((b) => b.addEventListener('click', async () => { await HUB.remove('lantern/done/' + b.dataset.un + '/' + qid + '/back'); setTimeout(draw, 300); }));
  };
  draw();
}
