# CLAUDE.md — 열두 등불 (lantern · 체크보드 Firebase + GitHub Pages)

반 전체가 한 팀(길잡이단)이 되어 달마다 한 마을의 **등불**을 다시 켜는 학급경영 협동 게임. 2026-12-25 시작.
연료(불씨)는 게임 안에서 버는 것이 아니라 **교실에서 실제로 한 일**(체크보드 체크·배움 퀘스트·칭찬 쪽지·모둠 협동)에서 나온다.
기획은 `PLAN.md`, 이야기·대본은 `STORY.md`. 지금 들어 있는 것은 **액트 1 시작 마을**(5일 테스트판)과 **액트 2 새싹 숲**(한 달) 둘이다.

- **자기 Firebase 가 없다.** 체크보드(`classcheck`) 프로젝트 안의 `lantern/` 경로를 쓰고, 로그인·명단·모둠·출석·MKL 도 체크보드 것을 그대로 쓴다(프로젝트 개수 한도).
- 보안 규칙은 **체크보드 저장소의 `database.rules.json`** 안에 있다. 이 저장소의 `rules.lantern.json` 은 같은 내용의 사본(시험이 둘이 같은지 본다).

## 1. 파일

| 파일 | 하는 일 |
|---|---|
| `index.html` + `js/app.js` + `css/app.css` | 학생 화면: 로그인(체크보드 이름·비밀번호) → 모습 고르기 → 오프닝 → 🗺️ 지도 → 🏘️ 마을(3D ↔ 간단 보기) → 대화 → 퀘스트 |
| `tv.html` + `js/tv.js` | 교실 화면(교사 기기, TV·전자칠판): 반 등불 숫자 + 진행 단추 📣 아침 발표 · 🚪 문 열기 · 🏮 점등식 · 🗳️ 투표 결과 |
| `teacher.html` + `js/teacher.js` | 교사 화면: 시작(날짜·기간·목표) · 날짜별 현황(이름은 여기만) · 퀘스트 켜기/끄기/더하기 · 글 보기 → 돌려보내기 · 편지 고르기 · 소감 · 설정·마무리 |
| `demo.html` + `js/demo.js` | 데모 조종판: 가짜 반 18명으로 5일을 돌려 본다. 진짜 자료를 건드리지 않는다 |
| `js/hub.js` | 체크보드 연결. **진짜 모드** = `wonri-engine/v1/bank-client.js`(공용 로그인·MKL 적립) + 같은 앱(mkl-hub)의 DB / **데모 모드**(`?demo=1`) = `demo-db.js`. 화면 코드는 SDK 대신 `HUB` 만 쓴다 |
| `js/calc.js` | 불씨·등불 계산(화면 없음, node 시험). 체크보드 `common.js` 의 `studentDay`·`offDay`·`absentOn` 을 받아 쓴다 → 모둠 점수와 같은 계산 |
| `js/sync.js` | 정산: 교사 기기(교실·교사 화면·데모 조종판)가 기록을 듣고 `calc.compute` → `lantern/pub` 에 올린다. 스테이지 시작·마무리도 여기 |
| `js/village.js` + `js/chara.js` | 마을 3D(three.js 0.160, `vendor/`). Firebase 를 모른다. `chara.js` 는 와글와글·우리 마을의 꼬마 캐릭터(번호판만 숨김). **2026-12-25 리모델링**: 3월 배경 그림을 3D 로 옮김 — 높낮이 있는 땅(`gy`)·돌 축대와 계단·돌 광장(캔버스 그림 한 장)·처마 들린 기와지붕·돌담·냇물과 나무다리·먼 산·노을 하늘·잊음안개. 움직이지 않는 것은 재질별 한 덩어리(`makeBatch` → `B.box`…)로 합쳐 그린다. 건물·사람·꾸밈 자리는 스테이지 파일의 `places`·`npcs`(on·l)·`layout` |
| `tools/village.html` | 마을 3D 만 띄워 보는 쪽(개발용): `?p=0.5&lit=1&gate=1&tv=1&cam=x,y,z,tx,ty,tz`(위에서 보기 `cam=0,78,6,0,0,-2`). 새 마을 배치·충돌을 눈으로 본다 |
| `js/map2d.js` · `js/art.js` · `js/talk.js` · `js/ui.js` | 세계 지도(SVG) · 얼굴 그림·작은 장면(SVG) + 배경 그림 틀 `paint(url, p)` · 대화/컷신 재생기 · 창·알림·효과음 |
| `assets/bg/mMM.webp` (+ `_s` 작은 것) | **열두 마을 배경 그림**(선생님이 2026-12-25 에 준 12장, 달 번호. 원본 PNG 2MB → webp 0.1MB). `stages/index.js` 의 `bgOf(id)` 로 찾는다. 오프닝·점등 컷신 · 교실 화면 · 간단 보기 · 지도 마을 카드 · 로그인에 쓰고, 등불 밝기 `--p` 에 따라 밤 → 원래 색(`.bgp`, app.css) |
| `assets/map/sea.webp` · `iMM.webp` | **세계 지도 재료**(2026-12-25 새로 지음 — 선생님 전체 지도를 그대로 깔지 않고 재료로 써서 가로 16:10 게임 지도로 다시 짰다). `sea` = 전체 지도의 색을 번지게 한 바탕 + 마을 자리 빛깔, `iMM` = 월별 배경을 구름 모양으로 오린 마을 섬. `python3 -I tools/build-map.py .` 로 다시 만든다(원본 `tools/src/world-ref.webp`, 마을 자리는 `stages/index.js` 에서 읽음 → **자리를 바꾸면 다시 돌린다**). `map2d.js` 가 이음길(켠 곳까지 금빛)·상태(lit 켬 · can 열림 · fog 안개)를 얹는다 |
| `js/demo-db.js` | 데모용 가짜 저장소(localStorage + BroadcastChannel) + 가짜 반 만들기 + 가짜 학생 활동 `simulate` |
| `stages/s01.js` · `stages/index.js` | **스테이지 = 데이터**. 마을 사람·건물·대사·퀘스트·컷신 / 열두 마을 목록(지도 좌표) |
| `vendor/cc-common.js` | 체크보드 `js/common.js` 사본 — `../classcheck/js/common.js` 를 못 받을 때만 쓴다(다른 선생님 계정 등) |
| `rules.lantern.json` | 보안 규칙 `lantern` 칸 사본 |
| `tools/test.cjs` · `tools/e2e.py` · `tools/fakesdk/` | 계산·5일 돌려 보기·규칙 시험 / 화면 흐름 시험 / 진짜 연결 코드를 돌리는 가짜 SDK |

