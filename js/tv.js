/**
 * 열두 등불 — 교실 화면 (교사로 들어온 기기에서 TV·전자칠판에 띄운다)
 *
 * 하는 일 둘:
 *  ① 켜 두기만 하면 정산(sync.js)이 돌아 반 등불이 움직인다.
 *  ② 진행 단추: 📣 아침 발표(어제 결과 + 오늘 장면) · 🚪 문 열기(전원 달성) · 🏮 점등식(목표 달성) · 🗳️ 투표 결과
 * 화면에는 반 전체 숫자만 나온다. 학생 이름·개인 기록은 띄우지 않는다(교사 화면에서만 본다).
 */
import { HUB, initHub, teacherLogin } from './hub.js';
import { $, esc, h, toast, sheet, ask, SFX, countUp, dayLabel, FUEL } from './ui.js';
import { play, cutscene } from './talk.js';
import { paint as bgArt } from './art.js';
import { S, startSync, loaded, today, ceremony, setCfg } from './sync.js';
import { voteTally, roleOf, chapterOf } from './calc.js';
import { bgOf } from '../stages/index.js';

let V = null, busy = false, artKey = '';
boot();
async function boot() {
  try { await initHub(); } catch (e) { console.error(e); $('tvTitle').innerHTML = '<b>연결하지 못했어요</b><span>인터넷을 확인하고 새로 고쳐 주세요.</span>'; return; }
  if (!HUB.isT) return askPw();
  start();
}
/** 교사 비밀번호 (체크보드와 같은 것) — 맞으면 이 기기를 기억한다 */
export function askPw(after) {
  const s = sheet('<h2 class="sh-title">선생님 확인</h2><p class="sh-sub">체크보드 선생님 비밀번호를 넣어 주세요. 이 기기는 다음부터 묻지 않아요.</p><input class="f-in" id="pw" type="password" autocomplete="current-password" placeholder="비밀번호"><span class="f-err" hidden></span><button class="btn primary wide" id="pwOk">들어가기</button>', { lock: true, cls: 'small' });
  const go = async () => { const ok = await teacherLogin(s.el.querySelector('#pw').value); if (ok) { s.close(); (after || start)(); } else { const e = s.el.querySelector('.f-err'); e.hidden = false; e.textContent = '비밀번호가 달라요.'; SFX.wrong(); } };
  s.el.querySelector('#pwOk').addEventListener('click', go); s.el.querySelector('#pw').addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
}
async function start() {
  startSync(paint);
  $('btnFull').addEventListener('click', () => { const d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen().catch(() => {}); });
  $('btnMorning').addEventListener('click', morning); $('btnGate').addEventListener('click', openGate); $('btnLight').addEventListener('click', light); $('btnVote').addEventListener('click', voteResult);
}
/* 교실 화면은 마을 배경 그림이 기본이다(전자칠판 PC 는 3D 가 버거운 곳이 많다). 주소에 ?3d=1 을 붙이면 마을 3D 가 천천히 돈다 */
const WANT3D = new URLSearchParams(location.search).get('3d') === '1';
async function ensure3D() {
  if (V !== null || !S.stage) return;
  if (!WANT3D) { V = false; $('tvgl').hidden = true; return; }
  try { const M = await import('./village.js'); if (!M.webglOK()) throw new Error('no webgl'); V = M.createVillage($('tvgl'), S.stage, { tv: true }); V.start(); $('tvart').hidden = true; }
  catch (e) { console.warn('[tv] 그림으로 보여 줍니다', e); V = false; $('tvgl').hidden = true; }
}
function paint() {
  if (!loaded()) return;
  const c = S.cfg, st = S.stage;
  if (S.denied) { $('tvTitle').innerHTML = '<b>규칙을 새로 게시해 주세요</b><span>체크보드 설정 → 보안 규칙 → 규칙 복사 → 게시</span>'; return; }
  if (!c || !st) { $('tvTitle').innerHTML = '<b>🏮 열두 등불</b><span>아직 시작하지 않았어요. 교사 화면에서 시작해 주세요.</span>'; $('tvPanel').hidden = true; return; }
  ensure3D();
  const inf = today(), r = S.res || { total: 0, kind: {}, days: {} }, tg = Number(c.target) || 1, p = c.lit ? 1 : Math.min(1, r.total / tg);
  const d = (st.test.days || [])[Math.min(st.test.days.length, chapterOf(inf.idx, (S.cfg || {}).days)) - 1];
  $('tvTitle').innerHTML = '<b>🏮 ' + esc(st.name) + (inf.idx ? ' · ' + inf.idx + '일째' : '') + '</b><span>' + (c.lit ? '등불이 다시 켜졌어요' : inf.idx === 0 ? dayLabel(c.start) + '에 시작해요' : d ? esc(d.title) : '') + '</span>';
  $('tvPanel').hidden = false;
  countUp($('tvTotal'), r.total, 1200); $('tvTarget').textContent = '/ ' + tg; $('tvPct').textContent = Math.floor(Math.min(1, r.total / tg) * 100) + '%';
  $('tvBar').style.width = (Math.min(1, r.total / tg) * 100).toFixed(1) + '%';
  $('tvKinds').innerHTML = ['duty', 'wis', 'heart', 'team'].map((k) => '<div>' + FUEL[k][0] + ' ' + FUEL[k][1] + '<b>' + ((r.kind || {})[k] || 0) + '</b></div>').join('');
  const td = r.days[HUB.today()];
  $('tvNote').textContent = c.lit ? String(c.season || '').slice(1) + ' 길잡이단 ' + r.n + '명이 불씨 ' + r.total + '개를 모았어요.' : td ? '오늘 지금까지 +' + td.sum + (td.present < r.n ? ' · 출석 ' + td.present + '명' : '') : inf.live ? '오늘의 첫 불씨를 기다려요.' : '쉬는 날이에요.';
  if (V) { V.setGauge(p); const pl = S.pub && S.pub.pillars, mx = pl ? Math.max(1, ...[1, 2, 3, 4].map((i) => pl.best[i] || 0)) : 1; V.setState({ gate: inf.idx >= (c.gateDay || 99), gateOpen: !!c.gateOpen, lit: !!c.lit, pillars: [1, 2, 3, 4].map((i) => (pl && inf.idx >= 2 ? (pl.best[i] || 0) / mx : 0)) }); }
  else { const k = c.stage + '|' + p.toFixed(2); if (k !== artKey) { artKey = k; const im = $('tvart').querySelector('.bgp'); if (im) im.style.setProperty('--p', p.toFixed(3)); else $('tvart').innerHTML = bgArt(bgOf(c.stage), p); } }
  const ce = ceremony();
  $('btnGate').hidden = !ce.gate; $('btnLight').hidden = !ce.light; $('btnVote').hidden = !ce.vote; $('btnMorning').hidden = inf.idx < 1 || !!c.lit;
}

