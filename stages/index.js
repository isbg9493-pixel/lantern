/**
 * 열두 마을 목록 — 세계 지도(map2d.js)가 그린다. x·y 는 가로 지도(1600×1000 판) 위의 자리(0~1, 왼쪽 위가 0).
 * 3월 시작 마을(왼쪽 아래)에서 지그재그로 올라가 2월 이음의 문(맨 위 가운데)에서 끝난다. 마을 섬 그림은 assets/map/iMM.webp(달 번호).
 * file 이 있는 마을만 들어갈 수 있다. 새 스테이지 = 스테이지 파일 하나 + 여기 file 한 줄.
 * 계기교육·줄거리는 STORY.md 1부. 배경 그림은 assets/bg/ (달 번호).
 */
import s01 from './s01.js';
import s02 from './s02.js';

export const WORLD = [
  { id: 's01', name: '시작 마을', virtue: '책임', month: 3, x: 0.128, y: 0.740, file: s01 },
  { id: 's02', name: '새싹 숲', virtue: '존중', month: 4, x: 0.312, y: 0.795, file: s02 },
  { id: 's03', name: '감사 언덕', virtue: '감사', month: 5, x: 0.500, y: 0.740 },
  { id: 's04', name: '푸른 강', virtue: '절제', month: 6, x: 0.688, y: 0.795 },
  { id: 's05', name: '등대 곶', virtue: '성찰', month: 7, x: 0.875, y: 0.710 },
  { id: 's06', name: '여름 섬', virtue: '자율', month: 8, x: 0.812, y: 0.445, bonus: true },
  { id: 's07', name: '보름달 장터', virtue: '나눔', month: 9, x: 0.628, y: 0.395 },
  { id: 's08', name: '한글 성', virtue: '배려', month: 10, x: 0.444, y: 0.445 },
  { id: 's09', name: '단풍 고개', virtue: '협동', month: 11, x: 0.263, y: 0.395 },
  { id: 's10', name: '눈꽃 마을', virtue: '정직', month: 12, x: 0.106, y: 0.200 },
  { id: 's11', name: '겨울 동굴', virtue: '끈기', month: 1, x: 0.300, y: 0.125, bonus: true },
  { id: 's12', name: '이음의 문', virtue: '이어주기', month: 2, x: 0.537, y: 0.125 }
];
/** 마을 배경 그림(선생님이 그려 준 열두 장, assets/bg/mMM.webp · 작은 것 mMM_s.webp) — 달 번호로 찾는다 */
export const bgOf = (id, small) => { const w = WORLD.find((x) => x.id === id) || WORLD[0]; return 'assets/bg/m' + String(w.month).padStart(2, '0') + (small ? '_s' : '') + '.webp'; };
export const stageOf = (id) => { const w = WORLD.find((x) => x.id === id); return w && w.file ? w.file : null; };