빌드 도구 없음. Pages 는 파일을 최대 10분 캐시한다 → js/css 를 고치면 html 네 장의 `?v=` 와 `js/config.js` 의 `VER` 를 함께 올린다.

## 2. 상태 흐름

```
학생  boot → 체크보드 로그인(이어짐 | 이름 → 비밀번호) → 모습 고르기(처음) → 오프닝(처음) → 지도 ⇄ 마을(3D | 간단 보기)
      마을: 사람·등불·문을 누르면 걸어가서 말 걸기 → 대화 → 퀘스트 창 → 저장 → 창 닫힘 → 불씨 연출 → MKL → 마무리 대사
      안 본 장면(첫 인사·오늘의 장면·게이지 단계·문·점등·투표 결과)은 들어올 때 차례로 (lantern/me/{sid}/seen)
교사  teacher.html: 시작 카드 → [현황 | 퀘스트 | 편지·소감 | 설정]      tv.html: 숫자 + [아침 발표][문 열기][점등식][투표 결과]
스테이지  cfg 없음 → 시작(cfg·quests 씀) → 진행 → 전원 달성(res.gateDate) → [문 열기] cfg.gateOpen → 목표 달성 → [점등식] cfg.lit
          → [투표 결과] cfg.voteRes → [마무리] hist·archive 에 남기고 cfg.open=false
```

## 2-1. 액트 구조 (2026-12-25 밤 — 선생님: "디아블로 액트처럼, 중간중간 가야 하는 장소가 있게")

