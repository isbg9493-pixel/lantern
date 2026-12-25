# 🏮 열두 등불 (lantern)

반 전체가 한 팀이 되어 달마다 한 마을의 등불을 다시 켜는 학급경영 협동 게임.
불씨는 교실에서 실제로 한 일(체크보드 체크 · 배움 퀘스트 · 칭찬 쪽지 · 모둠 협동)에서 나온다.

- 학생: `index.html` · 교실 화면: `tv.html` · 교사: `teacher.html` · 가짜 반으로 미리 해 보기: `demo.html`
- 체크보드(classcheck)와 같은 Firebase 를 쓴다 — 로그인·명단·모둠·출석·MKL 이 그대로 이어진다.
- 기획 `PLAN.md` · 이야기와 대본 `STORY.md` · 규칙집 `CLAUDE.md`

## 처음 쓰기 (선생님)
1. 체크보드 → ⚙️ 설정 → 🔐 보안 규칙 → [📋 규칙 복사] → Firebase 규칙 화면에 붙여 넣고 [게시] (등불 경로가 들어간 판)
2. `teacher.html` → 시작하는 날·기간·목표를 정하고 [시작하기]
3. 체크보드 → ⚙️ 설정 → 다른 앱 바로가기 → 🏮 열두 등불 켜기 (학생 화면에 바로가기가 생긴다)
4. 아침에 `tv.html` 을 교실 화면에 띄워 둔다 — 켜져 있는 동안 반 등불이 움직인다

## 시험
```
npm i targaryen --no-save && node tools/test.cjs     # 계산 · 5일 돌려 보기 · 보안 규칙
python3 tools/e2e.py                                 # 화면 흐름 (사진은 tools/shots/)
```
