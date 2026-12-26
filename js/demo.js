/**
 * 열두 등불 — 데모 조종판 (demo.html)
 * 가짜 반으로 하루씩 넘겨 보며 게임이 어떻게 흘러가는지 본다. 이 화면이 '교사 기기' 역할(정산)을 한다.
 *   [처음부터] → [시작 마을 열기] → [가짜 친구들 활동시키기] → [다음 날로] … 또는 [5일 한꺼번에 돌리기]
 */
if (location.search.indexOf('demo=1') < 0) location.replace('demo.html?demo=1&as=t');
import { HUB, initHub } from './hub.js';
import { $, esc, toast, dayLabel, FUEL } from './ui.js';
import { WORLD } from '../stages/index.js';
import { S, startSync, loaded, today, startStage, setCfg, recompute, ceremony } from './sync.js';

const el = $('app'); let busy = false, me = 's03';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
boot();
async function boot() { if (location.search.indexOf('demo=1') < 0) return; await initHub(); startSync(render); }

/** 구경용: 모든 장소·다리·다른 마을을 열어 둔다(학생 화면 app.js 의 openAll 과 같은 열쇠) */
const openAll = () => { try { return localStorage.getItem('lt_demo_open') !== '0'; } catch (e) { return true; } };
function render() {
  if (!loaded()) return;
  const c = S.cfg, inf = today(), r = S.res || { total: 0, kind: {}, days: {} }, ce = ceremony();
  const days = inf.list.map((d, i) => { const x = r.days[d]; return '<div><small>' + (i + 1) + '일째 ' + dayLabel(d) + '</small><b>' + (x ? '+' + x.sum : '·') + '</b><small class="muted">' + (x ? '책' + x.duty + ' 지' + x.wis + ' 마' + x.heart + ' 협' + x.team + (x.gate ? ' 🚪' : '') : '') + '</small></div>'; }).join('');
  const who = HUB.roster.map((x) => '<option value="' + x.sid + '"' + (x.sid === me ? ' selected' : '') + '>' + x.no + ' ' + esc(x.name) + '</option>').join('');
  el.innerHTML = '<div class="card"><h2>지금 <small>데모 속 날짜: ' + dayLabel(HUB.today()) + (c ? ' · ' + (inf.live ? inf.idx + '일째' : inf.idx === 0 ? '시작 전' : '기간 지남') : '') + '</small></h2>' +
    (c ? '<div class="kv"><div><small>우리 반 불씨</small><b>' + r.total + ' / ' + c.target + '</b></div>' + ['duty', 'wis', 'heart', 'team'].map((k) => '<div><small>' + FUEL[k][0] + ' ' + FUEL[k][1] + '</small><b>' + (r.kind[k] || 0) + '</b></div>').join('') + '</div><div class="bar"><i style="width:' + Math.min(100, (r.total / c.target) * 100).toFixed(1) + '%"></i></div><div class="stat-days">' + days + '</div>' +
      '<p class="small muted" style="margin-top:10px">' + (c.lit ? '🏮 등불을 켰어요.' : ce.light ? '🏮 목표를 채웠어요. 교실 화면에서 점등식을 할 수 있어요.' : '') + (ce.gate ? ' 🚪 문을 열 수 있어요(교실 화면).' : c.gateOpen ? ' 🚪 문이 열렸어요.' : '') + '</p>'
      : '<p class="muted">아직 마을을 열지 않았어요.</p>') + '</div>' +
    '<div class="card"><h2>조종</h2><div class="row" style="flex-wrap:wrap">' +
    (c ? '<button class="btn primary" id="dSim">🧒 가짜 친구들 오늘 활동시키기</button><button class="btn ghost" id="dNext">🌙 다음 날로</button><button class="btn ghost" id="dAll">⏩ 남은 날 한꺼번에 돌리기</button>' : '<button class="btn primary" id="dStart">🏮 시작 마을 열기 (5일)</button>') +
    '<button class="btn ghost" id="dOpen">' + (openAll() ? '🔓 모든 장소 열어 둠 (구경용)' : '🔒 장소는 등불이 차야 열림 (진짜처럼)') + '</button>' +
    '<button class="btn danger" id="dReset">처음부터</button></div><div class="row" style="flex-wrap:wrap;margin-top:10px"><span class="small muted">마을 바꾸기(기록은 처음부터):</span>' + WORLD.filter((w) => w.file).map((w) => '<button class="btn ghost sm" data-st="' + w.id + '">' + (c && c.stage === w.id ? '✔ ' : '') + w.month + '월 ' + esc(w.name) + '</button>').join('') + '</div><p class="small muted" style="margin-top:10px">가짜 친구들: 꾸준히 하는 6명 · 보통 8명 · 가끔 하는 4명. 아래에서 고른 학생은 직접 해 볼 수 있게 가만히 둡니다.</p></div>' +
    '<div class="card"><h2>화면 열기 <small>새 탭</small></h2><div class="form-row"><label>내가 해 볼 학생<select id="dMe">' + who + '</select></label><a class="btn primary" id="dStu" target="_blank" rel="noopener" href="index.html?demo=1&as=' + me + '">🧒 학생 화면</a><a class="btn ghost" target="_blank" rel="noopener" href="tv.html?demo=1&as=t">📺 교실 화면</a><a class="btn ghost" target="_blank" rel="noopener" href="teacher.html?demo=1&as=t">🧑‍🏫 교사 화면</a></div></div>';
  const on = (id, fn) => { const b = $(id); if (b) b.addEventListener('click', () => { if (!busy) fn(); }); };
  $('dMe').addEventListener('change', (e) => { me = e.target.value; $('dStu').href = 'index.html?demo=1&as=' + me; });
  on('dStart', async () => { const sid = new URLSearchParams(location.search).get('stage') || 's01';      // demo.html?demo=1&stage=s02 → 그 액트로 시작
    await startStage({ stageId: sid, start: HUB.today(), days: 5, target: 300 }); toast('마을이 열렸어요. 학생 화면을 열어 보세요.'); });
  on('dOpen', () => { try { localStorage.setItem('lt_demo_open', openAll() ? '0' : '1'); } catch (e) {} toast(openAll() ? '모든 장소를 열어 두었어요. 학생 화면을 새로 고쳐 주세요.' : '진짜처럼 잠갔어요. 학생 화면을 새로 고쳐 주세요.'); render(); });
  el.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', async () => { if (busy) return; await startStage({ stageId: b.dataset.st, start: HUB.today(), days: 5, target: 300 }); toast('마을을 바꿨어요. 학생 화면을 새로 고쳐 주세요.'); }));
  on('dSim', simToday); on('dNext', nextDay); on('dAll', runAll);
  on('dReset', async () => { HUB.db.reset(); await wait(100); location.reload(); });
}
async function simToday() {
  const inf = today(); if (!inf.live) return toast('오늘은 스테이지 날이 아니에요. [다음 날로]를 눌러 보세요.');
  await HUB.demoLib.simulate(HUB.db, { date: HUB.today(), idx: inf.idx, quests: S.quests, me });
  toast('가짜 친구들이 오늘 할 일을 했어요.');
}
async function nextDay() { HUB.demoLib.nextSchoolDay(HUB.db, HUB.CC.offDay, S.meta); await wait(50); await recompute(); render(); toast(dayLabel(HUB.today()) + ' 아침이에요.'); }
/** 남은 날을 차례로: 활동 → 정산 → (문·점등·투표는 저절로 진행) → 다음 날 */
async function runAll() {
  busy = true;
  try {
    for (let g = 0; g < 12; g++) {
      const inf = today(); if (!inf.live) break;
      await HUB.demoLib.simulate(HUB.db, { date: HUB.today(), idx: inf.idx, quests: S.quests, me: '' });
      await wait(700); await recompute();
      const ce = ceremony(); if (ce.gate) await setCfg({ gateOpen: HUB.now() }); if (ce.light) await setCfg({ lit: HUB.now() });
      await wait(300);
      if (inf.idx >= inf.list.length) break;
      HUB.demoLib.nextSchoolDay(HUB.db, HUB.CC.offDay, S.meta); await wait(100); await recompute();
    }
    toast('끝까지 돌렸어요.');
  } finally { busy = false; render(); }
}