**스테이지(액트) = 거점 마을 + 장소 여러 곳.** 마을에서 부탁을 받고 → 장소에 다녀와 → 돌아와 보고한다.
- 장소는 `stages/sNN.js` 의 `areas: { 이름: { name, need, icon, sub, places?, layout } }`. 마을의 `layout.exits`(to = 장소 이름)와 장소의 `exits`(to: 'town')로 오간다. 사람은 `npcs` 의 `area`·`pos` 로 그 장소에 산다.
- **길이 열리는 조건** = 반 등불이 `need`(0~1)만큼 찼을 때(`areaOpen` — 한 번 가 본 곳은 계속 열림 `seen.w이름`, 점등 뒤에는 모두). 개인이 혼자 뚫지 않는다. `hill`(모두의 문)만 문이 나타나는 날(gateDay)부터.
- 한 번에 한 장소만 3D 로 만든다(`createVillage(canvas, stage, { area })` — 옮길 때 dispose 하고 새로). 땅 모양은 `layout.terrain`(river·pass·ruin·hill → `gyArea`), 걷는 둘레는 `bound`(pass 는 굽은 길 따라).
- 화면: 나가는 길(돌탑 + 팻말, 안 열렸으면 안개 + 🔒) 앞에서 [➜ ○○로 가기] · 아래 **[📍 장소]** = 가 본 곳 바로 가기(웨이포인트)와 남은 조건. 간단 보기는 걸어 다니는 대신 목록(주변 살펴보기·석등·나가는 길).
- 시작 마을의 장소 4곳과 퀘스트 종류(`FORMS`):
  | 장소 | need | 퀘스트 | type | 기록 |
  |---|---|---|---|---|
  | 🛶 냇가 나루 | 12% | 떠내려온 짐 찾기(미르) | `find` — 두루마리 5개를 걸어 다니며 줍고(쪽지 글 `notes`) 미르에게 건넴 | 주운 것 `me/seen/fr1~5`, 완수 `done.a1_find` |
  | 🌸 벚나무 고갯길 | 35% | 고개 너머 편지 심부름(글샘 → 솔 할아버지 → 글샘) | `errand` — 받기 `s1` → 전하기 `s2`(via) → 돌아와 답장 한 문장 | `me/seen/er1·er2`, `done.a2_errand` = 답장 |
  | 🗿 옛 등불지기 터 | 60% | 우리 모둠 석등 세우기 | `spot` — 석등 하나를 맡고 모둠을 위한 다짐 한 줄. 모둠이 다 하면 넷 다 켜짐 | `done.a3_ruin` = '석등번호\|글', 모둠 현황 `pub.grp = {모둠: [한 사람, 인원]}`(이름 없음) |
  | ⛰️ 뒷산 마루 | 문 나타나는 날 | 모두의 문(일기) | 기존 `gate` | — |
- **규칙 변경 없음**: seen 키는 소문자·숫자 12자 안(`fr1`·`er1`·`wriver`·`rin`), pub 은 교사만 쓰는 자유 칸, done 의 v 는 글 300자.
- 장소 퀘스트는 `day: 1` + `area` — 길이 열리면 '오늘 할 일'에 생긴다. 불씨는 하루 상한(지혜 2·마음 1) 안에서만 세므로 목표 계산은 그대로. 교사 화면 퀘스트 줄에는 날짜 대신 📍 장소 이름.
- **스테이지마다 다른 이름은 `stage.roles`** `{duty: 불씨 당번을 맡는 사람, elder: 점등 때 깨어나는 사람, group: 모둠 퀘스트 id, vote: 투표 퀘스트 id, pillar: 기둥 퀘스트 id}` — 없으면 시작 마을 것(`calc.roleOf`). 코드에 사람·퀘스트 이름을 직접 쓰지 않는다.
- **이야기는 다섯 '장'** — 스테이지 파일의 퀘스트 `day`·`test.days` 는 장 번호다. 기간이 5일이면 하루 한 장, 20일이면 나흘에 한 장(`calc.chapterOf`·`dayOfChapter`, 시작할 때 `seedQuests(stage, days)` 가 날로 바꿔 적는다).
- 3D 그리개(WebGLRenderer)는 캔버스마다 하나만 만들어 계속 쓴다(`RENDS`). 장소를 옮길 때는 장면의 모양·재질·그림만 비운다.
- **액트 2 · 새싹 숲**(`stages/s02.js`, 2026-12-26 지음 — 한 달·외형 차이·배움 요소는 임시로): 숲 마을(`theme: 'forest'`, 땅 `grove` — 냇물이 가운데를 가름) + 장소 4곳(🌱 새순 밭 찾기 · 🍃 바람 언덕길 심부름 · 🪵 윗다리 터 모둠 다리 등 · 🌳 어미나무 뿌리 문).
  - 새 3D: 큰 활엽수 `oak`·새순 나무 `sapling`·통나무집 `cabin`·물레방앗간 `mill`(바퀴가 돈다)·나무 위 집 `treehouse`·어미나무 `bigtree`(가지에 걸린 등 = 그 마을의 등불, `LC`)·버섯·통나무·빛줄기(`props`).
  - **끊어진 다리** `stage.bridge = {need, talk}` + `layout.decks[].when: 'bridge'` — 반 등불이 need 만큼 차면 놓인다(`bridgeOn`, 한 번 놓이면 `seen.brg`). 그 전에는 건너편 사람(`npcs.X.pos` + `stand`)에게 다리 머리에서 말한다.
  - 같은 땅 모양을 다른 액트에서 다시 쓸 때는 `layout.flip`(좌우 뒤집기)와 소품·나무(`theme`)로 다르게 보이게 한다. 모둠이 맡는 것·찾는 것의 이름은 퀘스트의 `thing`·`icon`.
