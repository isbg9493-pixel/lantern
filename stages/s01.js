/**
 * 스테이지 1 — 시작 마을 (덕목: 책임)
 *
 * 스테이지는 '데이터'다. 새 마을을 만들 때는 이 파일을 본떠 s02.js 를 만들고 stages/index.js 에 한 줄 더한다(코드는 안 고친다).
 * 지금은 테스트판(5일, mode 'test')만 들어 있다. 3월 원본에서 달라질 점은 STORY.md 3부.
 *
 * 대사 규칙: 한 말풍선은 두 줄(40자 안팎)까지. {n} = 반 인원, {name} = 학생 이름.
 * 퀘스트 kind: wis(📘 지혜) · heart(💛 마음) · duty(🔥 책임 — 체크보드에서 저절로) · none(불씨 없음: 투표·소감)
 * 퀘스트 type: duty · tag(한 줄 쓰기) · pick2(기둥 둘 고르기) · text · avg(평균 문제) · praise(칭찬 쪽지) · memory(고르거나 쓰기) · letter · vote · fb
 */
export default {
  id: 's01', name: '시작 마을', virtue: '책임', month: 3,
  pillars: ['남에게 피해 주지 않기', '용기 있게 인정하기', '손 들고 말하기', '아침 시간 조용히'],

  // 마을 사람들 — pos: 마을 좌표(x, z), ch: 꼬마 캐릭터 번호(생김새), tone: 얼굴 그림 색
  npcs: {
    aron:  { name: '아롱', job: '불씨 정령', tone: '#F2A93B' },
    dasom: { name: '다솜 할머니', job: '촌장', pos: [-2.2, -11.2], ch: 8, tone: '#B9A2D8', place: 'chief' },
    hanul: { name: '한울', job: '종지기', pos: [11.5, -3.5], ch: 5, tone: '#5B8DD9', place: 'bell' },
    geul:  { name: '글샘', job: '글방지기', pos: [-11.5, -3.5], ch: 12, tone: '#5BB8A6', place: 'school' },
    doto:  { name: '도토', job: '셈 가게 주인', pos: [8.5, 8], ch: 3, tone: '#C98A4B', place: 'shop' },
    garam: { name: '가람', job: '지도 그리는 할아버지', pos: [-8.5, 8], ch: 10, tone: '#8FA3B8', place: 'map' }
  },
  // 건물 — type 은 village.js 가 아는 모양 이름
  places: {
    chief:  { type: 'house', x: 0, z: -16, r: 0, label: '촌장 집' },
    bell:   { type: 'tower', x: 15, z: -5, r: -70, label: '종탑' },
    school: { type: 'school', x: -15, z: -5, r: 70, label: '글방' },
    shop:   { type: 'shop', x: 12, z: 11, r: -135, label: '셈 가게' },
    map:    { type: 'workshop', x: -12, z: 11, r: 135, label: '지도 공방' },
    gate:   { type: 'gate', x: 9, z: -18, r: -20, label: '모두의 문' }
  },

  // 오프닝 컷신 (처음 한 번)
  opening: [
    { art: 'continent', t: '다온 대륙에는 열두 마을이 있었어요.\n마을마다 등불이 하나씩 타올랐지요.' },
    { art: 'fog', t: '잊음안개가 내린 날,\n등불이 하나씩 꺼졌어요.' },
    { art: 'ember', t: '이제 남은 불씨는\n시작 마을에 하나뿐이에요.' },
    { art: 'arrive', t: '그 마을에 새 주민이 왔어요.\n바로 우리, 길잡이단이에요.' }
  ],
  // 마을에 처음 들어갔을 때
  hello: [
    { who: 'aron', t: '길잡이님! 기다렸어요.\n저는 불씨 정령 아롱이에요.' },
    { who: 'aron', t: '큰일이에요. 촌장 할머니가\n깨어나지 않으세요.' },
    { who: 'aron', t: '할머니는 혼자서 불씨를 지키셨어요.\n아주 오랫동안요.' },
    { who: 'aron', t: '이제 우리가 지켜야 해요.\n느낌표가 뜬 사람에게 말을 걸어 보세요!' }
  ],
  // 광장 등불을 눌렀을 때
  lantern: [
    { who: 'aron', t: '불씨는 말로는 안 생겨요.\n오늘 내 할 일을 해낼 때 하나씩 생겨요.' },
    { who: 'aron', t: '한 사람이 너무 많이 쥐면 꺼져요.\n여럿이 조금씩 날라야 해요.' }
  ],
  // 잠든 촌장 (점등 전)
  sleeping: [
    { who: 'aron', t: '쉿, 할머니는 아직 주무세요.' },
    { who: 'aron', t: '등불이 다시 켜지면\n종소리를 듣고 깨어나실 거예요.' }
  ],

  test: {
    title: '불씨를 물려주는 한 주',
    days: [
      { n: 1, title: '꺼져 가는 불씨',
        scene: [{ who: 'aron', t: '불씨가 이만큼밖에 안 남았어요.\n오늘부터 우리가 지켜요!' }] },
      { n: 2, title: '네 개의 기둥',
        scene: [{ who: 'garam', t: '등불 아래에 기둥 네 개가 드러났구나.\n글자가 흐려진 건 사람들이 잊어서란다.' }] },
      { n: 3, title: '고마운 불빛',
        scene: [{ who: 'aron', t: '불씨는 모였는데 불빛이 차가워요.' }, { who: 'aron', t: '따뜻한 불씨가 빠졌어요.\n그건 고마운 마음에서만 생겨요.' }] },
      { n: 4, title: '모두의 문',
        scene: [{ who: 'hanul', t: '촌장 집 옆에서 돌문이 나왔어.\n손자국이 {n}개나 찍혀 있구나.' }, { who: 'hanul', t: '한 사람이라도 빠지면 안 열려.\n오늘은 서로 한 번씩만 챙겨 주렴.' }] },
      { n: 5, title: '등불을 켜다',
        scene: [{ who: 'aron', t: '오늘이 마지막 날이에요.\n불씨를 다음 길잡이에게 물려줄 준비를 해요!' }] }
    ]
  },

  quests: {
    // ── 매일 ──
    duty: { npc: 'hanul', kind: 'duty', type: 'duty', daily: true, title: '오늘의 불씨 당번',
      text: '체크보드에서 오늘 할 일을 해내요. 하나 해낼 때마다 불씨가 하나씩 생겨요. (하루 3개까지)',
      talk: [{ who: 'hanul', t: '어이, 길잡이로구나!\n나는 종지기 한울이야.' }, { who: 'hanul', t: '네가 오늘 할 일을 해내면,\n그 힘으로 종을 한 번 칠게.' }],
      talkDone: [{ who: 'hanul', t: '뎅~ 들었니?\n네 덕분에 울린 종이야.' }] },

    // ── 1일째 ──
    d1_tag: { day: 1, npc: 'aron', kind: 'wis', type: 'tag', title: '길잡이 이름표',
      text: '나는 어떤 길잡이인가요? 한 줄로 소개해 주세요.', hint: '예: 나는 약속을 잘 지키는 길잡이예요.', min: 5, max: 60,
      talk: [{ who: 'aron', t: '길잡이님을 뭐라고 소개할까요?\n이름표에 한 줄 적어 주세요.' }],
      talkDone: [{ who: 'aron', t: '멋진 이름표예요!\n이제 진짜 길잡이가 됐어요.' }] },

    // ── 2일째 ──
    d2_pillar: { day: 2, npc: 'garam', kind: 'wis', type: 'pick2', title: '가장 튼튼한 기둥',
      text: '우리 반이 1년 동안 지켜 온 네 가지 약속이에요.',
      askA: '우리 반이 가장 잘 지킨 약속은?', askB: '지키기 가장 어려웠던 약속은?',
      talk: [{ who: 'garam', t: '등불을 받치는 네 기둥이란다.\n너희는 1년을 지켜 왔지?' }, { who: 'garam', t: '어떤 기둥이 가장 튼튼했는지,\n어떤 기둥이 흔들렸는지 알려 다오.' }],
      talkDone: [{ who: 'garam', t: '고맙구나. 모두의 답을 모아\n기둥에 불을 밝히마.' }] },
    d2_word: { day: 2, npc: 'geul', kind: 'wis', type: 'text', title: '기둥에 새길 한마디',
      text: '지키기 어려웠던 약속을 지키는 나만의 방법을 한 문장으로 적어 주세요.', hint: '예: 화가 나면 먼저 셋까지 세요.', min: 8, max: 100,
      talk: [{ who: 'geul', t: '안녕하세요. 글방지기 글샘이에요.' }, { who: 'geul', t: '글자는 마음을 붙잡아 두는\n못 같은 거예요.' }, { who: 'geul', t: '어려웠던 약속을 어떻게 지켰는지\n한 문장만 적어 주세요.' }],
      talkDone: [{ who: 'geul', t: '좋은 문장이에요.\n다음에 오는 사람들이 이 글을 읽을 거예요.' }] },

    // ── 3일째 ──
    d3_thanks: { day: 3, npc: 'geul', kind: 'heart', type: 'praise', title: '고마운 불빛',
      text: '1년 동안 고마웠던 친구에게 쪽지를 보내요. 무엇이 고마웠는지 한 가지만 또렷하게 적어요.', min: 8, max: 200,
      talk: [{ who: 'geul', t: '고맙다는 말은\n불씨를 따뜻하게 해요.' }, { who: 'geul', t: '누구에게, 무엇이 고마웠는지\n한 가지만 또렷하게 적어 보세요.' }],
      talkDone: [{ who: 'geul', t: '쪽지가 날아갔어요.\n친구의 하루가 조금 밝아질 거예요.' }] },
    d3_avg: { day: 3, npc: 'doto', kind: 'wis', type: 'avg', title: '불씨 나누기 셈',
      text: '닷새 동안 모은 불씨예요. 하루에 평균 몇 개씩 모았을까요?',
      talk: [{ who: 'doto', t: '어, 어서 와! 나는 셈 가게 도토야.\n걱정이 하나 있어.' }, { who: 'doto', t: '불씨를 날마다 다르게 모았거든.\n하루에 몇 개씩 모은 셈인지 알아야 해.' }],
      talkDone: [{ who: 'doto', t: '맞았어! 이제 마음이 놓여.\n고마워!' }] },

    // ── 4일째 ──
    d4_memory: { day: 4, npc: 'garam', kind: 'wis', type: 'memory', title: '1년의 지도',
      text: '올해 우리 반에서 가장 기억에 남는 일을 지도에 표시해요.', min: 2, max: 60,
      opts: ['현장체험학습', '운동회', '모둠 활동', '급식 시간', '크리스마스', '쉬는 시간 놀이'],
      talk: [{ who: 'garam', t: '지도에는 길만 그리는 게 아니란다.\n지나온 자리도 그려 넣지.' }, { who: 'garam', t: '올해 가장 기억에 남는 일을\n하나만 알려 다오.' }],
      talkDone: [{ who: 'garam', t: '좋은 자리구나.\n지도에 별을 하나 그려 넣으마.' }] },

    // ── 5일째 ──
    d5_letter: { day: 5, npc: 'geul', kind: 'heart', type: 'letter', title: '다음 길잡이에게',
      text: '내년에 이 교실에 올 길잡이들에게 편지를 써요. 먼저 걸어 본 사람으로서 꼭 알려 주고 싶은 것을 적어요.', min: 10, max: 300,
      talk: [{ who: 'geul', t: '다음 길잡이들은\n이 마을이 처음일 거예요.' }, { who: 'geul', t: '먼저 걸어 본 사람으로서,\n꼭 알려 주고 싶은 것을 적어 주세요.' }],
      talkDone: [{ who: 'geul', t: '잘 맡아 둘게요.\n봄에 게시판에 붙여 놓을게요.' }] },
    d5_vote: { day: 5, npc: 'aron', kind: 'none', type: 'vote', title: '어느 길로 갈까',
      text: '등불이 켜지면 가장 먼저 열 길을 골라요. 반 전체가 고른 길이 열려요.',
      opts: { a: ['🌱', '숲길', '가깝지만 어두운 길'], b: ['🌊', '강길', '멀지만 밝은 길'] },
      talk: [{ who: 'aron', t: '등불이 켜지면 길이 하나 열려요.\n어느 길로 갈지 정해야 해요.' }],
      talkDone: [{ who: 'aron', t: '좋아요! 모두의 뜻을 모아 볼게요.' }] },
    d5_fb: { day: 5, npc: 'aron', kind: 'none', type: 'fb', title: '길잡이의 한마디',
      text: '열두 등불을 해 보니 어땠나요? 선생님만 볼 수 있어요.',
      talk: [{ who: 'aron', t: '한 주 동안 어땠어요?\n솔직하게 알려 주세요.' }],
      talkDone: [{ who: 'aron', t: '고마워요, 길잡이님!' }] }
  },

  // 4일째 — 전원 달성 문
  gate: {
    wait: [{ who: 'hanul', t: '손자국이 몇 개 비었구나.\n모두가 불씨 당번을 해내면 열릴 거야.' }],
    ready: [{ who: 'hanul', t: '손자국이 모두 찼어!\n선생님이 문을 열어 주실 거야.' }],
    diary: '불씨를 혼자 지킨 지 오래되었다.\n힘들지는 않다.\n다만 아무도 이 불씨를 기억하지 못할까 봐,\n그것이 두렵다.\n\n— 다솜',
    after: [{ who: 'aron', t: '할머니는 지치신 게 아니었어요.\n혼자라서 잠드신 거예요.' }]
  },
  // 5일째 — 점등식
  finale: {
    granny: [
      { who: 'dasom', t: '…종소리가 들리는구나.\n누가 불씨를 지켰니?' },
      { who: 'dasom', t: '한 사람이 아니구나.\n이렇게 많은 손이었구나.' },
      { who: 'dasom', t: '고맙다.\n이제 나는 혼자가 아니야.' },
      { who: 'dasom', t: '저 길 너머에 꺼진 등불이\n열한 개 더 있단다.' },
      { who: 'dasom', t: '다음 길잡이들에게\n이 불씨를 전해 다오.' }
    ],
    awake: [{ who: 'dasom', t: '어서 오렴, 길잡이야.\n네가 날라 준 불씨 덕분에 마을이 따뜻하구나.' }]
  },
  // 게이지 25·50·75·100% 에서 아롱이 하는 말
  steps: ['', '마을에 불빛이 하나 켜졌어요!', '등불이 절반이나 밝아졌어요!', '조금만 더요! 마을이 환해지고 있어요.', '불씨가 다 모였어요! 점등식을 기다려요.']
};