/* ---------- 📣 아침 발표: 어제(지난 등교일) 결과 → 오늘의 장면 ---------- */
async function morning() {
  if (busy) return; busy = true;
  try {
    const inf = today(), r = S.res, st = S.stage, t = HUB.today();
    const prev = inf.list.filter((d) => d < t && r && r.days[d]).pop();
    if (prev) {
      const x = r.days[prev], groups = Object.keys(x.grp || {}).length;
      await over('<h2>' + dayLabel(prev) + ' 우리가 모은 불씨</h2><div class="over-nums">' + ['duty', 'wis', 'heart', 'team'].map((k) => '<div>' + FUEL[k][0] + ' ' + FUEL[k][1] + '<b data-n="' + x[k] + '">0</b></div>').join('') + '</div><div class="over-big" data-n="' + x.sum + '">0</div><p>' +
        (groups ? '🤝 모둠 ' + groups + '곳이 모두 함께 해냈어요.' : '🤝 오늘은 모둠 모두가 함께 해내 볼까요?') + (x.gate ? '\n🚪 모두의 손자국이 찼어요!' : '') + '</p>', true);
    }
    const d = (st.test.days || [])[Math.min(st.test.days.length, chapterOf(inf.idx, (S.cfg || {}).days)) - 1];
    if (d && inf.live) await play([{ who: 'aron', t: inf.idx + '일째, ' + d.title + '.' }].concat(d.scene), st, { n: (r || {}).n || 0 });
  } finally { busy = false; }
}
/** 화면을 덮는 발표 판 — data-n 이 있는 숫자는 차오른다. 눌러서 닫는다 */
function over(html, sound) {
  return new Promise((res) => {
    const el = h('<div class="over"><div class="over-card">' + html + '<button class="btn primary">다음</button></div></div>'); document.body.appendChild(el);
    el.querySelectorAll('[data-n]').forEach((b, i) => { const to = Number(b.dataset.n); b.dataset.n = 0; setTimeout(() => { countUp(b, to, 900); if (sound) SFX.ember(); }, 300 + i * 350); });
    el.querySelector('.btn').addEventListener('click', () => { el.remove(); res(); });
  });
}
/* ---------- 🚪 문 열기 ---------- */
async function openGate() {
  if (busy || !(await ask('모두의 문을 열까요?\n학생 화면에도 일기가 나타나요.', '문 열기'))) return; busy = true;
  try {
    await setCfg({ gateOpen: HUB.now() }); SFX.door();
    await cutscene([{ art: 'gate', o: { open: false }, t: '손자국이 모두 찼어요.\n한 사람도 빠지지 않았어요.' }, { art: 'gate', o: { open: true }, t: '돌문이 천천히 열렸어요.\n문 뒤에는 낡은 일기 한 장이 있었어요.' }, { art: 'diary', t: S.stage.gate.diary, last: '덮기' }]);
    await play(S.stage.gate.after, S.stage);
  } catch (e) { toast('저장하지 못했어요.'); } finally { busy = false; }
}
/* ---------- 🏮 점등식 ---------- */
async function light() {
  if (busy || !(await ask('점등식을 시작할까요?\n등불이 켜지고 학생 화면에도 알려요.', '시작'))) return; busy = true;
  try {
    const r = S.res, st = S.stage;
    await over('<h2>불씨가 한 줄로 광장에 모였어요</h2><div class="over-big" data-n="' + r.total + '">0</div><p>' + r.n + '명이 닷새 동안 날랐어요.</p>', true);
    await setCfg({ lit: HUB.now() }); SFX.bell();
    const bg = bgOf(S.cfg.stage);
    await cutscene([{ bg, o: { p: 0.35 }, t: '네 기둥에 글자가 차례로 켜졌어요.\n' + st.pillars.map((x, i) => (i + 1) + ' ' + x).join(' · ') }, { bg, o: { p: 1 }, t: st.name + '의 등불이\n다시 켜졌어요!', last: '할머니 만나기' }]);
    await play(st.finale.granny, st);
  } catch (e) { toast('저장하지 못했어요.'); } finally { busy = false; }
}
/* ---------- 🗳️ 투표 결과 ---------- */
async function voteResult() {
  if (busy) return; busy = true;
  try {
    const t = voteTally(S.vote), o = S.stage.quests[roleOf(S.stage, 'vote')].opts; let win = t.a === t.b ? '' : t.a > t.b ? 'a' : 'b';
    if (!win) win = await new Promise((res) => { const s = sheet('<h2 class="sh-title">표가 같아요 (' + t.a + ' : ' + t.b + ')</h2><p class="sh-sub">반에서 정한 방법(가위바위보 등)으로 한 길을 골라 주세요.</p><div class="row"><button class="btn primary" data-w="a">' + o.a[0] + ' ' + o.a[1] + '</button><button class="btn primary" data-w="b">' + o.b[0] + ' ' + o.b[1] + '</button></div>', { lock: true, cls: 'small' }); s.el.querySelectorAll('[data-w]').forEach((b) => b.addEventListener('click', () => { s.close(); res(b.dataset.w); })); });
    await setCfg({ voteRes: win, vote: false });
    await over('<h2>우리가 고른 길</h2><div class="vres">' + ['a', 'b'].map((k) => '<div class="' + (k === win ? 'win' : '') + '"><i>' + o[k][0] + '</i>' + esc(o[k][1]) + '<b data-n="' + t[k] + '">0</b></div>').join('') + '</div><p>' + o[win][0] + ' ' + o[win][1] + '이 열렸어요. 다음 길잡이들이 이 길로 떠나요.</p>', true);
  } catch (e) { toast('저장하지 못했어요.'); } finally { busy = false; }
}