- **길 찾기**(`findPath`, 2026-12-26): 사람·물건·땅을 눌러 갈 때 1.5m 칸 A* 로 집·냇물·축대를 돌아간다(계단도 탄다). 다리·문이 생기면 칸을 다시 센다. 예전의 '옆걸음' 꼼수는 걷어냈다.
- 교사 시작 카드에서 **어느 마을**을 고른다(파일이 있는 마을만). 데모는 `demo.html?demo=1&stage=s02`. 액트만 빨리 보는 시험: `ACT2=1 python3 tools/e2e.py`, 장소만: `AREAS_ONLY=1`.
- 새 장소를 만들 때: `tools/village.html?a=이름&cam=0,70,6,0,0,0` 로 위에서 보고, 나무·바위가 길을 막지 않는지, 들어선 자리 뒤에 나무가 없는지 본다. 나가는 길 모양에 **붉은 기둥 + 가로대(일본 도리이처럼 보임)를 쓰지 않는다** — 돌탑·장승·팻말로.

## 3. 데이터 (체크보드 DB 안)

```
lantern/cfg              {season, stage:'s01', mode:'test', start, days, ext, target, cap:{duty,wis,heart}, gateDay, open, vote(투표 열림),
                          gateOpen?(ms), lit?(ms), voteRes?('a'|'b')}                    로그인한 누구나 읽기 · 교사만 쓰기
lantern/quests/{qid}     {day, npc, kind:'wis'|'heart'|'none', title, on, order, text?, proof?('none'|'text' — 선생님이 더한 것)}   누구나 읽기 · 교사
lantern/done/{sid}/{qid} {at, v?(글 ≤300 | 숫자), back?(돌려보낸 까닭 ≤60 — 교사만)}   학생: 자기 것 읽기 · 쓰기(마을 열림 + 퀘스트 켜짐 + at 서버 시각 ±2분, 지우기 불가)
lantern/me/{sid}         {ch: 모습 1~12, seen: {장면: true}}                            학생 자기 것
lantern/pub              {at, total, target, kind:{duty,wis,heart,team}, days:{날짜:{sum,duty,wis,heart,team,present,grp,gate}}, n, gateDate, step,
                          pillars:{best:{1..4}, hard:{1..4}}, letters, vote?:{a,b}(발표 뒤)}    누구나 읽기 · 교사만(정산이 통째로 다시 씀)
lantern/vote/{sid}       'a'|'b'            학생 자기 것(cfg.vote 일 때만) — 누가 무엇을 골랐는지 화면에 내지 않는다
lantern/letter/{sid}     {text ≤300, at}    학생 쓰기 · 교사 읽기      lantern/legacy/{id} {text, from, at}  고른 편지(이름 없음) — 누구나 읽기
lantern/fb/{sid}         {star 1~5, text ≤200, at}  테스트 소감
lantern/hist/{season}/{stage}  {lit, total, target, vote, a, b, n, at}  다음 스테이지가 읽는 흔적     archive/{season}/lantern/{stage}  마무리 때 옮긴 기록
```
- 🔥 책임 불씨는 **저장하지 않는다.** 체크보드 `checks`·`days`(+`skip`·`att`)를 매번 센다. 학생 화면은 '오늘 내 보드의 내 체크'만 듣는다.
- 💛 칭찬 쪽지는 체크보드 칭찬 우체통 규칙 그대로(`portal/praise/{pid}` + `portal/inbox/{to}/{pid}` 한 update).
- 진행 표시(gateOpen·lit·voteRes)는 **cfg 에** 둔다 — pub 은 정산이 통째로 다시 쓰기 때문.
- MKL: 은행 앱 `lantern`(퀘스트 완수 +1, ref `lantern:{qid}`). **체크보드 기본값은 꺼짐**(`bank.js` — 켜면 하루 최대 MKL 이 늘어 물가 연동 값이 바뀐다).

