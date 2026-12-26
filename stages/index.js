/**
 * 열두 마을 목록 — 세계 지도(map2d.js)와 오프닝(talk.js 의 world 장면)이 그린다.
 * x·y 는 세로 지도 그림(assets/map/world.webp, 1500×2750) 위의 자리(0~1, 왼쪽 위가 0).
 * 선생님이 준 전체 지도대로: 맨 아래 3월 시작 마을에서 왼쪽·오른쪽 갈지자로 올라가 맨 위 2월 이음의 문에서 끝난다.
 * **자리를 바꾸면 `python3 -I tools/build-map.py .` 로 지도 그림을 다시 만든다**(그림 속 마을이 이 자리에 놓인다).
 * file 이 있는 마을만 들어갈 수 있다. 새 스테이지 = 스테이지 파일 하나 + 여기 file 한 줄.
 * 계기교육·줄거리는 STORY.md 1부. 배경 그림은 assets/bg/ (달 번호).
 */
import s01 from './s01.js';
import s02 from './s02.js';

export const WORLD = [
  { id: 's01', name: '시작 마을', virtue: '책임', month: 3, x: 0.300, y: 0.925, file: s01 },
  { id: 's02', name: '새싹 숲', virtue: '존중', month: 4, x: 0.700, y: 0.895, file: s02 },
  { id: 's03', name: '감사 언덕', virtue: '감사', month: 5, x: 0.730, y: 0.765 },
  { id: 's04', name: '푸른 강', virtue: '절제', month: 6, x: 0.270, y: 0.790 },
  { id: 's05', name: '등대 곶', virtue: '성찰', month: 7, x: 0.300, y: 0.655 },
  { id: 's06', name: '여름 섬', virtue: '자율', month: 8, x: 0.700, y: 0.630, bonus: true },
  { id: 's07', name: '보름달 장터', virtue: '나눔', month: 9, x: 0.730, y: 0.495 },
  { id: 's08', name: '한글 성', virtue: '배려', month: 10, x: 0.270, y: 0.520 },
  { id: 's09', name: '단풍 고개', virtue: '협동', month: 11, x: 0.300, y: 0.385 },
  { id: 's10', name: '눈꽃 마을', virtue: '정직', month: 12, x: 0.705, y: 0.355 },
  { id: 's11', name: '겨울 동굴', virtue: '끈기', month: 1, x: 0.290, y: 0.250, bonus: true },
  { id: 's12', name: '이음의 문', virtue: '이어주기', month: 2, x: 0.580, y: 0.105 }
];
/** 마을 배경 그림(선생님이 그려 준 열두 장, assets/bg/mMM.webp · 작은 것 mMM_s.webp) — 달 번호로 찾는다 */
export const bgOf = (id, small) => { const w = WORLD.find((x) => x.id === id) || WORLD[0]; return 'assets/bg/m' + String(w.month).padStart(2, '0') + (small ? '_s' : '') + '.webp'; };
export const stageOf = (id) => { const w = WORLD.find((x) => x.id === id); return w && w.file ? w.file : null; };