## 4. 게임 규칙 (calc.js)

- 개인 하루 상한: 책임 3 · 지혜 2 · 마음 1 (= 6). 지혜·마음은 **완수한 날**의 불씨(밀린 퀘스트도 한 날에 센다).
- 🤝 모둠 보너스: 그날 출석한 모둠원 모두가 불씨 1개 이상 → 출석한 모둠원 수. 모둠은 그 달 것, 없으면 가장 가까운 지난달.
- 🚪 전원 달성 문: `gateDay` 번째 날부터, 출석했고 채울 칸이 있는 모두가 책임 불씨 1개 이상인 첫날 → 한 번만 +출석 인원.
- 결석(체크보드 출석부 `abs`)은 분모에서 뺀다. 지각·조퇴는 출석. 해당 없음(`skip`) 보드는 그 학생 칸에서 뺀다.
- 날짜는 '몇 번째 등교일'로 센다(주말·공휴일·`meta.off` 건너뜀). 목표 기본값 = 인원 × 일수 × 6 × 60%, 50 단위 내림.
- **개인 순위·개인 기여는 학생 화면 어디에도 없다.** pub 에 sid·이름을 넣지 않는다(`tools/test.cjs` 가 검사).
- **보상은 완수에만.** 정답률·등급으로 불씨를 다르게 주지 않는다(평균 문제도 맞힐 때까지 풀면 완수).

## 5. 고칠 때 지킬 것

- 코드 응답은 전체 파일로, 주석은 한국어로 "무엇을, 왜". 화면 글은 존댓말·5학년이 읽을 수 있게. 대사는 두 줄·한 줄 26자까지(시험이 검사).
- **새 스테이지 = `stages/sNN.js` + `stages/index.js` 한 줄.** 마을마다 `places`(건물 자리·방향·축대 높이)·`layout`(언덕·돌담·나무·초롱·팻말)을 다르게 놓는다 — 똑같은 배치를 복사하지 않는다(`tools/village.html` 로 위에서 보고 맞춘다). 퀘스트 종류(type)를 새로 만들 때만 `app.js` 의 `FORMS` 에 더한다.
- 새 경로·규칙을 만들면: 체크보드 `database.rules.json`(+ `_rv`·`T.RULES_VER` 같이 올리기) → `rules.lantern.json` 사본 → `tools/test.cjs` ③ → 선생님께 **규칙 게시**를 알린다.
- 사용자 글을 `innerHTML` 에 넣을 때는 반드시 `esc`·`nl2br`. 브라우저 기본 `confirm`·`prompt` 는 쓰지 않는다(`ask`·`input`).
- 글을 읽고 쓰는 곳은 2D 창. 3D 위에는 이름표만.
- SVG 안의 id 는 그릴 때마다 새 이름(`art.js` UID) — 같은 id 가 숨긴 칸에 먼저 있으면 그림이 안 나온다.
- 교사 화면은 다시 그려도 적던 칸(`data-d`)·스크롤을 지킨다. 창이 떠 있는 동안에는 밑 화면을 다시 그리지 않는다.
- 데모 저장소는 **쓰기 전에 다시 읽는다**(다른 탭의 최신 것을 옛 사본으로 덮어쓰지 않게).

### 검증 (푸시 전)
1. `for f in js/*.js stages/*.js; do node --check $f; done`
2. `npm i targaryen --no-save && node tools/test.cjs` → "모두 통과" (옆에 `../classcheck` 가 있어야 규칙 시험까지 돈다)
3. `python3 tools/e2e.py` → "모두 통과" (playwright + 크롬. ⑨ 는 옆에 `classcheck`·`wonri-engine` 이 있을 때). 화면 사진 `tools/shots/` 를 눈으로 본다 — 아이패드 1180×820 · 휴대폰 390×844 · 교실 1920×1080.

## 6. 디자인

해 질 녘 한옥 마을과 등불 — **기준은 `assets/bg/` 의 배경 그림**이다. 3D 마을(`village.js`)도 그 그림을 따라 기와지붕 한옥·돌 화톳불 위 큰 등불·깃대·벚나무·길가 초롱으로 빚었다(새 마을의 3D 를 만들 때도 그 달 그림을 먼저 본다).
조작: 패드는 화면 조이스틱(끌기 = 둘러보기, 톡 = 그리로 걷기), 컴퓨터는 키보드 — **WASD·방향키 걷기 · Q E 둘러보기 · Shift 달리기 · Space·Enter 말 걸기/대화 넘기기 · M 지도 ↔ 마을 · T 오늘 할 일 · Esc 닫기**(마우스 기기는 조이스틱 대신 아래 키 안내 띠 `#keyHint`, 패드도 키보드를 한 번 누르면 안내가 뜬다 — `body.kbd`). 글 쓰는 중·창이 떠 있을 때는 키가 걷기로 안 먹는다(`uiBusy`).
교실 화면은 배경 그림이 기본이고 주소에 `?3d=1` 을 붙이면 마을 3D 가 돈다. 밤하늘 `#1B2A4A` · 등불 `#F2A93B` · 민트 `#5BB8A6` · 종이 `#FBF7EE` · 글씨 `#22262E`.
진한 색은 지도·마을 배경에만, 글을 읽고 쓰는 넓은 면은 종이색. 본문 17px 이상(대화 20px), 누르는 곳 44px 이상, 흰 글씨 대비 4.5:1 이상, 확대 막지 않기, `prefers-reduced-motion` 따르기.
교실 화면 글씨는 `clamp()`. 아이패드 가로 기준 → 560px 아래 휴대폰 배치(아래 단추 세로, 조이스틱 작게) → 전자칠판·느린 기기는 간단 보기.

## 7. 엣지케이스 (처리됨)

결석·지각·해당 없음 / 같은 퀘스트 두 번(한 칸이라 한 번) / 장난 글 → 돌려보내기 → 다시 내면 `back` 사라짐 / 체크를 풀면 책임 불씨도 줄어듦(저장 안 하고 세므로) /
교사 화면을 안 연 날 → 다음에 열 때 날짜별로 정산 / 쉬는 날에는 구경만 / 목표를 일찍 채워도 점등은 선생님이 누를 때 / 못 채우면 [하루 연장] /
WebGL 이 없거나 3D 오류 → 간단 보기 / 규칙 미게시 → 학생 "선생님께 알려 주세요", 교사 화면에 게시 안내 / 한 기기 여러 학생 → 메뉴 [다음 친구에게 넘기기] /
투표 동수 → 선생님이 고름 / 스테이지를 다시 시작하면 done·vote·letter·fb·me 를 비우고 legacy·hist 는 남김.

## 8. 알려진 한계

- 반 등불(pub)은 **교사 기기가 열려 있을 때만** 움직인다. 학생의 '오늘 내 불씨'는 바로 바뀐다.
- 학생이 여는 '오늘 내 보드'는 오늘 것만 듣는다 → 어제 못 한 체크를 오늘 채워도 책임 불씨는 그 보드의 날짜에 들어간다(정산은 교사 기기가 한다).
- 매일 보드는 체크보드와 같이 '그날 기록이 하나라도 있는 보드'만 그날 칸으로 센다.
- 실제 Firebase 서버로는 개발 환경에서 돌려 보지 못했다 — 규칙은 targaryen(진짜 규칙 파일), 연결 코드는 가짜 SDK 로 시험했다.
- 3월 원본(한 달, 규칙 세우기, 지난 편지 읽기)과 2번째 마을부터는 아직 없다(STORY.md 3부). 친구 캐릭터 실시간 보이기·다른 선생님용 setup 도 2차.
- 모둠 석등은 '함께 서 있기'가 아니라 **각자 맡으면 모이는** 방식이다(친구 캐릭터가 안 보여서). 모둠 현황은 교사 기기가 열려 있을 때 올라온다.
- 걸어서 축대 위·장소 안을 다닐 때 땅을 눌러 걷기는 곧은 길만 찾는다(막히면 멈춤). 사람·석등·두루마리·나가는 길을 누르면 그 앞까지 간다.
- 교사 로그인은 체크보드 교사 비밀번호(hosts 방식). 체크보드가 구글 로그인으로 바뀌면(2027-01 계획) bank-client 를 따라 같이 바뀐다.

## 9. 배포

GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`.
주소: `https://isbg9493-pixel.github.io/lantern/` (학생) · `…/tv.html` (교실) · `…/teacher.html` (교사) · `…/demo.html` (데모)
학생 바로가기는 체크보드 ⚙️ 설정 → 다른 앱 바로가기에서 **🏮 열두 등불을 켜야** 보인다(기본 꺼짐).
