/* =========================================================
   럭키 주사위 탐험대 · 프로토타입 v7
   v2: 장비 뽑기·강화 / 스킬 뽑기·장착·자동 발동 / 다수 몬스터 웨이브
   v3: 전투 중 랜덤 미니게임 → 필살기(ULTIMATE) /
       장비실 전용 화면(장비·스킬·도감 탭) / 스킬 이펙트 미리보기 /
       수집 도감 영구 보너스 / 장비 등급에 따른 캐릭터 오라·장식 변화
   v7: 전투 미니게임 14종 전면 개편 · 스테이지별 3단계 난이도
   순수 HTML/CSS/JS · localStorage 저장 · Web Audio 효과음
   ========================================================= */
'use strict';

/* ---------------- 유틸 ---------------- */
const $ = (s) => document.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const won = (n) => Math.round(n).toLocaleString('ko-KR');

/* ---------------- 데이터 ---------------- */
const SAVE_KEY = 'lucky-dice-expedition-v1';

/* 캐릭터 13종 — 일반 10 + 히든 신수 3
   · tier 'normal': 기본 배율 1.00, 레벨당 +0.06 (Lv.5 = 1.24배)
   · tier 'hidden': 기본 배율 1.45, 레벨당 +0.10 (Lv.5 = 1.85배)
     → Lv.1 히든이 Lv.5 풀강 일반(1.24배)보다 무조건 강하다
   eff: 패시브 실수치 — atk/hp/gold/shardGain/red/tileBonus/healOnWin/skillDmg 는 비율,
        crit/luck/mgBonus(초)/startGold 는 수치 가산 */
const CHARS = [
  { id: 'cloudpup', name: '구름멍', img: 'assets/cloudpup.png', tier: 'normal', cost: 0,
    passive: '구름발걸음 · 행운 +4, 시작 골드 +20', eff: { luck: 4, startGold: 20 } },
  { id: 'dumplingcat', name: '만두냥', img: 'assets/dumplingcat.png', tier: 'normal', cost: 30,
    passive: '든든한 한 끼 · 최대 체력 +15%, 승리 시 체력 8% 회복', eff: { hp: 0.15, healOnWin: 0.08 } },
  { id: 'acornsquirrel', name: '토리봇', img: 'assets/acornsquirrel.png', tier: 'normal', cost: 70,
    passive: '태엽 과부하 · 공격력 +12%', eff: { atk: 0.12 } },
  { id: 'cactusdino', name: '뾰족콩', img: 'assets/cactusdino.png', tier: 'normal', cost: 120,
    passive: '다정한 방패 · 받는 피해 15% 감소', eff: { red: 0.15 } },
  { id: 'cookiepup', name: '쿠키멍', img: 'assets/cookiepup.png', tier: 'normal', cost: 160,
    passive: '바삭 달콤 간식 · 치명타 +8%, 보물·회복 칸 보너스 +25%', eff: { crit: 8, tileBonus: 0.25 } },
  { id: 'puddingpeng', name: '푸딩펭', img: 'assets/puddingpeng.png', tier: 'normal', cost: 200,
    passive: '느긋한 오뚝이 · 최대 체력 +18%, 받는 피해 12% 감소', eff: { hp: 0.18, red: 0.12 } },
  { id: 'mochibunny', name: '모찌토끼', img: 'assets/mochibunny.png', tier: 'normal', cost: 220,
    passive: '반짝 수집가 · 행운 +6, 보물 칸 보상 +30%', eff: { luck: 6, tileBonus: 0.30 } },
  { id: 'honeybear', name: '꿀벌곰', img: 'assets/honeybear.png', tier: 'normal', cost: 240,
    passive: '달콤한 힘 · 공격력 +10%, 최대 체력 +12%', eff: { atk: 0.10, hp: 0.12 } },
  { id: 'starfox', name: '별사탕여우', img: 'assets/starfox.png', tier: 'normal', cost: 260,
    passive: '별빛 마법 · 치명타 +10%, 스킬 피해 +15%', eff: { crit: 10, skillDmg: 0.15 } },
  { id: 'matchafrog', name: '말차개굴', img: 'assets/matchafrog.png', tier: 'normal', cost: 280,
    passive: '엉뚱한 천재 · 별 조각 획득 +20%, 미니게임 제한시간 +1.5초', eff: { shardGain: 0.20, mgBonus: 1.5 } },
  { id: 'crystaldragon', name: '수정 용', img: 'assets/crystaldragon.png', tier: 'hidden',
    passive: '수정 비늘의 위엄 · 기본 능력치 1.45배, 공격력 +28%, 치명타 +12%, 체력 +20%', eff: { atk: 0.28, crit: 12, hp: 0.20 } },
  { id: 'thundertiger', name: '천둥 백호', img: 'assets/thundertiger.png', tier: 'hidden',
    passive: '벽력일섬 · 기본 능력치 1.45배, 공격력 +32%, 치명타 +15%, 피해 감소 18%', eff: { atk: 0.32, crit: 15, red: 0.18 } },
  { id: 'goldenphoenix', name: '황금 불사조', img: 'assets/goldenphoenix.png', tier: 'hidden',
    passive: '불멸의 성염 · 기본 능력치 1.45배, 체력 +30%, 공격력 +25%, 승리 시 체력 15% 회복, 골드 +30%', eff: { hp: 0.30, atk: 0.25, healOnWin: 0.15, gold: 0.30 } },
  /* v13: 초월 신수 — 뽑기에는 절대 나오지 않는다. 전설(히든) 신수 3종 합성으로만 획득 */
  { id: 'nebuladragon', name: '성운 창세룡', img: 'assets/nebuladragon.png', tier: 'transcendent',
    passive: '성운 창세 · 기본 능력치 2.20배, 공격력 +25%, 치명타 +15%, 스킬 피해 +25%', eff: { atk: 0.25, crit: 15, skillDmg: 0.25 } },
];

/* v13: 전설(히든) 신수 3종 합성 → 초월 신수 《성운 창세룡》 (성공 30% · 실패 시 재료 3종 소멸) */
const FUSE_MATERIALS = ['crystaldragon', 'thundertiger', 'goldenphoenix'];
const FUSE_TARGET = 'nebuladragon';
const FUSE_SUCCESS_RATE = 0.30;
const FUSE_WARN_TEXT = '전설 신수 3종(수정 용·천둥 백호·황금 불사조)을 합성하여 《성운 창세룡》을 소환합니다. 성공 확률은 30%이며, 실패 시 재료 신수 3종이 모두 소멸됩니다. 합성하시겠습니까?';

/* 캐릭터 성장 규칙 — 뽑기·카드 강화
   · 초월 신수 Lv.1 2.20배 ~ Lv.5 3.00배 (히든 Lv.5 1.85배를 압도) */
const CHAR_TIER = {
  normal: { base: 1.00, per: 0.06, label: '일반' },
  hidden: { base: 1.45, per: 0.10, label: '히든' },
  transcendent: { base: 2.20, per: 0.20, label: '초월' },
};
const CHAR_MAX_LV = 5;
/* 현재 Lv → 다음 Lv에 필요한 카드 수 */
const CHAR_CARD_NEED = { 1: 2, 2: 4, 3: 6, 4: 10 };
const CHAR_DRAW_COST = { 1: 25, 5: 110 };
/* v13 캐릭터 뽑기 확률표 — 전설(히든) 신수 3종 각 0.05%(합계 0.15%),
   나머지 99.85%를 1줄 5종 : 2줄 5종 = 5 : 1 로 분배
   1줄 개당 = 99.85 × (5/6) ÷ 5 = 16.641666…%  /  2줄 개당 = 99.85 × (1/6) ÷ 5 = 3.328333…%
   1줄 = 구름멍·만두냥·토리봇·뾰족콩·쿠키멍, 2줄 = 푸딩펭·모찌토끼·꿀벌곰·별사탕여우·말차개굴 */
const CHAR_RATE_LEGEND = 0.05;
const CHAR_RATE_REST = 100 - CHAR_RATE_LEGEND * 3;
const CHAR_RATE_LINE1 = (CHAR_RATE_REST * (5 / 6)) / 5;
const CHAR_RATE_LINE2 = (CHAR_RATE_REST * (1 / 6)) / 5;
const CHAR_LINE1 = ['cloudpup', 'dumplingcat', 'acornsquirrel', 'cactusdino', 'cookiepup'];
const CHAR_LINE2 = ['puddingpeng', 'mochibunny', 'honeybear', 'starfox', 'matchafrog'];
const CHAR_GACHA_TABLE = [
  ...CHAR_LINE1.map((id) => ({ id, rate: CHAR_RATE_LINE1, line: 1 })),
  ...CHAR_LINE2.map((id) => ({ id, rate: CHAR_RATE_LINE2, line: 2 })),
  ...FUSE_MATERIALS.map((id) => ({ id, rate: CHAR_RATE_LEGEND, line: 3 })),
];
const CHAR_RATE_TEXT = `1줄 ${CHAR_RATE_LINE1.toFixed(2)}% ×5 · 2줄 ${CHAR_RATE_LINE2.toFixed(2)}% ×5 · 전설 신수 ${CHAR_RATE_LEGEND.toFixed(2)}% ×3 (합계 100%)`;

const TILES = [
  { t: 'start', ico: '🏁', lb: '출발' },
  { t: 'battle', ico: '⚔️', lb: '전투' },
  { t: 'treasure', ico: '🎁', lb: '보물' },
  { t: 'battle', ico: '⚔️', lb: '전투' },
  { t: 'forge', ico: '⚒️', lb: '대장간' },
  { t: 'luck', ico: '🍀', lb: '행운' },
  { t: 'battle', ico: '⚔️', lb: '전투' },
  { t: 'heal', ico: '❤️', lb: '회복' },
  { t: 'treasure', ico: '🎁', lb: '보물' },
  { t: 'battle', ico: '⚔️', lb: '전투' },
  { t: 'forge', ico: '⚒️', lb: '대장간' },
  { t: 'luck', ico: '🍀', lb: '행운' },
  { t: 'battle', ico: '⚔️', lb: '전투' },
  { t: 'heal', ico: '❤️', lb: '회복' },
  { t: 'treasure', ico: '🎁', lb: '보물' },
  { t: 'battle', ico: '⚔️', lb: '전투' },
];

// 5×5 테두리 16칸의 시계방향 위치 [행, 열]
const RING = [
  [1, 1], [1, 2], [1, 3], [1, 4], [1, 5],
  [2, 5], [3, 5], [4, 5], [5, 5],
  [5, 4], [5, 3], [5, 2], [5, 1],
  [4, 1], [3, 1], [2, 1],
];

const CHAPTERS = [
  { n: '1장', name: '동화빛 마법 숲', emoji: '🌿' },
  { n: '2장', name: '중세 기사단 던전', emoji: '🏰' },
  { n: '3장', name: '별빛 마법사 탑', emoji: '🌌' },
  { n: '4장', name: '용의 계곡 유적', emoji: '🔥' },
];

/* v4: 4대 판타지 테마 — 챕터가 바뀌면 그래픽 전체가 전환된다.
   5장 이상은 ((chapter - 1) % 4) 로 순환한다(무한 회랑). */
const THEMES = [
  { key: 'forest',    emoji: '🌿', name: '동화빛 마법 숲' },
  { key: 'castle',    emoji: '🏰', name: '중세 기사단 던전' },
  { key: 'starlight', emoji: '🌌', name: '별빛 마법사 탑' },
  { key: 'dragon',    emoji: '🔥', name: '용의 계곡 유적' },
];
const themeIdxOf = (ch) => ((Math.max(1, ch) - 1) % THEMES.length) + 1;
const themeOf = (ch) => THEMES[themeIdxOf(ch) - 1];

const MONSTERS = {
  1: [ { n: '이끼 슬라임', v: 'm-slime' }, { n: '버섯 요정', v: 'm-mushroom' },
       { n: '숲 골렘', v: 'm-golem' }, { n: '덩굴 늑대', v: 'm-wolf' } ],
  2: [ { n: '스켈레톤 병사', v: 'm-skel' }, { n: '고블린 궁수', v: 'm-goblin' },
       { n: '오크 전사', v: 'm-orc' }, { n: '던전 박쥐', v: 'm-bat' } ],
  3: [ { n: '성운 정령', v: 'm-wisp' }, { n: '별눈알', v: 'm-stareye' },
       { n: '어둠 마도사', v: 'm-mage' }, { n: '유성 임프', v: 'm-imp' } ],
  4: [ { n: '화염 도마뱀', v: 'm-lizard' }, { n: '흑요석 기사', v: 'm-obknight' },
       { n: '용암 슬라임', v: 'm-lavaslime' }, { n: '불꽃 박쥐', v: 'm-emberbat' } ],
};
const BOSSES = {
  1: { n: '숲의 대왕', v: 'm-treeking' },
  2: { n: '뼈의 왕', v: 'm-boneking' },
  3: { n: '별을 삼킨 자', v: 'm-devourer' },
  4: { n: '화염 드래곤', v: 'm-firedragon' },
};
const svgIcon = (id) => `<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#${id}"></use></svg>`;

/* =========================================================
   v12: 1~3부 74 스테이지 · 13 구역 · 구역 기믹 · 원정 분기 열쇠
   ========================================================= */
const STAGE_MAX = 74;               // 이후 무한 심연
const PART_NAMES = { 1: '1부 · 대륙과 사천왕', 2: '2부 · 마계 침공 방어', 3: '3부 · 신계의 심판', 4: '무한 심연' };
const PART_CAP = { 1: 30, 2: 60, 3: 100, 4: 100 };   // 파트별 캐릭터 성장 상한
const ZONES = [
  { id: 'intro', part: 1, from: 1, to: 10, theme: 1, emoji: '🌿', name: '모험 입문', gimmick: 'none',
    boss: { n: '숲의 대왕', v: 'm-treeking' }, bossStage: 10,
    note: '기본 보드 · 주사위를 굴려 감각을 익혀요' },
  { id: 'earth', part: 1, from: 11, to: 14, theme: 2, emoji: '⛰️', name: '대지 구역', gimmick: 'armor',
    boss: { n: '대지천왕', v: 'm-golem' }, bossStage: 14,
    note: '적 방어력 상승 — 관통·고정 피해가 유리' },
  { id: 'wind', part: 1, from: 15, to: 18, theme: 1, emoji: '🌪️', name: '바람 구역', gimmick: 'evasion',
    boss: { n: '바람천왕', v: 'm-wisp' }, bossStage: 18,
    note: '순풍 칸(주사위 2배) · 적 회피율 존재' },
  { id: 'ice', part: 1, from: 19, to: 22, theme: 3, emoji: '❄️', name: '빙결 구역', gimmick: 'chill',
    boss: { n: '빙결천왕', v: 'm-obknight' }, bossStage: 22,
    note: '한기 디버프(스킬 쿨타임 +1턴) · 치명타 유리' },
  { id: 'fire', part: 1, from: 23, to: 26, theme: 4, emoji: '🔥', name: '화염 구역', gimmick: 'burn',
    boss: { n: '화염천왕', v: 'm-firedragon' }, bossStage: 26,
    note: '화상 디버프(매 턴 지속 피해) · 회복·정화 유리' },
  { id: 'outerma', part: 2, from: 27, to: 32, theme: 2, emoji: '🕸️', name: '외곽 마계', gimmick: 'curse',
    boss: { n: '발록', v: 'm-imp' }, bossStage: 32,
    note: '저주 칸(체력 소모 대신 보상 2배)' },
  { id: 'noble', part: 2, from: 33, to: 38, theme: 3, emoji: '🌙', name: '귀족 영지', gimmick: 'lifesteal',
    boss: { n: '마족 백작', v: 'm-mage' }, bossStage: 38,
    note: '흡혈하는 적 · 보스가 공격할 때마다 체력을 빼앗아요' },
  { id: 'abyss', part: 2, from: 39, to: 44, theme: 2, emoji: '🏰', name: '심연 성채', gimmick: 'disrupt',
    boss: { n: '마족 공작', v: 'm-obknight' }, bossStage: 44,
    note: '보스전 방해 기믹 — 스킬을 봉인해요' },
  { id: 'demonking', part: 2, from: 45, to: 50, theme: 4, emoji: '👑', name: '마왕성', gimmick: 'dark',
    boss: { n: '마왕', v: 'm-devourer' }, bossStage: 50,
    note: '마왕의 흑막 — 적 공격력이 크게 오릅니다' },
  { id: 'heaven1', part: 3, from: 51, to: 56, theme: 3, emoji: '✨', name: '제1신역', gimmick: 'barrier',
    boss: { n: '빛의 심판관', v: 'm-stareye' }, bossStage: 56,
    note: '주기적 보호막 — 다단히트가 유리' },
  { id: 'heaven2', part: 3, from: 57, to: 62, theme: 4, emoji: '⏳', name: '제2신역', gimmick: 'variance',
    boss: { n: '시간의 감시자', v: 'm-wisp' }, bossStage: 62,
    note: '턴마다 보드 속성이 변칙적으로 바뀝니다' },
  { id: 'heaven3', part: 3, from: 63, to: 68, theme: 3, emoji: '🕊️', name: '제3신역', gimmick: 'seal',
    boss: { n: '창세의 대천사', v: 'm-mage' }, bossStage: 68,
    note: '스킬 1칸 봉인 디버프' },
  { id: 'genesis', part: 3, from: 69, to: 74, theme: 4, emoji: '🌟', name: '태초의 신전', gimmick: 'final',
    boss: { n: '태초의 신', v: 'm-devourer' }, bossStage: 74,
    note: '최종 보스 태초의 신 — 모든 기믹이 겹칩니다' },
];
/* 74 이후 — 무한 심연 (테마 순환 · 기믹 순환) */
const ABYSS_ZONE = { id: 'infinity', part: 4, emoji: '🌑', name: '무한 심연', gimmick: 'final',
  note: '끝없이 이어지는 심연 · 스테이지가 오를수록 강해집니다' };

const zoneOf = (stage) => ZONES.find((z) => stage >= z.from && stage <= z.to) || ABYSS_ZONE;
const partOf = (stage) => (stage > STAGE_MAX ? 4 : zoneOf(stage).part);
const partCapOf = (stage) => PART_CAP[partOf(stage)] || 100;
const zoneGimmick = (stage) => zoneOf(stage).gimmick;
const stageIsZoneBoss = (stage) => {
  const z = zoneOf(stage);
  return !!(z && z.bossStage === stage);
};
const stageThemeIdx = (stage) => (stage > STAGE_MAX ? ((stage - 1) % 4) + 1 : zoneOf(stage).theme);

/* 원정 분기 열쇠 — 보유하면 해당 구역이 영구 개방된다(소모되지 않음) */
const BRANCH_KEYS = {
  compass: { id: 'compass', ico: '🧭', name: '정령의 나침반',   stage: 11, color: '#7dd3ff', desc: '1부 대지 구역(11스테이지) 진입 열쇠' },
  seal:    { id: 'seal',    ico: '🔱', name: '마계 균열 봉인석', stage: 27, color: '#c28bff', desc: '2부 마계(27스테이지) 진입 열쇠' },
  heaven:  { id: 'heaven',  ico: '🗝️', name: '신계의 열쇠',     stage: 51, color: '#ffe27a', desc: '3부 신계(51스테이지) 진입 열쇠' },
};
const KEY_IDS = ['compass', 'seal', 'heaven'];
const stageKeyReq = (stage) => KEY_IDS.find((k) => BRANCH_KEYS[k].stage === stage) || null;

/* v12 전직(3갈래 공통 육성트리) — 1부 클리어(26 돌파) 1차 · 2부 클리어(50 돌파) 초월 */
const JOB_UNLOCK = { 1: 27, 2: 51 };   // 이 스테이지에 진입(돌파)하면 각각 1차/2차 전직 해금
const JOBS = {
  berserker: {
    id: 'berserker', ico: '⚔️', name: '광전사', color: '#ff6b5a',
    desc: '공격력·치명타·방어 관통 특화',
    bonus: { atk: 0.15, crit: 8, pen: 0.12, critDmg: 0.15 },
    line: ['공격력 +15%', '치명타 +8%', '방어 관통 +12%', '치명타 피해 +15%'],
    t2: { name: '광전신', ico: '👹', bonus: { atk: 0.32, crit: 15, pen: 0.25, critDmg: 0.35, lifesteal: 0.06 },
          line: ['공격력 +32%', '치명타 +15%', '방어 관통 +25%', '치명타 피해 +35%'], aura: '#ff3d2e' },
  },
  mage: {
    id: 'mage', ico: '🧙', name: '마도사', color: '#8f7bff',
    desc: '스킬 쿨감·스킬 피해·다단히트 특화',
    bonus: { skillDmg: 0.22, cdCut: 1, hits: 0 },
    line: ['스킬 피해 +22%', '모든 스킬 쿨타임 -1턴'],
    t2: { name: '대마도사', ico: '🔮', bonus: { skillDmg: 0.48, cdCut: 1, extraHit: 1 },
          line: ['스킬 피해 +48%', '쿨타임 -1턴', '모든 스킬 1회 추가 타격'], aura: '#6b4bff' },
  },
  guardian: {
    id: 'guardian', ico: '🛡️', name: '수호자', color: '#5bd6a8',
    desc: '최대 체력·회복·골드/전리품 특화',
    bonus: { hp: 0.25, heal: 0.15, gold: 0.20 },
    line: ['최대 체력 +25%', '회복량 +15%', '골드 획득 +20%'],
    t2: { name: '성수호자', ico: '👑', bonus: { hp: 0.45, heal: 0.30, gold: 0.40, red: 0.10 },
          line: ['최대 체력 +45%', '회복량 +30%', '골드 +40%', '피해 감소 +10%'], aura: '#22d3a0' },
  },
};
const JOB_IDS = ['berserker', 'mage', 'guardian'];
const JOB_RESET_COST = 800;   // 골드로 전직 초기화

/* 등급: 장비·스킬 공통 */
const RARITY = {
  common: { name: '일반', cls: 'common', w: 60 },
  rare:   { name: '희귀', cls: 'rare',   w: 27 },
  hero:   { name: '영웅', cls: 'hero',   w: 10 },
  legend: { name: '전설', cls: 'legend', w: 3 },
  myth:   { name: '신화', cls: 'myth',   w: 0 },
  trans:  { name: '초월', cls: 'trans',  w: 0 },
};
const RORDER = { common: 0, rare: 1, hero: 2, legend: 3, myth: 4, trans: 5 };
const rarityIdx = (r) => (RORDER[r] === undefined ? 0 : RORDER[r]) + 1;
const RATE_TEXT = '일반 60% · 희귀 27% · 영웅 10% · 전설 3%';
const RARITY_NAME_ALL = ['미착용', '일반', '희귀', '영웅', '전설', '신화', '초월'];

/* ---- 장비 (v12: 309종 + 신화 3 + 초월 3) ---- */
const EQ_MAX = 15;                    // +1 ~ +15 강화 (강화석 사용)
const EQ_SLOTS = [
  { key: 'weapon', name: '무기', ico: '⚔️' },
  { key: 'armor',  name: '갑옷', ico: '🛡️' },
  { key: 'acc',    name: '장신구', ico: '💍' },
];
const LEGACY_EQUIPS = [
  // 무기
  { id: 'w1', slot: 'weapon', r: 'common', ico: '🗡️', name: '낡은 목검',    eff: { atk: 0.05 } },
  { id: 'w2', slot: 'weapon', r: 'common', ico: '🏏', name: '녹슨 몽둥이', eff: { atk: 0.04, hp: 0.02 } },
  { id: 'w3', slot: 'weapon', r: 'rare',   ico: '🔪', name: '잿불 대검',    eff: { atk: 0.10 } },
  { id: 'w4', slot: 'weapon', r: 'rare',   ico: '🔱', name: '서리 창',      eff: { atk: 0.08, crit: 2 } },
  { id: 'w5', slot: 'weapon', r: 'hero',   ico: '🪓', name: '뇌운 도끼',    eff: { atk: 0.16 } },
  { id: 'w6', slot: 'weapon', r: 'hero',   ico: '⚔️', name: '월광 쌍검',    eff: { atk: 0.12, crit: 4 } },
  { id: 'w7', slot: 'weapon', r: 'legend', ico: '🐲', name: '용의 이빨',    eff: { atk: 0.24, crit: 3 } },
  { id: 'w8', slot: 'weapon', r: 'legend', ico: '🌠', name: '별을 베는 검', eff: { atk: 0.20, crit: 6, luck: 3 } },
  // 갑옷
  { id: 'a1', slot: 'armor', r: 'common', ico: '👕', name: '낡은 천옷',    eff: { hp: 0.06 } },
  { id: 'a2', slot: 'armor', r: 'common', ico: '🧥', name: '가죽 조끼',    eff: { hp: 0.04, red: 0.02 } },
  { id: 'a3', slot: 'armor', r: 'rare',   ico: '🦺', name: '사슬 갑옷',    eff: { hp: 0.11 } },
  { id: 'a4', slot: 'armor', r: 'rare',   ico: '🥋', name: '수호의 로브',  eff: { hp: 0.08, red: 0.04 } },
  { id: 'a5', slot: 'armor', r: 'hero',   ico: '🛡️', name: '성기사 판금',  eff: { hp: 0.17 } },
  { id: 'a6', slot: 'armor', r: 'hero',   ico: '🧣', name: '냉기 망토',    eff: { hp: 0.13, red: 0.06 } },
  { id: 'a7', slot: 'armor', r: 'legend', ico: '🐉', name: '용비늘 갑주',  eff: { hp: 0.27, red: 0.05 } },
  { id: 'a8', slot: 'armor', r: 'legend', ico: '👘', name: '영원의 성의',  eff: { hp: 0.22, red: 0.08, atk: 0.04 } },
  // 장신구
  { id: 'c1', slot: 'acc', r: 'common', ico: '📿', name: '나무 구슬',    eff: { luck: 2 } },
  { id: 'c2', slot: 'acc', r: 'common', ico: '💍', name: '구리 반지',    eff: { crit: 2 } },
  { id: 'c3', slot: 'acc', r: 'rare',   ico: '🧧', name: '행운의 부적',  eff: { luck: 4 } },
  { id: 'c4', slot: 'acc', r: 'rare',   ico: '🎯', name: '명사수의 눈',  eff: { crit: 5 } },
  { id: 'c5', slot: 'acc', r: 'hero',   ico: '📀', name: '황금 목걸이',  eff: { gold: 0.20, luck: 4 } },
  { id: 'c6', slot: 'acc', r: 'hero',   ico: '❤️‍🔥', name: '심장 박동석', eff: { crit: 7, atk: 0.05 } },
  { id: 'c7', slot: 'acc', r: 'legend', ico: '🌈', name: '무지개 수정',  eff: { atk: 0.08, hp: 0.08, crit: 5, luck: 5 } },
  { id: 'c8', slot: 'acc', r: 'legend', ico: '🎲', name: '황금 주사위',  eff: { gold: 0.35, luck: 6, crit: 4 } },
];
const EFF_LABEL = {
  atk: '공격력', hp: '체력', crit: '치명타', luck: '행운', gold: '골드', red: '피해 감소',
  pen: '방어 관통', critDmg: '치명타 피해', lifesteal: '흡혈', heal: '회복량',
};

/* v12 장비 생성 — 부위별 일반 60 / 희귀 30 / 영웅 10 / 전설 3 = 103종 × 3부위 = 309종,
   여기에 2부 신화 1종·3부 초월 1종을 부위마다 더해 총 315종.
   세이브 호환을 위해 기존 24종(w1~w8·a1~a8·c1~c8)을 먼저 넣고, 부족한 수량만 이름을 조합해 만든다. */
const EQ_RARITY_COUNT = { common: 60, rare: 30, hero: 10, legend: 3 };
const EQ_WORDS = {
  weapon: {
    pre: ['낡은', '무쇠', '녹슨', '날카로운', '푸른', '붉은', '서리', '불꽃', '폭풍', '별빛',
          '심연', '황금', '용의', '고대', '성스러운', '그림자', '천둥', '달빛', '비취', '백은'],
    noun: ['목검', '단검', '장검', '대검', '도끼', '창', '철퇴', '할버드', '쌍검', '곡도'],
    ico: ['🗡️', '⚔️', '🪓', '🔱', '🔪', '🏹', '🔨', '⚒️', '🦯', '🗿'],
  },
  armor: {
    pre: ['낡은', '가죽', '무쇠', '사슬', '푸른', '붉은', '서리', '불꽃', '성스러운', '별빛',
          '심연', '황금', '용의', '고대', '수호의', '그림자', '천둥', '달빛', '비취', '백은'],
    noun: ['조끼', '갑옷', '로브', '판금', '망토', '갑주', '성의', '경갑', '흉갑', '외투'],
    ico: ['👕', '🧥', '🦺', '🥋', '🛡️', '🧣', '👘', '🥼', '🧤', '🪖'],
  },
  acc: {
    pre: ['나무', '구리', '은빛', '금빛', '푸른', '붉은', '서리', '불꽃', '성스러운', '별빛',
          '심연', '황금', '용의', '고대', '행운의', '그림자', '천둥', '달빛', '비취', '백은'],
    noun: ['구슬', '반지', '부적', '목걸이', '수정', '팔찌', '인장', '노리개', '귀걸이', '주사위'],
    ico: ['💍', '📿', '🧧', '🎯', '📀', '❤️‍🔥', '🌈', '🎲', '🔮', '🪬'],
  },
};
const EQ_MYTHIC = {
  weapon: { ico: '🌌', name: '마계의 종말검', eff: { atk: 0.30, pen: 0.10, crit: 7 } },
  armor:  { ico: '🕸️', name: '마왕의 흑갑주', eff: { hp: 0.36, red: 0.10, heal: 0.20 } },
  acc:    { ico: '👁️', name: '마안의 성흔',   eff: { atk: 0.10, crit: 10, pen: 0.12, luck: 8 } },
};
const EQ_TRANSCEND = {
  weapon: { ico: '✨', name: '태초의 창세검', eff: { atk: 0.40, pen: 0.20, crit: 9, critDmg: 0.30 } },
  armor:  { ico: '🪽', name: '신계의 성갑주', eff: { hp: 0.48, red: 0.14, heal: 0.35, lifesteal: 0.08 } },
  acc:    { ico: '🌟', name: '신의 눈물',     eff: { atk: 0.14, crit: 14, pen: 0.18, luck: 12, critDmg: 0.20 } },
};

/* 등급·부위별 능력치 — 같은 등급 안에서도 인덱스에 따라 조금씩 달라진다 */
function eqStats(slot, r, i, n) {
  const q = n > 1 ? i / (n - 1) : 0;
  const rd = (v) => Math.round(v * 1000) / 1000;
  if (slot === 'weapon') {
    if (r === 'common') return { atk: rd(0.024 + 0.030 * q) };
    if (r === 'rare')   return { atk: rd(0.058 + 0.052 * q), ...(i % 4 === 0 ? { crit: 1 } : {}) };
    if (r === 'hero')   return { atk: rd(0.118 + 0.052 * q), crit: 2 + (i % 4) };
    return { atk: rd(0.185 + 0.028 * i), crit: 4 + i, ...(i === 2 ? { pen: 0.06 } : {}) };
  }
  if (slot === 'armor') {
    if (r === 'common') return { hp: rd(0.050 + 0.050 * q) };
    if (r === 'rare')   return { hp: rd(0.105 + 0.055 * q), ...(i % 5 === 0 ? { red: 0.02 } : {}) };
    if (r === 'hero')   return { hp: rd(0.166 + 0.054 * q), red: 0.02 + 0.004 * (i % 5) };
    return { hp: rd(0.230 + 0.030 * i), red: 0.06 + 0.012 * i, ...(i === 2 ? { heal: 0.15 } : {}) };
  }
  if (r === 'common') return i % 2 ? { crit: 1 + (i % 3) } : { luck: 1 + (i % 4) };
  if (r === 'rare')   return i % 3 === 0 ? { gold: rd(0.06 + 0.02 * (i % 4)), luck: 2 } : { crit: 3 + (i % 4), luck: 1 };
  if (r === 'hero')   return i % 2 ? { crit: 6 + (i % 5), atk: rd(0.02 + 0.005 * (i % 4)) } : { gold: rd(0.14 + 0.02 * (i % 4)), luck: 4 + (i % 3) };
  return { crit: 8 + i * 2, luck: 5 + i, atk: rd(0.05 + 0.02 * i), ...(i === 2 ? { pen: 0.08, critDmg: 0.15 } : {}) };
}

const EQ_PREFIX = { weapon: 'w', armor: 'a', acc: 'c' };
function buildEquips() {
  const out = LEGACY_EQUIPS.slice();
  const used = new Set(out.map((e) => e.slot + '|' + e.name));
  const R = ['common', 'rare', 'hero', 'legend'];
  for (const sl of EQ_SLOTS) {
    const W = EQ_WORDS[sl.key];
    for (const r of R) {
      const have = out.filter((e) => e.slot === sl.key && e.r === r).length;
      const need = EQ_RARITY_COUNT[r] - have;
      let k = 0, made = 0, guard = 0;
      while (made < need && guard++ < 4000) {
        const name = `${W.pre[k % W.pre.length]} ${W.noun[Math.floor(k / W.pre.length) % W.noun.length]}`;
        k++;
        if (used.has(sl.key + '|' + name)) continue;
        used.add(sl.key + '|' + name);
        const idx = have + made;
        const n = EQ_RARITY_COUNT[r];
        out.push({
          id: `${EQ_PREFIX[sl.key]}${r[0]}${idx + 1}`,
          slot: sl.key, r, ico: W.ico[idx % W.ico.length], name,
          eff: eqStats(sl.key, r, idx, n),
        });
        made++;
      }
    }
    /* 2부 신화 · 3부 초월 — 부위마다 1종씩 */
    out.push({ id: `${EQ_PREFIX[sl.key]}m1`, slot: sl.key, r: 'myth', ico: EQ_MYTHIC[sl.key].ico, name: EQ_MYTHIC[sl.key].name, eff: EQ_MYTHIC[sl.key].eff, part: 2 });
    out.push({ id: `${EQ_PREFIX[sl.key]}t1`, slot: sl.key, r: 'trans', ico: EQ_TRANSCEND[sl.key].ico, name: EQ_TRANSCEND[sl.key].name, eff: EQ_TRANSCEND[sl.key].eff, part: 3 });
  }
  return out;
}
const EQUIPS = buildEquips();
const EQUIP_BASE_COUNT = EQUIPS.filter((e) => e.r !== 'myth' && e.r !== 'trans').length;   // 309

/* ---- 스킬 (전투 중 자동 발동) ----
   v12: 1부 공통 30종 + 2부 직업별 20종×3 = 60종 + 3부 직업별 10종×3 = 30종 → 총 120종
   기존 11종(sk_heavy~sk_thunder)은 세이브 호환을 위해 1부 30종 안에 그대로 둔다.
   효과: pen(방어 관통) · fixed(고정 피해) · cleanse(상태이상 정화) · reflect(반사)
        lifesteal(흡혈) · shield(피해 흡수막) · freeze(빙결) · stun(기절) · heal(회복) */
const SK_MAX = 10;
const SK_COLOR = {
  heavy: '#ffb347', whirl: '#9be7ff', fire: '#ff7a3d', wave: '#5bc8ff', bolt: '#ffe066',
  ice: '#8fe3ff', heal: '#8dffcf', blade: '#c9a0ff', meteor: '#ff9a3d', holy: '#ffe27a', thunder: '#aab6ff',
};
function SK(id, part, job, r, ico, name, type, dmg, hits, cd, all, desc, ex) {
  return { id, part, job: job || null, r, ico, name, type, dmg, hits, cd, all: !!all,
    color: SK_COLOR[type] || '#ffb347', desc, ...(ex || {}) };
}
const SKILLDEFS = [
  { id: 'sk_heavy',  r: 'common', ico: '💥', name: '강타',        type: 'heavy',   dmg: 2.6, hits: 1, cd: 3, all: false, color: '#ffb347', desc: '한 적에게 강력한 일격' },
  { id: 'sk_slash',  r: 'common', ico: '🌀', name: '회오리 베기', type: 'whirl',   dmg: 1.15, hits: 1, cd: 3, all: true,  color: '#9be7ff', desc: '모든 적을 한 번에 베어낸다' },
  { id: 'sk_fire',   r: 'common', ico: '🔥', name: '불꽃 폭발',   type: 'fire',    dmg: 1.25, hits: 1, cd: 4, all: true,  color: '#ff7a3d', desc: '무대 전체를 불꽃으로 폭발시킨다' },
  { id: 'sk_wave',   r: 'common', ico: '🌊', name: '파도 베기',   type: 'wave',    dmg: 1.35, hits: 1, cd: 4, all: true,  color: '#5bc8ff', desc: '파도가 모든 적을 덮친다' },
  { id: 'sk_bolt',   r: 'rare',   ico: '⚡', name: '번개 연쇄',   type: 'bolt',    dmg: 1.5, hits: 1, cd: 4, all: true,  color: '#ffe066', desc: '번개가 적들을 연쇄로 태운다' },
  { id: 'sk_ice',    r: 'rare',   ico: '❄️', name: '빙결 파동',   type: 'ice',     dmg: 1.4, hits: 1, cd: 4, all: true,  color: '#8fe3ff', desc: '모든 적을 얼려 1턴 행동 불가', freeze: true },
  { id: 'sk_heal',   r: 'rare',   ico: '✨', name: '치유의 성수', type: 'heal',    dmg: 0.7, hits: 1, cd: 4, all: true,  color: '#8dffcf', desc: '체력을 회복하며 성광으로 공격', heal: 0.22 },
  { id: 'sk_blade',  r: 'hero',   ico: '⚔️', name: '회전 검기',   type: 'blade',   dmg: 1.3, hits: 2, cd: 4, all: true,  color: '#c9a0ff', desc: '회전하는 검기가 모든 적을 두 번 관통' },
  { id: 'sk_meteor', r: 'hero',   ico: '☄️', name: '유성 낙하',   type: 'meteor',  dmg: 3.6, hits: 1, cd: 5, all: true,  color: '#ff9a3d', desc: '유성이 떨어져 모든 적을 폭발시킨다' },
  { id: 'sk_judge',  r: 'legend', ico: '🌟', name: '심판의 빛',   type: 'holy',    dmg: 1.5, hits: 3, cd: 5, all: true,  color: '#ffe27a', desc: '성광이 세 번 내리쬐어 모든 적을 정화' },
  { id: 'sk_thunder',r: 'legend', ico: '🌩️', name: '천둥신의 분노', type: 'thunder', dmg: 4.2, hits: 1, cd: 5, all: true, color: '#aab6ff', desc: '폭풍이 모든 적을 덮쳐 기절시킨다', stun: true },
  /* ---- 1부 공통 추가 19종 (기존 11종 + 19 = 30종) ---- */
  SK('sk_p1_12', 1, null, 'common', '🪨', '바위 강타', 'heavy', 2.4, 1, 3, false, '방어력을 무시하는 바위 일격', { pen: true }),
  SK('sk_p1_13', 1, null, 'common', '🌪️', '연속 찌르기', 'blade', 0.95, 3, 3, false, '한 적을 세 번 찌른다'),
  SK('sk_p1_14', 1, null, 'common', '🏹', '폭염 화살', 'fire', 1.7, 1, 4, false, '불꽃 화살로 한 적을 태운다'),
  SK('sk_p1_15', 1, null, 'common', '🧊', '얼음 창', 'ice', 1.8, 1, 4, false, '얼음 창을 꿰뚫어 꽂는다'),
  SK('sk_p1_16', 1, null, 'rare', '🕊️', '정화의 빛', 'holy', 1.2, 1, 4, true, '성광으로 상태이상을 정화하며 공격', { cleanse: true }),
  SK('sk_p1_17', 1, null, 'rare', '🛡️', '가시 방패', 'heavy', 1.3, 1, 4, false, '방패로 받아치며 보호막을 얻는다', { shield: 0.15 }),
  SK('sk_p1_18', 1, null, 'rare', '🩸', '생명 흡수', 'wave', 1.4, 1, 5, true, '모든 적의 생명을 빨아들인다', { lifesteal: 0.3 }),
  SK('sk_p1_19', 1, null, 'rare', '⚡', '번개 창', 'bolt', 2.2, 1, 4, false, '번개 창을 내리꽂는다'),
  SK('sk_p1_20', 1, null, 'rare', '🎵', '회복의 노래', 'heal', 0.5, 1, 5, true, '노래로 체력을 회복하며 공격', { heal: 0.18 }),
  SK('sk_p1_21', 1, null, 'hero', '⛰️', '대지 가르기', 'heavy', 3.0, 1, 5, false, '대지를 갈라 적을 덮친다', { pen: true }),
  SK('sk_p1_22', 1, null, 'hero', '🌟', '성광 폭발', 'holy', 1.7, 1, 5, true, '성광이 터져 모든 적을 정화'),
  SK('sk_p1_23', 1, null, 'hero', '🌀', '폭풍 참격', 'whirl', 1.05, 2, 4, true, '폭풍 같은 두 번의 참격'),
  SK('sk_p1_24', 1, null, 'hero', '🦂', '독침 연사', 'blade', 0.8, 4, 4, false, '독침을 네 번 연사'),
  SK('sk_p1_25', 1, null, 'hero', '🔥', '불기둥', 'fire', 2.0, 1, 5, false, '솟구치는 불기둥으로 태운다'),
  SK('sk_p1_26', 1, null, 'hero', '❄️', '서리 폭풍', 'ice', 1.5, 1, 5, true, '모든 적을 얼려 1턴 빙결', { freeze: true }),
  SK('sk_p1_27', 1, null, 'hero', '⚔️', '반격의 검', 'blade', 1.6, 1, 4, false, '반격 태세로 피해를 되돌린다', { reflect: 0.25 }),
  SK('sk_p1_28', 1, null, 'legend', '☄️', '유성 파편', 'meteor', 2.4, 1, 6, true, '유성 파편이 모든 적에게 쏟아진다'),
  SK('sk_p1_29', 1, null, 'legend', '🌩️', '심판의 낙뢰', 'thunder', 2.8, 1, 5, false, '낙뢰로 한 적을 기절시킨다', { stun: true }),
  SK('sk_p1_30', 1, null, 'legend', '✨', '축복의 성수', 'heal', 0.6, 1, 5, true, '축복으로 체력을 회복하고 정화', { heal: 0.25, cleanse: true }),

  /* ---- 2부 · ⚔️ 광전사 20종 (공격·치명타·관통) ---- */
  SK('sk_b1', 2, 'berserker', 'rare', '🌀', '광폭 참격', 'whirl', 1.4, 1, 3, true, '미친 듯이 휘둘러 모든 적을 벤다'),
  SK('sk_b2', 2, 'berserker', 'rare', '💢', '분노의 일격', 'heavy', 3.2, 1, 4, false, '방어를 뚫는 분노의 강타', { pen: true }),
  SK('sk_b3', 2, 'berserker', 'rare', '🩸', '피의 갈증', 'blade', 1.2, 2, 3, false, '두 번 베어 생명을 빨아들인다', { lifesteal: 0.25 }),
  SK('sk_b4', 2, 'berserker', 'rare', '📣', '광전사의 함성', 'heavy', 1.1, 1, 4, true, '함성으로 모든 적을 흔든다', { critDmg: 0.2 }),
  SK('sk_b5', 2, 'berserker', 'rare', '🔪', '절단 강타', 'heavy', 2.6, 1, 4, false, '단단한 적을 절단한다', { pen: true }),
  SK('sk_b6', 2, 'berserker', 'rare', '🪓', '연쇄 도끼', 'blade', 1.1, 3, 4, true, '도끼를 세 번 던져 모든 적을 맞힌다'),
  SK('sk_b7', 2, 'berserker', 'hero', '⚰️', '처형', 'heavy', 3.8, 1, 5, false, '약한 적을 처형한다', { pen: true }),
  SK('sk_b8', 2, 'berserker', 'hero', '🌪️', '회전 학살', 'whirl', 1.35, 1, 4, true, '회전하며 모든 적을 베어낸다'),
  SK('sk_b9', 2, 'berserker', 'hero', '🔥', '투지의 검', 'blade', 1.6, 2, 3, false, '투지로 두 번 베어 회복한다', { lifesteal: 0.15 }),
  SK('sk_b10', 2, 'berserker', 'hero', '💥', '파괴의 일격', 'heavy', 4.2, 1, 6, false, '방어력을 지운 파괴의 한 방', { pen: true }),
  SK('sk_b11', 2, 'berserker', 'hero', '🌊', '광란의 폭풍', 'whirl', 1.5, 1, 5, true, '광란의 폭풍이 모든 적을 덮친다'),
  SK('sk_b12', 2, 'berserker', 'hero', '🦴', '뼈 부수기', 'heavy', 2.8, 1, 4, false, '뼈를 부수는 강타'),
  SK('sk_b13', 2, 'berserker', 'hero', '⚔️', '양손 연격', 'blade', 1.0, 4, 5, false, '양손으로 네 번 연격'),
  SK('sk_b14', 2, 'berserker', 'legend', '🌋', '폭주 난도', 'whirl', 1.2, 2, 5, true, '폭주하여 모든 적을 두 번 벤다'),
  SK('sk_b15', 2, 'berserker', 'legend', '🎯', '심장 찌르기', 'heavy', 3.4, 1, 4, false, '심장을 노려 치명타를 터뜨린다', { crit: 0.3 }),
  SK('sk_b16', 2, 'berserker', 'legend', '📢', '전장의 포효', 'heavy', 1.6, 1, 5, true, '포효로 모든 적을 압박한다', { pen: true }),
  SK('sk_b17', 2, 'berserker', 'legend', '🗡️', '관통 일섬', 'blade', 2.6, 1, 3, false, '방어를 꿰뚫는 일섬', { pen: true }),
  SK('sk_b18', 2, 'berserker', 'legend', '🏔️', '대지 분쇄', 'heavy', 3.0, 1, 6, true, '대지를 분쇄해 모든 적을 덮친다'),
  SK('sk_b19', 2, 'berserker', 'legend', '🌀', '피의 회오리', 'whirl', 1.4, 1, 4, true, '피의 회오리로 체력을 회복한다', { lifesteal: 0.2 }),
  SK('sk_b20', 2, 'berserker', 'legend', '👹', '광전신의 일격', 'heavy', 5.0, 1, 7, false, '광전신의 궁극 일격', { pen: true, critDmg: 0.3 }),

  /* ---- 2부 · 🧙 마도사 20종 (쿨감·스킬 피해·다단히트) ---- */
  SK('sk_m1', 2, 'mage', 'rare', '🔥', '화염구', 'fire', 1.8, 1, 3, false, '화염구를 발사한다'),
  SK('sk_m2', 2, 'mage', 'rare', '⚡', '번개 사슬', 'bolt', 1.3, 2, 4, true, '번개가 모든 적을 두 번 태운다'),
  SK('sk_m3', 2, 'mage', 'rare', '❄️', '얼음 화살', 'ice', 2.0, 1, 4, false, '얼음 화살을 쏜다'),
  SK('sk_m4', 2, 'mage', 'rare', '🌊', '비전 파동', 'wave', 1.5, 1, 4, true, '비전 파동이 모든 적을 덮친다'),
  SK('sk_m5', 2, 'mage', 'rare', '☄️', '운석 소환', 'meteor', 3.2, 1, 5, true, '운석을 소환해 모든 적을 폭발시킨다'),
  SK('sk_m6', 2, 'mage', 'rare', '💣', '마력 폭발', 'fire', 2.2, 1, 5, true, '마력을 폭발시킨다'),
  SK('sk_m7', 2, 'mage', 'hero', '🌩️', '연쇄 번개', 'bolt', 1.2, 3, 5, true, '번개가 세 번 연쇄한다'),
  SK('sk_m8', 2, 'mage', 'hero', '🧊', '빙결 폭풍', 'ice', 1.4, 1, 4, true, '모든 적을 얼려 1턴 빙결', { freeze: true }),
  SK('sk_m9', 2, 'mage', 'hero', '🌟', '성광 마법', 'holy', 1.6, 1, 4, true, '성광으로 모든 적을 태운다'),
  SK('sk_m10', 2, 'mage', 'hero', '🩸', '마나 흡수', 'wave', 1.4, 1, 3, false, '마나와 생명을 흡수한다', { lifesteal: 0.2 }),
  SK('sk_m11', 2, 'mage', 'hero', '🔥', '화염 폭풍', 'fire', 1.9, 1, 5, true, '화염 폭풍이 모든 적을 태운다'),
  SK('sk_m12', 2, 'mage', 'hero', '⚡', '대번개', 'thunder', 3.6, 1, 5, false, '대번개로 한 적을 기절시킨다', { stun: true }),
  SK('sk_m13', 2, 'mage', 'hero', '☄️', '유성우', 'meteor', 2.6, 2, 6, true, '유성우가 두 번 쏟아진다'),
  SK('sk_m14', 2, 'mage', 'hero', '🧊', '냉기 창', 'ice', 2.4, 1, 3, false, '냉기 창을 꿰뚫는다'),
  SK('sk_m15', 2, 'mage', 'hero', '✨', '비전 미사일', 'bolt', 0.9, 4, 4, false, '비전 미사일을 네 번 발사'),
  SK('sk_m16', 2, 'mage', 'legend', '🕊️', '정화의 마법', 'holy', 1.3, 1, 4, true, '상태이상을 정화하며 공격', { cleanse: true }),
  SK('sk_m17', 2, 'mage', 'legend', '💥', '폭발 룬', 'fire', 2.6, 1, 5, true, '폭발 룬이 모두를 태운다'),
  SK('sk_m18', 2, 'mage', 'legend', '🌌', '시공 균열', 'meteor', 3.4, 1, 6, true, '시공을 찢어 방어를 무시한다', { pen: true }),
  SK('sk_m19', 2, 'mage', 'legend', '🌠', '별빛 세례', 'holy', 1.2, 3, 5, true, '별빛이 세 번 내리쬔다'),
  SK('sk_m20', 2, 'mage', 'legend', '🔮', '대마도사의 심판', 'meteor', 4.6, 1, 7, true, '대마도사의 궁극 심판', { pen: true }),

  /* ---- 2부 · 🛡️ 수호자 20종 (체력·회복·보호막) ---- */
  SK('sk_g1', 2, 'guardian', 'rare', '🛡️', '방패 강타', 'heavy', 1.6, 1, 3, false, '방패로 한 적을 강타한다'),
  SK('sk_g2', 2, 'guardian', 'rare', '✨', '수호의 빛', 'heal', 0.6, 1, 4, true, '빛으로 체력을 회복하며 공격', { heal: 0.22 }),
  SK('sk_g3', 2, 'guardian', 'rare', '🏰', '성벽 결계', 'holy', 0.8, 1, 4, true, '성벽으로 피해를 막는다', { shield: 0.25 }),
  SK('sk_g4', 2, 'guardian', 'rare', '🤲', '치유의 손길', 'heal', 0.4, 1, 4, false, '손길로 체력을 크게 회복', { heal: 0.28 }),
  SK('sk_g5', 2, 'guardian', 'rare', '🔰', '반격의 방패', 'heavy', 2.0, 1, 4, false, '받은 피해를 되돌린다', { reflect: 0.3 }),
  SK('sk_g6', 2, 'guardian', 'hero', '🌳', '대지의 수호', 'heal', 0.9, 1, 5, true, '대지가 모든 적을 누르고 회복', { heal: 0.18 }),
  SK('sk_g7', 2, 'guardian', 'hero', '⚖️', '심판의 방패', 'holy', 1.8, 1, 4, true, '심판의 방패가 모든 적을 친다'),
  SK('sk_g8', 2, 'guardian', 'hero', '💧', '생명의 샘', 'heal', 0.5, 1, 5, true, '샘물로 체력을 회복', { heal: 0.3 }),
  SK('sk_g9', 2, 'guardian', 'hero', '🪨', '철벽 돌격', 'heavy', 2.2, 1, 4, false, '철벽 돌격으로 보호막을 얻는다', { shield: 0.2 }),
  SK('sk_g10', 2, 'guardian', 'hero', '🌟', '성수 폭발', 'holy', 2.0, 1, 5, true, '성수가 터져 모두를 정화'),
  SK('sk_g11', 2, 'guardian', 'hero', '🙏', '회복의 기도', 'heal', 0.6, 1, 4, true, '기도로 회복하며 상태이상 정화', { heal: 0.25, cleanse: true }),
  SK('sk_g12', 2, 'guardian', 'hero', '🔨', '수호자의 일격', 'heavy', 2.8, 1, 5, false, '수호자의 묵직한 일격'),
  SK('sk_g13', 2, 'guardian', 'legend', '🛡️', '축복의 갑주', 'holy', 1.2, 1, 4, true, '축복의 갑주로 보호막을 두른다', { shield: 0.3 }),
  SK('sk_g14', 2, 'guardian', 'legend', '👼', '대천사의 방패', 'holy', 2.4, 1, 5, true, '대천사의 방패로 모두를 친다'),
  SK('sk_g15', 2, 'guardian', 'legend', '🩸', '흡수의 방패', 'heavy', 1.8, 1, 4, false, '방패로 생명을 흡수한다', { lifesteal: 0.3 }),
  SK('sk_g16', 2, 'guardian', 'legend', '❤️', '생명 나눔', 'heal', 0.5, 1, 6, true, '생명을 나눠 크게 회복', { heal: 0.35 }),
  SK('sk_g17', 2, 'guardian', 'legend', '⛪', '성역', 'holy', 1.6, 1, 4, true, '성역으로 모두를 지키며 친다', { shield: 0.2 }),
  SK('sk_g18', 2, 'guardian', 'legend', '🔨', '심판의 망치', 'heavy', 3.2, 1, 5, false, '방어를 뚫는 심판의 망치', { pen: true }),
  SK('sk_g19', 2, 'guardian', 'legend', '💫', '불굴의 빛', 'heal', 0.5, 1, 5, true, '불굴의 빛으로 회복·정화', { heal: 0.3, cleanse: true }),
  SK('sk_g20', 2, 'guardian', 'legend', '👑', '성수호자의 심판', 'holy', 3.0, 1, 6, true, '성수호자의 궁극 심판', { shield: 0.3 }),

  /* ---- 3부 · ⚔️ 광전사 10종 ---- */
  SK('sk_bT1', 3, 'berserker', 'hero', '🌪️', '초월 참격', 'whirl', 2.0, 1, 4, true, '초월의 경지에 이른 참격'),
  SK('sk_bT2', 3, 'berserker', 'hero', '🗡️', '신살 일격', 'heavy', 6.0, 1, 6, false, '신을 베는 일격', { pen: true }),
  SK('sk_bT3', 3, 'berserker', 'hero', '🩸', '혈전 폭풍', 'blade', 1.5, 3, 5, true, '피의 폭풍이 세 번 몰아친다', { lifesteal: 0.3 }),
  SK('sk_bT4', 3, 'berserker', 'legend', '🪓', '파천 도끼', 'heavy', 4.6, 1, 5, false, '하늘을 깨는 도끼', { pen: true, critDmg: 0.3 }),
  SK('sk_bT5', 3, 'berserker', 'legend', '⚔️', '무한 난무', 'blade', 1.2, 5, 5, false, '다섯 번의 무한 난무'),
  SK('sk_bT6', 3, 'berserker', 'legend', '🌑', '심연 베기', 'whirl', 2.4, 1, 5, true, '심연을 베어 모두를 가른다', { pen: true }),
  SK('sk_bT7', 3, 'berserker', 'legend', '💀', '최후의 일격', 'heavy', 8.0, 1, 8, false, '방어를 완전히 무시하는 고정 피해', { pen: true, fixed: true }),
  SK('sk_bT8', 3, 'berserker', 'legend', '🌀', '광기의 회오리', 'whirl', 1.8, 2, 5, true, '광기의 회오리가 두 번 휩쓴다'),
  SK('sk_bT9', 3, 'berserker', 'legend', '🐉', '용살 강타', 'heavy', 5.4, 1, 6, false, '용을 죽이는 강타', { pen: true }),
  SK('sk_bT10', 3, 'berserker', 'legend', '👺', '태초의 광전신', 'heavy', 10.0, 1, 9, false, '태초의 힘으로 모든 방어를 지운다', { pen: true, fixed: true }),

  /* ---- 3부 · 🧙 마도사 10종 ---- */
  SK('sk_mT1', 3, 'mage', 'hero', '🔥', '초월 화염', 'fire', 3.0, 1, 5, true, '초월의 화염이 모두를 태운다'),
  SK('sk_mT2', 3, 'mage', 'hero', '☄️', '심연 유성', 'meteor', 5.2, 1, 6, true, '심연에서 유성이 떨어진다'),
  SK('sk_mT3', 3, 'mage', 'hero', '🌩️', '천벌 번개', 'thunder', 4.8, 1, 5, false, '천벌이 내려 기절시킨다', { stun: true }),
  SK('sk_mT4', 3, 'mage', 'legend', '🧊', '빙하 감옥', 'ice', 2.6, 1, 5, true, '빙하 감옥에 모두를 가둔다', { freeze: true }),
  SK('sk_mT5', 3, 'mage', 'legend', '🌟', '창세의 빛', 'holy', 2.2, 3, 5, true, '창세의 빛이 세 번 내리쬔다'),
  SK('sk_mT6', 3, 'mage', 'legend', '🌌', '시공 붕괴', 'meteor', 4.4, 2, 6, true, '시공을 두 번 붕괴시킨다', { pen: true }),
  SK('sk_mT7', 3, 'mage', 'legend', '💥', '대재앙', 'fire', 3.6, 1, 6, true, '대재앙이 모든 적을 태운다'),
  SK('sk_mT8', 3, 'mage', 'legend', '🌠', '별의 심판', 'holy', 5.6, 1, 6, false, '별의 심판이 한 적을 꿰뚫는다'),
  SK('sk_mT9', 3, 'mage', 'legend', '⚡', '무한 마력', 'bolt', 1.6, 6, 5, true, '마력이 여섯 번 폭주한다'),
  SK('sk_mT10', 3, 'mage', 'legend', '🔮', '태초의 대마법', 'meteor', 12.0, 1, 9, true, '방어를 무시하는 태초의 대마법', { pen: true, fixed: true }),

  /* ---- 3부 · 🛡️ 수호자 10종 ---- */
  SK('sk_gT1', 3, 'guardian', 'hero', '🛡️', '초월 수호', 'holy', 2.4, 1, 5, true, '초월의 수호막을 두른다', { shield: 0.35 }),
  SK('sk_gT2', 3, 'guardian', 'hero', '🏛️', '신성한 방벽', 'heal', 0.7, 1, 4, true, '신성한 방벽으로 회복·보호', { heal: 0.3, shield: 0.4 }),
  SK('sk_gT3', 3, 'guardian', 'hero', '🔨', '심판의 망치', 'heavy', 4.6, 1, 5, false, '방어를 뚫는 거대 망치', { pen: true }),
  SK('sk_gT4', 3, 'guardian', 'legend', '👼', '대천사의 강림', 'holy', 3.2, 1, 6, true, '대천사가 강림해 모두를 친다'),
  SK('sk_gT5', 3, 'guardian', 'legend', '🌿', '불멸의 성수', 'heal', 0.8, 1, 7, true, '불멸의 성수로 크게 회복·정화', { heal: 0.45, cleanse: true }),
  SK('sk_gT6', 3, 'guardian', 'legend', '⚔️', '성전의 방패', 'holy', 2.0, 1, 4, true, '성전의 방패로 피해를 되돌린다', { reflect: 0.35 }),
  SK('sk_gT7', 3, 'guardian', 'legend', '🏆', '흡수의 성배', 'heavy', 3.0, 1, 5, true, '성배로 생명을 흡수한다', { lifesteal: 0.35 }),
  SK('sk_gT8', 3, 'guardian', 'legend', '⚖️', '천상의 심판', 'holy', 4.2, 1, 6, true, '천상의 심판이 내려온다'),
  SK('sk_gT9', 3, 'guardian', 'legend', '🗿', '수호신의 일격', 'heavy', 6.2, 1, 6, false, '수호신의 방어무시 일격', { pen: true }),
  SK('sk_gT10', 3, 'guardian', 'legend', '👑', '태초의 수호신', 'holy', 5.0, 1, 8, true, '태초의 수호신이 모두를 지킨다', { shield: 0.5 }),
];
/* 1부 스킬(기존 11종)에 부여 정보 보정 — part/job/효과 키 */
for (const s of SKILLDEFS) {
  if (s.part === undefined) s.part = 1;
  if (s.job === undefined) s.job = null;
}

const RELICS = [
  { id: 'r_leaf',   r: 'common', ico: '🍃', name: '나뭇잎 인장', eff: { hp: 0.04 }, desc: '최대 체력 +4%' },
  { id: 'r_acorn',  r: 'common', ico: '🌰', name: '도토리 목걸이', eff: { luck: 2 }, desc: '행운 +2' },
  { id: 'r_ring',   r: 'common', ico: '💍', name: '구리 반지', eff: { atk: 0.03 }, desc: '공격력 +3%' },
  { id: 'r_star',   r: 'rare', ico: '🌠', name: '별빛 조약돌', eff: { crit: 4 }, desc: '치명타 +4%' },
  { id: 'r_clover', r: 'rare', ico: '🍀', name: '행운의 클로버', eff: { luck: 4 }, desc: '행운 +4' },
  { id: 'r_pouch',  r: 'rare', ico: '👝', name: '골드 주머니', eff: { gold: 0.15 }, desc: '골드 획득 +15%' },
  { id: 'r_scale',  r: 'hero', ico: '🐲', name: '용의 비늘', eff: { atk: 0.08, hp: 0.05 }, desc: '공격력 +8%, 체력 +5%' },
  { id: 'r_moon',   r: 'hero', ico: '🌙', name: '달의 파편', eff: { crit: 7 }, desc: '치명타 +7%' },
  { id: 'r_rainbow',r: 'legend', ico: '🌈', name: '무지개 수정', eff: { atk: 0.10, hp: 0.10, crit: 5, luck: 5 }, desc: '전 능력치 대폭 상승' },
  { id: 'r_golddice', r: 'legend', ico: '🎲', name: '황금 주사위', eff: { gold: 0.40, luck: 8 }, desc: '골드 +40%, 행운 +8' },
];

const UPGRADES = [
  { key: 'atk', ico: '⚔️', name: '공격력', per: '공격력 +6%', max: 12 },
  { key: 'hp', ico: '❤️', name: '최대 체력', per: '최대 체력 +6%', max: 12 },
  { key: 'crit', ico: '🎯', name: '치명타', per: '치명타 +2%', max: 10 },
  { key: 'luck', ico: '🍀', name: '행운', per: '행운 +2', max: 10 },
];

const DICE_FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

const FORGE_OPTIONS = [
  { id: 'safe', ico: '🛡️', name: '안전 강화', desc: '공격력 +8%, 최대 체력 +6%', cost: 40, chance: 0.7, eff: { atk: 0.08, hp: 0.06 } },
  { id: 'bold', ico: '🔥', name: '대담한 강화', desc: '공격력 +22%, 최대 체력 +16%', cost: 90, chance: 0.5, eff: { atk: 0.22, hp: 0.16 } },
];

const EQ_COST = { common: 8, rare: 14, hero: 22, legend: 34, myth: 46, trans: 60 };
const SK_COST = { common: 10, rare: 16, hero: 24, legend: 36, myth: 48, trans: 64 };

/* ---- v12: 소모성 아이템 5종 (탐험 중 가방 슬롯 · 최대 각 9개) ----
   · potion    생명의 물약   : 즉시 최대 체력 40% 회복 (보드·전투 중 모두 사용 가능)
   · dice_pick 주사위 지정권 : 1~6 중 고른 숫자만큼 즉시 이동
   · fury      광폭 물약     : 다음 전투 1회 공격력 +50% (전투 중 사용 시 그 전투에 즉시 적용)
   · feather   부활의 깃털   : HP 0이 될 때 자동 소모되어 최대 체력 50%로 부활 (보유 수량만큼)
   · purify    정화의 물약   : 한기·화상·저주·스킬 봉인을 즉시 해제하고 1회 면역 부여 */
const ITEM_MAX = 9;
const ITEMS = [
  { id: 'potion',    ico: '❤️', name: '생명의 물약',   price: 35, color: '#ff6b7d', desc: '최대 체력 40% 즉시 회복' },
  { id: 'dice_pick', ico: '🎯', name: '주사위 지정권', price: 50, color: '#4bc6ff', desc: '1~6 중 고른 숫자만큼 이동' },
  { id: 'fury',      ico: '🔥', name: '광폭 물약',     price: 45, color: '#ff9a3d', desc: '다음 전투 1회 공격력 +50%' },
  { id: 'feather',   ico: '🪶', name: '부활의 깃털',   price: 80, color: '#c9a0ff', desc: 'HP 0 → 체력 50%로 자동 부활' },
  { id: 'purify',    ico: '💊', name: '정화의 물약',   price: 60, color: '#7dffc4', desc: '한기·화상·저주·스킬 봉인 해제 + 1회 면역' },
];
const ITEM_DEFAULTS = { potion: 0, dice_pick: 0, fury: 0, feather: 0, purify: 0 };
const ITEM_DROP_CHANCE = 0.38;   // 보물 칸에서 소모품이 함께 나올 확률

/* ---- 상태이상 (정화의 물약·정화 스킬로 해제) ---- */
const STATUS_INFO = {
  chill:  { ico: '❄️', name: '한기',     desc: '스킬 쿨타임 +1턴' },
  burn:   { ico: '🔥', name: '화상',     desc: '매 턴 지속 피해' },
  curse:  { ico: '🕸️', name: '저주',     desc: '받는 피해 +15%' },
  seal:   { ico: '🔒', name: '스킬 봉인', desc: '스킬 1칸 사용 불가' },
};
const STATUS_KEYS = ['chill', 'burn', 'curse', 'seal'];

/* ---- 도감 수집 보너스 (장비 315 + 스킬 120 + 캐릭터 13 = 448종) ---- */
const CODEX_TIERS = [
  { n: 10,  txt: '공격력 +2%',                 atk: 0.02 },
  { n: 25,  txt: '최대 체력 +3%',               hp: 0.03 },
  { n: 45,  txt: '별 조각 획득 +5%',             shard: 0.05 },
  { n: 70,  txt: '공격력 +3% · 치명타 +2%',      atk: 0.03, crit: 2 },
  { n: 105, txt: '최대 체력 +4%',               hp: 0.04 },
  { n: 150, txt: '별 조각 획득 +8%',             shard: 0.08 },
  { n: 210, txt: '공격력 +4% · 방어 관통 +4%',   atk: 0.04, pen: 0.04 },
  { n: 280, txt: '최대 체력 +5% · 치명타 +3%',   hp: 0.05, crit: 3 },
  { n: 360, txt: '공격력 +5% · 체력 +5% · 별 조각 +10%', atk: 0.05, hp: 0.05, shard: 0.10 },
  { n: 448, txt: '전 능력치 +8% · 별 조각 +12%',  atk: 0.08, hp: 0.08, shard: 0.12, pen: 0.06 },
];
const CODEX_MAX = EQUIPS.length + SKILLDEFS.length + CHARS.length;

/* ---- 전투 중 랜덤 미니게임 (v9: 14종 · 바퀴 수 4단계 난이도) ---- */
const MG_INFO = {
  mine:   { ico: '💣', name: '미니 지뢰찾기',      desc: '지뢰를 피해 안전한 칸을 모두 열어요', hints: ['3×3 · 지뢰 2개 · 안전 3칸', '3×3 · 지뢰 3개 · 안전 3칸', '4×4 · 지뢰 4개 · 안전 4칸', '5×5 · 지뢰 7개 · 안전 5칸'], limits: [8, 8, 9, 11] },
  math:   { ico: '➗', name: '사칙연산 퀴즈',      desc: '식을 계산해 알맞은 답을 고르세요', hints: ['한 자리 덧셈·뺄셈', '두 자리·곱셈', '3항 복합 식·나눗셈', '4항 혼합 식 · ×÷ 먼저'], limits: [7, 7.5, 8, 9] },
  pairs:  { ico: '🃏', name: '카드 짝 맞추기',     desc: '같은 그림 카드 두 장을 짝지어요', hints: ['4장 · 2쌍', '6장 · 3쌍', '8장 · 4쌍', '16장 · 8쌍'], limits: [8, 9, 10, 16] },
  seq:    { ico: '🔢', name: '순서대로 누르기',    desc: '1부터 순서대로 빠짐없이 눌러요', hints: ['1~4 순서대로', '1~6 순서대로', '1~9 순서대로', '1~12 · 3표기 혼용'], limits: [7, 8, 9.5, 12.5] },
  color:  { ico: '🎨', name: '다른 색 칸 찾기',    desc: '미세하게 다른 색 1칸을 찾아요 (기회 3번)', hints: ['2×2 · 다른 색 1칸 · 기회 3번', '3×3 · 다른 색 1칸 · 기회 3번', '4×4 · 미세한 색 차이 · 기회 3번', '5×5 · 극미세한 색 차이 · 기회 3번'], limits: [7, 7.5, 8, 9.5] },
  mole:   { ico: '🔨', name: '몬스터 두더지 잡기', desc: '튀어나온 몬스터를 재빨리 잡아요', hints: ['몬스터 3마리 잡기', '몬스터 5마리 잡기', '몬스터 7마리 + 💣 폭탄 주의', '몬스터 9마리 + 💣 6개 · 빠른 속도'], limits: [7.5, 8.5, 9.5, 12.5] },
  simon:  { ico: '💡', name: '반짝이 순서 기억',   desc: '반짝인 순서를 그대로 따라 눌러요', hints: ['3칸 순서 기억', '4칸 순서 기억', '5칸 순서 기억', '7칸 순서 · 빠른 반짝임'], limits: [8, 9, 10, 12] },
  odd:    { ico: '🔍', name: '숨은 다른 그림 찾기', desc: '비슷한 그림 사이 다른 그림 1개를 찾아요', hints: ['3×3 · 다른 그림 1개', '4×4 · 다른 그림 1개', '5×4 · 다른 그림 1개', '5×5 · 한 획 차이 극미세'], limits: [7, 7.5, 8.5, 10] },
  arrow:  { ico: '🧭', name: '화살표 방향 누르기', desc: '표시된 화살표 순서대로 방향키를 눌러요', hints: ['화살표 4개 순서대로', '화살표 6개 순서대로', '화살표 8개 순서대로', '화살표 12개 순서대로'], limits: [7.5, 8.5, 9.5, 11.5] },
  luck3:  { ico: '🎴', name: '운빨 3카드 뽑기',    desc: '카드를 뒤집어 성공/꽝을 확인해요', hints: ['3장 중 성공 2 · 꽝 1', '3장 중 성공 2 · 꽝 1', '4장 중 성공 2 · 꽝 2', '5장 중 성공 2 · 꽝 3'], limits: [5, 5, 5, 5] },
  beat:   { ico: '🥁', name: '리듬 박자 따라 치기', desc: '20가지 리듬 패턴 중 하나를 시범대로 따라 쳐요', hints: ['4박 리듬 · 20패턴 중 랜덤 · 기회 2번', '5박 리듬 · 20패턴 중 랜덤 · 기회 2번', '6박 리듬 · 20패턴 중 랜덤 · 기회 2번', '7박 리듬 · 20패턴 · 정밀 판정'], limits: [10, 11, 12, 13.5] },
  sudoku: { ico: '🔳', name: '미니 스도쿠',        desc: '4×4 빈칸(?)에 들어갈 숫자를 하나 고르세요', hints: ['4×4 · 숫자 15개 공개 · 빈칸 1개', '4×4 · 숫자 11~12개 공개 · 빈칸 1개', '4×4 · 숫자 9~10개 공개 · 빈칸 1개', '4×4 · 숫자 7~8개 공개 · 빈칸 1개'], limits: [8.5, 9, 10, 11] },
  /* v11: 도형 빈칸 채우기만 단계가 오를수록 제한시간이 짧아진다 — 6 → 5 → 4 → 3초 */
  shape:  { ico: '🧩', name: '도형 빈칸 채우기',    desc: '빈칸 모양과 똑같은 도형을 골라요', hints: ['쉬운 도형 · 보기 3개', '헷갈리는 도형 · 보기 4개', '미세하게 다른 도형 · 보기 4개', '5×5 판 · 매우 비슷한 도형 5개'], limits: [6, 5, 4, 3] },
  pipe:   { ico: '〰️', name: '파이프 길 잇기',     desc: '파이프를 돌려 💧에서 🏁까지 이어요 (모든 칸 파이프)', hints: ['3×3 · 전체 타일 · 1~2칸 회전', '3×3 · 전체 타일 · 2~3칸 회전', '4×4 · 전체 타일 · 3~4칸 회전', '5×5 · 전체 타일 · 5~7칸 회전'], limits: [8.5, 9.5, 11, 13] },
};
const MG_KEYS = ['mine', 'math', 'pairs', 'seq', 'color', 'mole', 'simon', 'odd', 'arrow', 'luck3', 'beat', 'sudoku', 'shape', 'pipe'];
/* v9: 난이도는 맵(장)이 아니라 현재 바퀴 수(run.lap, 1부터) 기준 — 어느 맵이든 동일
   1번째 바퀴 = 1단계(쉬움) · 2번째 바퀴 = 2단계(보통) · 3번째 바퀴 = 3단계(어려움) · 4번째 바퀴 이상 = 4단계(매우 어려움) */
function mgTierOfLap(lap) {
  const l = Math.max(1, Math.round(lap) || 1);
  if (l <= 1) return 1;
  if (l === 2) return 2;
  if (l === 3) return 3;
  return 4;
}
function mgTierNow() { return mgTierOfLap(run ? (run.lap || 1) : 1); }

/* ---------------- 상태 ---------------- */
let save = null;
let run = null;
let busy = false;
let enemyEls = [];

function defaultSave() {
  return {
    v: 12, shards: 20, chars: ['cloudpup'], char: 'cloudpup',
    charLv: { cloudpup: 1 }, charCards: {},
    up: { atk: 0, hp: 0, crit: 0, luck: 0 },
    relics: {},
    eq: { w1: 1, a1: 1, c1: 1 },
    equip: { weapon: 'w1', armor: 'a1', acc: 'c1' },
    sk: { sk_heavy: 1 },
    slots: ['sk_heavy'],
    best: 1, runs: 0, mute: false, adCount: 0, run: null,
    mgPlays: 0, mgWins: 0, ults: 0,
    /* v12: 스테이지 진행 · 전직 · 성장 · 강화석 · 원정 열쇠 */
    stage: 1, bestStage: 1, keys: { compass: 0, seal: 0, heaven: 0 },
    stones: 0, job: null, job2: false, charGrow: { cloudpup: 1 }, charXp: {},
    /* v8: 🗺️ 원정 — 진행 중인 원정(active) · 누적 처치 · 구역별 처치 · 보관 골드 */
    exp: { active: null, kills: 0, regionKills: {}, bestRegion: 1, lastRegion: 1, bankGold: 0,
      keyProgress: { compass: 0, seal: 0, heaven: 0 }, tokens: { equip: 0, skill: 0, speed: 0 }, potions: 0 },
  };
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const s = JSON.parse(raw);
    const d = defaultSave();
    const m = {
      ...d, ...s,
      up: { ...d.up, ...(s.up || {}) },
      relics: s.relics || {},
      eq: { ...d.eq, ...(s.eq || {}) },
      equip: { ...d.equip, ...(s.equip || {}) },
      sk: { ...d.sk, ...(s.sk || {}) },
      charLv: { ...d.charLv, ...(s.charLv || {}) },
      charCards: { ...(s.charCards || {}) },
    };
    if (!Array.isArray(m.chars) || !m.chars.length) m.chars = ['cloudpup'];
    if (!CHARS.some((c) => c.id === m.char)) m.char = 'cloudpup';
    // 캐릭터 레벨·카드 정리 (기존 세이브 호환: 보유 캐릭터는 Lv.1부터)
    m.chars = m.chars.filter((id) => CHARS.some((c) => c.id === id));
    if (!m.chars.includes('cloudpup')) m.chars.unshift('cloudpup');
    for (const id of m.chars) {
      const lv = Math.round(m.charLv[id] || 1);
      m.charLv[id] = clamp(lv, 1, CHAR_MAX_LV);
    }
    for (const id of Object.keys(m.charLv)) {
      if (!m.chars.includes(id)) delete m.charLv[id];
    }
    for (const id of Object.keys(m.charCards)) {
      if (!m.chars.includes(id)) delete m.charCards[id];
      else m.charCards[id] = Math.max(0, Math.round(m.charCards[id]) || 0);
    }
    // 예전(v1) 세이브: 수동 스킬 카드 목록이 남아 있으면 정리
    if (!Array.isArray(m.slots)) m.slots = [...d.slots];
    m.slots = m.slots.filter((id) => SKILLDEFS.some((x) => x.id === id)).slice(0, 4);
    // 보유하지 않은 스킬/장비 정리
    for (const id of Object.keys(m.sk)) if (!SKILLDEFS.some((x) => x.id === id)) delete m.sk[id];
    for (const id of Object.keys(m.eq)) if (!EQUIPS.some((x) => x.id === id)) delete m.eq[id];
    for (const sl of EQ_SLOTS) if (!EQUIPS.some((e) => e.id === m.equip[sl.key] && e.slot === sl.key)) m.equip[sl.key] = null;
    if (s.run) {
      const r = s.run;
      delete r.skills;
      r.buff = { atk: 0, hp: 0, crit: 0, luck: 0, gold: 0, lifesteal: 0, ...(r.buff || {}) };
      r.skillCd = Array.isArray(r.skillCd) ? r.skillCd : [];
      // v6: 소모품 가방 — 예전 세이브에는 없으므로 기본값으로 채운다
      const items = { ...ITEM_DEFAULTS };
      for (const it of ITEMS) items[it.id] = clamp(Math.round((r.items && r.items[it.id]) || 0), 0, ITEM_MAX);
      r.items = items;
      r.furyActive = false;               // 전투 중 상태는 저장되지 않는다
      r.furyQueued = !!r.furyQueued;
      // v9: 바퀴 수(run.lap)는 1부터 시작 — 예전 세이브(lap=0)는 현재 장 수로 맞춰 이어 간다
      if (!(r.lap >= 1)) r.lap = clamp(Math.round(r.chapter) || 1, 1, 9999);
      // v12: 스테이지 — 기존 세이브는 chapter 값을 스테이지로 이어 받는다
      r.stage = clamp(Math.round(r.stage || r.chapter || 1), 1, 9999);
      r.chapter = r.stage;
      r.status = { ...newStatus(), ...(r.status || {}) };
      if (!Array.isArray(r.status.seal)) r.status.seal = [];
      r.tiles = Array.isArray(r.tiles) && r.tiles.length === 16 ? r.tiles : boardTilesFor(r.stage);
      r.tilesStage = r.stage;
      if (typeof r.shield !== 'number') r.shield = 0;
      if (typeof r.reflect !== 'number') r.reflect = 0;
      if (typeof r.purifyImmune !== 'number') r.purifyImmune = 0;
      m.run = r;
    }
    /* v12: 스테이지·전직·성장·강화석·열쇠 — 기존 세이브(v5)에는 stage가 없으므로 best를 이어받는다 */
    const rawStage = s.stage != null ? s.stage : (s.bestStage != null ? s.bestStage : s.best);
    m.stage = clamp(Math.round(rawStage || 1), 1, 9999);
    m.bestStage = clamp(Math.round(Math.max(s.bestStage != null ? s.bestStage : 0, rawStage || 0, 1)), 1, 9999);
    m.best = Math.max(clamp(Math.round(m.best || 1), 1, 9999), m.bestStage);
    m.keys = { ...d.keys, ...(s.keys || {}) };
    for (const k of KEY_IDS) m.keys[k] = m.keys[k] ? 1 : 0;
    m.stones = Math.max(0, Math.round(m.stones || 0));
    m.job = JOB_IDS.includes(m.job) ? m.job : null;
    m.job2 = !!m.job2;
    if (m.job2 && !m.job) m.job2 = false;
    m.charGrow = { ...(s.charGrow || {}) };
    m.charXp = { ...(s.charXp || {}) };
    for (const id of m.chars) {
      m.charGrow[id] = clamp(Math.round(m.charGrow[id] || 1), 1, 100);
      m.charXp[id] = Math.max(0, Number(m.charXp[id]) || 0);
    }
    /* v8: 원정 세이브 — 시작 시각·구역·대원·마지막 정산 시각이 남아 있으면 이어서 정산한다 */
    const dExp = d.exp;
    const sExp = s.exp || {};
    m.exp = { ...dExp, ...sExp, regionKills: { ...((sExp && sExp.regionKills) || {}) }, active: null };
    m.exp.kills = Math.max(0, Math.round(m.exp.kills || 0));
    m.exp.bankGold = Math.max(0, Math.round(m.exp.bankGold || 0));
    m.exp.bestRegion = clamp(Math.round(m.exp.bestRegion || 1), 1, EXP_REGIONS.length);
    m.exp.lastRegion = clamp(Math.round(m.exp.lastRegion || 1), 1, EXP_REGIONS.length);
    m.exp.keyProgress = { ...d.exp.keyProgress, ...(sExp.keyProgress || {}) };
    m.exp.tokens = { ...d.exp.tokens, ...(sExp.tokens || {}) };
    m.exp.potions = Math.max(0, Math.round(m.exp.potions || 0));
    /* 기존 4구역 세이브의 regionKills(1~4)는 같은 번호 지역의 기록으로 그대로 이어받는다 */
    const rk = {};
    for (const r of EXP_REGIONS) rk[r.n] = Math.max(0, Math.round(m.exp.regionKills[r.n] || 0));
    m.exp.regionKills = rk;
    const ea = sExp.active;
    if (ea && EXP_REGIONS.some((r) => r.n === Math.round(ea.region)) && m.chars.includes(ea.char) && ea.startedAt > 0) {
      m.exp.active = {
        region: Math.round(ea.region),
        char: ea.char,
        startedAt: Math.round(ea.startedAt),
        lastSettle: Math.round(ea.lastSettle || ea.startedAt),
        kills: Math.max(0, Math.round(ea.kills || 0)),
        gold: Math.max(0, Number(ea.gold) || 0),
        shards: Math.max(0, Number(ea.shards) || 0),
        stones: Math.max(0, Number(ea.stones) || 0),
        tokens: { ...d.exp.tokens, ...(ea.tokens || {}) },
        tokProgress: Math.max(0, Math.round(ea.tokProgress || 0)),
        tokProgress2: Math.max(0, Math.round(ea.tokProgress2 || 0)),
        potions: Math.max(0, Math.round(ea.potions || 0)),
        hp: ea.hp == null ? null : Math.max(1, Math.round(ea.hp)),
      };
    }
    m.v = 12;
    m.mgPlays = m.mgPlays || 0;
    m.mgWins = m.mgWins || 0;
    m.ults = m.ults || 0;
    return m;
  } catch (e) { return defaultSave(); }
}

function saveGame() {
  if (!save) return;
  save.run = run;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 저장 불가 환경 무시 */ }
}

/* ---------------- 사운드 ---------------- */
const SFX = {
  ctx: null,
  master: null,
  get muted() { return !!(save && save.mute); },
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  },
  tone(freq, dur = 0.08, type = 'square', vol = 0.14, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  },
  noise(dur = 0.09, vol = 0.16, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1400;
    g.gain.value = vol;
    src.buffer = buf; src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0);
  },
  tick() { this.tone(880 + Math.random() * 200, 0.03, 'square', 0.05); },
  dice() { this.noise(0.06, 0.12); this.tone(520, 0.05, 'triangle', 0.08); },
  step() { this.tone(660, 0.05, 'triangle', 0.09); },
  hit(crit) {
    if (crit) { this.noise(0.14, 0.22); this.tone(1046, 0.12, 'sawtooth', 0.13); this.tone(1568, 0.14, 'square', 0.09, 0.05); }
    else { this.noise(0.07, 0.16); this.tone(320, 0.06, 'square', 0.09); }
  },
  hurt() { this.tone(200, 0.14, 'sawtooth', 0.11); },
  coin() { this.tone(988, 0.06, 'square', 0.09); this.tone(1319, 0.09, 'square', 0.08, 0.06); },
  heal() { this.tone(523, 0.09, 'sine', 0.12); this.tone(784, 0.12, 'sine', 0.11, 0.07); this.tone(1046, 0.14, 'sine', 0.1, 0.14); },
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.12, i * 0.09)); },
  lose() { [440, 349, 262].forEach((f, i) => this.tone(f, 0.24, 'sawtooth', 0.1, i * 0.14)); },
  legend() { [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.11, i * 0.07)); },
  boss() { [110, 110, 146, 110].forEach((f, i) => this.tone(f, 0.2, 'sawtooth', 0.13, i * 0.16)); },
  ultimate() {
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.11, i * 0.055));
    this.noise(0.4, 0.2);
    this.tone(78, 0.5, 'sawtooth', 0.16);
  },
  mgStart() { [660, 880, 1100].forEach((f, i) => this.tone(f, 0.08, 'square', 0.08, i * 0.07)); },
  mgWin() { [880, 1175, 1568, 2093].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.11, i * 0.06)); },
  mgLose() { [330, 262].forEach((f, i) => this.tone(f, 0.16, 'square', 0.08, i * 0.1)); },
  mgGood() { this.tone(1046, 0.07, 'square', 0.1); },
  mgBad() { this.tone(180, 0.1, 'sawtooth', 0.1); },
  roulette() { this.tone(1200, 0.03, 'square', 0.05); },
  ui() { this.tone(740, 0.04, 'triangle', 0.07); },
  cast(type) {
    if (type === 'bolt' || type === 'thunder') {
      this.noise(0.2, 0.24); this.tone(1500, 0.1, 'sawtooth', 0.1); this.tone(680, 0.2, 'square', 0.08, 0.05);
    } else if (type === 'meteor' || type === 'fire') {
      this.noise(0.26, 0.26); this.tone(90, 0.3, 'sawtooth', 0.14); this.tone(240, 0.22, 'square', 0.07, 0.1);
    } else if (type === 'ice') {
      [1568, 2093, 2637].forEach((f, i) => this.tone(f, 0.12, 'sine', 0.09, i * 0.05));
    } else if (type === 'heal') {
      this.heal();
    } else if (type === 'holy') {
      [784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.1, i * 0.06));
    } else {
      this.noise(0.12, 0.2); this.tone(900, 0.09, 'square', 0.1);
    }
  },
};

/* ---------------- 스탯 계산 ---------------- */
function relicBonus() {
  const b = { atk: 0, hp: 0, crit: 0, luck: 0, gold: 0 };
  const owned = save.relics || {};
  for (const id of Object.keys(owned)) {
    const r = RELICS.find((x) => x.id === id);
    if (!r) continue;
    const lv = owned[id] || 1;
    const mult = 1 + (lv - 1) * 0.5;
    for (const k of Object.keys(r.eff)) b[k] = (b[k] || 0) + r.eff[k] * mult;
  }
  return b;
}

function equipBonus() {
  const b = { atk: 0, hp: 0, crit: 0, luck: 0, gold: 0, red: 0, pen: 0, critDmg: 0, lifesteal: 0, heal: 0 };
  for (const sl of EQ_SLOTS) {
    const id = save.equip[sl.key];
    const it = EQUIPS.find((e) => e.id === id);
    if (!it) continue;
    const lv = save.eq[id] || 1;
    const m = equipMul(lv);
    for (const k of Object.keys(it.eff)) b[k] = (b[k] || 0) + it.eff[k] * m;
  }
  return b;
}
const equipMul = (lv) => 1 + 0.2 * (Math.max(1, lv) - 1);

function effText(it, lv) {
  const m = equipMul(lv);
  return Object.keys(it.eff).map((k) => {
    const v = it.eff[k] * m;
    const txt = (k === 'crit' || k === 'luck') ? String(Math.round(v * 10) / 10) : Math.round(v * 100) + '%';
    return `${EFF_LABEL[k]} +${txt}`;
  }).join(' · ');
}

/* v12: 전직 보너스 합산 (1차 + 초월) */
function jobBonus() {
  const b = { atk: 0, hp: 0, crit: 0, pen: 0, critDmg: 0, lifesteal: 0, skillDmg: 0, cdCut: 0, extraHit: 0, heal: 0, gold: 0, red: 0 };
  const j = save && save.job ? JOBS[save.job] : null;
  if (!j) return b;
  for (const k of Object.keys(j.bonus)) b[k] = (b[k] || 0) + j.bonus[k];
  if (save.job2) for (const k of Object.keys(j.t2.bonus)) b[k] = (b[k] || 0) + j.t2.bonus[k];
  return b;
}
const jobName = () => {
  const j = save && save.job ? JOBS[save.job] : null;
  if (!j) return '무직';
  return save.job2 ? j.t2.name : j.name;
};
const jobIcon = () => {
  const j = save && save.job ? JOBS[save.job] : null;
  if (!j) return '🧭';
  return save.job2 ? j.t2.ico : j.ico;
};

/* v12: 성장 레벨(경험치) — 1부 30 / 2부 60 / 3부 100 상한 */
function charGrowLevel(id) {
  return clamp(Math.round((save.charGrow && save.charGrow[id]) || 1), 1, 100);
}
function charGrowCap() {
  const best = Math.max(save.bestStage || 1, save.best || 1);
  return partCapOf(best);
}
function charGrowMul(id) {
  return 1 + 0.016 * (charGrowLevel(id) - 1);
}
function charXpNeed(lv) { return 16 + lv * 10; }
function charXpNow(id) { return Math.max(0, Math.round((save.charXp && save.charXp[id]) || 0)); }
function gainCharXp(n, id) {
  if (!save.charXp) save.charXp = {};
  const cid = id || save.char;
  const cap = charGrowCap();
  let lv = charGrowLevel(cid);
  if (lv >= cap) return null;
  let xp = charXpNow(cid) + n;
  let ups = 0;
  while (lv < cap && xp >= charXpNeed(lv)) {
    xp -= charXpNeed(lv);
    lv++;
    ups++;
  }
  if (lv >= cap) xp = 0;
  save.charXp[cid] = xp;
  save.charGrow[cid] = lv;
  if (ups > 0) {
    saveGame();
    SFX.legend();
    toast(`⬆ ${CHARS.find((c) => c.id === cid)?.name || '캐릭터'} <b>Lv.${lv}</b> 달성!<br><small>성장 상한 Lv.${cap} (${PART_NAMES[partOf(Math.max(save.bestStage || 1, 1))]})</small>`, 2200);
  }
  return ups > 0 ? { lv, ups } : null;
}

/* ---------------- 도감(수집) ---------------- */
function codexCount() {
  const eq = EQUIPS.filter((e) => save.eq[e.id]).length;
  const sk = SKILLDEFS.filter((s) => save.sk[s.id]).length;
  const ch = CHARS.filter((c) => save.chars.includes(c.id)).length;
  return { eq, sk, ch, total: eq + sk + ch, max: CODEX_MAX };
}

function codexBonus() {
  const b = { atk: 0, hp: 0, crit: 0, shard: 0, pen: 0 };
  const { total } = codexCount();
  const active = CODEX_TIERS.filter((t) => total >= t.n);
  for (const t of active) {
    if (t.atk) b.atk += t.atk;
    if (t.hp) b.hp += t.hp;
    if (t.crit) b.crit += t.crit;
    if (t.shard) b.shard += t.shard;
    if (t.pen) b.pen += t.pen;
  }
  return { ...b, active: active.length, total };
}

/* 캐릭터 레벨 배율 — 일반 1.00+0.06×(Lv−1), 히든 1.45+0.10×(Lv−1) */
function charLevel(id) {
  return clamp(Math.round((save.charLv && save.charLv[id]) || 1), 1, CHAR_MAX_LV);
}
function charMul(ch) {
  const t = CHAR_TIER[ch.tier] || CHAR_TIER.normal;
  return t.base + t.per * (charLevel(ch.id) - 1);
}
function charCards(id) { return (save.charCards && save.charCards[id]) || 0; }
function charNeed(id) { return CHAR_CARD_NEED[charLevel(id)] || 0; }
function charCanUpgrade(id) {
  const lv = charLevel(id);
  return lv < CHAR_MAX_LV && charCards(id) >= (CHAR_CARD_NEED[lv] || 0);
}

function getStats(charId, useRun = true) {
  const rb = relicBonus();
  const eb = equipBonus();
  const cb = codexBonus();
  const jb = jobBonus();
  const ch = CHARS.find((c) => c.id === (charId || save.char)) || CHARS[0];
  const e = ch.eff || {};
  const cm = charMul(ch);
  const gm = charGrowMul(ch.id);
  let atkMul = (1 + 0.06 * save.up.atk + rb.atk + eb.atk + cb.atk) * cm * gm * (1 + (e.atk || 0)) * (1 + jb.atk);
  let hpMul = (1 + 0.06 * save.up.hp + rb.hp + eb.hp + cb.hp) * cm * gm * (1 + (e.hp || 0)) * (1 + jb.hp);
  let crit = 10 + 2 * save.up.crit + rb.crit + eb.crit + cb.crit + (e.crit || 0) + jb.crit + 0.12 * (charGrowLevel(ch.id) - 1);
  let luck = 2 * save.up.luck + rb.luck + eb.luck + (e.luck || 0);
  let goldMul = 1 + rb.gold + eb.gold + (e.gold || 0) + jb.gold;

  if (run && useRun) {
    atkMul += run.buff.atk;
    hpMul += run.buff.hp;
    crit += run.buff.crit;
    luck += run.buff.luck;
    goldMul += run.buff.gold;
    if (run.furyActive) atkMul += 0.5;   // 🔥 광폭 물약 — 이번 전투 공격력 +50%
  }
  return {
    atk: Math.max(1, Math.round(10 * atkMul)),
    maxHp: Math.max(10, Math.round(100 * hpMul)),
    crit: clamp(crit, 0, 90),
    luck,
    goldMul,
    char: ch,
    charMul: cm,
    growMul: gm,
    pen: clamp((eb.pen || 0) + cb.pen + jb.pen, 0, 0.9),
    critDmg: 2.1 + (eb.critDmg || 0) + jb.critDmg,
    dmgTaken: 1 - clamp((e.red || 0) + eb.red + jb.red, 0, 0.7),
    healOnWin: e.healOnWin || 0,
    healBonus: (jb.heal || 0) + (eb.heal || 0),
    tileBonus: e.tileBonus || 0,
    startGold: e.startGold || 0,
    mgBonus: e.mgBonus || 0,
    skillMul: (1 + (e.skillDmg || 0)) * (1 + (jb.skillDmg || 0)),
    cdCut: jb.cdCut || 0,
    extraHit: jb.extraHit || 0,
    lifesteal: ((run && useRun) ? run.buff.lifesteal : 0) + (eb.lifesteal || 0) + jb.lifesteal,
    shardMul: (1 + cb.shard) * (1 + (e.shardGain || 0)),
    stonesMul: 1,
  };
}
const critChance = (st) => clamp(st.crit + st.luck * 0.4, 0, 75);

/* ---------------- UI: 화면 ---------------- */
function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
}

function toast(msg, ms = 1600) {
  const el = $('#toast');
  el.innerHTML = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), ms);
}

function shake(el, power = 4) {
  if (!el) return;
  el.animate(
    [{ transform: 'translate(0,0)' },
     { transform: `translate(${-power}px,${power * 0.5}px)` },
     { transform: `translate(${power}px,${-power * 0.5}px)` },
     { transform: 'translate(0,0)' }],
    { duration: 240, easing: 'ease-out' }
  );
}

const showOverlay = (id) => $('#' + id).classList.add('show');
const hideOverlay = (id) => $('#' + id).classList.remove('show');

/* =========================================================
   게임 화면
   ========================================================= */
const boardEl = () => $('#board');
let cellEls = [];

/* v12: 스테이지 → 구역/파트 표시 정보 (기존 chapter 인자도 그대로 받아 스테이지로 해석) */
function chapterInfo(st) {
  const stage = clamp(Math.round(st) || 1, 1, 9999);
  const z = zoneOf(stage);
  const idx = stageThemeIdx(stage);
  const th = THEMES[idx - 1];
  const infinite = stage > STAGE_MAX ? `무한 심연 +${stage - STAGE_MAX}` : '';
  return {
    n: `${stage}스테이지`, stage, name: z.name, emoji: z.emoji, theme: th.key, themeIdx: idx,
    part: partOf(stage), zone: z, infinite, bossName: z.boss ? z.boss.n : '',
  };
}
function tierOf(ch) { return Math.min(Math.max(1, Math.round(ch)), 4); }

/* v12: 구역별 보드 특수 칸 — 바람 구역 순풍 칸 · 외곽 마계 저주 칸 */
const SPECIAL_TILES = {
  wind: { t: 'wind', ico: '🌬️', lb: '순풍' },
  curse: { t: 'curse', ico: '🕸️', lb: '저주' },
};
function boardTilesFor(stage) {
  const tiles = TILES.map((t) => ({ ...t }));
  const g = zoneGimmick(stage);
  if (g === 'evasion') { tiles[5] = { ...SPECIAL_TILES.wind }; tiles[11] = { ...SPECIAL_TILES.wind }; }
  if (g === 'curse') { tiles[2] = { ...SPECIAL_TILES.curse }; tiles[8] = { ...SPECIAL_TILES.curse }; }
  return tiles;
}
const tileAt = (i) => (run && run.tiles ? run.tiles[i] : TILES[i]);

function buildBoard() {
  const board = boardEl();
  board.querySelectorAll('.tile').forEach((t) => t.remove());
  cellEls = [];
  if (run && (!run.tiles || run.tilesStage !== run.stage)) {
    run.tiles = boardTilesFor(run.stage);
    run.tilesStage = run.stage;
  }
  const rows = run ? run.tiles : TILES;
  rows.forEach((tile, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `tile t-${tile.t}`;
    el.innerHTML = `<span class="t-num">${i === 0 ? '' : i}</span><span class="t-ico">${tile.ico}</span><span class="t-lb">${tile.lb}</span>`;
    el.style.gridRow = RING[i][0];
    el.style.gridColumn = RING[i][1];
    el.addEventListener('click', () => {
      if (busy) return;
      const tbl = TILE_INFO[tile.t] || TILE_INFO.battle;
      toast(`${tile.ico} ${tbl.title}<br><small>${tbl.text}</small>`, 2200);
    });
    board.appendChild(el);
    cellEls.push(el);
  });
  positionToken(false);
  highlightCell(run ? run.pos : 0);
}

const TILE_INFO = {
  start: { title: '출발 · 보스', text: '한 바퀴를 돌면 보스가 기다려요' },
  wind: { title: '순풍 칸', text: '다음 주사위가 2배! (바람 구역)' },
  curse: { title: '저주 칸', text: '체력을 바쳐 보상을 2배로 (외곽 마계)' },
  battle: { title: '전투', text: '몬스터 무리와 싸워 전리품을 얻어요' },
  treasure: { title: '보물상자', text: '골드와 별 조각, 장비 조각' },
  forge: { title: '대장간', text: '골드로 확률 강화 도전' },
  heal: { title: '회복 캠프', text: '체력을 크게 회복' },
  luck: { title: '행운 룰렛', text: '무엇이 나올까? 돌려 보세요' },
};

function positionToken(animate = true) {
  const token = $('#token');
  const cell = cellEls[run ? run.pos : 0];
  if (!cell || !token) return;
  if (!animate) token.style.transition = 'none';
  token.style.left = cell.offsetLeft + cell.offsetWidth / 2 + 'px';
  token.style.top = cell.offsetTop + cell.offsetHeight / 2 + 'px';
  if (!animate) { void token.offsetWidth; token.style.transition = ''; }
}

function highlightCell(idx) {
  cellEls.forEach((c, i) => c.classList.toggle('here', i === idx));
}

function updateHud() {
  if (!run) return;
  const st = getStats();
  const ch = chapterInfo(run.stage);
  $('#chapterNum').textContent = `S${ch.stage}`;
  $('#chapterName').textContent = `${ch.emoji} ${ch.name}`;
  const zoneEl = $('#zonePill');
  if (zoneEl) zoneEl.textContent = `${PART_NAMES[ch.part].split(' · ')[0]} · ${ch.name}`;   // 파트 표시
  $('#hudShards').textContent = won(save.shards);
  $('#hudGold').textContent = won(run.gold);
  $('#hudAtk').textContent = st.atk;
  $('#hudCrit').textContent = Math.round(critChance(st)) + '%';
  $('#hudLuck').textContent = Math.round(st.luck);
  $('#hudSkills').textContent = save.slots.length;
  const hp = clamp(run.hp, 0, st.maxHp);
  const pct = (hp / st.maxHp) * 100;
  const fill = $('#hpFill');
  fill.style.width = pct + '%';
  fill.classList.toggle('low', pct <= 30);
  $('#hpText').textContent = `${Math.round(hp)} / ${st.maxHp}`;
  const gameEl = $('#game');
  const thIdx = ch.themeIdx;
  for (let i = 1; i <= 4; i++) gameEl.classList.remove('chapter-' + i);
  gameEl.classList.add('chapter-' + thIdx);
  gameEl.dataset.theme = THEMES[thIdx - 1].key;
  renderCharFigs();
  $('#ltChapter').textContent = `${ch.emoji} S${ch.stage} · ${ch.name}`;
  renderStatusPill();
  updateLapTrack();
  updateSkillBar();
  updateArenaTip();
  renderItems();
}

/* v12: 구역 기믹 · 상태이상 배지 */
function renderStatusPill() {
  const el = $('#gimmickPill');
  if (!el) return;
  if (!run) { el.classList.add('hidden'); return; }
  const z = zoneOf(run.stage);
  const g = z.gimmick;
  if (!g || g === 'none') { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.innerHTML = `<span class="gp-ico">${z.emoji}</span><b>${z.name}</b><small>${z.note}</small>`;
}
function renderStatusBadges() {
  const host = $('#statusRow');
  if (!host) return;
  if (!run || !run.status || !STATUS_KEYS.some((k) => run.status[k] > 0 || (k === 'seal' && run.status.seal))) {
    host.classList.add('hidden'); host.innerHTML = ''; return;
  }
  host.classList.remove('hidden');
  host.innerHTML = STATUS_KEYS.filter((k) => k === 'seal' ? (run.status.seal || []).length : run.status[k] > 0)
    .map((k) => `<span class="st-badge ${k}">${STATUS_INFO[k].ico} ${STATUS_INFO[k].name}${k === 'seal' ? '' : ' ' + Math.max(0, Math.round(run.status[k] * 10) / 10)}</span>`).join('');
}

function updateLapTrack() {
  if (!run) return;
  const lapEl = $('#ltLap');
  if (!lapEl) return;
  lapEl.textContent = `S${run.stage || 1} · ${Math.max(1, run.lap || 1)}바퀴`;
  $('#ltFill').style.width = Math.round((run.pos / 16) * 100) + '%';
  $('#ltWins').textContent = `⚔️ ${run.kills || 0}승`;
  $('#ltBoss').textContent = run.bossPending ? '보스가 기다려요!' : `보스까지 ${16 - run.pos}칸`;
}

/* --------- 스킬 바 --------- */
function skillCd(def, lv) {
  const cut = save && save.job ? (jobBonus().cdCut || 0) : 0;
  return clamp(def.cd - Math.floor((lv - 1) / 3) - cut, 1, 9);
}
const isSealed = (i) => !!(run && run.status && run.status.seal && run.status.seal.includes(i));

function updateSkillBar() {
  const bar = $('#skillBar');
  if (!bar) return;
  if (!save.slots.length) {
    bar.innerHTML = '<span class="rs-empty">로비에서 스킬을 뽑아 장착하세요</span>';
    return;
  }
  bar.innerHTML = save.slots.map((id, i) => {
    const def = SKILLDEFS.find((x) => x.id === id);
    if (!def) return '';
    const lv = save.sk[id] || 1;
    const cd = run && run.skillCd ? (run.skillCd[i] || 0) : 0;
    const max = skillCd(def, lv);
    const sealed = isSealed(i);
    const ready = cd <= 0 && !sealed;
    return `<div class="sk-slot ${RARITY[def.r].cls}${ready ? ' ready' : ''}${sealed ? ' sealed' : ''}" title="${def.name}${sealed ? ' · 봉인' : ''}">
      <span class="sk-ico">${sealed ? '🔒' : def.ico}</span>
      <i class="sk-mask" style="height:${ready ? 0 : Math.round((cd / max) * 100)}%"></i>
      ${ready ? '' : (sealed ? '<span class="sk-num">🔒</span>' : `<span class="sk-num">${cd}</span>`)}
    </div>`;
  }).join('');
}

function updateArenaTip() {
  if (!run || !$('#arenaTip')) return;
  const ch = chapterInfo(run.stage);
  $('#arenaTip').innerHTML = run.bossPending
    ? '보스가 기다린다…'
    : run.pos === 0
      ? `${ch.emoji} 한 바퀴 돌면<br>보스가 나타나요!`
      : '🎲 다음 주사위를<br>굴려 보세요!';
}

function setMainBtn(label, disabled) {
  const b = $('#mainBtn');
  b.textContent = label;
  b.disabled = !!disabled;
  b.classList.toggle('disabled', !!disabled);
}

function setBusy(v, label) {
  busy = v;
  setMainBtn(v ? (label || '...') : '🎲 주사위 굴리기', v);
}

/* =========================================================
   무대 · 전투 연출
   ========================================================= */
/* 스킬 미리보기는 장비실의 작은 무대(#pvArena)에서 같은 이펙트 함수를 재사용한다.
   pvStage가 잡혀 있으면 모든 이펙트의 목적지가 그 무대로 바뀐다. */
let pvStage = null;
let pvEnemies = [];
const fxLayer = () => (pvStage ? $('#pvFx') : (expStageOn ? $('#expFx') : $('#fxLayer')));
const fxHost = () => (pvStage || (expStageOn ? $('#expStage') : $('#arena')));
const fxChar = () => (pvStage ? $('#pvChar') : (expStageOn ? $('#expCharWrap') : $('#arenaCharWrap')));
const fxTargets = () => (pvStage ? pvEnemies : (expStageOn ? expEnemyEls : enemyEls));

function arenaIdle() {
  $('#enemyWrap').classList.add('hidden');
  $('#arenaCharWrap').classList.add('hidden');
  $('#arenaIdle').classList.remove('hidden');
  enemyEls = [];
}

function arenaBattle(list) {
  $('#arenaIdle').classList.add('hidden');
  $('#enemyWrap').classList.remove('hidden');
  $('#arenaCharWrap').classList.remove('hidden');
  const boss = list.some((e) => e.boss);
  const label = list.length === 1 ? (boss ? '보스' : '몬스터') : (boss ? `보스 + 졸개 ${list.length - 1}` : `몬스터 무리 · ${list.length}마리`);
  $('#waveLabel').textContent = label;
  renderEnemies(list);
}

function renderEnemies(list) {
  const row = $('#enemyRow');
  row.innerHTML = '';
  enemyEls = [];
  row.classList.toggle('many', list.length >= 4);
  row.classList.toggle('pair', list.length === 2);
  list.forEach((e, i) => {
    const d = document.createElement('div');
    d.className = 'enemy' + (e.boss ? ' boss' : '');
    d.innerHTML = `<span class="e-spr">${e.svg ? svgIcon(e.svg) : (e.emoji || '')}</span>
      <span class="e-hp"><i></i></span>
      ${list.length <= 3 ? `<span class="e-name">${e.name}</span>` : ''}`;
    row.appendChild(d);
    enemyEls.push(d);
    e.i = i;
    updateEnemyHpEl(e);
  });
}

function updateEnemyHpEl(e) {
  const el = enemyEls[e.i];
  if (!el) return;
  const bar = el.querySelector('.e-hp i');
  if (bar) bar.style.width = clamp((e.hp / e.maxHp) * 100, 0, 100) + '%';
}

function elPosPct(el) {
  const a = fxHost().getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return {
    x: clamp(((r.left + r.width / 2 - a.left) / a.width) * 100, 4, 96),
    y: clamp(((r.top + r.height / 2 - a.top) / a.height) * 100, 4, 96),
  };
}

function popFx(text, cls, x = 50, y = 32) {
  const layer = fxLayer();
  const span = document.createElement('span');
  span.className = 'dmg ' + (cls || '');
  span.textContent = text;
  span.style.left = x + '%';
  span.style.top = y + '%';
  layer.appendChild(span);
  setTimeout(() => span.remove(), 850);
}

function critAt(x, y) {
  const layer = fxLayer();
  const ring = document.createElement('span');
  ring.className = 'crit-ring';
  ring.style.left = x + '%';
  ring.style.top = y + '%';
  layer.appendChild(ring);
  setTimeout(() => ring.remove(), 520);
  for (let i = 0; i < 8; i++) {
    const s = document.createElement('span');
    s.className = 'spark';
    const ang = (Math.PI * 2 * i) / 8;
    s.style.left = x + '%'; s.style.top = y + '%';
    s.style.setProperty('--dx', Math.cos(ang) * 60 + 'px');
    s.style.setProperty('--dy', Math.sin(ang) * 60 + 'px');
    s.style.background = i % 2 ? '#ffd23d' : '#ff9a3d';
    layer.appendChild(s);
    setTimeout(() => s.remove(), 600);
  }
}

function floatDice(face) {
  const layer = fxLayer();
  layer.querySelectorAll('.dice-big').forEach((d) => d.remove());
  const d = document.createElement('div');
  d.className = 'dice-big';
  d.textContent = DICE_FACES[face];
  layer.appendChild(d);
  return d;
}

/* --------- 스킬 이펙트 --------- */
function fxEl(cls, html) {
  const d = document.createElement('div');
  d.className = cls;
  if (html) d.innerHTML = html;
  fxLayer().appendChild(d);
  return d;
}

function screenFlash(color) {
  const f = fxEl('flash');
  f.style.background = color;
  setTimeout(() => f.remove(), 420);
}

function lightningFx(big) {
  const arena = fxHost();
  const ar = arena.getBoundingClientRect();
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.classList.add('fx-bolt');
  const charEl = fxChar();
  const cr = charEl.getBoundingClientRect();
  const sx = ((cr.left + cr.width / 2 - ar.left) / ar.width) * 100;
  const sy = ((cr.top + cr.height * 0.35 - ar.top) / ar.height) * 100;
  let any = false;
  fxTargets().forEach((el) => {
    if (!el || el.classList.contains('down')) return;
    any = true;
    const p = elPosPct(el);
    for (const w of [big ? 5.4 : 4.0, 1.5]) {
      const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      const pts = [`${sx.toFixed(1)},${sy.toFixed(1)}`];
      for (let i = 1; i < 5; i++) {
        const t = i / 5;
        pts.push(`${(sx + (p.x - sx) * t + rand(-5, 5)).toFixed(1)},${(sy + (p.y - sy) * t + rand(-4, 4)).toFixed(1)}`);
      }
      pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
      pl.setAttribute('points', pts.join(' '));
      pl.setAttribute('class', w > 2 ? 'bolt-glow' : 'bolt-core');
      pl.style.strokeWidth = w;
      svg.appendChild(pl);
    }
  });
  if (!any) return;
  fxLayer().appendChild(svg);
  setTimeout(() => svg.remove(), 720);
}

function meteorFx() {
  for (let i = 0; i < 3; i++) {
    const m = fxEl('meteor', '☄️');
    m.style.left = (26 + i * 18) + '%';
    m.style.animationDelay = (i * 0.08) + 's';
    setTimeout(() => m.remove(), 950);
  }
  setTimeout(() => {
    for (let i = 0; i < 3; i++) {
      const b = fxEl('boom');
      b.style.left = (32 + i * 16) + '%';
      b.style.top = (44 + rand(-8, 8)) + '%';
      b.style.animationDelay = (i * 0.05) + 's';
      setTimeout(() => b.remove(), 900);
    }
    shake(fxHost(), 8);
    screenFlash('rgba(255,170,60,.32)');
  }, 360);
}

function slashFx(times) {
  for (let i = 0; i < times + 1; i++) {
    const s = fxEl('slash');
    s.style.animationDelay = (i * 0.14) + 's';
    setTimeout(() => s.remove(), 950);
  }
}

function fireFx() {
  const b = fxEl('boom fire');
  b.style.left = '50%'; b.style.top = '46%';
  setTimeout(() => b.remove(), 900);
  for (let i = 0; i < 10; i++) {
    const e = fxEl('ember');
    e.style.left = (50 + rand(-16, 16)) + '%';
    e.style.top = (46 + rand(-6, 6)) + '%';
    e.style.setProperty('--dx', rand(-44, 44) + 'px');
    e.style.setProperty('--dy', rand(-56, -16) + 'px');
    setTimeout(() => e.remove(), 900);
  }
  shake(fxHost(), 5);
}

function waveFx() {
  for (let i = 0; i < 3; i++) {
    const r = fxEl('wave-ring');
    r.style.left = '50%'; r.style.top = '46%';
    r.style.animationDelay = (i * 0.1) + 's';
    setTimeout(() => r.remove(), 950);
  }
}

function iceFx() {
  const r = fxEl('ice-ring');
  r.style.left = '50%'; r.style.top = '44%';
  setTimeout(() => r.remove(), 900);
  for (let i = 0; i < 8; i++) {
    const s = fxEl('snow', '❄');
    const ang = (Math.PI * 2 * i) / 8;
    s.style.left = '50%'; s.style.top = '44%';
    s.style.setProperty('--dx', Math.cos(ang) * 100 + 'px');
    s.style.setProperty('--dy', Math.sin(ang) * 100 + 'px');
    setTimeout(() => s.remove(), 950);
  }
  enemyEls.forEach((el) => {
    if (!el || el.classList.contains('down')) return;
    el.classList.add('frozen');
    setTimeout(() => el.classList.remove('frozen'), 1200);
  });
}

function healFx() {
  const r = fxEl('heal-ring');
  r.style.left = '50%'; r.style.top = '72%';
  setTimeout(() => r.remove(), 900);
  for (let i = 0; i < 6; i++) {
    const p = fxEl('plus', '+');
    p.style.left = (50 + rand(-18, 18)) + '%';
    p.style.top = (70 + rand(-6, 6)) + '%';
    p.style.animationDelay = (i * 0.07) + 's';
    setTimeout(() => p.remove(), 950);
  }
}

function holyFx() {
  const rays = fxEl('holy-rays');
  setTimeout(() => rays.remove(), 950);
  screenFlash('rgba(255,245,200,.4)');
  for (let i = 0; i < 10; i++) {
    const s = fxEl('spark gold');
    s.style.left = '50%'; s.style.top = '44%';
    const ang = (Math.PI * 2 * i) / 10;
    s.style.setProperty('--dx', Math.cos(ang) * 110 + 'px');
    s.style.setProperty('--dy', Math.sin(ang) * 110 + 'px');
    setTimeout(() => s.remove(), 900);
  }
}

function heavyFx() {
  const target = fxTargets().find((el) => el && !el.classList.contains('down'));
  const p = target ? elPosPct(target) : { x: 50, y: 40 };
  const star = fxEl('impact', '✦');
  star.style.left = p.x + '%'; star.style.top = p.y + '%';
  setTimeout(() => star.remove(), 700);
  shake(fxHost(), 7);
}

function skillPopup(def, lv) {
  const p = fxEl('sk-pop');
  p.style.setProperty('--c', def.color);
  p.innerHTML = `<span class="sp-ico">${def.ico}</span><span class="sp-name">${def.name}</span><span class="sp-lv">Lv.${lv}</span>`;
  setTimeout(() => p.remove(), 1200);
}

async function castFx(def) {
  switch (def.type) {
    case 'bolt': lightningFx(false); screenFlash('rgba(255,245,180,.3)'); shake(fxHost(), 4); break;
    case 'thunder': lightningFx(true); screenFlash('rgba(215,225,255,.55)'); shake(fxHost(), 10); break;
    case 'meteor': meteorFx(); break;
    case 'whirl': slashFx(1); break;
    case 'blade': slashFx(2); break;
    case 'fire': fireFx(); break;
    case 'wave': waveFx(); break;
    case 'ice': iceFx(); break;
    case 'heal': healFx(); break;
    case 'holy': holyFx(); break;
    case 'heavy': heavyFx(); break;
    default: break;
  }
  SFX.cast(def.type);
  await sleep(def.type === 'meteor' ? 640 : def.type === 'holy' ? 520 : 400);
}

async function allClearBanner() {
  const b = fxEl('allclear');
  b.innerHTML = '<span class="ac-main">전멸!</span><span class="ac-sub">ALL CLEAR</span>';
  SFX.win();
  await sleep(780);
  b.remove();
}

/* =========================================================
   플레이 흐름
   ========================================================= */
/* 새 상태이상 묶음 — 정화의 물약/정화 스킬로 해제 */
function newStatus() {
  return { chill: 0, burn: 0, curse: 0, seal: [] };
}

function newRun() {
  const st = getStats();
  const stage = clamp(Math.round(save.stage || 1), 1, 9999);
  run = {
    chapter: stage, stage, lap: 1, pos: 0, hp: st.maxHp,
    gold: 40 + (st.startGold || 0) + Math.max(0, Math.round(expData().bankGold || 0)),
    buff: { atk: 0, hp: 0, crit: 0, luck: 0, gold: 0, lifesteal: 0 },
    skillCd: save.slots.map(() => 0),
    rolls: 0, kills: 0, bossPending: false, started: Date.now(),
    items: { ...ITEM_DEFAULTS }, furyActive: false, furyQueued: false,
    status: newStatus(), shield: 0, reflect: 0, windDouble: false, purifyImmune: 0,
  };
  /* 원정에서 모아 둔 정화의 물약은 새 탐험 시작 시 가방으로 */
  const stash = Math.floor(expData().potions || 0);
  if (stash > 0) {
    const add = Math.min(stash, ITEM_MAX);
    run.items.purify = add;
    expData().potions = stash - add;
    setTimeout(() => toast(`💊 원정에서 모은 정화의 물약 ×${add} 지급!`, 2200), 450);
  }
  if (expData().bankGold > 0) {
    const banked = Math.round(expData().bankGold);
    expData().bankGold = 0;
    setTimeout(() => toast(`🗺️ 원정 보관 골드 <b>+${won(banked)} 🪙</b> 지급!`, 2000), 300);
  }
  save.runs = (save.runs || 0) + 1;
  arenaIdle();
  buildBoard();
  updateHud();
  saveGame();
}

function resumeRun() {
  run = save.run;
  if (!run) { newRun(); return; }
  run.bossPending = !!run.bossPending;
  run.stage = clamp(Math.round(run.stage || run.chapter || 1), 1, 9999);
  run.chapter = run.stage;
  run.status = { ...newStatus(), ...(run.status || {}) };
  if (!Array.isArray(run.status.seal)) run.status.seal = [];
  run.skillCd = save.slots.map(() => 0);
  arenaIdle();
  buildBoard();
  updateHud();
  setBusy(false);
}

async function onRoll() {
  if (busy || !run) return;
  SFX.init();
  if (run.rolls === 0) toast('🎲 주사위를 굴려 16칸 보드를 한 바퀴!', 2000);
  setBusy(true, '🎲 주사위 굴리는 중');
  SFX.dice();

  let v = ri(1, 6);
  const doubled = !!run.windDouble;
  if (doubled) { v *= 2; run.windDouble = false; }
  const d = floatDice(1);
  for (let i = 0; i < 9; i++) {
    d.textContent = DICE_FACES[ri(1, 6)];
    SFX.tick();
    await sleep(52);
  }
  d.textContent = DICE_FACES[Math.min(6, v)] + (doubled ? '×2' : '');
  d.classList.add('stop');
  SFX.tone(880, 0.1, 'square', 0.1);
  if (doubled) { toast(`🌬️ 순풍! 주사위 ${v / 2} → <b>${v}칸</b> 이동`, 1500); SFX.legend(); }
  await sleep(300);
  d.remove();

  await advanceBoard(v);
}

/* ⏳ 제2신역 — 턴(주사위)마다 보드 속성이 변칙적으로 바뀐다 */
function applyBoardVariance() {
  if (zoneGimmick(run.stage) !== 'variance') return;
  const pool = [
    { t: 'wind', ico: '🌬️', lb: '순풍' },
    { t: 'curse', ico: '🕸️', lb: '저주' },
    { t: 'heal', ico: '❤️', lb: '회복' },
    { t: 'treasure', ico: '🎁', lb: '보물' },
    { t: 'battle', ico: '⚔️', lb: '전투' },
    { t: 'luck', ico: '🍀', lb: '행운' },
  ];
  const idx = ri(1, 15);
  const nt = pick(pool);
  run.tiles[idx] = { ...nt };
  const el = cellEls[idx];
  if (el) {
    el.className = `tile t-${nt.t}`;
    el.innerHTML = `<span class="t-num">${idx}</span><span class="t-ico">${nt.ico}</span><span class="t-lb">${nt.lb}</span>`;
    el.animate([{ filter: 'brightness(2.2)' }, { filter: 'brightness(1)' }], { duration: 520 });
  }
  toast(`⏳ 보드 속성 변칙! ${idx}번 칸이 ${nt.ico} ${nt.lb}(으)로 변했습니다`, 1500);
}

/* 주사위·지정권 공통 — v칸 이동 → 칸 이벤트 → 한 바퀴면 보스 */
async function advanceBoard(v) {
  if (!run) return;
  run.rolls++;
  applyBoardVariance();
  let lapDone = false;
  $('#arenaIdle').classList.add('hidden');
  for (let i = 0; i < v; i++) {
    run.pos = (run.pos + 1) % 16;
    if (run.pos === 0) lapDone = true;
    positionToken(true);
    highlightCell(run.pos);
    updateLapTrack();
    const token = $('#token');
    token.classList.remove('hop');
    void token.offsetWidth;
    token.classList.add('hop');
    SFX.step();
    await sleep(205);
  }
  saveGame();
  await sleep(140);

  await resolveTile();
  if (lapDone && run) {
    await showLapBanner();
    await bossPhase();
  }
  if (run) {
    arenaIdle();
    updateHud();
    setBusy(false);
    saveGame();
  }
}

async function showLapBanner() {
  const b = $('#lapBadge');
  b.textContent = '한 바퀴!';
  b.classList.remove('hidden');
  b.style.animation = 'none';
  void b.offsetWidth;
  b.style.animation = '';
  SFX.coin();
  await sleep(950);
  b.classList.add('hidden');
}

async function resolveTile() {
  const tile = tileAt(run.pos);
  switch (tile.t) {
    case 'start': {
      const g = gainGold(25);
      popFx(`+${g} 🪙`, 'gain', 50, 46);
      toast('🏁 출발 칸 보너스!');
      SFX.coin();
      await sleep(500);
      break;
    }
    case 'battle': await battleRegular(); break;
    case 'treasure': await openTreasure(); break;
    case 'forge': await openForge(); break;
    case 'heal': await campHeal(); break;
    case 'luck': await luckRoulette(); break;
    case 'wind': await tailwindTile(); break;
    case 'curse': await curseTile(); break;
  }
}

/* 🌬️ 순풍 칸 — 다음 주사위 2배 */
async function tailwindTile() {
  run.windDouble = true;
  const g = gainGold(12);
  run.gold += g;
  popFx('🌬️ ×2', 'gain', 50, 40);
  toast(`🌬️ 순풍이 불어요! 다음 주사위 <b>2배</b> · +${g} 🪙`, 2000);
  SFX.legend();
  updateHud(); saveGame();
  await sleep(650);
}

/* 🕸️ 저주 칸 — 체력을 바쳐 보상을 2배로 */
async function curseTile() {
  const st = getStats();
  const cost = Math.max(1, Math.round(st.maxHp * 0.12));
  const pick = await askChoice({
    ico: '🕸️', title: '저주 칸',
    sub: `체력 ${cost}을 바치면 보상을 2배로 받습니다`,
    options: [
      { label: `🩸 받아들인다 (체력 -${cost})`, value: true, cls: 'danger' },
      { label: '🙅 지나간다', value: false },
    ],
  });
  if (!pick) { toast('🕸️ 저주를 피했습니다', 1400); return; }
  run.hp = Math.max(1, run.hp - cost);
  run.status.curse = Math.max(run.status.curse, 1);
  const gold = gainGold(ri(30, 46)) * 2;
  run.gold += gold;
  const shards = gainShards(ri(4, 7)) * 2;
  const msg = giveLoot(false);
  popFx(`+${gold} 🪙`, 'gain', 50, 38);
  popFx('저주!', 'hurt', 50, 60);
  toast(`🕸️ 저주 보상 ×2! <b>+${won(gold)} 🪙 · +${shards} ⭐</b><br><small>${msg} · 한기·화상·저주는 정화의 물약으로 해제</small>`, 2600);
  SFX.coin();
  updateHud(); saveGame();
  await sleep(700);
}

function gainGold(base) {
  const st = getStats();
  return Math.round(base * st.goldMul);
}
function gainShards(n) {
  // 도감 수집 보너스(별 조각 획득 +%)를 실제 획득량에 반영
  const { shardMul } = getStats();
  const got = Math.max(n, Math.round(n * (shardMul || 1)));
  save.shards += got;
  return got;
}

/* --------- 몬스터 웨이브 (v12: 스테이지 · 구역 기믹) --------- */
function applyZoneGimmick(e, g, isBoss, stage) {
  const z = zoneOf(stage);
  const prog = z.to && z.to > z.from ? clamp((stage - z.from) / (z.to - z.from), 0, 1) : 0;
  if (g === 'armor') { e.def = isBoss ? 0.42 : 0.26 + 0.12 * prog; }
  else if (g === 'evasion') { e.evade = isBoss ? 0.22 : 0.12 + 0.06 * prog; }
  else if (g === 'lifesteal') { e.ls = isBoss ? 0.45 : 0.26; }
  else if (g === 'dark') { e.atk = Math.round(e.atk * 1.25); }
  else if (g === 'barrier') {
    e.shieldMax = Math.round(e.maxHp * (isBoss ? 0.24 : 0.10));
    e.shield = isBoss ? e.shieldMax : Math.round(e.shieldMax * 0.6);
    e.barrierEvery = isBoss ? 3 : 0;
  } else if (g === 'final') {
    e.def = (e.def || 0) + 0.16;
    e.evade = (e.evade || 0) + 0.08;
    e.shieldMax = Math.round(e.maxHp * 0.16);
    e.shield = e.shieldMax;
    e.barrierEvery = isBoss ? 3 : 0;
  }
  return e;
}

function makeWave(isBoss) {
  const stage = run.stage;
  const tier = stageThemeIdx(stage);
  const g = zoneGimmick(stage);
  const s = stage - 1;
  const hpScale = Math.pow(1.048, s);
  const atkScale = Math.pow(1.030, s);
  const list = [];

  if (isBoss) {
    const z = zoneOf(stage);
    const zoneBoss = stageIsZoneBoss(stage);
    const b = zoneBoss && z.boss ? z.boss : BOSSES[tier];
    const bh = Math.round(120 * hpScale * (zoneBoss ? 1.45 : 1) * rand(0.98, 1.04));
    list.push(applyZoneGimmick({ name: b.n, svg: b.v, hp: bh, maxHp: bh, atk: 4.4 * atkScale * (zoneBoss ? 1.15 : 1),
      boss: true, frozen: 0, stun: 0, dead: false }, g, true, stage));
    const adds = ri(2, 3);
    for (let i = 0; i < adds; i++) {
      const m = pick(MONSTERS[tier]);
      const hp = Math.max(8, Math.round(20 * hpScale));
      list.push(applyZoneGimmick({ name: m.n, svg: m.v, hp, maxHp: hp, atk: 1.95 * atkScale * rand(0.9, 1.1),
        boss: false, frozen: 0, stun: 0, dead: false }, g, false, stage));
    }
    return list;
  }

  const roll = Math.random();
  const count = roll < 0.6 ? ri(3, 5) : roll < 0.85 ? 2 : 1;
  const total = 42 * hpScale * rand(0.92, 1.1);
  const per = total / count;
  const atkEach = 4 * atkScale * (count === 1 ? 1 : count === 2 ? 0.62 : 0.42);
  for (let i = 0; i < count; i++) {
    const m = pick(MONSTERS[tier]);
    const hp = Math.max(6, Math.round(per * rand(0.88, 1.14)));
    list.push(applyZoneGimmick({ name: m.n, svg: m.v, hp, maxHp: hp, atk: atkEach * rand(0.9, 1.1),
      boss: false, frozen: 0, stun: 0, dead: false }, g, false, stage));
  }
  return list;
}

const aliveOf = (list) => list.filter((e) => !e.dead);

async function battleRegular() {
  const wave = makeWave(false);
  toast(wave.length > 1 ? `⚔️ 몬스터 ${wave.length}마리 출현!` : `⚔️ ${wave[0].name} 출현!`, 1200);
  const win = await runBattle(wave);
  if (!win) return;
  const st = getStats();
  run.kills++;
  gainCharXp(ri(2, 3) + Math.round(run.stage * 2));
  const gold = gainGold(ri(10, 16) + run.stage * 3);
  run.gold += gold;
  const shards = gainShards(ri(2, 4));
  popFx(`+${gold} 🪙`, 'gain', 36, 52);
  popFx(`+${shards} ⭐`, 'gain', 64, 58);
  updateHud();
  await sleep(360);
  if (Math.random() < 0.55) {
    const msg = giveLoot(false);
    toast(msg, 1900);
    SFX.coin();
    await sleep(500);
  }
  if (st.healOnWin > 0) {
    const heal = Math.round(st.maxHp * st.healOnWin);
    run.hp = Math.min(st.maxHp, run.hp + heal);
    popFx(`+${heal}`, 'heal', 50, 76);
    updateHud();
  }
}

async function bossPhase() {
  if (!run) return;
  const wave = makeWave(true);
  toast(`👑 보스 등장! ${wave[0].name}`, 1800);
  SFX.boss();
  const b = $('#lapBadge');
  b.textContent = '보스 등장!';
  b.classList.remove('hidden');
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  await sleep(1000);
  b.classList.add('hidden');

  const win = await runBattle(wave);
  if (!win) return;

  const gold = gainGold(ri(50, 70) + run.stage * 10);
  run.gold += gold;
  const shards = gainShards(ri(14, 20));
  run.kills++;
  gainCharXp(Math.round((20 + run.stage * 18) * rand(0.92, 1.08)));
  updateHud();
  SFX.win();
  const skillMsg = giveSkillPiece();

  const cleared = run.stage;
  const jobMsg = await jobUnlockCheck(cleared);
  const adv = advanceStage(cleared);
  const wasZoneBoss = adv.wasZoneBoss;
  const blocked = adv.blocked;
  const keyReq = adv.keyReq;

  const next = chapterInfo(run.stage);
  const k = blocked ? BRANCH_KEYS[keyReq] : null;
  await showResult({
    ico: blocked ? '🔒' : (wasZoneBoss ? '🏆' : '🎉'),
    title: blocked ? `${cleared}스테이지 돌파 · ${k.name} 필요` : `${cleared}스테이지 돌파!`,
    sub: blocked
      ? `${next.emoji} ${next.name} · 분기 열쇠 없이는 진입할 수 없어요`
      : `${next.emoji} ${next.name} · ${PART_NAMES[next.part]}로 진출합니다`,
    lines: blocked
      ? [`🗝️ ${k.ico} <b>${k.name}</b> 필요`, k.desc, '🧭 원정 지역에서 파밍할 수 있어요', jobMsg].filter(Boolean)
      : [`+${won(gold)} 🪙`, `+${shards} ⭐`, skillMsg || '체력 완전 회복 ❤️', jobMsg].filter(Boolean),
    btn: blocked ? '열쇠 구하러 가기' : (wasZoneBoss ? '다음 구역으로' : '다음 스테이지로'),
  });
  if (blocked) {
    /* 열쇠 구하러 원정 화면으로 — 어떤 지역이 열쇠를 주는지 안내 */
    expPickRegion = keyRegionFor(keyReq);
    openExpedition('game');
  }
}

/* 다음 분기 열쇠를 주는 원정 지역 */
function keyRegionFor(keyId) {
  const r = EXP_REGIONS.find((x) => x.keyItem === keyId);
  return r ? r.n : 1;
}

/* 전직 해금 안내 — 26/50 스테이지 돌파 시 */
async function jobUnlockCheck(cleared) {
  if (cleared === 26 && !save.job) {
    save.seenJobHint = true;
    return '🧭 장비실 · 직업 탭에서 1차 전직을 선택하세요';
  }
  if (cleared === 50 && save.job && !save.job2) {
    save.seenJobHint = true;
    return '🌌 장비실 · 직업 탭에서 2차 초월 전직이 해금됐어요';
  }
  return '';
}

/* 스테이지 돌파 처리 — 분기 열쇠가 없으면 다음 구역으로 넘어가지 못한다 */
function advanceStage(cleared) {
  const nextStage = cleared + 1;
  const keyReq = stageKeyReq(nextStage);
  const blocked = !!(keyReq && !hasKey(keyReq));
  const wasZoneBoss = stageIsZoneBoss(cleared);
  if (!blocked) {
    run.stage = nextStage;
    run.chapter = nextStage;
    run.lap = Math.max(1, run.lap || 1) + 1;   // 한 바퀴 완주 → 다음 바퀴 (미니게임 난이도 단계 상승)
    run.pos = 0;
    run.tiles = boardTilesFor(nextStage);
    run.tilesStage = nextStage;
    save.stage = nextStage;
    save.bestStage = Math.max(save.bestStage || 1, nextStage);
    save.best = Math.max(save.best || 1, nextStage);
    run.bossPending = false;
  } else {
    /* 분기 열쇠가 없으면 다음 구역으로 넘어가지 못한다 — 현재 스테이지에서 다시 도전 */
    run.pos = 0;
    run.tiles = boardTilesFor(run.stage);
    run.tilesStage = run.stage;
  }
  run.hp = getStats().maxHp;
  run.status = newStatus();
  run.shield = 0;
  buildBoard();
  updateHud();
  saveGame();
  return { blocked, keyReq, wasZoneBoss, nextStage, stage: run.stage };
}

function tickCds() {
  if (!run || !run.skillCd) return;
  run.skillCd = save.slots.map((_, i) => Math.max(0, (run.skillCd[i] || 0) - 1));
}

function readySkillIdx() {
  if (!run || !run.skillCd) return -1;
  for (let i = 0; i < save.slots.length; i++) {
    if (isSealed(i)) continue;
    if ((run.skillCd[i] || 0) <= 0) return i;
  }
  return -1;
}

async function runBattle(enemies) {
  setMainBtn('⚔️ 자동 전투 중', true);
  // 🔥 광폭 물약을 보드에서 미리 썼다면 이번 전투부터 적용
  if (run.furyQueued) { run.furyQueued = false; run.furyActive = true; renderItems(); }
  arenaBattle(enemies);
  run.skillCd = save.slots.map(() => 0);
  run.shield = 0;
  run.reflect = 0;
  battleActive = true;
  battleEnemies = enemies;
  /* 구역 기믹 — 전투 시작 시 스킬 봉인 */
  const g = zoneGimmick(run.stage);
  run.status.seal = [];
  if ((g === 'seal' || g === 'disrupt' || g === 'final') && save.slots.length) {
    const idx = ri(0, save.slots.length - 1);
    run.status.seal = [idx];
    toast(`🔒 ${STATUS_INFO.seal.name}! ${SKILLDEFS.find((s) => s.id === save.slots[idx])?.name || '스킬 1칸'} 사용 불가`, 2000);
  }
  updateSkillBar();
  renderStatusBadges();
  await sleep(420);

  /* 이번 전투에 미니게임을 끼워 넣을 라운드. 보스전은 항상 한 번 등장. */
  const isBoss = enemies.some((e) => e.boss);
  const wantMg = isBoss || Math.random() < 0.85;
  const mgRound = wantMg ? (isBoss ? 0 : ri(0, 1)) : -1;
  let round = 0;
  let guard = 0;

  while (aliveOf(enemies).length && guard++ < 140) {
    if (run.hp <= 0) {
      // 🪶 부활의 깃털 — HP 0 순간 자동 소모되어 체력 50%로 되살아나 전투를 이어간다
      if (!(await tryFeatherRevive())) break;
    }
    if (round === mgRound) {
      const mgWin = await playMinigame();
      if (mgWin && battleActive && run.hp > 0) await ultimateStrike(enemies);
      if (!aliveOf(enemies).length) break;
      if (run.hp <= 0) break;
    }
    round++;
    /* 🔥 화상 — 매 턴 지속 피해 (정화의 물약·정화 스킬로 해제) */
    if (run.status.burn > 0) {
      const bd = Math.max(1, Math.round(getStats().maxHp * 0.03 * run.status.burn));
      run.hp = Math.max(0, run.hp - bd);
      popFx(`-${bd} 🔥`, 'hurt', 50, 70);
      run.status.burn = Math.max(0, run.status.burn - 0.5);
      renderStatusBadges();
      if (run.hp <= 0) { if (!(await tryFeatherRevive())) break; }
    }
    tickCds();
    updateSkillBar();
    const idx = readySkillIdx();
    if (idx >= 0) await castSkillSlot(idx, enemies);
    else await normalAttack(enemies);

    if (!aliveOf(enemies).length) break;
    await sleep(140);
    await enemiesTurn(enemies);
    /* 보호막 재생 (제1신역 · 태초의 신전) */
    if (round % 3 === 0) {
      for (const e of aliveOf(enemies)) {
        if (e.barrierEvery && e.shield < e.shieldMax) {
          e.shield = e.shieldMax;
          const el = enemyEls[e.i];
          if (el) { const p = elPosPct(el); popFx('🛡 보호막', 'freeze', p.x, p.y); }
        }
      }
    }
    updateHud();
  }

  battleActive = false;
  battleEnemies = null;
  mgForceClose();
  run.status.seal = [];
  if (run.furyActive) { run.furyActive = false; renderItems(); }   // 광폭은 1전투만

  if (run.hp <= 0) {
    arenaIdle();
    SFX.lose();
    await onDefeat();
    return false;
  }
  arenaIdle();
  SFX.win();
  await sleep(240);
  return true;
}

/* 전투 중 치명타 확률 — 빙결 구역은 치명타 유리(+10%) */
function battleCrit(st) {
  return clamp(critChance(st) + (zoneGimmick(run.stage) === 'chill' ? 10 : 0), 0, 90);
}

/* 적의 방어력·회피·보호막을 통과한 실제 피해 */
function damageEnemy(e, raw, { crit = false, pen = 0, fixed = false, forceHit = false } = {}) {
  if (!e || e.dead) return 0;
  if (!forceHit && e.evade && Math.random() < e.evade) return -1;   // 회피(MISS)
  let dmg = raw;
  if (!fixed) {
    const def = Math.max(0, (e.def || 0) - pen);
    dmg *= (1 - def);
  }
  dmg = Math.max(1, Math.round(dmg));
  if (e.shield > 0) {
    const ab = Math.min(e.shield, dmg);
    e.shield -= ab;
    dmg -= ab;
    if (dmg <= 0) { updateEnemyHpEl(e); return 0; }
  }
  e.hp = Math.max(0, e.hp - dmg);
  return dmg;
}

async function normalAttack(enemies) {
  const st = getStats();
  const target = enemies.find((e) => !e.dead);
  if (!target) return;
  const crit = Math.random() * 100 < battleCrit(st);
  const dmg = damageEnemy(target, st.atk * rand(0.9, 1.12) * (crit ? st.critDmg : 1), { crit, pen: st.pen });

  const charWrap = $('#arenaCharWrap');
  charWrap.classList.remove('attack'); void charWrap.offsetWidth; charWrap.classList.add('attack');
  if (dmg < 0) {
    const el = enemyEls[target.i];
    if (el) { const p = elPosPct(el); popFx('MISS', 'freeze', p.x, p.y); }
  } else {
    applyDamageVisual(target, dmg, crit);
    SFX.hit(crit);
    if (target.hp <= 0) downEnemy(target);
  }
  if (st.lifesteal > 0 && dmg > 0) {
    const heal = Math.max(1, Math.round(dmg * st.lifesteal));
    run.hp = Math.min(st.maxHp, run.hp + heal);
    popFx(`+${heal}`, 'heal', 50, 78);
  }
  updateHud();
  await sleep(280);
}

function applyDamageVisual(e, dmg, crit) {
  const el = enemyEls[e.i];
  if (!el) return;
  el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
  const p = elPosPct(el);
  popFx((crit ? '치명타 ' : '') + dmg, crit ? 'crit' : '', p.x, p.y);
  if (crit) critAt(p.x, p.y);
  updateEnemyHpEl(e);
}

function downEnemy(e) {
  e.dead = true;
  const el = enemyEls[e.i];
  if (el) el.classList.add('down');
}

async function castSkillSlot(slotIdx, enemies) {
  const id = save.slots[slotIdx];
  const def = SKILLDEFS.find((s) => s.id === id);
  if (!def) { await normalAttack(enemies); return; }
  const lv = save.sk[id] || 1;
  const st = getStats();
  /* ❄ 한기 — 스킬 쿨타임 +1턴 */
  run.skillCd[slotIdx] = skillCd(def, lv) + (run.status.chill > 0 ? 1 : 0);
  updateSkillBar();

  skillPopup(def, lv);
  await castFx(def);

  const targets = def.all ? aliveOf(enemies) : aliveOf(enemies).slice(0, 1);
  const hits = (def.hits || 1) + (st.extraHit || 0);
  const dmgMul = def.dmg * (1 + 0.12 * (lv - 1)) * (st.skillMul || 1);
  let total = 0;

  for (let h = 0; h < hits; h++) {
    for (const e of targets) {
      if (e.dead) continue;
      const crit = Math.random() * 100 < battleCrit(st) + (def.crit || 0) * 100;
      const raw = st.atk * dmgMul * rand(0.95, 1.05) * (crit ? st.critDmg + (def.critDmg || 0) : 1);
      const dmg = damageEnemy(e, raw, { crit, pen: st.pen + (def.pen ? 0.9 : 0), fixed: !!def.fixed });
      if (dmg < 0) {
        const el = enemyEls[e.i];
        if (el) { const p = elPosPct(el); popFx('MISS', 'freeze', p.x, p.y); }
      } else {
        total += dmg;
        if (dmg > 0) applyDamageVisual(e, dmg, crit);
        if (e.hp <= 0) downEnemy(e);
      }
    }
    if (h < hits - 1) { SFX.hit(false); await sleep(170); }
  }

  if (def.freeze) targets.forEach((e) => { if (!e.dead) e.frozen = 1; });
  if (def.stun) targets.forEach((e) => { if (!e.dead) e.stun = 1; });
  if (def.cleanse) { clearStatus('정화'); }
  if (def.heal) {
    const heal = Math.round(st.maxHp * def.heal * (1 + (st.healBonus || 0)));
    run.hp = Math.min(st.maxHp, run.hp + heal);
    popFx(`+${heal}`, 'heal', 50, 74);
  }
  if (def.shield) {
    const sh = Math.round(st.maxHp * def.shield);
    run.shield = Math.max(run.shield || 0, sh);
    popFx(`🛡 ${sh}`, 'heal', 42, 62);
  }
  if (def.reflect) {
    run.reflect = Math.max(run.reflect || 0, def.reflect);
    popFx('↩ 반사', 'gain', 60, 62);
  }
  if (def.lifesteal && total > 0) {
    const heal = Math.max(1, Math.round(total * def.lifesteal));
    run.hp = Math.min(st.maxHp, run.hp + heal);
    popFx(`+${heal}`, 'heal', 50, 80);
  }
  updateHud();
  renderStatusBadges();
  await sleep(180);
  if (!aliveOf(enemies).length) await allClearBanner();
}

/* 상태이상 해제 + 1회 면역 (정화의 물약 · 정화 스킬) */
function clearStatus(src) {
  if (!run) return;
  const had = STATUS_KEYS.some((k) => (k === 'seal' ? (run.status.seal || []).length : run.status[k] > 0));
  run.status.chill = 0;
  run.status.burn = 0;
  run.status.curse = 0;
  run.status.seal = [];
  run.purifyImmune = 1;
  updateSkillBar();
  renderStatusBadges();
  if (had) toast(`💊 ${src} — 상태이상 해제 · 다음 1회 면역`, 1800);
  return had;
}

async function enemiesTurn(enemies) {
  const st = getStats();
  const g = zoneGimmick(run.stage);
  for (const e of enemies) {
    if (e.dead) continue;
    if (e.frozen > 0) {
      e.frozen--;
      const el = enemyEls[e.i];
      if (el) { const p = elPosPct(el); popFx('❄', 'freeze', p.x, p.y); }
      continue;
    }
    if (e.stun > 0) {
      e.stun--;
      const el = enemyEls[e.i];
      if (el) { const p = elPosPct(el); popFx('💫', 'freeze', p.x, p.y); }
      continue;
    }
    const curseMul = run.status.curse > 0 ? 1.15 : 1;
    let dmg = Math.max(1, Math.round(e.atk * rand(0.85, 1.15) * st.dmgTaken * curseMul));
    /* 보호막이 피해를 대신 받는다 */
    if (run.shield > 0) {
      const ab = Math.min(run.shield, dmg);
      run.shield -= ab;
      dmg -= ab;
      if (ab > 0) popFx(`🛡 -${ab}`, 'freeze', 44, 62);
    }
    if (dmg > 0) run.hp = Math.max(0, run.hp - dmg);
    const charWrap = $('#arenaCharWrap');
    charWrap.classList.remove('hurt'); void charWrap.offsetWidth; charWrap.classList.add('hurt');
    if (dmg > 0) popFx('-' + dmg, 'hurt', 50 + rand(-6, 6), 76);
    SFX.hurt();
    shake($('#arena'));
    /* 되치기(반사) */
    if (run.reflect > 0) {
      const back = Math.max(1, Math.round(dmg * run.reflect));
      const rd = damageEnemy(e, back, { forceHit: true, fixed: true });
      if (rd > 0) {
        applyDamageVisual(e, rd, false);
        if (e.hp <= 0) downEnemy(e);
      }
    }
    /* 흡혈하는 적 (귀족 영지) */
    if (e.ls > 0 && dmg > 0 && !e.dead) {
      const heal = Math.max(1, Math.round(dmg * e.ls));
      e.hp = Math.min(e.maxHp, e.hp + heal);
      updateEnemyHpEl(e);
      const el = enemyEls[e.i];
      if (el) { const p = elPosPct(el); popFx(`+${heal}`, 'heal', p.x, p.y); }
    }
    /* 구역 디버프 부여 — 1회 면역이 있으면 막힌다 */
    if (run.purifyImmune > 0) {
      run.purifyImmune = 0;
    } else if (g === 'chill' && Math.random() < 0.4) {
      run.status.chill = Math.min(3, run.status.chill + 1);
      popFx('❄ 한기', 'freeze', 50, 58);
    } else if (g === 'burn' && Math.random() < 0.5) {
      run.status.burn = Math.min(3, (run.status.burn || 0) + 1);
      popFx('🔥 화상', 'hurt', 56, 58);
    } else if ((g === 'disrupt' || g === 'seal') && Math.random() < 0.25 && save.slots.length) {
      const free = save.slots.map((_, i) => i).filter((i) => !isSealed(i));
      if (free.length > 1) {
        run.status.seal = [...(run.status.seal || []), pick(free)];
        popFx('🔒 봉인', 'freeze', 44, 58);
      }
    }
    renderStatusBadges();
    updateHud();
    if (run.hp <= 0) return;
    await sleep(150);
  }
  await sleep(200);
}

async function onDefeat() {
  const lost = Math.round(run.gold * 0.1);
  run.gold -= lost;
  const st = getStats();
  run.hp = Math.round(st.maxHp * 0.5);
  updateHud();
  saveGame();
  await showResult({
    ico: '😵',
    title: '기절했어요!',
    sub: '캠프로 옮겨져 체력을 절반 회복했어요',
    lines: [`-${won(lost)} 🪙`, '별 조각은 그대로!', '계속 도전!'],
    btn: '다시 일어나기',
  });
}

/* =========================================================
   v6: 소모성 아이템 4종 — 가방 · 상점 · 사용
   ========================================================= */
function itemCount(id) { return (run && run.items && run.items[id]) || 0; }
const itemDef = (id) => ITEMS.find((x) => x.id === id);

function buildItemStrip() {
  const host = $('#itemStrip');
  if (!host) return;
  host.innerHTML = ITEMS.map((it) => `
    <button class="it-slot" type="button" data-item="${it.id}" title="${it.name} · ${it.desc}" aria-label="${it.name}">
      <span class="it-ico">${it.ico}</span>
      <b class="it-cnt">0</b>
    </button>`).join('')
    + '<button class="it-shop" id="shopBtn" type="button" aria-label="탐험 상점">🛒<i>상점</i></button>';
  host.querySelectorAll('.it-slot').forEach((b) => {
    b.addEventListener('click', () => { SFX.init(); useItem(b.dataset.item); });
  });
  const sb = $('#shopBtn');
  if (sb) {
    sb.addEventListener('click', () => {
      SFX.init(); SFX.ui();
      if (!run) { toast('🗺️ 탐험을 시작하면 상점을 열 수 있어요', 1600); return; }
      openShop();
    });
  }
}

function renderItems() {
  const host = $('#itemStrip');
  if (!host) return;
  for (const it of ITEMS) {
    const el = host.querySelector(`.it-slot[data-item="${it.id}"]`);
    if (!el) continue;
    const n = itemCount(it.id);
    const c = el.querySelector('.it-cnt');
    if (c) c.textContent = n;
    el.classList.toggle('none', n <= 0);
    el.classList.toggle('on', it.id === 'fury' && !!(run && (run.furyActive || run.furyQueued)));
  }
  renderBuffBadge();
}

function renderBuffBadge() {
  const b = $('#buffBadge');
  if (!b) return;
  const act = !!(run && run.furyActive);
  const pend = !!(run && run.furyQueued);
  if (!act && !pend) { b.classList.add('hidden'); return; }
  b.classList.remove('hidden');
  b.classList.toggle('pending', !act);
  b.innerHTML = act ? '🔥 +50%' : '🔥 대기';
  b.title = act ? '광폭 물약 · 이번 전투 공격력 +50%' : '광폭 물약 · 다음 전투에서 공격력 +50%';
}

/* 획득 — 보물·행운·상점 공통. 토스트에 쓰는 문구를 돌려준다 */
function grantItem(id, n = 1) {
  if (!run) return '';
  const def = itemDef(id) || pick(ITEMS);
  const cur = itemCount(def.id);
  if (cur >= ITEM_MAX) {
    run.gold += 20;
    updateHud();
    return `🎒 ${def.name} 가득(최대 ${ITEM_MAX}) → +20 🪙`;
  }
  run.items[def.id] = Math.min(ITEM_MAX, cur + n);
  saveGame();
  renderItems();
  return `🎁 ${def.ico} <b>${def.name}</b> ×${run.items[def.id]}`;
}

/* --------- 탐험 상점 (골드 구매) --------- */
function renderShop() {
  const list = $('#shopList');
  if (!list) return;
  const g = $('#shopGold');
  if (g) g.textContent = run ? won(run.gold) : '0';
  list.innerHTML = ITEMS.map((it) => {
    const n = itemCount(it.id);
    const full = n >= ITEM_MAX;
    const poor = !run || run.gold < it.price;
    return `<div class="shop-row" data-row="${it.id}">
      <span class="sh-ico" style="--c:${it.color}">${it.ico}</span>
      <span class="sh-main"><b>${it.name}</b><small>${it.desc}</small></span>
      <span class="sh-cnt">${n}/${ITEM_MAX}</span>
      <button class="sh-buy" type="button" data-buy="${it.id}"${full || poor ? ' disabled' : ''}>🪙 ${it.price}</button>
    </div>`;
  }).join('');
  list.querySelectorAll('[data-buy]').forEach((btn) => {
    btn.addEventListener('click', () => buyItem(btn.dataset.buy));
  });
}

function openShop() {
  if (!run) { toast('🗺️ 탐험을 시작하면 상점을 열 수 있어요', 1600); return; }
  renderShop();
  showOverlay('shopOverlay');
}

function buyItem(id) {
  const def = itemDef(id);
  if (!def || !run) return;
  if (itemCount(id) >= ITEM_MAX) { SFX.lose(); toast(`🎒 ${def.name}는 최대 ${ITEM_MAX}개까지예요`, 1500); return; }
  if (run.gold < def.price) { SFX.lose(); toast(`🪙 골드가 ${won(def.price - run.gold)} 부족해요`, 1500); return; }
  run.gold -= def.price;
  run.items[id] = itemCount(id) + 1;
  SFX.coin();
  updateHud();
  renderShop();
  saveGame();
  toast(`🛒 ${def.ico} <b>${def.name}</b> 구매! (${run.items[id]}/${ITEM_MAX})`, 1400);
}

/* --------- 주사위 지정권 — 1~6 선택 --------- */
function renderPick() {
  const grid = $('#pickGrid');
  if (!grid) return;
  grid.innerHTML = [1, 2, 3, 4, 5, 6].map((n) => `
    <button class="pick-n" type="button" data-num="${n}">
      <span class="pn-face">${DICE_FACES[n]}</span><b>${n}</b>
    </button>`).join('');
  grid.querySelectorAll('[data-num]').forEach((btn) => {
    btn.addEventListener('click', () => {
      hideOverlay('pickOverlay');
      SFX.ui();
      useDicePick(Number(btn.dataset.num));
    });
  });
}

async function useDicePick(n) {
  if (!run || !n) return;
  if (battleActive) { SFX.lose(); toast('⚔️ 전투 중에는 주사위 지정권을 쓸 수 없어요', 1600); return; }
  if (busy) { toast('지금은 이동 중이에요', 1400); return; }
  if (itemCount('dice_pick') <= 0) { SFX.lose(); toast('🎯 주사위 지정권이 없어요', 1500); return; }
  const def = itemDef('dice_pick');
  run.items.dice_pick--;
  renderItems();
  saveGame();
  SFX.init();
  SFX.dice();
  setBusy(true, `🎯 ${n}칸 이동 중`);
  const d = floatDice(n);
  d.textContent = DICE_FACES[n];
  d.classList.add('stop');
  toast(`🎯 ${def.name} · ${n}칸 이동!`, 1300);
  await sleep(420);
  d.remove();
  await advanceBoard(n);
}

/* --------- 사용 --------- */
function useItem(id) {
  const def = itemDef(id);
  if (!def) return;
  if (!run) { toast('🗺️ 탐험을 시작하면 쓸 수 있어요', 1500); return; }
  const n = itemCount(id);
  if (n <= 0) {
    SFX.lose();
    toast(`🛒 <b>${def.name}</b>이(가) 없어요 · 상점에서 구매!`, 1700);
    openShop();
    return;
  }
  const st = getStats();

  if (id === 'potion') {
    if (run.hp >= st.maxHp) { SFX.lose(); toast('❤️ 체력이 이미 가득해요', 1500); return; }
    const before = run.hp;
    run.hp = Math.min(st.maxHp, run.hp + Math.round(st.maxHp * 0.4));
    const heal = Math.round(run.hp - before);
    run.items.potion--;
    SFX.heal();
    popFx(`+${heal}`, 'heal', 50, 42);
    updateHud();
    saveGame();
    toast(`❤️ 생명의 물약 · 체력 ${heal} 회복`, 1500);
    return;
  }

  if (id === 'fury') {
    if (run.furyActive) { SFX.lose(); toast('🔥 광폭 효과가 이미 켜져 있어요', 1500); return; }
    run.items.fury--;
    if (battleActive) {
      run.furyActive = true;
      run.furyQueued = false;
      toast('🔥 광폭! 이번 전투 공격력 +50%', 1600);
    } else {
      run.furyQueued = true;
      toast('🔥 광폭 물약 · 다음 전투에서 공격력 +50%', 1700);
    }
    SFX.legend();
    popFx('🔥', 'gain', 50, 40);
    updateHud();
    saveGame();
    return;
  }

  if (id === 'dice_pick') {
    if (battleActive) { SFX.lose(); toast('⚔️ 전투 중에는 주사위 지정권을 쓸 수 없어요', 1600); return; }
    if (busy) { toast('지금은 이동 중이에요', 1400); return; }
    renderPick();
    showOverlay('pickOverlay');
    SFX.ui();
    return;
  }

  if (id === 'feather') {
    SFX.ui();
    toast(`🪶 부활의 깃털 ×${n} · HP 0이 되면 자동으로 쓰여 체력 50%로 부활해요`, 2200);
  }

  if (id === 'purify') {
    run.items.purify--;
    clearStatus('정화의 물약');
    SFX.heal();
    popFx('💊', 'heal', 50, 40);
    updateHud();
    renderStatusBadges();
    saveGame();
    toast('💊 정화의 물약 — 한기·화상·저주·봉인 해제<br><small>다음 1회 디버프 면역</small>', 2000);
    return;
  }
}

/* ⚡ 원정 가속 (짧은 원정) — 별 조각으로 10분 + 6처치를 즉시 적립 (열쇠 파밍용) */
function expAccelerate() {
  const a = expData().active;
  if (!a) { toast('🚩 먼저 원정을 떠나 주세요', 1600); return false; }
  if (save.shards < EXP_KEY_ACCEL_COST) { toast(`⭐ 별 조각이 ${EXP_KEY_ACCEL_COST - save.shards}개 부족해요`, 1600); SFX.lose(); return false; }
  save.shards -= EXP_KEY_ACCEL_COST;
  const region = expRegion(a.region);
  const rates = expRates(region, expStats(a.char));
  a.gold += Math.round(10 * rates.gold);
  a.shards += 10 * rates.shards;
  a.stones = (a.stones || 0) + 10 * (rates.stones || 0);
  for (let i = 0; i < 6; i++) expOnKill();
  a.lastSettle = Date.now();
  saveGame();
  expSyncHud();
  expSyncTop();
  renderExpEntry();
  SFX.coin();
  toast(`⚡ 원정 가속! 10분 + 6처치 적립 · ${region.emoji} ${region.name}`, 2000);
  return true;
}

/* 부활의 깃털 — HP 0 순간에 자동 소모 */
async function tryFeatherRevive() {
  if (!run || run.hp > 0) return false;
  if (itemCount('feather') <= 0) return false;
  run.items.feather--;
  const st = getStats();
  run.hp = Math.max(1, Math.round(st.maxHp * 0.5));
  SFX.legend();
  popFx('🪶 부활!', 'heal', 50, 34);
  updateHud();
  saveGame();
  toast('🪶 부활의 깃털! 체력 50%로 되살아났어요', 1900);
  await sleep(560);
  return true;
}

/* --------- 전리품 --------- */
function rollRarity(bonus = 0) {
  const table = [
    { r: 'legend', w: RARITY.legend.w + bonus * 1.2 },
    { r: 'hero',   w: RARITY.hero.w + bonus * 3 },
    { r: 'rare',   w: RARITY.rare.w + bonus * 4 },
    { r: 'common', w: RARITY.common.w },
  ];
  const total = table.reduce((s, t) => s + t.w, 0);
  let x = Math.random() * total;
  for (const t of table) { x -= t.w; if (x <= 0) return t.r; }
  return 'common';
}

function giveLoot(good) {
  const r = rollRarity(good ? 1 : 0);
  const it = pick(EQUIPS.filter((x) => x.r === r));
  const cur = save.eq[it.id] || 0;
  let msg;
  if (cur === 0) {
    save.eq[it.id] = 1;
    msg = `🎁 전리품! <b>${it.name}</b> 획득 (NEW)`;
  } else if (cur < EQ_MAX) {
    save.eq[it.id] = cur + 1;
    msg = `🎁 전리품! <b>${it.name}</b> 조각 · Lv.${cur + 1}`;
  } else {
    save.shards += 8;
    msg = '🎁 만렙 장비 조각 → ⭐8';
  }
  saveGame();
  renderLobby();
  return msg;
}

function giveSkillPiece() {
  const r = rollRarity(1);
  const pool = skillPool();
  const cand = pool.filter((s) => s.r === r);
  const def = pick(cand.length ? cand : pool);
  const cur = save.sk[def.id] || 0;
  let msg;
  if (cur === 0) {
    save.sk[def.id] = 1;
    if (save.slots.length < 4) save.slots.push(def.id);
    msg = `📜 ${def.name} 습득!`;
  } else if (cur < SK_MAX) {
    save.sk[def.id] = cur + 1;
    msg = `📜 ${def.name} Lv.${cur + 1}`;
  } else {
    save.shards += 10;
    msg = '📜 만렙 스킬 조각 → ⭐10';
  }
  saveGame();
  renderLobby();
  return msg;
}

/* --------- 보물 --------- */
async function openTreasure() {
  const st = getStats();
  const tb = 1 + (st.tileBonus || 0);
  const gold = gainGold(Math.round((ri(20, 34) + run.stage * 4) * tb));
  run.gold += gold;
  const shards = gainShards(Math.round(ri(3, 6) * tb));
  updateHud();
  SFX.coin();
  popFx(`+${gold} 🪙`, 'gain', 40, 44);
  popFx(`+${shards} ⭐`, 'gain', 62, 52);
  toast(`🎁 보물상자! 골드 ${won(gold)} · 별 조각 ${shards}${st.tileBonus ? ' · 🍪 간식 +25%' : ''}`, 1500);
  await sleep(650);
  const msg = giveLoot(false);
  toast(msg, 1800);
  SFX.coin();
  await sleep(600);
  // v6: 보물상자에서 소모품이 함께 나올 수 있다
  if (Math.random() < ITEM_DROP_CHANCE) {
    toast(grantItem(pick(ITEMS).id), 1900);
    SFX.coin();
    await sleep(600);
  }
  /* v12: 보드에서도 다음 분기 열쇠를 얻을 수 있다 (8%) — 원정이 막혀도 진행 가능 */
  const needKeys = KEY_IDS.filter((k) => !hasKey(k) && BRANCH_KEYS[k].stage <= (run.stage + 6));
  if (needKeys.length && Math.random() < 0.08) {
    grantKey(needKeys[0]);
    await sleep(600);
  }
}

/* --------- 회복 --------- */
async function campHeal() {
  const st = getStats();
  const gap = st.maxHp - run.hp;
  const heal = Math.min(gap, Math.round(st.maxHp * 0.35 * (1 + (st.tileBonus || 0))));
  run.hp += heal;
  updateHud();
  SFX.heal();
  popFx(`+${heal}`, 'heal', 50, 40);
  toast(`❤️ 회복 캠프! 체력 ${heal} 회복${st.tileBonus ? ' · 🍪 간식 +25%' : ''}`, 1400);
  await sleep(700);
}

/* --------- 행운 룰렛 --------- */
const ROULETTE = [
  { ico: '🪙', w: 26, type: 'gold' },
  { ico: '⭐', w: 22, type: 'shard' },
  { ico: '❤️', w: 16, type: 'heal' },
  { ico: '🎒', w: 16, type: 'loot' },
  { ico: '🧪', w: 12, type: 'item' },
  { ico: '🎉', w: 8, type: 'jackpot' },
  { ico: '❔', w: 3, type: 'nothing' },
];
function rollRoulette() {
  const total = ROULETTE.reduce((s, r) => s + r.w, 0);
  let x = Math.random() * total;
  for (const r of ROULETTE) { x -= r.w; if (x <= 0) return r; }
  return ROULETTE[0];
}

async function luckRoulette() {
  $('#arenaIdle').classList.add('hidden');
  const layer = fxLayer();
  const box = document.createElement('div');
  box.className = 'roulette';
  box.innerHTML = '<span class="rl-wheel">🍀</span><span class="rl-label">행운 룰렛!</span>';
  layer.appendChild(box);
  const wheel = box.querySelector('.rl-wheel');
  for (let i = 0; i < 14; i++) {
    wheel.textContent = pick(ROULETTE).ico;
    SFX.roulette();
    await sleep(70 + i * 8);
  }
  const res = rollRoulette();
  wheel.textContent = res.ico;
  box.classList.add('stop');
  SFX.coin();

  await sleep(320);
  const st = getStats();
  if (res.type === 'gold') {
    const g = gainGold(ri(35, 55));
    run.gold += g; updateHud();
    popFx(`+${g} 🪙`, 'gain', 50, 40);
    toast(`🍀 축하! 골드 ${won(g)} 획득`);
  } else if (res.type === 'shard') {
    const s = gainShards(ri(5, 8)); updateHud();
    popFx(`+${s} ⭐`, 'gain', 50, 40);
    toast(`⭐ 별 조각 ${s}개 획득!`);
  } else if (res.type === 'heal') {
    const heal = Math.round(st.maxHp * 0.3);
    run.hp = Math.min(st.maxHp, run.hp + heal); updateHud();
    popFx(`+${heal}`, 'heal', 50, 40);
    toast(`❤️ 체력 ${heal} 회복!`);
  } else if (res.type === 'loot') {
    toast('🎒 전리품 발견!', 1200);
    await sleep(300);
    toast(giveLoot(true), 1900);
  } else if (res.type === 'item') {
    // v6: 행운 칸에서 소모품 획득
    toast(grantItem(pick(ITEMS).id), 1900);
    SFX.coin();
  } else if (res.type === 'jackpot') {
    const g = gainGold(ri(100, 140));
    run.gold += g; const s = gainShards(8); updateHud();
    popFx(`+${g} 🪙`, 'gain', 42, 36);
    popFx(`+${s} ⭐`, 'gain', 60, 48);
    SFX.legend();
    toast('🎉 잭팟! 골드와 별 조각 대량 획득!');
  } else {
    toast('❔ 꽝… 다음 기회에!');
  }
  await sleep(650);
  box.remove();
  arenaIdle();
}

/* --------- 대장간 --------- */
function openForge() {
  return new Promise((resolve) => {
    const list = $('#forgeList');
    const st = getStats();
    list.innerHTML = '';
    FORGE_OPTIONS.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'forge-item';
      const canAfford = run.gold >= opt.cost;
      btn.disabled = !canAfford;
      btn.innerHTML = `
        <span class="f-ico">${opt.ico}</span>
        <span class="f-main">
          <span class="f-name">${opt.name} · 성공 ${Math.round(opt.chance * 100)}%</span>
          <span class="f-desc">${opt.desc}</span>
        </span>
        <span class="f-cost">🪙 ${won(opt.cost)}</span>`;
      btn.addEventListener('click', async () => {
        if (run.gold < opt.cost) return;
        run.gold -= opt.cost;
        const success = Math.random() < opt.chance;
        if (success) {
          for (const k of Object.keys(opt.eff)) run.buff[k] += opt.eff[k];
          const st2 = getStats();
          const oldRatio = run.hp / st.maxHp;
          run.hp = Math.round(st2.maxHp * oldRatio);
          SFX.heal();
          toast('⚒️ 강화 성공! 공격력·체력이 크게 올랐어요', 1800);
        } else {
          SFX.lose();
          toast('💨 강화 실패… 골드만 사라졌어요', 1600);
        }
        updateHud();
        saveGame();
        hideOverlay('forgeOverlay');
        resolve();
      });
      list.appendChild(btn);
    });

    const close = document.createElement('button');
    close.className = 'text-btn';
    close.id = 'forgeClose';
    close.textContent = '그냥 지나가기';
    close.addEventListener('click', () => { hideOverlay('forgeOverlay'); resolve(); });
    const old = $('#forgeClose');
    old.replaceWith(close);

    showOverlay('forgeOverlay');
  });
}

/* --------- 결과 오버레이 --------- */
function showResult({ ico, title, sub, lines, btn }) {
  return new Promise((resolve) => {
    $('#resultTitle').textContent = title;
    $('#resultSub').textContent = sub || '';
    $('#resultBody').innerHTML = `
      <div class="result-ico">${ico || '✨'}</div>
      <div class="result-lines">${(lines || []).map((l) => `<span class="result-line">${l}</span>`).join('')}</div>`;
    const b = $('#resultBtn');
    b.textContent = btn || '계속';
    const done = () => {
      hideOverlay('resultOverlay');
      b.removeEventListener('click', done);
      resolve();
    };
    b.addEventListener('click', done);
    showOverlay('resultOverlay');
  });
}

/* v12: 두 갈래 선택 모달 (저주 칸 · 분해 확인 등) */
function askChoice({ ico, title, sub, options }) {
  return new Promise((resolve) => {
    const ov = $('#choiceOverlay');
    if (!ov) { resolve(options && options[0] ? options[0].value : null); return; }
    $('#choiceIco').textContent = ico || '❓';
    $('#choiceTitle').textContent = title || '선택';
    $('#choiceSub').textContent = sub || '';
    const host = $('#choiceBtns');
    host.innerHTML = '';
    const done = (val) => {
      hideOverlay('choiceOverlay');
      resolve(val);
    };
    options.forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'main-btn small ' + (o.cls || '');
      b.textContent = o.label;
      b.addEventListener('click', () => done(o.value));
      host.appendChild(b);
    });
    showOverlay('choiceOverlay');
  });
}

/* =========================================================
   장비 · 스킬 관리
   ========================================================= */
function eqCost(it, lv) { return Math.round((EQ_COST[it.r] || 10) * Math.pow(1.3, lv - 1)); }
function skCost(def, lv) { return Math.round((SK_COST[def.r] || 10) * Math.pow(1.3, lv - 1)); }

/* v12: 장비 강화는 강화석(🪨) — +1 ~ +15. 분해로 강화석을 모은다 */
const EQ_STONE_COST = { common: 4, rare: 7, hero: 11, legend: 16, myth: 24, trans: 32 };
function eqStoneCost(it, lv) {
  return Math.max(1, Math.round((EQ_STONE_COST[it.r] || 6) * Math.pow(1.15, Math.max(0, lv - 1))));
}
function eqDecomposeValue(it, lv) {
  return Math.max(1, Math.round((EQ_STONE_COST[it.r] || 6) * 1.6 * (1 + 0.35 * (lv - 1))));
}

function equipItem(id) {
  const it = EQUIPS.find((e) => e.id === id);
  if (!it || !save.eq[id]) return;
  if (labEqMode === 'decompose') { decomposeEquip(id); return; }
  const before = getStats().maxHp;
  save.equip[it.slot] = id;
  saveGame();
  // 최대 체력이 줄어들면 현재 체력도 맞춰 준다
  const st = getStats();
  if (run && run.hp > st.maxHp) run.hp = st.maxHp;
  renderGear(); renderLobby();
  if (run) updateHud();
  SFX.ui();
  toast(`${it.ico} <b>${it.name}</b> 장착!<br><small>${effText(it, save.eq[id] || 1)}</small>`, 2000);
  if (run && st.maxHp > before) { /* 체력 증가는 그대로 반영 */ }
}

function upgradeEquip(slotKey) {
  const id = save.equip[slotKey];
  const it = EQUIPS.find((e) => e.id === id);
  if (!it) return;
  const lv = save.eq[id] || 1;
  if (lv >= EQ_MAX) { toast(`이미 최대 강화(+${EQ_MAX})예요`); return; }
  const cost = eqStoneCost(it, lv);
  if ((save.stones || 0) < cost) { toast(`🪨 강화석이 ${cost - (save.stones || 0)}개 부족해요 · 분해/원정으로 모아요`, 2000); SFX.lose(); return; }
  save.stones -= cost;
  save.eq[id] = lv + 1;
  saveGame();
  SFX.heal();
  renderLab(); renderLobby();
  if (run) updateHud();
  toast(`⬆ <b>${it.name}</b> +${lv + 1}<br><small>${effText(it, lv + 1)}</small>`, 2200);
}

/* 장비 분해 — 장착하지 않은 장비를 강화석으로 */
async function decomposeEquip(id) {
  const it = EQUIPS.find((e) => e.id === id);
  if (!it || !save.eq[id]) return;
  if (save.equip[it.slot] === id) { toast('장착 중인 장비는 분해할 수 없어요'); SFX.lose(); return; }
  const lv = save.eq[id] || 1;
  const gain = eqDecomposeValue(it, lv);
  const ok = await askChoice({
    ico: '♻️', title: '장비 분해',
    sub: `${it.name} +${lv} → 🪨 강화석 ${gain}개`,
    options: [{ label: '♻️ 분해한다', value: true, cls: 'danger' }, { label: '취소', value: false }],
  });
  if (!ok) return;
  delete save.eq[id];
  save.stones = (save.stones || 0) + gain;
  saveGame();
  SFX.coin();
  renderLab(); renderLobby();
  if (run) updateHud();
  toast(`♻️ <b>${it.name}</b> 분해 → 🪨 강화석 +${gain}`, 1900);
}

function equipSkill(id) {
  const def = SKILLDEFS.find((s) => s.id === id);
  if (!def || !save.sk[id]) return;
  if (save.slots.includes(id)) {
    save.slots = save.slots.filter((x) => x !== id);
    toast(`📜 ${def.name} 해제`);
  } else if (save.slots.length < 4) {
    save.slots.push(id);
    toast(`📜 ${def.name} 장착! (${save.slots.length}/4)`);
  } else {
    save.slots[3] = id;
    toast(`📜 ${def.name} 장착! (4번 칸 교체)`);
  }
  saveGame();
  SFX.ui();
  renderSkills(); renderLobby();
  if (run) updateHud();
}

function upgradeSkill(id) {
  const def = SKILLDEFS.find((s) => s.id === id);
  if (!def) return;
  const lv = save.sk[id] || 1;
  if (lv >= SK_MAX) { toast('이미 최대 레벨이에요'); return; }
  const cost = skCost(def, lv);
  if (save.shards < cost) { toast(`⭐ 별 조각이 ${cost - save.shards}개 부족해요`); SFX.lose(); return; }
  save.shards -= cost;
  save.sk[id] = lv + 1;
  saveGame();
  SFX.heal();
  renderSkills(); renderLobby();
  if (run) { updateSkillBar(); }
  toast(`⬆ <b>${def.name}</b> Lv.${lv + 1}<br><small>${skillDesc(def, lv + 1)}</small>`, 2200);
}

function skillDesc(def, lv) {
  const mul = Math.round(def.dmg * 100 * (1 + 0.12 * (lv - 1)));
  const hits = def.hits && def.hits > 1 ? ` ×${def.hits}` : '';
  const scope = def.all ? '모든 적' : '한 적';
  const extras = [];
  if (def.freeze) extras.push('1턴 빙결');
  if (def.stun) extras.push('1턴 기절');
  if (def.heal) extras.push(`체력 ${Math.round(def.heal * 100)}% 회복`);
  return `${scope} ${mul}%${hits} · 쿨 ${skillCd(def, lv)}턴${extras.length ? ' · ' + extras.join(' · ') : ''}`;
}

/* --------- 장비 오버레이 --------- */
/* v12: 장비실 필터 상태 */
let eqFl = { slot: 'all', r: 'all' };
let skFl = { part: 'all', job: 'all' };
let cxFl = { slot: 'all', r: 'all' };
let labEqMode = 'equip';

function chipRow(host, items, cur, onPick) {
  if (!host) return;
  host.innerHTML = items.map((it) => `<button type="button" class="fl-chip${it.v === cur ? ' on' : ''}" data-v="${it.v}">${it.l}</button>`).join('');
  host.querySelectorAll('.fl-chip').forEach((b) => b.addEventListener('click', () => { SFX.ui(); onPick(b.dataset.v); }));
}

function renderEqFilters() {
  const host = $('#eqFilters');
  if (!host) return;
  const slotItems = [{ v: 'all', l: '전체 부위' }, ...EQ_SLOTS.map((s) => ({ v: s.key, l: `${s.ico} ${s.name}` }))];
  const rItems = [{ v: 'all', l: '전체 등급' }, ...['common', 'rare', 'hero', 'legend', 'myth', 'trans'].map((r) => ({ v: r, l: RARITY[r].name }))];
  host.innerHTML = `
    <div class="fl-row" data-fl="eqSlot">${slotItems.map((it) => `<button type="button" class="fl-chip${it.v === eqFl.slot ? ' on' : ''}" data-v="${it.v}">${it.l}</button>`).join('')}</div>
    <div class="fl-row" data-fl="eqR">${rItems.map((it) => `<button type="button" class="fl-chip${it.v === eqFl.r ? ' on' : ''}" data-v="${it.v}">${it.l}</button>`).join('')}</div>
    <div class="fl-row mode">
      <button type="button" class="fl-chip mode${labEqMode === 'equip' ? ' on' : ''}" data-mode="equip">👆 장착 모드</button>
      <button type="button" class="fl-chip mode${labEqMode === 'decompose' ? ' on' : ''}" data-mode="decompose">♻️ 분해 모드</button>
    </div>`;
  host.querySelector('[data-fl="eqSlot"]').addEventListener('click', (e) => {
    const b = e.target.closest('.fl-chip'); if (!b) return;
    eqFl.slot = b.dataset.v; renderGear();
  });
  host.querySelector('[data-fl="eqR"]').addEventListener('click', (e) => {
    const b = e.target.closest('.fl-chip'); if (!b) return;
    eqFl.r = b.dataset.v; renderGear();
  });
  host.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    labEqMode = b.dataset.mode; renderGear();
  }));
}

function renderGear() {
  const wrap = $('#eqSlots');
  wrap.innerHTML = '';
  EQ_SLOTS.forEach((sl) => {
    const id = save.equip[sl.key];
    const it = EQUIPS.find((e) => e.id === id);
    const lv = it ? (save.eq[id] || 1) : 0;
    const row = document.createElement('div');
    row.className = 'eq-row' + (it ? ' r' + rarityIdx(it.r) : ' empty');
    if (it) {
      const cost = eqStoneCost(it, lv);
      row.innerHTML = `<span class="eq-slot">${sl.ico}</span>
        <span class="eq-main"><b>${it.ico} ${it.name}</b><small>${effText(it, lv)}</small></span>
        <span class="eq-rar r${rarityIdx(it.r)}">${RARITY[it.r].name}</span>
        <span class="eq-lv">+${lv}</span>
        ${lv < EQ_MAX ? `<button class="eq-up" data-slot="${sl.key}">⬆ ${cost}🪨</button>` : '<span class="eq-max">MAX</span>'}`;
      const up = row.querySelector('.eq-up');
      if (up) up.onclick = (ev) => { ev.stopPropagation(); upgradeEquip(sl.key); };
    } else {
      row.innerHTML = `<span class="eq-slot">${sl.ico}</span>
        <span class="eq-main"><b>${sl.name} 비어 있음</b><small>아래에서 장비를 골라 장착하세요</small></span>`;
    }
    wrap.appendChild(row);
  });

  const allIds = Object.keys(save.eq).sort((a, b) => {
    const ia = EQUIPS.find((e) => e.id === a), ib = EQUIPS.find((e) => e.id === b);
    return (rarityIdx(ib.r) - rarityIdx(ia.r)) || (ib.r === ia.r ? (save.eq[b] || 1) - (save.eq[a] || 1) : 0);
  });
  const ids = allIds.filter((id) => {
    const it = EQUIPS.find((e) => e.id === id);
    if (!it) return false;
    if (eqFl.slot !== 'all' && it.slot !== eqFl.slot) return false;
    if (eqFl.r !== 'all' && it.r !== eqFl.r) return false;
    return true;
  });
  const inv = $('#eqInv');
  inv.innerHTML = '';
  ids.forEach((id) => {
    const it = EQUIPS.find((e) => e.id === id);
    if (!it) return;
    const lv = save.eq[id] || 1;
    const equipped = save.equip[it.slot] === id;
    const cell = document.createElement('div');
    cell.className = 'inv-cell r' + rarityIdx(it.r) + (equipped ? ' equipped' : '') + (labEqMode === 'decompose' ? ' deco' : '');
    cell.innerHTML = `<span class="iv-ico">${it.ico}</span><span class="iv-lv">${lv}</span>
      ${equipped ? '<span class="iv-eq">장착</span>' : ''}`;
    cell.title = `${it.name} +${lv} · ${effText(it, lv)}${labEqMode === 'decompose' ? ` · 분해 → 🪨${eqDecomposeValue(it, lv)}` : ''}`;
    cell.onclick = () => equipItem(id);
    inv.appendChild(cell);
  });
  if (!ids.length) inv.innerHTML = '<span class="inv-empty">조건에 맞는 장비가 없어요.</span>';

  $('#gearSub').textContent = `보유 ${allIds.length}/${EQUIPS.length}종 · 표시 ${ids.length}종 · 최대 +${EQ_MAX}`;
  renderEqFilters();
  renderHero();
  renderCharFigs(true);
}

/* --------- 스킬 오버레이 --------- */
function renderSkills() {
  const wrap = $('#skSlots');
  wrap.innerHTML = '';
  for (let i = 0; i < 4; i++) {
    const id = save.slots[i];
    const def = id ? SKILLDEFS.find((s) => s.id === id) : null;
    const cell = document.createElement('div');
    if (def) {
      const lv = save.sk[id] || 1;
      cell.className = 'sk-slot-card r' + rarityIdx(def.r) + (pvSel === id ? ' sel' : '');
      cell.innerHTML = `<span class="ss-ico">${def.ico}</span>
        <span class="ss-rar">${RARITY[def.r].name}</span>
        <span class="ss-name">${def.name}</span>
        <span class="ss-lv">Lv.${lv}</span>
        <button class="ss-x" aria-label="해제">✕</button>
        ${lv < SK_MAX ? `<button class="ss-up">⬆${skCost(def, lv)}</button>` : ''}`;
      const x = cell.querySelector('.ss-x');
      if (x) x.onclick = (ev) => { ev.stopPropagation(); equipSkill(id); renderPvInfo(); };
      const up = cell.querySelector('.ss-up');
      if (up) up.onclick = (ev) => { ev.stopPropagation(); upgradeSkill(id); renderPvInfo(); };
      cell.onclick = () => selectSkill(id);
    } else {
      cell.className = 'sk-slot-card empty';
      cell.innerHTML = '<span class="ss-ico">＋</span><span class="ss-name">빈 칸</span>';
    }
    wrap.appendChild(cell);
  }

  const allIds = Object.keys(save.sk).sort((a, b) => {
    const da = SKILLDEFS.find((s) => s.id === a), db = SKILLDEFS.find((s) => s.id === b);
    return (rarityIdx(db.r) - rarityIdx(da.r)) || ((save.sk[b] || 1) - (save.sk[a] || 1));
  });
  /* v12: 스킬 필터 — 파트(1·2·3부) · 직업 */
  const skFilterHost = $('#skFilters');
  if (skFilterHost) {
    const partItems = [{ v: 'all', l: '전체' }, { v: '1', l: '1부 공통' }, { v: '2', l: '2부' }, { v: '3', l: '3부' }];
    const jobItems = [{ v: 'all', l: '전체 직업' }, ...JOB_IDS.map((j) => ({ v: j, l: `${JOBS[j].ico} ${JOBS[j].name}` }))];
    skFilterHost.innerHTML = `
      <div class="fl-row">${partItems.map((it) => `<button type="button" class="fl-chip${it.v === skFl.part ? ' on' : ''}" data-skp="${it.v}">${it.l}</button>`).join('')}</div>
      <div class="fl-row">${jobItems.map((it) => `<button type="button" class="fl-chip${it.v === skFl.job ? ' on' : ''}" data-skj="${it.v}">${it.l}</button>`).join('')}</div>`;
    skFilterHost.querySelectorAll('[data-skp]').forEach((b) => b.addEventListener('click', () => { skFl.part = b.dataset.skp; renderSkills(); }));
    skFilterHost.querySelectorAll('[data-skj]').forEach((b) => b.addEventListener('click', () => { skFl.job = b.dataset.skj; renderSkills(); }));
  }
  const ids = allIds.filter((id) => {
    const d = SKILLDEFS.find((s) => s.id === id);
    if (!d) return false;
    if (skFl.part !== 'all' && String(d.part) !== skFl.part) return false;
    if (skFl.job !== 'all' && d.job !== skFl.job) return false;
    return true;
  });
  const inv = $('#skInv');
  inv.innerHTML = '';
  ids.forEach((id) => {
    const def = SKILLDEFS.find((s) => s.id === id);
    if (!def) return;
    const lv = save.sk[id] || 1;
    const equipped = save.slots.includes(id);
    const cell = document.createElement('div');
    cell.className = 'inv-cell r' + rarityIdx(def.r) + (equipped ? ' equipped' : '') + (pvSel === id ? ' sel' : '');
    cell.innerHTML = `<span class="iv-ico">${def.ico}</span><span class="iv-lv">${lv}</span>
      ${equipped ? '<span class="iv-eq">장착</span>' : ''}`;
    cell.title = `${def.name} Lv.${lv} · ${skillDesc(def, lv)}`;
    cell.onclick = () => selectSkill(id);
    inv.appendChild(cell);
  });
  if (!ids.length) inv.innerHTML = '<span class="inv-empty">아직 스킬이 없어요. 뽑기로 모아 보세요!</span>';

  $('#skHint').textContent = '스킬을 탭해 선택 · 위에서 ▶ 미리보기 · ＋장착 / ✕해제 / ⬆강화';
  const skCnt = $('#skInvCnt');
  if (skCnt) skCnt.textContent = `보유 ${allIds.length}/${SKILLDEFS.length}종 · 표시 ${ids.length}종`;
  renderPvInfo();
}

/* =========================================================
   뽑기
   ========================================================= */
function drawEquips(times) {
  const out = [];
  for (let i = 0; i < times; i++) {
    const r = rollRarity(0);
    const it = pick(EQUIPS.filter((x) => x.r === r));
    const cur = save.eq[it.id] || 0;
    if (cur === 0) {
      save.eq[it.id] = 1;
      out.push({ ico: it.ico, name: it.name, r: it.r, lv: 1, isNew: true, note: '' });
    } else if (cur < EQ_MAX) {
      save.eq[it.id] = cur + 1;
      out.push({ ico: it.ico, name: it.name, r: it.r, lv: cur + 1, isNew: false, note: '강화' });
    } else {
      save.stones = (save.stones || 0) + 8;
      out.push({ ico: it.ico, name: it.name, r: it.r, lv: EQ_MAX, isNew: false, note: '+🪨8' });
    }
  }
  return out;
}

/* v12: 뽑기·전리품 풀 — 현재 파트까지 해금된 스킬만 (직업 스킬은 선택한 직업만) */
function skillPool() {
  const p = partOf(Math.max(save.bestStage || 1, save.best || 1, save.stage || 1));
  return SKILLDEFS.filter((s) => {
    if (s.part === 1) return true;
    if (s.part === 2) return !!save.job && s.job === save.job;
    if (s.part === 3) return !!save.job2 && s.job === save.job;
    return p >= (s.part || 1);
  });
}

function drawSkills(times) {
  const out = [];
  const pool = skillPool();
  for (let i = 0; i < times; i++) {
    const r = rollRarity(0);
    const def = pick(pool.filter((x) => x.r === r).length ? pool.filter((x) => x.r === r) : pool);
    const cur = save.sk[def.id] || 0;
    if (cur === 0) {
      save.sk[def.id] = 1;
      if (save.slots.length < 4) save.slots.push(def.id);
      out.push({ ico: def.ico, name: def.name, r: def.r, lv: 1, isNew: true, note: save.slots.includes(def.id) ? '장착' : '' });
    } else if (cur < SK_MAX) {
      save.sk[def.id] = cur + 1;
      out.push({ ico: def.ico, name: def.name, r: def.r, lv: cur + 1, isNew: false, note: '강화' });
    } else {
      save.shards += 10;
      out.push({ ico: def.ico, name: def.name, r: def.r, lv: SK_MAX, isNew: false, note: '+⭐10' });
    }
  }
  return out;
}

async function doDraw(kind, times) {
  SFX.init();
  const cost = times === 1 ? 12 : 55;
  if (save.shards < cost) { toast(`⭐ 별 조각이 ${cost - save.shards}개 부족해요`); SFX.lose(); return; }
  save.shards -= cost;
  const res = kind === 'eq' ? drawEquips(times) : drawSkills(times);
  saveGame();
  renderLobby(); renderGear(); renderSkills();
  if (run) updateHud();
  await showGacha(res, `${kind === 'eq' ? '장비' : '스킬'} ${times}회 뽑기`);
  renderLobby(); renderGear(); renderSkills();
}

function showGacha(entries, title) {
  return new Promise((resolve) => {
    $('#gachaTitle').textContent = title || '뽑기 결과';
    const legendCnt = entries.filter((r) => r.r === 'legend').length;
    const heroCnt = entries.filter((r) => r.r === 'hero').length;
    const hiddenCnt = entries.filter((r) => r.hidden).length;
    $('#gachaSub').textContent = hiddenCnt
      ? '🌈 히든 신수 등장!'
      : legendCnt ? '✨ 전설 등장!' : heroCnt ? '영웅 획득!' : '새로운 전리품을 얻었어요';
    const grid = $('#gachaGrid');
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = `repeat(${Math.min(entries.length, 5)}, 1fr)`;
    grid.style.maxWidth = entries.length === 1 ? '108px' : '';
    grid.style.margin = entries.length === 1 ? '0 auto' : '';
    entries.forEach((res, i) => {
      const el = document.createElement('div');
      el.className = 'gacha-cell ' + (res.hidden ? 'mythic' : 'r' + rarityIdx(res.r));
      el.style.animationDelay = i * 90 + 'ms';
      el.innerHTML = `${res.img ? `<img class="g-img" src="${res.img}" alt="${res.name}" />` : `<span class="g-ico">${res.ico}</span>`}
        <span class="g-rar ${res.hidden ? 'hd' : 'r' + rarityIdx(res.r)}">${res.hidden ? '히든' : RARITY[res.r].name}</span>
        <span class="g-nm">${res.name}</span>
        ${res.isNew ? '<span class="newtag">NEW</span>' : ''}
        ${res.note ? `<span class="g-lv">${res.note}</span>` : ''}`;
      grid.appendChild(el);
    });
    if (hiddenCnt) SFX.legend(); else if (legendCnt) SFX.legend(); else if (heroCnt) SFX.win(); else SFX.coin();
    const btn = $('#gachaClose');
    const done = () => {
      hideOverlay('gachaOverlay');
      btn.removeEventListener('click', done);
      resolve();
    };
    btn.addEventListener('click', done);
    showOverlay('gachaOverlay');
  });
}

/* --------- 캐릭터 뽑기 실행 --------- */
async function doCharDraw(times) {
  SFX.init();
  const cost = CHAR_DRAW_COST[times];
  if (save.shards < cost) {
    SFX.lose();
    toast(`⭐ 별 조각이 ${cost - save.shards}개 부족해요`, 1500);
    return;
  }
  save.shards -= cost;
  const res = drawChars(times);
  saveGame();
  renderLobby();
  await showGacha(res, `캐릭터 ${times}회 뽑기`);
  renderLobby();
  renderCharFigs(true);
  syncLab();
  if (run) updateHud();
}

/* --------- 유물 뽑기 --------- */
function relicRarity() {
  const table = [
    { r: 'legend', w: 3 },
    { r: 'hero', w: 10 },
    { r: 'rare', w: 27 },
    { r: 'common', w: 60 },
  ];
  const total = table.reduce((s, t) => s + t.w, 0);
  let x = Math.random() * total;
  for (const t of table) { x -= t.w; if (x <= 0) return t.r; }
  return 'common';
}

function drawRelics(times) {
  const results = [];
  for (let i = 0; i < times; i++) {
    const r = relicRarity();
    const pool = RELICS.filter((x) => x.r === r);
    const relic = pick(pool);
    const cur = save.relics[relic.id] || 0;
    if (cur >= 5) {
      const refund = { common: 4, rare: 8, hero: 15, legend: 30 }[r];
      save.shards += refund;
      results.push({ ico: relic.ico, name: relic.name, r, lv: 5, isNew: false, note: `+⭐${refund}` });
    } else {
      save.relics[relic.id] = cur + 1;
      results.push({ ico: relic.ico, name: relic.name, r, lv: cur + 1, isNew: cur === 0, note: cur ? '강화' : '' });
    }
  }
  return results;
}

/* --------- 캐릭터 뽑기 · 카드 강화 --------- */
function charCardHTML(c) {
  const owned = save.chars.includes(c.id);
  const sel = save.char === c.id;
  const lv = charLevel(c.id);
  const need = CHAR_CARD_NEED[lv] || 0;
  const cards = charCards(c.id);
  const canUp = owned && charCanUpgrade(c.id);
  const tier = c.tier || 'normal';
  const hidden = tier === 'hidden';
  const trans = tier === 'transcendent';
  const mythic = hidden || trans;
  return `<div class="char-card${sel ? ' sel' : ''}${owned ? '' : ' locked'}${mythic ? ' tier-hidden' : ''}${trans ? ' tier-trans' : ''}" data-char="${c.id}" role="button" tabindex="0">
    ${mythic ? `<span class="hd-badge${trans ? ' tr' : ''}">${trans ? '초월' : '히든'}</span>` : ''}
    <img src="${c.img}" alt="${c.name}" />
    <span class="nm">${c.name}</span>
    ${owned
      ? `<span class="lv">Lv.${lv}${lv >= CHAR_MAX_LV ? ' MAX' : ''}</span>
         ${lv < CHAR_MAX_LV ? `<span class="cards">카드 ${Math.min(cards, need)}/${need}</span>` : ''}`
      : `<span class="lock">${trans ? '합성 전용' : hidden ? '뽑기 전용' : '⭐ ' + c.cost}</span>`}
    ${canUp ? `<button class="char-up" data-upchar="${c.id}" type="button">⬆ 강화</button>` : ''}
  </div>`;
}

function renderCharRow(row, list) {
  if (!row) return;
  row.innerHTML = list.map(charCardHTML).join('');
  row.querySelectorAll('.char-card').forEach((el) => {
    const id = el.dataset.char;
    const c = CHARS.find((x) => x.id === id);
    if (!c) return;
    el.addEventListener('click', () => {
      SFX.init(); SFX.ui();
      const owned = save.chars.includes(c.id);
      if (owned) {
        save.char = c.id;
        saveGame();
        renderLobby();
        renderCharFigs(true);
      } else if (c.tier === 'transcendent') {
        SFX.lose();
        toast('《성운 창세룡》은 전설 신수 3종 합성으로만 만날 수 있어요', 2000);
        return;
      } else if (c.tier === 'hidden') {
        SFX.lose();
        toast('히든 신수는 캐릭터 뽑기에서만 만날 수 있어요', 1800);
      } else if (save.shards >= c.cost) {
        save.shards -= c.cost;
        save.chars.push(c.id);
        save.charLv[c.id] = 1;
        save.char = c.id;
        saveGame();
        SFX.win();
        toast(`🎉 ${c.name} 해금!`, 1600);
        renderLobby();
        renderCharFigs(true);
      } else {
        SFX.lose();
        toast(`⭐ 별 조각이 ${c.cost - save.shards}개 부족해요`, 1500);
      }
    });
  });
  row.querySelectorAll('.char-up').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      SFX.init();
      upgradeChar(btn.dataset.upchar);
    });
  });
}

/* v13: 확률표(CHAR_GACHA_TABLE) 한 곳만 보고 뽑는다.
   초월 신수는 표에 없으므로 뽑기에서 절대 나오지 않는다. */
function rollCharId() {
  let x = Math.random() * 100;
  for (const t of CHAR_GACHA_TABLE) {
    x -= t.rate;
    if (x < 0) return t.id;
  }
  return CHAR_GACHA_TABLE[CHAR_GACHA_TABLE.length - 1].id;
}

function drawCharGacha(times) {
  const results = [];
  for (let i = 0; i < times; i++) {
    const c = CHARS.find((x) => x.id === rollCharId()) || CHARS[0];
    const hidden = (c.tier || 'normal') !== 'normal';
    if (!save.chars.includes(c.id)) {
      save.chars.push(c.id);
      save.charLv[c.id] = 1;
      results.push({ img: c.img, name: c.name, r: 'common', hidden, isNew: true, note: 'Lv.1 해금' });
    } else {
      const lv = charLevel(c.id);
      const need = CHAR_CARD_NEED[lv] || 0;
      if (lv >= CHAR_MAX_LV) {
        const refund = hidden ? 25 : 10;
        save.shards += refund;
        results.push({ img: c.img, name: c.name, r: 'common', hidden, isNew: false, note: `MAX · +⭐${refund}` });
      } else {
        save.charCards[c.id] = charCards(c.id) + 1;
        const got = Math.min(charCards(c.id), need);
        results.push({ img: c.img, name: c.name, r: 'common', hidden, isNew: false, note: `카드 +1 (${got}/${need})` });
      }
    }
  }
  return results;
}
const drawChars = drawCharGacha;   // v13: 기존 이름 호환

function upgradeChar(id) {
  const c = CHARS.find((x) => x.id === id);
  if (!c) return;
  const lv = charLevel(id);
  if (lv >= CHAR_MAX_LV) { toast('이미 최고 레벨이에요', 1300); return; }
  const need = CHAR_CARD_NEED[lv] || 0;
  if (charCards(id) < need) {
    SFX.lose();
    toast(`카드가 ${need - charCards(id)}장 부족해요`, 1500);
    return;
  }
  save.charCards[id] = charCards(id) - need;
  save.charLv[id] = lv + 1;
  saveGame();
  SFX.legend();
  toast(`⬆ <b>${c.name}</b> Lv.${lv + 1}! 능력치 ×${charMul(c).toFixed(2)}`, 2000);
  renderLobby();
  renderCharFigs(true);
  syncLab();
  if (run) updateHud();
}

/* =========================================================
   v13: 전설 신수 3종 합성 → 초월 신수 《성운 창세룡》
   성공 30% — 성공 시 재료 3종 소모 + 성운 창세룡 해금(이미 보유 시 카드 +1)
   실패 70% — 재료 3종 모두 보유 해제·카드 0장으로 초기화
   ========================================================= */
function fuseState() {
  const owned = FUSE_MATERIALS.filter((id) => save.chars.includes(id));
  return {
    owned,
    count: owned.length,
    ready: owned.length === FUSE_MATERIALS.length,
    hasTarget: save.chars.includes(FUSE_TARGET),
  };
}

function renderFuseBar() {
  const btn = $('#charFuse');
  if (!btn) return;
  const s = fuseState();
  btn.disabled = !s.ready;
  btn.classList.toggle('ready', s.ready);
  const sub = $('#charFuseSub');
  if (sub) {
    sub.textContent = s.ready
      ? (s.hasTarget ? '재료 3/3 · 성운 창세룡 카드 +1' : '재료 3/3 보유 · 합성 가능!')
      : `재료 ${s.count}/3 보유 · ${FUSE_MATERIALS.map((id) => (CHARS.find((c) => c.id === id) || {}).name).join('·')}`;
  }
  const rate = $('#charRateLine');
  if (rate) rate.textContent = CHAR_RATE_TEXT;
}

/* 확인 모달 — 경고 문구를 그대로 보여 주고 합성 여부를 묻는다 */
function askFuseConfirm() {
  return new Promise((resolve) => {
    const ov = $('#fuseOverlay');
    if (!ov) { resolve(false); return; }
    $('#fuseWarn').textContent = FUSE_WARN_TEXT;
    const mats = $('#fuseMats');
    if (mats) {
      mats.innerHTML = FUSE_MATERIALS.map((id) => {
        const c = CHARS.find((x) => x.id === id) || { name: id, img: '' };
        const own = save.chars.includes(id);
        return `<span class="fuse-mat${own ? ' ok' : ''}">${own ? '✅' : '❌'} <img src="${c.img}" alt="" />${c.name}</span>`;
      }).join('');
    }
    const yes = $('#fuseYes');
    const no = $('#fuseNo');
    const finish = (v) => {
      hideOverlay('fuseOverlay');
      yes.removeEventListener('click', onYes);
      no.removeEventListener('click', onNo);
      resolve(v);
    };
    const onYes = () => finish(true);
    const onNo = () => finish(false);
    yes.addEventListener('click', onYes);
    no.addEventListener('click', onNo);
    showOverlay('fuseOverlay');
  });
}

function showFuseResult(success, isNew) {
  return new Promise((resolve) => {
    const grid = $('#gachaGrid');
    $('#gachaTitle').textContent = success ? '🌟 초월 신수 강림!' : '💨 합성 실패';
    $('#gachaSub').textContent = success
      ? '《성운 창세룡》이 이 세계에 강림했습니다!'
      : '전설 신수 3종이 우주 먼지로 흩어졌습니다…';
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = `repeat(${success ? 1 : 3}, 1fr)`;
    grid.style.maxWidth = success ? '124px' : '';
    grid.style.margin = success ? '0 auto' : '';
    const list = success
      ? [{ img: (CHARS.find((c) => c.id === FUSE_TARGET) || {}).img, name: '성운 창세룡', label: '초월', cls: 'mythic trans', note: isNew ? 'Lv.1 해금' : '카드 +1' }]
      : FUSE_MATERIALS.map((id) => {
        const c = CHARS.find((x) => x.id === id) || { img: '', name: id };
        return { img: c.img, name: c.name, label: '소멸', cls: 'lost', note: '소멸' };
      });
    list.forEach((e, i) => {
      const el = document.createElement('div');
      el.className = 'gacha-cell ' + e.cls;
      el.style.animationDelay = i * 90 + 'ms';
      el.innerHTML = `<img class="g-img" src="${e.img}" alt="${e.name}" />
        <span class="g-rar hd">${e.label}</span>
        <span class="g-nm">${e.name}</span>
        ${e.note ? `<span class="g-lv">${e.note}</span>` : ''}`;
      grid.appendChild(el);
    });
    if (success) SFX.legend(); else SFX.lose();
    const btn = $('#gachaClose');
    const done = () => {
      hideOverlay('gachaOverlay');
      btn.removeEventListener('click', done);
      resolve();
    };
    btn.addEventListener('click', done);
    showOverlay('gachaOverlay');
  });
}

/* 합성 실행 — 성공/실패 판정과 상태 반영 */
function fuseChars() {
  const s = fuseState();
  if (!s.ready) return { ok: false, reason: 'materials', count: s.count };
  const wasEquipped = FUSE_MATERIALS.includes(save.char);
  const hadTarget = s.hasTarget;
  const success = Math.random() < FUSE_SUCCESS_RATE;
  for (const id of FUSE_MATERIALS) {
    save.chars = save.chars.filter((x) => x !== id);
    delete save.charLv[id];
    delete save.charCards[id];
  }
  if (success) {
    if (!hadTarget) {
      save.chars.push(FUSE_TARGET);
      save.charLv[FUSE_TARGET] = 1;
    } else {
      save.charCards[FUSE_TARGET] = charCards(FUSE_TARGET) + 1;
    }
    if (wasEquipped) save.char = FUSE_TARGET;
  } else if (wasEquipped) {
    save.char = 'cloudpup';
  }
  saveGame();
  return { ok: true, success, isNew: success && !hadTarget, wasEquipped, hadTarget };
}

async function doFuse() {
  SFX.init();
  const s = fuseState();
  if (!s.ready) {
    SFX.lose();
    toast(`전설 신수 3종을 모두 보유해야 합성할 수 있어요 (${s.count}/3)`, 1800);
    renderLobby();
    return;
  }
  const yes = await askFuseConfirm();
  if (!yes) { renderLobby(); return; }
  const res = fuseChars();
  renderLobby();
  renderCharFigs(true);
  if (typeof syncLab === 'function') syncLab();
  if (run) updateHud();
  if (res.ok) await showFuseResult(res.success, res.isNew);
  renderLobby();
  renderCharFigs(true);
  if (typeof syncLab === 'function') syncLab();
  if (run) updateHud();
  return res;
}

/* =========================================================
   로비
   ========================================================= */
/* v12: 로비 진행 패널 — 파트/스테이지 · 전직 · 성장 상한 · 분기 열쇠 */
function renderLobbyProgress() {
  const stage = clamp(Math.round((save.run && save.run.stage) || save.stage || 1), 1, 9999);
  const z = zoneOf(stage);
  const part = partOf(stage);
  const cap = charGrowCap();
  const glv = charGrowLevel(save.char);
  const line = $('#progLine');
  if (line) {
    line.innerHTML = `
      <span class="pg-part p${part}">${PART_NAMES[part]}</span>
      <span class="pg-stage">S${stage} · ${z.emoji} ${z.name}</span>
      <span class="pg-job">${jobIcon()} ${jobName()}</span>
      <span class="pg-lv">Lv.${glv}<small>/${cap}</small></span>`;
  }
  const keys = $('#progKeys');
  if (keys) {
    keys.innerHTML = KEY_IDS.map((k) => {
      const b = BRANCH_KEYS[k];
      const own = hasKey(k);
      const open = (save.bestStage || save.best || 1) >= b.stage;
      return `<span class="pg-key${own ? ' own' : ''}${open && !own ? ' need' : ''}" title="${b.desc}">${b.ico} ${b.name} ${own ? '✅' : (open ? '🔒' : '·')}</span>`;
    }).join('') + `<span class="pg-stone">🪨 강화석 ${won(save.stones || 0)}</span>`;
  }
  const jm = $('#jobMiniSub');
  if (jm) jm.textContent = save.job ? `${jobIcon()} ${jobName()} · ${save.job2 ? '초월 완료' : '1차 전직'}` : '1차 전직 · 3갈래 육성트리';
  const jb = $('#jobMini');
  if (jb) jb.innerHTML = save.job ? `<span class="gm r4">${jobName()}</span>` : `<span class="gm r1">미전직</span>`;
}

function renderLobby() {
  $('#lobbyShards').textContent = won(save.shards);
  const stoneChip = $('#lobbyStones');
  if (stoneChip) stoneChip.textContent = won(save.stones || 0);
  $('#footChapter').textContent = `최고 기록 S${save.bestStage || save.best || 1}`;
  $('#footRuns').textContent = `탐험 ${save.runs || 0}회`;
  renderMgTest();
  renderLobbyProgress();

  /* v4: 지금 진행 중인 세계 / 다음 세계 표시 */
  const curCh = save.run ? save.run.stage : (save.bestStage || save.best || 1);
  const curIdx = stageThemeIdx(curCh);
  document.querySelectorAll('#worldStrip .world-chip').forEach((el, i) => {
    const n = i + 1;
    el.classList.toggle('on', n === curIdx);
    el.classList.toggle('next', n === (curIdx % THEMES.length) + 1);
  });
  const wh = $('#worldHint');
  if (wh) wh.textContent = save.run
    ? `${themeOf(curCh).name} 진행 중`
    : `다음 모험 · ${themeOf(curCh).name}`;

  // 캐릭터 — 일반 10 + 히든 신수 3 + 초월 신수 1(합성 전용)
  renderCharRow($('#charRow'), CHARS.filter((c) => (c.tier || 'normal') === 'normal'));
  renderCharRow($('#charRowHidden'), CHARS.filter((c) => c.tier === 'hidden' || c.tier === 'transcendent'));
  renderFuseBar();

  const cur = CHARS.find((c) => c.id === save.char) || CHARS[0];
  const curLv = charLevel(cur.id);
  const tierLbl = cur.tier === 'transcendent' ? ' · 초월 신수' : cur.tier === 'hidden' ? ' · 히든 신수' : '';
  $('#charPassive').innerHTML = `<b>${cur.name}</b> Lv.${curLv}${tierLbl} ×${charMul(cur).toFixed(2)} · ${cur.passive}`;
  const cdr1 = $('#charDraw1');
  const cdr5 = $('#charDraw5');
  if (cdr1) cdr1.disabled = save.shards < CHAR_DRAW_COST[1];
  if (cdr5) cdr5.disabled = save.shards < CHAR_DRAW_COST[5];

  // 장비·스킬 미리보기
  $('#gearMini').innerHTML = EQ_SLOTS.map((sl) => {
    const it = EQUIPS.find((e) => e.id === save.equip[sl.key]);
    return `<span class="gm r${it ? rarityIdx(it.r) : 0}">${it ? it.ico : '·'}</span>`;
  }).join('');
  $('#gearMiniSub').textContent = `보유 ${Object.keys(save.eq).length}종 · 강화로 성장`;
  $('#skillMini').innerHTML = Array.from({ length: 4 }).map((_, i) => {
    const id = save.slots[i];
    const def = id ? SKILLDEFS.find((s) => s.id === id) : null;
    return `<span class="gm r${def ? rarityIdx(def.r) : 0}">${def ? def.ico : '·'}</span>`;
  }).join('');
  $('#skillMiniSub').textContent = `장착 ${save.slots.length}/4 · 보유 ${Object.keys(save.sk).length}종`;

  // 영구 성장
  UPGRADES.forEach((u) => {
    const lv = save.up[u.key] || 0;
    const cost = upCost(u.key, lv);
    const rowEl = $('#up' + u.key.charAt(0).toUpperCase() + u.key.slice(1));
    if (!rowEl) return;
    rowEl.querySelector('.up-desc').innerHTML = `Lv.${lv} / ${u.max} · ${u.per} <b>(⭐${won(cost)})</b>`;
    const btn = rowEl.querySelector('.up-btn');
    if (lv >= u.max) {
      btn.textContent = 'MAX';
      btn.classList.add('max');
      btn.disabled = true;
    } else {
      btn.textContent = '+';
      btn.classList.remove('max');
      btn.disabled = save.shards < cost;
      btn.style.opacity = save.shards < cost ? '.5' : '1';
    }
    btn.onclick = () => {
      SFX.init();
      if (lv >= u.max) return;
      if (save.shards < cost) { toast('⭐ 별 조각이 부족해요'); SFX.lose(); return; }
      save.shards -= cost;
      save.up[u.key] = lv + 1;
      saveGame(); SFX.heal(); SFX.ui();
      toast(`${u.ico} ${u.name} 강화! Lv.${lv + 1}`, 1300);
      renderLobby();
    };
  });

  // 유물
  const grid = $('#relicGrid');
  grid.innerHTML = '';
  const ownedIds = Object.keys(save.relics || {});
  const maxSlots = Math.max(6, Math.ceil(ownedIds.length / 6) * 6);
  for (let i = 0; i < Math.min(maxSlots, 12); i++) {
    const id = ownedIds[i];
    const el = document.createElement('div');
    if (!id) {
      el.className = 'relic empty';
      el.textContent = '＋';
    } else {
      const r = RELICS.find((x) => x.id === id);
      const lv = save.relics[id];
      el.className = 'relic r' + rarityIdx(r.r);
      el.innerHTML = `${r.ico}<span class="lv">${lv}</span>`;
      el.title = `${r.name} Lv.${lv} · ${r.desc}`;
      el.addEventListener('click', () => toast(`${r.ico} <b>${r.name}</b> Lv.${lv}<br><small>${r.desc}</small>`, 2000));
    }
    grid.appendChild(el);
  }

  $('#draw1').disabled = save.shards < 10;
  $('#draw5').disabled = save.shards < 45;
  $('#eqDraw1').disabled = save.shards < 12;
  $('#eqDraw5').disabled = save.shards < 55;
  $('#skDraw1').disabled = save.shards < 12;
  $('#skDraw5').disabled = save.shards < 55;

  // v8: 원정 진행 상태 표시
  renderExpEntry();

  // 도감 수집 현황 미니 표시
  const cx = codexCount();
  const cxPct = Math.round((cx.total / cx.max) * 100);
  const cxHint = $('#lobbyCodexHint');
  if (cxHint) cxHint.textContent = `수집 ${cxPct}%`;
  const cxSub = $('#codexMiniSub');
  if (cxSub) cxSub.textContent = `장비 ${cx.eq}/${EQUIPS.length} · 스킬 ${cx.sk}/${SKILLDEFS.length} · 캐릭터 ${cx.ch}/${CHARS.length}`;
  const cxMini = $('#codexMini');
  if (cxMini) cxMini.innerHTML = `<span class="gm r${cxPct >= 100 ? 4 : cxPct >= 60 ? 3 : cxPct >= 25 ? 2 : 1}">${cxPct}%</span>`;
  syncLab();

  const startBtn = $('#startBtn');
  if (save.run) {
    const ch = chapterInfo(save.run.stage);
    startBtn.textContent = `▶ 이어서 탐험 (S${ch.stage})`;
    $('#newRunBtn').classList.remove('hidden');
  } else {
    startBtn.textContent = '🗺️ 탐험 시작';
    $('#newRunBtn').classList.add('hidden');
  }
}

function upCost(key, lv) {
  const base = key === 'crit' || key === 'luck' ? 10 : 8;
  return Math.round(base * Math.pow(1.42, lv));
}

/* --------- 광고 자리 --------- */
let adRunning = false;
function openAdSlot() {
  if (adRunning) return;
  adRunning = true;
  const ov = $('#adOverlay');
  const timer = $('#adTimer');
  const claim = $('#adClaim');
  ov.classList.add('show');
  let left = 3;
  timer.textContent = left;
  claim.disabled = true;
  claim.textContent = '광고 시청 중...';
  claim.classList.add('disabled');
  SFX.init();
  const iv = setInterval(() => {
    left--;
    if (left > 0) {
      timer.textContent = left;
      SFX.tick();
    } else {
      clearInterval(iv);
      timer.textContent = '✓';
      claim.disabled = false;
      claim.textContent = '🎁 보상 받기';
      claim.classList.remove('disabled');
      SFX.coin();
    }
  }, 1000);

  claim.onclick = async () => {
    if (claim.disabled) return;
    ov.classList.remove('show');
    adRunning = false;
    save.adCount = (save.adCount || 0) + 1;
    save.shards += 5;
    if (run) { run.gold += 60; }
    saveGame();
    SFX.win();
    if (run) updateHud();
    renderLobby();
    await showResult({
      ico: '🎬',
      title: '광고 보상 지급!',
      sub: '프로토타입에서는 광고 없이 즉시 지급됩니다',
      lines: ['+5 ⭐', run ? '+60 🪙' : '골드는 탐험 중에만'],
      btn: '확인',
    });
  };

  $('#adClose').onclick = () => {
    clearInterval(iv);
    ov.classList.remove('show');
    adRunning = false;
  };
}

/* =========================================================
   캐릭터 외형 — 장착 장비 등급에 따른 오라·장식
   ========================================================= */
const RAR_NAME = ['미착용', '일반', '희귀', '영웅', '전설'];

function charLook() {
  const w = EQUIPS.find((e) => e.id === save.equip.weapon);
  const a = EQUIPS.find((e) => e.id === save.equip.armor);
  const c = EQUIPS.find((e) => e.id === save.equip.acc);
  const rs = [w, a, c].map((it) => (it ? rarityIdx(it.r) : 0));
  const top = Math.max(0, ...rs);
  const sum = rs.reduce((x, y) => x + y, 0);
  let tier = 0;
  if (top === 4) tier = 4;
  else if (top === 3) tier = 3;
  else if (top === 2 || sum >= 6) tier = 2;
  else if (sum >= 2) tier = 1;
  return { w, a, c, rs, top, sum, tier };
}

function figHTML(extraCls) { return figHTMLFor(save.char, extraCls); }

/* 지정한 대원의 피규어 (원정은 보드 선택 캐릭터가 아니라 원정 대원을 그린다) */
function figHTMLFor(charId, extraCls) {
  const look = charLook();
  const ch = CHARS.find((c) => c.id === charId) || CHARS[0];
  const gears = [['gw', look.w], ['ga', look.a], ['gc', look.c]];
  const isTrans = ch.tier === 'transcendent';
  const isHidden = ch.tier === 'hidden' || isTrans;
  return `<div class="char-fig t${look.tier}${look.top === 4 ? ' islegend' : ''}${isHidden ? ' is-hidden' : ''}${isTrans ? ' is-transcendent' : ''}${extraCls ? ' ' + extraCls : ''}">
    <span class="cf-halo"></span>
    <span class="cf-ring"></span>
    <span class="cf-sparks"><i></i><i></i><i></i><i></i><i></i><i></i></span>
    <img class="cf-img" src="${ch.img}" alt="${ch.name}" />
    ${gears.map(([k, it]) => (it ? `<span class="cf-gear ${k} r${rarityIdx(it.r)}" title="${it.name}">${it.ico}</span>` : '')).join('')}
    ${look.top === 4 ? '<span class="cf-crown">👑</span>' : ''}
    ${isTrans ? '<span class="cf-mythic tr">초월 신수</span>' : isHidden ? '<span class="cf-mythic">히든 신수</span>' : ''}
  </div>`;
}

let figSig = '';
function renderCharFigs(force) {
  const look = charLook();
  const sig = [save.char, look.w && look.w.id, look.a && look.a.id, look.c && look.c.id, look.tier, charLevel(save.char)].join('|');
  if (!force && sig === figSig) return;
  figSig = sig;
  ['#idleFig', '#arenaFig', '#heroFigEq'].forEach((sel) => {
    const el = $(sel);
    if (el) el.innerHTML = figHTML();
  });
  const token = $('#token');
  const ch = CHARS.find((c) => c.id === save.char) || CHARS[0];
  if (token) {
    token.src = ch.img;
    token.className = 'token' + (look.tier >= 3 ? ' glow t' + look.tier : '') + (ch.tier && ch.tier !== 'normal' ? ' mythic' + (ch.tier === 'transcendent' ? ' trans' : '') : '');
  }
}

/* =========================================================
   전투 중 랜덤 미니게임 → 성공 시 필살기
   ========================================================= */
let MG = null;
let battleActive = false;
let battleEnemies = null;

function mgShow(info, limit, tier) {
  const p = $('#mgPanel');
  const dock = $('#game').querySelector('.dock');
  const strip = $('#itemStrip');
  // 독(주사위 버튼)·소모품 줄 바로 위에 붙인다 — 미니게임 중에도 소모품을 쓸 수 있게
  // 실제 화면 좌표를 재서 맞춰야 짧은 화면에서도 소모품 줄을 가리지 않는다.
  p.className = 'mg-panel';
  p.style.animation = 'none';
  mgFitPanel();
  p.style.animation = '';
  $('#mgTitle').innerHTML = `${info.ico} ${info.name}`;
  const tb = $('#mgTier');
  if (tb) { tb.textContent = `난이도 ${tier}단계`; tb.className = 'mg-tier t' + tier; }
  $('#mgTime').textContent = (limit || info.limits[tier - 1]).toFixed(1) + 's';
  const bar = $('#mgBar');
  bar.className = '';
  bar.style.width = '100%';
  $('#mgBody').innerHTML = `<div class="mg-note">${info.hints[tier - 1]}</div>`;
  if (!MG || !MG.test) setMainBtn('🎯 미니게임! 성공하면 필살기', true);
  mgFitPanel();
}

/* 미니게임 패널을 주사위 버튼·소모품 줄 바로 위에 맞춘다.
   화면(또는 컨테이너) 좌표 차이만큼만 bottom을 보정해 어떤 화면 높이에서도 겹치지 않게 한다. */
function mgFitPanel() {
  const p = $('#mgPanel');
  if (!p || p.classList.contains('hidden')) return;
  if (MG && MG.test) return;              // 🧪 테스트 모드는 전용 플레이 레이어 안에서 가운데 정렬
  if (!$('#game').classList.contains('active')) return;
  const dock = $('#game').querySelector('.dock');
  const strip = $('#itemStrip');
  const top = Math.min(
    dock ? dock.getBoundingClientRect().top : Infinity,
    strip && strip.offsetHeight ? strip.getBoundingClientRect().top : Infinity
  );
  if (!Number.isFinite(top)) return;
  const cur = parseFloat(getComputedStyle(p).bottom) || 0;
  const edge = p.getBoundingClientRect().bottom;
  const diff = Math.round(edge - (top - 6));
  if (Math.abs(diff) > 1) p.style.bottom = Math.max(0, Math.round(cur + diff)) + 'px';
}

/* 미니게임 전용 타이머 — 시범 재생 중에는 일시정지할 수 있다 */
function mgTimer(limit, onOut) {
  MG.timer = { limit, remain: limit * 1000, last: performance.now(), running: true, onOut };
  const loop = () => {
    if (!MG || MG.done || !MG.timer) return;
    const t = MG.timer;
    const now = performance.now();
    if (t.running) t.remain = Math.max(0, t.remain - (now - t.last));
    t.last = now;
    const left = t.remain / 1000;
    $('#mgTime').textContent = left.toFixed(1) + 's';
    const bar = $('#mgBar');
    bar.style.width = (t.remain / (t.limit * 1000)) * 100 + '%';
    bar.classList.toggle('low', left < 2.2);
    if (t.remain <= 0) { t.running = false; t.onOut(); return; }
    MG.raf = requestAnimationFrame(loop);
  };
  MG.raf = requestAnimationFrame(loop);
}
function mgTimerSet(running) {
  if (!MG || !MG.timer) return;
  MG.timer.last = performance.now();
  MG.timer.running = running;
}

/* mgSettle·mgForceClose 때 함께 지워질 setTimeout 등록 */
function mgLater(fn, ms) {
  if (!MG) return 0;
  const id = setTimeout(() => {
    if (!MG || MG.done) return;
    fn();
  }, ms);
  MG.timeouts.push(id);
  return id;
}
function mgCancel(id) {
  if (!id) return;
  clearTimeout(id);
  if (MG && MG.timeouts) MG.timeouts = MG.timeouts.filter((x) => x !== id);
}
function mgClearTimers() {
  if (!MG) return;
  (MG.timeouts || []).forEach(clearTimeout);
  MG.timeouts = [];
}

function mgSettle(win, msg) {
  if (!MG || MG.done) return;
  MG.done = true;
  const test = !!MG.test;
  cancelAnimationFrame(MG.raf);
  mgClearTimers();
  const p = $('#mgPanel');
  p.classList.add(win ? 'win' : 'lose');
  const flash = win ? (test ? '✅ 성공!' : '성공! 필살기 발동!') : (msg || (test ? '❌ 실패!' : '실패…'));
  $('#mgBody').innerHTML = `<div class="mg-flash ${win ? 'win' : 'lose'}">${flash}</div>`;
  if (win) SFX.mgWin(); else SFX.mgLose();
  if (!test) {
    // 🧪 테스트 모드는 세이브·재화·전투 기록을 건드리지 않는다
    save.mgPlays = (save.mgPlays || 0) + 1;
    if (win) save.mgWins = (save.mgWins || 0) + 1;
    saveGame();
  }
  const res = MG.resolve;
  setTimeout(() => {
    const panel = $('#mgPanel');
    panel.classList.add('hidden');
    panel.classList.remove('win', 'lose');
    $('#mgBody').innerHTML = '';
    MG = null;
    if (test) mgPanelToTest(false);
    else restoreBattleBtn();
    res(win);
  }, 620);
}

function mgForceClose() {
  if (!MG) return;
  const res = MG.resolve;
  const test = !!MG.test;
  MG.done = true;
  cancelAnimationFrame(MG.raf);
  mgClearTimers();
  MG = null;
  const p = $('#mgPanel');
  $('#mgBody').innerHTML = '';
  p.classList.add('hidden');
  p.classList.remove('win', 'lose');
  if (test) mgPanelToTest(false);
  else restoreBattleBtn();
  res(false);
}

/* 미니게임이 끝나면 주사위/전투 버튼 상태를 되돌린다 */
function restoreBattleBtn() {
  if (battleActive) setMainBtn('⚔️ 자동 전투 중', true);
  else setBusy(false);
}

function playMinigame(forceType, opts) {
  if (MG) return Promise.resolve(false);
  return new Promise((resolve) => {
    // opts.test = 🧪 로비 미니게임 테스트(세이브·전투 상태 무관), opts.tier = 테스트할 난이도(1~4)
    const test = !!(opts && opts.test);
    if (test && !(forceType && MG_INFO[forceType])) { resolve(false); return; }
    const type = forceType && MG_INFO[forceType] ? forceType : pick(MG_KEYS);
    const info = MG_INFO[type];
    const tier = test ? clamp(Math.round(opts.tier) || 1, 1, 4) : mgTierNow();
    // 말차개굴 패시브: 미니게임 제한시간 +1.5초 (14종 모두 적용 · 테스트 모드는 기본 제한시간)
    const limit = info.limits[tier - 1] + (test ? 0 : (getStats().mgBonus || 0));
    MG = { type, tier, test, done: false, raf: 0, resolve, limit, timeouts: [], timer: null };
    if (test) mgPanelToTest(true);
    mgShow(info, limit, tier);
    mgTimer(limit, () => mgSettle(false, '⏱ 시간 초과!'));
    SFX.mgStart();
    switch (type) {
      case 'mine': mgBuildMine(); break;
      case 'math': mgBuildMath(); break;
      case 'pairs': mgBuildPairs(); break;
      case 'seq': mgBuildSeq(); break;
      case 'color': mgBuildColor(); break;
      case 'mole': mgBuildMole(); break;
      case 'simon': mgBuildSimon(); break;
      case 'odd': mgBuildOdd(); break;
      case 'arrow': mgBuildArrow(); break;
      case 'luck3': mgBuildLuck3(); break;
      case 'beat': mgBuildBeat(); break;
      case 'sudoku': mgBuildSudoku(); break;
      case 'shape': mgBuildShape(); break;
      case 'pipe': mgBuildPipe(); break;
    }
    mgFitPanel();                       // 내용이 붙은 뒤 한 번 더(짧은 화면에서 컨테이너가 흔들리는 경우 보정)
    requestAnimationFrame(mgFitPanel);
  });
}

function mgNote(text) {
  const el = $('#mgNote');
  if (el) el.textContent = text;
}
function mgShuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function mgBadFlash(el) {
  if (!el) return;
  el.classList.remove('bad');
  void el.offsetWidth;
  el.classList.add('bad');
}

/* ---- 1) 💣 미니 지뢰찾기 — tier1 3×3(지뢰2·안전3) / tier2 3×3(지뢰3·안전3) / tier3 4×4(지뢰4·안전4) / tier4 5×5(지뢰7·안전5) ---- */
function mgMineCount(i) {
  const m = MG.mine;
  const N = m.N;
  const r = Math.floor(i / N);
  const c = i % N;
  let n = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const y = r + dr;
      const x = c + dc;
      if (y < 0 || y >= N || x < 0 || x >= N) continue;
      if (m.mines.includes(y * N + x)) n++;
    }
  }
  return n;
}
function mgMineReveal(i, hint) {
  const el = $(`#mgMine .mn-cell[data-i="${i}"]`);
  if (!el) return;
  el.classList.add('open');
  if (hint) el.classList.add('hintcell');
  const n = mgMineCount(i);
  el.textContent = String(n);
  el.classList.add('n' + n);
}
function mgBuildMine() {
  const tier = MG.tier;
  const N = tier === 4 ? 5 : tier === 3 ? 4 : 3;
  const mineN = tier === 1 ? 2 : tier === 2 ? 3 : tier === 3 ? 4 : 7;
  const need = tier === 1 ? 3 : tier === 2 ? 3 : tier === 3 ? 4 : 5;
  const idxs = mgShuffle(Array.from({ length: N * N }, (_, i) => i));
  const mines = idxs.slice(0, mineN);
  const safe = idxs.slice(mineN);
  const hint = pick(safe);
  MG.mine = { N, mines, safe, hint, opened: new Set(), need };
  const width = N === 5 ? 200 : N === 4 ? 176 : 150;
  $('#mgBody').innerHTML = `<div class="mg-mine" id="mgMine" style="grid-template-columns:repeat(${N},1fr);width:min(100%,${width}px)"></div>
    <div class="mg-note" id="mgNote">안전 0/${need} · 지뢰 ${mineN}개</div>`;
  const grid = $('#mgMine');
  for (let i = 0; i < N * N; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mn-cell';
    b.dataset.i = i;
    b.addEventListener('click', () => mgMineTap(i));
    grid.appendChild(b);
  }
  mgMineReveal(hint, true);
}
function mgMineTap(i) {
  if (!MG || MG.done || !MG.mine) return;
  const m = MG.mine;
  if (m.opened.has(i) || i === m.hint) return;
  if (m.mines.includes(i)) {
    m.mines.forEach((mi) => {
      const el = $(`#mgMine .mn-cell[data-i="${mi}"]`);
      if (el) { el.classList.add('mine'); el.textContent = '💣'; }
    });
    SFX.mgBad();
    shake($('#mgPanel'), 6);
    mgSettle(false, '💥 지뢰를 밟았어요!');
    return;
  }
  m.opened.add(i);
  mgMineReveal(i, false);
  SFX.mgGood();
  if (m.opened.size >= m.need) { mgSettle(true); return; }
  mgNote(`안전 ${m.opened.size}/${m.need} · ${m.need - m.opened.size}개 더!`);
}

/* ---- 2) ➗ 사칙연산 퀴즈 — tier1 한 자리 덧·뺄셈 / tier2 두 자리·곱셈 / tier3 3항 복합 식·나눗셈 / tier4 4항 혼합 연산 ---- */
function mgMathProblem(tier) {
  if (tier === 1) {
    if (Math.random() < 0.5) {
      const a = ri(1, 9), b = ri(1, 9);
      return { text: `${a} + ${b}`, ans: a + b };
    }
    const a = ri(2, 9), b = ri(1, a - 1);
    return { text: `${a} − ${b}`, ans: a - b };
  }
  if (tier === 2) {
    const k = ri(0, 2);
    if (k === 0) { const a = ri(10, 49), b = ri(10, 39); return { text: `${a} + ${b}`, ans: a + b }; }
    if (k === 1) { const a = ri(25, 99), b = ri(10, 24); return { text: `${a} − ${b}`, ans: a - b }; }
    const a = ri(2, 9), b = ri(2, 9);
    return { text: `${a} × ${b}`, ans: a * b };
  }
  if (tier === 4) {
    // 4단계: 4항 혼합 식 · 괄호 · 곱셈/나눗셈 우선 (모두 양의 정수 답)
    const k = ri(0, 4);
    if (k === 0) { const a = ri(3, 9), b = ri(3, 9), c = ri(10, 40), d = ri(5, 30); return { text: `${a} × ${b} + ${c} − ${d}`, ans: a * b + c - d }; }
    if (k === 1) { const a = ri(12, 28), b = ri(8, 19), c = ri(2, 6); return { text: `(${a} + ${b}) × ${c}`, ans: (a + b) * c }; }
    if (k === 2) { const a = ri(4, 9), b = ri(4, 9), c = ri(2, 8), d = ri(2, 8); const p = a * b, q = c * d; return { text: `${a} × ${b} ${p >= q ? '−' : '+'} ${c} × ${d}`, ans: p >= q ? p - q : p + q }; }
    if (k === 3) { const c = ri(2, 6), q = ri(3, 9), e = ri(2, 6), w = ri(2, 9); return { text: `${c * q} ÷ ${c} + ${e} × ${w}`, ans: q + e * w }; }
    const a = ri(2, 9), b = ri(2, 9), c = ri(2, 9), d = ri(8, 30);
    return { text: `${d} + ${a} × ${b} − ${c}`, ans: d + a * b - c };
  }
  const k = ri(0, 4);
  if (k === 0) { const a = ri(2, 9), b = ri(2, 9), c = ri(1, 20); return { text: `${a} × ${b} + ${c}`, ans: a * b + c }; }
  if (k === 1) { const a = ri(2, 9), b = ri(2, 9); const c = ri(1, Math.max(1, Math.min(19, a * b - 1))); return { text: `${a} × ${b} − ${c}`, ans: a * b - c }; }
  if (k === 2) { const a = ri(25, 50), b = ri(15, 40); const c = ri(1, Math.min(30, a + b - 1)); return { text: `${a} + ${b} − ${c}`, ans: a + b - c }; }
  if (k === 3) { const c = ri(2, 6), q = ri(2, 9), d = ri(1, 20); return { text: `${c * q} ÷ ${c} + ${d}`, ans: q + d }; }
  const c = ri(2, 5), q = ri(2, 7), d = ri(2, 6);
  return { text: `${c * q} ÷ ${c} × ${d}`, ans: q * d };
}
function mgBuildMath() {
  const p = mgMathProblem(MG.tier);
  const opts = new Set([p.ans]);
  const maxDelta = MG.tier === 4 ? 24 : 9;
  let guard = 0;
  while (opts.size < 4 && guard++ < 120) {
    const delta = ri(1, maxDelta) * (Math.random() < 0.5 ? -1 : 1) + (Math.random() < (MG.tier === 4 ? 0.5 : 0.3) ? ri(1, 6) * 10 : 0);
    const d = p.ans + delta;
    if (d > 0 && d !== p.ans) opts.add(d);
  }
  while (opts.size < 4) opts.add(p.ans + opts.size * 3 + 1);
  const list = mgShuffle(Array.from(opts));
  MG.math = { ans: p.ans };
  $('#mgBody').innerHTML = `<div class="mg-q">${p.text} = ?</div>
    <div class="mg-opts" id="mgOpts">${list.map((v) => `<button type="button" class="mq-opt" data-v="${v}">${v}</button>`).join('')}</div>
    <div class="mg-note" id="mgNote">정답을 고르면 필살기!</div>`;
  $('#mgOpts').querySelectorAll('.mq-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!MG || MG.done || !MG.math) return;
      if (+btn.dataset.v === MG.math.ans) {
        SFX.mgGood();
        btn.classList.add('right');
        mgSettle(true);
      } else {
        btn.classList.add('wrong');
        btn.disabled = true;
        SFX.mgBad();
        mgNote('다시! 남은 보기에서 고르세요');
      }
    });
  });
}

/* ---- 3) 🃏 카드 짝 맞추기 — tier1 4장2쌍 / tier2 6장3쌍 / tier3 8장4쌍 / tier4 16장8쌍 ---- */
function mgPairsFace(i) {
  const p = MG && MG.pairs;
  const el = $(`#mgPairs .pr-card[data-i="${i}"]`);
  if (!p || !el) return;
  el.classList.add('open');
  el.textContent = p.deck[i].e;
}
function mgPairsTap(i) {
  if (!MG || MG.done || !MG.pairs) return;
  const p = MG.pairs;
  if (p.lock || p.matched.has(i)) return;
  const el = $(`#mgPairs .pr-card[data-i="${i}"]`);
  if (!el || el.classList.contains('open')) return;
  mgPairsFace(i);
  SFX.mgGood();
  if (p.first < 0) { p.first = i; return; }
  const a = p.first;
  const b = i;
  p.first = -1;
  if (p.deck[a].pi === p.deck[b].pi) {
    p.matched.add(a);
    p.matched.add(b);
    [a, b].forEach((x) => { const e = $(`#mgPairs .pr-card[data-i="${x}"]`); if (e) e.classList.add('matched'); });
    const need = p.deck.length / 2;
    mgNote(`짝 발견! ${p.matched.size / 2}/${need}쌍`);
    if (p.matched.size >= p.deck.length) mgSettle(true);
  } else {
    p.lock = true;
    SFX.mgBad();
    mgLater(() => {
      if (!MG || !MG.pairs) return;
      [a, b].forEach((x) => {
        const e = $(`#mgPairs .pr-card[data-i="${x}"]`);
        if (e) { e.classList.remove('open'); e.textContent = '?'; }
      });
      MG.pairs.lock = false;
    }, MG.tier === 4 ? 380 : 460);
  }
}
function mgBuildPairs() {
  const tier = MG.tier;
  const pairsN = tier === 1 ? 2 : tier === 2 ? 3 : tier === 3 ? 4 : 8;
  const total = pairsN * 2;
  const pool = mgShuffle(['🍎', '🍇', '🍓', '🍋', '🍑', '🥝', '🍒', '🍊']).slice(0, pairsN);
  const deck = [];
  pool.forEach((e, pi) => { deck.push({ e, pi }); deck.push({ e, pi }); });
  mgShuffle(deck);
  const cols = total === 4 ? 2 : total === 6 ? 3 : 4;
  MG.pairs = { deck, first: -1, lock: false, matched: new Set() };
  const pw = total === 4 ? 196 : total === 16 ? 214 : 208;
  $('#mgBody').innerHTML = `<div class="mg-pairs" id="mgPairs" style="grid-template-columns:repeat(${cols},1fr);width:min(100%,${pw}px)"></div>
    <div class="mg-note" id="mgNote">같은 그림 카드 2장을 찾으세요 · 0/${pairsN}쌍</div>`;
  const grid = $('#mgPairs');
  deck.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pr-card';
    b.dataset.i = i;
    b.textContent = '?';
    b.addEventListener('click', () => mgPairsTap(i));
    grid.appendChild(b);
  });
}

/* ---- 4) 🔢 순서대로 누르기 — tier1 1~4 / tier2 1~6 / tier3 1~9 / tier4 1~12
   표기 3종(숫자·영어·한글)을 매 판 랜덤으로 고르고, 높은 단계는 한 판 안에서 혼용한다. ---- */
const MG_SEQ_WORDS = {
  en: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'],
  ko: ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열하나', '열둘'],
};
const MG_SEQ_TYPES = ['num', 'en', 'ko'];
const MG_SEQ_TYPE_NAME = { num: '숫자', en: '영어', ko: '한글' };
function mgSeqLabel(v, type) {
  if (type === 'en') return MG_SEQ_WORDS.en[v - 1];
  if (type === 'ko') return MG_SEQ_WORDS.ko[v - 1];
  return String(v);
}
function mgSeqTap(v, btn) {
  if (!MG || MG.done || !MG.seq) return;
  const s = MG.seq;
  if (v === s.next) {
    btn.classList.add('done');
    btn.disabled = true;
    SFX.mgGood();
    s.next++;
    if (s.next > s.n) { mgNote('완료!'); mgSettle(true); return; }
    mgNote(mgSeqProgress(s));
  } else {
    SFX.mgBad();
    mgBadFlash(btn);
  }
}
function mgSeqProgress(s) {
  return `${s.mixed ? '표기가 섞여 있어요! ' : ''}1부터 순서대로 (${s.next - 1}/${s.n})`;
}
function mgBuildSeq() {
  const tier = MG.tier;
  const n = tier === 1 ? 4 : tier === 2 ? 6 : tier === 3 ? 9 : 12;
  const cols = n === 4 ? 2 : n === 12 ? 4 : 3;
  /* 표기 타입 — 1단계: 한 가지 / 2단계: 기본 + 2칸 혼용 / 3단계: 전부 혼용 / 4단계: 12칸 전부 혼용 */
  const base = pick(MG_SEQ_TYPES);
  const others = MG_SEQ_TYPES.filter((t) => t !== base);
  const types = Array(n).fill(base);
  if (tier >= 2) {
    const mix = tier >= 3 ? n : Math.max(2, Math.round(n / 3));
    mgShuffle(Array.from({ length: n }, (_, i) => i)).slice(0, mix).forEach((i) => {
      types[i] = tier >= 3 ? pick(MG_SEQ_TYPES) : pick(others);
    });
    if (new Set(types).size === 1) types[0] = others[0]; // 3·4단계에서 우연히 한 표기만 나오면 혼용 보장
  }
  const nums = mgShuffle(Array.from({ length: n }, (_, i) => i + 1));
  MG.seq = { n, next: 1, types, mixed: new Set(types).size > 1 };
  const cells = nums.map((v) => {
    const type = types[v - 1];
    const label = mgSeqLabel(v, type);
    const w = label.length >= 5 ? 5 : label.length >= 3 ? 3 : 2;
    return `<button type="button" class="sq-cell sq-w${w}" data-v="${v}" data-t="${type}" aria-label="${label} (${v})">${label}</button>`;
  });
  const sw = n === 4 ? 156 : n === 12 ? 236 : 196;
  $('#mgBody').innerHTML = `<div class="mg-seq" id="mgSeq" style="grid-template-columns:repeat(${cols},1fr);width:min(100%,${sw}px)">${cells.join('')}</div>
    <div class="mg-note" id="mgNote">${MG.seq.mixed ? '표기가 섞여 있어요! ' : `${MG_SEQ_TYPE_NAME[base]} 표기! `}1부터 순서대로 누르세요.</div>`;
  $('#mgSeq').querySelectorAll('.sq-cell').forEach((b) => b.addEventListener('click', () => mgSeqTap(+b.dataset.v, b)));
}

/* ---- 5) 🎨 다른 색 칸 찾기 — tier1 2×2 / tier2 3×3 / tier3 4×4 / tier4 5×5(극미세 색 차이)
   v10: 오답 기회 3번 — 틀릴 때마다 남은 기회(3→2→1)를 표시하고 3번째 오답은 즉시 실패 ---- */
const MG_COLOR_CHANCES = 3;
function mgColorTap(i, btn) {
  if (!MG || MG.done || !MG.color) return;
  const c = MG.color;
  if (i === c.target) {
    SFX.mgGood();
    btn.classList.add('right');
    mgSettle(true);
    return;
  }
  SFX.mgBad();
  mgBadFlash(btn);
  btn.classList.add('wrong');
  btn.disabled = true;
  c.chances = Math.max(0, c.chances - 1);
  c.wrong = (c.wrong || 0) + 1;
  if (c.chances <= 0) {
    shake($('#mgPanel'), 6);
    mgSettle(false, '❌ 기회 3번을 모두 썼어요!');
  } else {
    mgNote(`❌ 틀렸어요! 남은 기회 ${c.chances}/${MG_COLOR_CHANCES}`);
  }
}
function mgBuildColor() {
  const tier = MG.tier;
  const N = tier === 1 ? 2 : tier === 2 ? 3 : tier === 3 ? 4 : 5;
  const diff = tier === 1 ? 17 : tier === 2 ? 10 : tier === 3 ? 5.5 : 3.2;
  const h = ri(0, 359), sat = ri(62, 84), l = ri(46, 62);
  const l2 = clamp(l + (Math.random() < 0.5 ? diff : -diff), 26, 82);
  const target = ri(0, N * N - 1);
  MG.color = { N, target, chances: MG_COLOR_CHANCES, wrong: 0 };
  const w = N === 2 ? 132 : N === 3 ? 156 : N === 4 ? 168 : 188;
  const cells = [];
  for (let i = 0; i < N * N; i++) {
    const bg = `hsl(${h} ${sat}% ${i === target ? l2 : l}%)`;
    cells.push(`<button type="button" class="cl-cell" data-i="${i}" data-target="${i === target ? 1 : 0}" style="background:${bg}"></button>`);
  }
  $('#mgBody').innerHTML = `<div class="mg-color" id="mgColor" style="grid-template-columns:repeat(${N},1fr);width:min(100%,${w}px)">${cells.join('')}</div>
    <div class="mg-note" id="mgNote">다른 색 1칸을 찾아 누르세요! · 기회 ${MG_COLOR_CHANCES}번</div>`;
  $('#mgColor').querySelectorAll('.cl-cell').forEach((b) => b.addEventListener('click', () => mgColorTap(+b.dataset.i, b)));
}

/* ---- 6) 🔨 몬스터 두더지 잡기 — tier1 3마리 / tier2 5마리 / tier3 7마리 + 💣 / tier4 9마리 + 💣 6개 · 빠른 속도 ---- */
function mgMoleNext() {
  if (!MG || MG.done || !MG.mole) return;
  const m = MG.mole;
  if (m.caught >= m.need) return;
  if (!m.queue.length) m.queue.push('mole');
  const kind = m.queue.shift();
  let h = ri(0, 8);
  let guard = 0;
  while (h === m.lastHole && guard++ < 12) h = ri(0, 8);
  m.lastHole = h;
  const el = $(`#mgMole .ml-hole[data-h="${h}"]`);
  if (!el) return;
  m.active = { h, kind };
  el.className = 'ml-hole up ' + kind;
  el.dataset.kind = kind;
  el.textContent = kind === 'mole' ? '👾' : '💣';
  m.timerId = mgLater(() => {
    if (!MG || !MG.mole || !MG.mole.active || MG.mole.active.h !== h) return;
    const cur = $(`#mgMole .ml-hole[data-h="${h}"]`);
    if (cur) { cur.className = 'ml-hole'; cur.textContent = ''; delete cur.dataset.kind; }
    if (kind === 'mole') m.queue.push('mole');   // 놓친 몬스터는 다시 기회
    m.active = null;
    m.timerId = mgLater(mgMoleNext, m.gap || 110);
  }, m.upTime);
}
function mgMoleTap(h) {
  if (!MG || MG.done || !MG.mole) return;
  const m = MG.mole;
  const el = $(`#mgMole .ml-hole[data-h="${h}"]`);
  if (!el || !el.classList.contains('up')) return;
  const kind = el.dataset.kind;
  if (kind === 'bomb') {
    SFX.mgBad();
    shake($('#mgPanel'), 6);
    mgSettle(false, '💥 폭탄을 눌렀어요!');
    return;
  }
  m.caught++;
  mgCancel(m.timerId);
  m.active = null;
  SFX.mgGood();
  el.className = 'ml-hole caught';
  el.textContent = '💥';
  delete el.dataset.kind;
  mgNote(`몬스터 ${m.caught}/${m.need} 잡기${m.bombs ? ' · 💣는 누르면 실패!' : ''}`);
  if (m.caught >= m.need) { mgSettle(true); return; }
  mgLater(() => {
    if (!MG || !MG.mole) return;
    el.className = 'ml-hole';
    el.textContent = '';
  }, 200);
  m.timerId = mgLater(mgMoleNext, m.catchGap || 230);
}
function mgBuildMole() {
  const tier = MG.tier;
  const need = tier === 1 ? 3 : tier === 2 ? 5 : tier === 3 ? 7 : 9;
  const bombs = tier >= 3;
  const bombN = tier === 3 ? 4 : 6;
  const upTime = tier === 1 ? 780 : tier === 2 ? 720 : tier === 3 ? 640 : 520;
  const gap = tier === 4 ? 120 : 110;
  const catchGap = tier === 4 ? 170 : 230;
  const queue = [];
  for (let i = 0; i < need; i++) queue.push('mole');
  if (bombs) { for (let i = 0; i < bombN; i++) queue.push('bomb'); }
  mgShuffle(queue);
  if (queue[0] === 'bomb') { const mi = queue.indexOf('mole'); if (mi > 0) { [queue[0], queue[mi]] = [queue[mi], queue[0]]; } }
  MG.mole = { need, caught: 0, bombs, upTime, queue, active: null, lastHole: -1, timerId: 0, gap, catchGap };
  $('#mgBody').innerHTML = `<div class="mg-mole" id="mgMole">${Array.from({ length: 9 }, (_, i) => `<button type="button" class="ml-hole" data-h="${i}"></button>`).join('')}</div>
    <div class="mg-note" id="mgNote">몬스터 0/${need} 잡기${bombs ? ' · 💣는 누르면 실패!' : ''}</div>`;
  $('#mgMole').querySelectorAll('.ml-hole').forEach((el) => el.addEventListener('click', () => mgMoleTap(+el.dataset.h)));
  mgMoleNext();
}

/* ---- 7) 💡 반짝이 순서 기억 — tier1 3칸 / tier2 4칸 / tier3 5칸 / tier4 7칸(빠른 반짝임) ---- */
function mgSimonDemo() {
  const s = MG && MG.simon;
  if (!s) return;
  s.phase = 'demo';
  mgTimerSet(false);
  $('#mgSimon').querySelectorAll('.sm-pad').forEach((el) => el.classList.remove('lit', 'bad'));
  mgNote(`잘 보고 기억하세요… (${s.seq.length}칸)`);
  const step = s.step;
  s.seq.forEach((p, i) => {
    mgLater(() => {
      const el = $(`#mgSimon .sm-pad[data-p="${p}"]`);
      if (el) { el.classList.add('lit'); SFX.tone(440 + p * 130, 0.14, 'triangle', 0.12); }
      mgLater(() => { if (el) el.classList.remove('lit'); }, s.litMs);
    }, 350 + i * step);
  });
  mgLater(() => {
    if (!MG || !MG.simon) return;
    MG.simon.phase = 'input';
    MG.simon.idx = 0;
    mgTimerSet(true);
    mgNote(`순서대로 눌러 보세요! 0/${MG.simon.seq.length}`);
  }, 350 + s.seq.length * step + 250);
}
function mgSimonTap(p) {
  if (!MG || MG.done || !MG.simon) return;
  const s = MG.simon;
  if (s.phase !== 'input') return;
  const el = $(`#mgSimon .sm-pad[data-p="${p}"]`);
  if (p === s.seq[s.idx]) {
    SFX.mgGood();
    if (el) {
      el.classList.add('lit');
      mgLater(() => { if (el) el.classList.remove('lit'); }, 170);
    }
    s.idx++;
    mgNote(`순서대로 눌러 보세요! ${s.idx}/${s.seq.length}`);
    if (s.idx >= s.seq.length) mgSettle(true);
  } else {
    SFX.mgBad();
    mgBadFlash(el);
    mgSettle(false, '🙈 순서가 달라요!');
  }
}
function mgBuildSimon() {
  const tier = MG.tier;
  const len = tier === 1 ? 3 : tier === 2 ? 4 : tier === 3 ? 5 : 7;
  const step = tier === 4 ? 390 : 470;
  const litMs = tier === 4 ? 230 : 270;
  const pads = ['#ff5d7a', '#ffd23d', '#57e39b', '#5aa9ff'];
  const seq = Array.from({ length: len }, () => ri(0, 3));
  if (len > 1 && seq.every((v) => v === seq[0])) seq[0] = (seq[0] + 1) % 4;
  MG.simon = { seq, pads, phase: 'demo', idx: 0, step, litMs };
  $('#mgBody').innerHTML = `<div class="mg-simon" id="mgSimon">${pads.map((c, i) => `<button type="button" class="sm-pad" data-p="${i}" style="--pad:${c}"></button>`).join('')}</div>
    <div class="mg-note" id="mgNote">잘 보고 기억하세요… (${len}칸)</div>`;
  $('#mgSimon').querySelectorAll('.sm-pad').forEach((el) => el.addEventListener('click', () => mgSimonTap(+el.dataset.p)));
  mgTimerSet(false);
  mgSimonDemo();
}

/* ---- 8) 🔍 숨은 다른 그림 찾기 — tier1 3×3 / tier2 4×4 / tier3 5×4 / tier4 5×5
   모든 쌍은 '언뜻 보면 같은' 비슷한 그림. 위 단계일수록 차이가 미세하다. ---- */
const MG_ODD_SETS = {
  1: [ // 1단계 — 같은 계열이라 헷갈리지만 색·모양 차이가 보이는 쌍
    ['🐶', '🐱'], ['🐻', '🐼'], ['🌸', '🌺'], ['🍓', '🍒'],
    ['🍇', '🫐'], ['🍊', '🍋'], ['🐸', '🐢'], ['🌙', '⭐'],
  ],
  2: [ // 2단계 — 색·세부만 살짝 다른 쌍
    ['😊', '☺️'], ['😐', '😑'], ['🍎', '🍅'], ['🐝', '🐞'],
    ['🌧️', '⛈️'], ['♠️', '♣️'], ['🐱', '😺'], ['❤️', '🧡'],
    ['⭐', '🌟'], ['🌕', '🌖'], ['大', '太'], ['士', '土'],
  ],
  3: [ // 3단계 — 한 획·한 시간 차이
    ['😀', '😃'], ['🕐', '🕑'], ['🔒', '🔓'], ['☘️', '🍀'],
    ['王', '玉'], ['日', '目'], ['大', '太'], ['士', '土'],
  ],
  4: [ // 4단계 — 한 획만 살짝 다른 극미세 쌍 (5×5)
    ['士', '土'], ['日', '目'], ['王', '玉'], ['己', '已'],
    ['未', '末'], ['大', '太'], ['白', '自'], ['入', '人'],
    ['😀', '😃'], ['🔒', '🔓'], ['🌕', '🌖'], ['🕐', '🕑'],
  ],
};
function mgOddTap(i, btn) {
  if (!MG || MG.done || !MG.odd) return;
  if (i === MG.odd.target) {
    SFX.mgGood();
    btn.classList.add('right');
    mgSettle(true);
  } else {
    SFX.mgBad();
    mgBadFlash(btn);
  }
}
function mgBuildOdd() {
  const tier = MG.tier;
  const cols = tier === 1 ? 3 : tier === 2 ? 4 : 5;
  const rows = tier === 1 ? 3 : tier === 2 ? 4 : tier === 3 ? 4 : 5;
  const total = cols * rows;
  const sets = MG_ODD_SETS[tier] || MG_ODD_SETS[1];
  const [base, other] = pick(sets);
  const target = ri(0, total - 1);
  MG.odd = { target, cols, base, other, tier };
  const cells = [];
  for (let i = 0; i < total; i++) cells.push(`<button type="button" class="od-cell" data-i="${i}" data-odd="${i === target ? 1 : 0}">${i === target ? other : base}</button>`);
  $('#mgBody').innerHTML = `<div class="mg-odd od-c${cols}" id="mgOdd" style="grid-template-columns:repeat(${cols},1fr)">${cells.join('')}</div>
    <div class="mg-note" id="mgNote">아주 비슷한 그림 사이에 다른 그림 1개! 잘 찾아보세요.</div>`;
  $('#mgOdd').querySelectorAll('.od-cell').forEach((b) => b.addEventListener('click', () => mgOddTap(+b.dataset.i, b)));
}

/* ---- 9) 🧭 화살표 방향 누르기 — tier1 4개 / tier2 6개 / tier3 8개 / tier4 12개 ---- */
const MG_ARROW_ICO = { up: '↑', down: '↓', left: '←', right: '→' };
const MG_ARROW_LABEL = { up: '위', down: '아래', left: '왼쪽', right: '오른쪽' };
function mgArrowTap(d, btn) {
  if (!MG || MG.done || !MG.arrow) return;
  const a = MG.arrow;
  if (d === a.seq[a.idx]) {
    SFX.mgGood();
    const chip = $(`#mgArrows .ar-chip[data-i="${a.idx}"]`);
    if (chip) { chip.classList.add('done'); chip.classList.remove('cur'); }
    a.idx++;
    const next = $(`#mgArrows .ar-chip[data-i="${a.idx}"]`);
    if (next) next.classList.add('cur');
    if (a.idx >= a.seq.length) { mgSettle(true); return; }
    mgNote(`화살표 순서대로! ${a.idx}/${a.seq.length}`);
  } else {
    SFX.mgBad();
    mgBadFlash(btn);
  }
}
function mgBuildArrow() {
  const tier = MG.tier;
  const n = tier === 1 ? 4 : tier === 2 ? 6 : tier === 3 ? 8 : 12;
  const dirs = ['up', 'down', 'left', 'right'];
  const seq = Array.from({ length: n }, () => pick(dirs));
  MG.arrow = { seq, idx: 0 };
  $('#mgBody').innerHTML = `<div class="mg-arrows" id="mgArrows">${seq.map((d, i) => `<span class="ar-chip${i === 0 ? ' cur' : ''}" data-i="${i}">${MG_ARROW_ICO[d]}</span>`).join('')}</div>
    <div class="mg-dpad" id="mgDpad">${['up', 'left', 'down', 'right'].map((d) => `<button type="button" class="ar-btn" data-d="${d}" aria-label="${MG_ARROW_LABEL[d]} 화살표">${MG_ARROW_ICO[d]}</button>`).join('')}</div>
    <div class="mg-note" id="mgNote">표시된 화살표를 순서대로 방향 버튼으로 누르세요! 0/${n}</div>`;
  $('#mgDpad').querySelectorAll('.ar-btn').forEach((b) => b.addEventListener('click', () => mgArrowTap(b.dataset.d, b)));
}

/* ---- 10) 🎴 운빨 3카드 뽑기 — tier1~2 3장(성공2·꽝1) / tier3 4장(성공2·꽝2) / tier4 5장(성공2·꽝3), 완전 랜덤
   v10: 카드를 고르면 반드시 뒤집기(flip) 연출로 앞면에 🎉 성공! / 💣 꽝! 을 보여 준 뒤 결과를 확정한다 ---- */
const MG_LUCK_FLIP_MS = 700;
function mgLuckTap(i, btn) {
  if (!MG || MG.done || !MG.luck3 || MG.luck3.picked) return;
  const l = MG.luck3;
  l.picked = true;
  const kind = l.cards[i];
  l.revealed = kind;
  l.pickIndex = i;
  const front = btn.querySelector('.lk-front') || btn;
  front.textContent = kind === 'good' ? '🎉 성공!' : '💣 꽝!';
  btn.classList.add('flip', kind);
  btn.dataset.flipped = '1';
  btn.disabled = false;
  SFX.ui();
  mgNote('카드를 뒤집는 중…');
  // 카드가 완전히 뒤집혀 앞면이 보인 뒤(짧은 딜레이) 성공/실패를 확정
  l.endTimer = mgLater(() => {
    if (!MG || !MG.luck3) return;
    if (kind === 'good') { SFX.mgGood(); mgSettle(true); }
    else { SFX.mgBad(); mgSettle(false, '💣 꽝… 운이 없었어요!'); }
  }, MG_LUCK_FLIP_MS);
}
function mgBuildLuck3() {
  const tier = MG.tier;
  const n = tier === 4 ? 5 : tier === 3 ? 4 : 3;
  const bad = n - 2;
  const cards = mgShuffle(Array.from({ length: n }, (_, i) => (i < 2 ? 'good' : 'bad')));
  MG.luck3 = { cards, picked: false, revealed: null, pickIndex: -1, endTimer: 0 };
  const lw = n === 5 ? 262 : n === 4 ? 214 : 200;
  $('#mgBody').innerHTML = `<div class="mg-luck lk-n${n}" id="mgLuck" style="grid-template-columns:repeat(${n},1fr);width:min(100%,${lw}px)">${cards.map((c, i) => `<button type="button" class="lk-card" data-i="${i}" data-kind="${c}"><span class="lk-inner"><span class="lk-face lk-back">🎴</span><span class="lk-face lk-front"></span></span></button>`).join('')}</div>
    <div class="mg-note" id="mgNote">운빨! 카드를 골라 보세요 · 성공 2 · 꽝 ${bad}</div>`;
  $('#mgLuck').querySelectorAll('.lk-card').forEach((b) => b.addEventListener('click', () => mgLuckTap(+b.dataset.i, b)));
}

/* ---- 11) 🥁 리듬 박자 따라 치기 — 시범 리듬을 먼저 보여 주고, 2번 중 1번 성공 (허용 오차 tier1~3 ±260ms · tier4 ±200ms)
   v10: 20가지 리듬 패턴(기본 박자·엇박·2/3연타·쉼표 변주 등)을 매 판 랜덤 출제.
   패턴 u 의 숫자는 기본 박(1단위 = 280ms · 4단계 260ms) 배수이며, 필요한 박자 간격 수(beats-1)만큼 반복 확장한다.
   박자 수(4/5/6/7박)와 허용 오차는 기존 난이도를 그대로 유지한다. ---- */
const MG_BEAT_TOL = 260;
const MG_BEAT_PATTERNS = [
  { id: 'basic',   name: '기본 박자',        u: [2] },
  { id: 'dbl',     name: '2연타',           u: [1, 1, 2] },
  { id: 'tri',     name: '3연타',           u: [1, 1, 1, 2] },
  { id: 'backdbl', name: '뒤 2연타',        u: [2, 1, 1] },
  { id: 'off',     name: '엇박 교대',        u: [2, 1, 2, 1] },
  { id: 'fastst',  name: '빠른 시작',        u: [1, 2, 2] },
  { id: 'lateend', name: '늦은 마무리',      u: [2, 2, 1] },
  { id: 'lg',      name: '긴박-기본',        u: [3, 2] },
  { id: 'gl',      name: '기본-긴박(쉼표)',  u: [2, 3] },
  { id: 'dblr',    name: '2연타+쉼표',       u: [1, 1, 3] },
  { id: 'midr',    name: '사이 쉼표',        u: [1, 3, 1] },
  { id: 'lgf',     name: '긴박-기본-빠름',   u: [3, 2, 1] },
  { id: 'fgl',     name: '빠름-기본-긴박',   u: [1, 2, 3] },
  { id: 'glf',     name: '기본-긴박-빠름',   u: [2, 3, 1] },
  { id: 'fg2',     name: '빠름-기본 2박',    u: [1, 2] },
  { id: 'lfalt',   name: '긴박-빠름 교대',   u: [3, 1] },
  { id: 'flg',     name: '빠름-긴박-기본',   u: [1, 3, 2] },
  { id: 'fll',     name: '빠름 뒤 연속 긴박', u: [1, 3, 3] },
  { id: 'gfl',     name: '기본-빠름-긴박',   u: [2, 1, 3] },
  { id: 'ggl',     name: '기본-기본-긴박',   u: [2, 2, 3] },
];
function mgBeatPatternGaps(pat, beats, tier) {
  const unit = tier >= 4 ? 260 : 280;
  const G = Math.max(1, beats - 1);
  return Array.from({ length: G }, (_, i) => pat.u[i % pat.u.length] * unit);
}
function mgBeatArmWatchdog() {
  const b = MG && MG.beat;
  if (!b) return;
  mgCancel(b.wd);
  const exp = b.gaps[b.hit - 1];
  b.wd = mgLater(() => {
    if (!MG || !MG.beat) return;
    const b2 = MG.beat;
    if (b2.phase === 'input') { b2.wd = 0; mgBeatFail('박자를 놓쳤어요!'); }
  }, exp + (b.tol || MG_BEAT_TOL) + 90);
}
function mgBeatStartDemo() {
  const b = MG && MG.beat;
  if (!b) return;
  mgCancel(b.wd);
  b.wd = 0;
  b.phase = 'demo';
  b.hit = 0;
  b.lastTap = 0;
  mgTimerSet(false);
  const wrap = $('#mgBeatDots');
  if (wrap) wrap.querySelectorAll('.bt-dot').forEach((d) => d.classList.remove('lit', 'done'));
  const tapBtn = $('#mgBeatTap');
  if (tapBtn) tapBtn.disabled = true;
  mgNote(`🔊 시범 리듬을 잘 들어 보세요! (${b.beats}박)`);
  let t = 520;
  for (let i = 0; i < b.beats; i++) {
    if (i > 0) t += b.gaps[i - 1];
    const at = t;
    mgLater(() => {
      if (!MG || !MG.beat) return;
      const el = $(`#mgBeatDots .bt-dot[data-i="${i}"]`);
      if (el) { el.classList.add('lit'); }
      SFX.tone(620 + (i % 2) * 140, 0.1, 'triangle', 0.14);
      mgLater(() => { if (el) el.classList.remove('lit'); }, 150);
    }, at);
  }
  mgLater(() => {
    if (!MG || !MG.beat) return;
    const b2 = MG.beat;
    b2.phase = 'input';
    b2.hit = 0;
    b2.lastTap = 0;
    if (tapBtn) tapBtn.disabled = false;
    mgTimerSet(true);
    mgNote(`이제 따라 치세요! 기회 ${b2.chances}/2` + (b2.chances === 1 ? ' — 마지막 기회!' : ''));
  }, t + 520);
}
function mgBeatFail(reason) {
  if (!MG || MG.done || !MG.beat) return;
  const b = MG.beat;
  if (b.phase !== 'input') return;
  b.phase = 'fail';
  mgCancel(b.wd);
  b.wd = 0;
  mgTimerSet(false);
  b.chances--;
  SFX.mgBad();
  const tapBtn = $('#mgBeatTap');
  if (tapBtn) tapBtn.disabled = true;
  if (b.chances <= 0) { mgSettle(false, '❌ 아쉬워요! 박자를 놓쳤어요'); return; }
  mgNote(`❌ ${reason} 남은 기회 ${b.chances}/2 — 시범을 다시 들려드려요!`);
  mgLater(() => { if (MG && MG.beat) mgBeatStartDemo(); }, 900);
}
function mgBeatTap() {
  if (!MG || MG.done || !MG.beat) return;
  const b = MG.beat;
  if (b.phase !== 'input') return;
  const now = performance.now();
  if (b.hit === 0) {
    b.hit = 1;
    b.lastTap = now;
    const dot = $('#mgBeatDots .bt-dot[data-i="0"]');
    if (dot) { dot.classList.add('done'); dot.classList.remove('lit'); }
    SFX.mgGood();
    mgNote(`좋아요! ${b.hit}/${b.beats}박`);
    mgBeatArmWatchdog();
    return;
  }
  const gap = now - b.lastTap;
  const exp = b.gaps[b.hit - 1];
  if (Math.abs(gap - exp) <= (b.tol || MG_BEAT_TOL)) {
    const d = $(`#mgBeatDots .bt-dot[data-i="${b.hit}"]`);
    if (d) { d.classList.add('done'); d.classList.remove('lit'); }
    b.hit++;
    b.lastTap = now;
    SFX.mgGood();
    mgNote(`좋아요! ${b.hit}/${b.beats}박`);
    if (b.hit >= b.beats) { mgCancel(b.wd); b.wd = 0; mgSettle(true); return; }
    mgBeatArmWatchdog();
  } else {
    mgBeatFail(gap < exp ? '너무 빨랐어요!' : '박자가 조금 어긋났어요!');
  }
}
function mgBuildBeat() {
  const tier = MG.tier;
  const beats = tier === 1 ? 4 : tier === 2 ? 5 : tier === 3 ? 6 : 7;
  const pattern = pick(MG_BEAT_PATTERNS);
  const gaps = mgBeatPatternGaps(pattern, beats, tier);
  const tol = tier === 4 ? 200 : MG_BEAT_TOL;
  MG.beat = { gaps, beats, chances: 2, hit: 0, phase: 'demo', lastTap: 0, wd: 0, tol, pattern: pattern.name, patternId: pattern.id, patternU: pattern.u.slice() };
  $('#mgBody').innerHTML = `<div class="mg-beat-dots" id="mgBeatDots">${Array.from({ length: beats }, (_, i) => `<span class="bt-dot" data-i="${i}">${i + 1}</span>`).join('')}</div>
    <button type="button" class="mg-tap" id="mgBeatTap" disabled>🥁 탭!</button>
    <button type="button" class="mg-beat-again" id="mgBeatAgain">🔊 시범 다시 듣기</button>
    <div class="mg-note" id="mgNote">시범 리듬을 먼저 들어 보세요… (${beats}박 · ${pattern.name})</div>`;
  $('#mgBeatTap').addEventListener('click', mgBeatTap);
  $('#mgBeatAgain').addEventListener('click', () => {
    if (!MG || MG.done || !MG.beat || MG.beat.phase === 'demo' || MG.beat.phase === 'fail') return;
    mgBeatStartDemo();
  });
  mgTimerSet(false);
  mgBeatStartDemo();
}

/* ---- 12) 🔳 미니 스도쿠 — v10: 모든 단계 4×4(2×2 블록 4개) 고정 · 빈칸(?) 1개 · 기회 1번
   난이도는 공개하는 숫자(힌트) 개수로 조절한다.
   1단계 15개 공개 / 2단계 11~12개 / 3단계 9~10개 / 4단계 7~8개
   공개되지 않은 칸은 회색 빈칸으로 두되, 공개된 숫자만으로도 '?' 칸의 정답이 유일하게 1개가 되도록
   퍼즐 생성 시마다 유일해(해의 개수 1)를 반드시 검증한다. ---- */
function mgSudokuOk(g, pos, v, N, boxR, boxC) {
  const r = Math.floor(pos / N), c = pos % N;
  for (let i = 0; i < N; i++) {
    if (g[r * N + i] === v) return false;
    if (g[i * N + c] === v) return false;
  }
  const r0 = Math.floor(r / boxR) * boxR, c0 = Math.floor(c / boxC) * boxC;
  for (let y = r0; y < r0 + boxR; y++) for (let x = c0; x < c0 + boxC; x++) if (g[y * N + x] === v) return false;
  return true;
}
function mgSudokuFull(N, boxR, boxC) {
  const g = Array(N * N).fill(0);
  const fill = () => {
    let pos = -1;
    for (let i = 0; i < g.length; i++) if (!g[i]) { pos = i; break; }
    if (pos < 0) return true;
    const vals = mgShuffle(Array.from({ length: N }, (_, i) => i + 1));
    for (const v of vals) {
      if (mgSudokuOk(g, pos, v, N, boxR, boxC)) {
        g[pos] = v;
        if (fill()) return true;
        g[pos] = 0;
      }
    }
    return false;
  };
  fill();
  return g;
}
/* 퍼즐(빈칸 0)의 해가 몇 개인지 센다 — limit 개에 도달하면 즉시 중단 */
function mgSudokuCount(g, N, boxR, boxC, limit) {
  const lim = limit || 2;
  const grid = g.slice();
  let count = 0;
  const okv = (pos, v) => {
    const r = Math.floor(pos / N), c = pos % N;
    for (let i = 0; i < N; i++) {
      if (grid[r * N + i] === v) return false;
      if (grid[i * N + c] === v) return false;
    }
    const r0 = Math.floor(r / boxR) * boxR, c0 = Math.floor(c / boxC) * boxC;
    for (let y = r0; y < r0 + boxR; y++) for (let x = c0; x < c0 + boxC; x++) if (grid[y * N + x] === v) return false;
    return true;
  };
  const solve = () => {
    if (count >= lim) return;
    let pos = -1;
    for (let i = 0; i < grid.length; i++) if (!grid[i]) { pos = i; break; }
    if (pos < 0) { count++; return; }
    for (let v = 1; v <= N; v++) {
      if (okv(pos, v)) {
        grid[pos] = v;
        solve();
        grid[pos] = 0;
        if (count >= lim) return;
      }
    }
  };
  solve();
  return count;
}
/* 단계별 공개 숫자 개수 범위 (4×4 나머지 15칸 중) */
function mgSudokuRevealRange(tier) {
  return tier === 1 ? [15, 15] : tier === 2 ? [11, 12] : tier === 3 ? [9, 10] : [7, 8];
}
function mgSudokuMake(tier) {
  const N = 4, boxR = 2, boxC = 2;
  const [rMin, rMax] = mgSudokuRevealRange(tier || 1);
  for (let attempt = 0; attempt < 120; attempt++) {
    const full = mgSudokuFull(N, boxR, boxC);
    const answerPos = ri(0, N * N - 1); // 목표 빈칸 '?' 는 항상 1개
    const target = ri(rMin, rMax);
    const puzzle = full.slice();
    puzzle[answerPos] = 0;
    const hideN = 15 - target; // 나머지 15칸 중 추가로 숨길 칸 수
    const candidates = mgShuffle(Array.from({ length: N * N }, (_, i) => i).filter((i) => i !== answerPos));
    let hidden = 0;
    for (const pos of candidates) {
      if (hidden >= hideN) break;
      const keep = puzzle[pos];
      puzzle[pos] = 0;
      // 숨긴 뒤에도 해가 정확히 1개(= full)면 → 공개 숫자만으로도 정답이 유일하게 결정된다
      if (mgSudokuCount(puzzle, N, boxR, boxC, 2) === 1) hidden++;
      else puzzle[pos] = keep;
    }
    const clues = puzzle.filter((v) => v).length;
    if (hidden >= hideN && clues >= rMin && clues <= rMax) {
      return { N, boxR, boxC, full, puzzle, blanks: 1, answerPos, clues, revealed: clues, hidden: 15 - clues };
    }
  }
  // 안전 폴백: 15개 공개(빈칸 1개) — 항상 유일해
  const full = mgSudokuFull(N, boxR, boxC);
  const answerPos = ri(0, N * N - 1);
  const puzzle = full.slice();
  puzzle[answerPos] = 0;
  return { N, boxR, boxC, full, puzzle, blanks: 1, answerPos, clues: 15, revealed: 15, hidden: 0 };
}
function mgSudokuGridHTML() {
  const s = MG.sudoku;
  const { N, boxR, boxC, puzzle, grid } = s;
  const cr = Math.floor(s.cur / N), cc = s.cur % N;
  const out = [];
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N;
    const given = puzzle[i] !== 0;
    const val = grid[i];
    const isAnswer = i === s.answerPos;
    const cls = ['sd-cell'];
    if (given) {
      // 힌트 줄 강조는 공개된 숫자 칸에만
      if (s.guide !== 'none') {
        if (r === cr) cls.push('gr-row');
        if (s.guide === 'cross' && c === cc) cls.push('gr-col');
      }
      cls.push('given');
    } else if (val) cls.push('filled');
    else if (isAnswer) { cls.push('blank'); if (i === s.cur) cls.push('cur'); }
    else cls.push('hidden-cell');
    if (c % boxC === boxC - 1 && c !== N - 1) cls.push('br');
    if (r % boxR === boxR - 1 && r !== N - 1) cls.push('bb');
    const text = val ? String(val) : (isAnswer ? '?' : '');
    out.push(`<div class="${cls.join(' ')}" data-i="${i}">${text}</div>`);
  }
  return out.join('');
}
function mgSudokuRefresh() {
  const wrap = $('#mgSudokuWrap');
  if (wrap) wrap.innerHTML = mgSudokuGridHTML();
}
function mgSudokuTap(n) {
  if (!MG || MG.done || !MG.sudoku) return;
  const s = MG.sudoku;
  const pos = s.cur;
  if (pos < 0) return;
  const btn = $(`#mgSdNums .sd-num[data-n="${n}"]`);
  if (n === s.full[pos]) {
    s.grid[pos] = n;
    SFX.mgGood();
    mgSudokuRefresh();
    mgSettle(true);
  } else {
    // 기회는 단 1번 — 틀린 숫자를 누르면 즉시 실패
    SFX.mgBad();
    mgBadFlash(btn);
    mgSettle(false, `❌ 오답! 정답은 ${s.full[pos]}`);
  }
}
function mgBuildSudoku() {
  const made = mgSudokuMake(MG.tier);
  const guide = MG.tier === 1 ? 'cross' : MG.tier === 2 ? 'row' : 'none';
  MG.sudoku = { ...made, grid: made.puzzle.slice(), cur: made.answerPos, guide };
  const N = made.N;
  const hintTxt = guide === 'cross' ? '노란 가로·세로줄 힌트! ' : guide === 'row' ? '노란 가로줄 힌트! ' : '';
  const note = `${hintTxt}4×4 · 공개 숫자 ${made.clues}개 · 빈칸(?)에 들어갈 1~4 · 기회 1번`;
  $('#mgBody').innerHTML = `<div class="mg-sudoku-wrap" id="mgSudokuWrap"><div class="mg-sudoku sd-n${N}" id="mgSudoku" style="grid-template-columns:repeat(${N},1fr)">${mgSudokuGridHTML()}</div></div>
    <div class="mg-sd-nums" id="mgSdNums">${Array.from({ length: N }, (_, i) => `<button type="button" class="sd-num" data-n="${i + 1}">${i + 1}</button>`).join('')}</div>
    <div class="mg-note" id="mgNote">${note}</div>`;
  $('#mgSdNums').querySelectorAll('.sd-num').forEach((b) => b.addEventListener('click', () => mgSudokuTap(+b.dataset.n)));
}

/* ---- 13) 🧩 도형 빈칸 채우기 (v10 — 기존 블록 빈칸 채우기 교체 · v11 제한시간 6·5·4·3초)
   상단 판의 빈칸(구멍) 모양과 똑같은 도형을 보기에서 고른다.
   최소 10가지 이상(12종)의 도형 문제 템플릿을 준비하고,
   오답 보기는 정답과 매우 유사한 변형(1칸 빼기·1칸 더하기·요철 1칸 이동·좌우 반전·회전)만 배치한다. ---- */
const MG_SHAPE_TEMPLATES = [
  { id: 'l4',    name: 'L 조각',      cells: [[0, 0], [0, 1], [0, 2], [1, 2]] },
  { id: 'j4',    name: 'J 조각',      cells: [[1, 0], [1, 1], [1, 2], [0, 2]] },
  { id: 't4',    name: 'T 조각',      cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },
  { id: 's4',    name: 'S 조각',      cells: [[1, 0], [2, 0], [0, 1], [1, 1]] },
  { id: 'z4',    name: 'Z 조각',      cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
  { id: 'p5',    name: 'P 조각',      cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]] },
  { id: 'u5',    name: 'U 조각',      cells: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
  { id: 'plus5', name: '십자 조각',   cells: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] },
  { id: 'w5',    name: 'W 조각',      cells: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]] },
  { id: 'f5',    name: 'F 조각',      cells: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 1]] },
  { id: 'hook5', name: '갈고리 조각', cells: [[0, 0], [1, 0], [0, 1], [0, 2], [1, 2]] },
  { id: 'tee6',  name: '기둥 조각',   cells: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2], [2, 2]] },
];
function mgShapeNorm(cells) {
  const minX = Math.min(...cells.map((c) => c[0]));
  const minY = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - minX, y - minY]).sort((a, b) => (a[1] - b[1]) || (a[0] - b[0]));
}
function mgShapeKey(cells) {
  return mgShapeNorm(cells).map((c) => c.join(',')).join(';');
}
function mgShapeRot(cells) { return mgShapeNorm(cells.map(([x, y]) => [y, -x])); }
function mgShapeBounds(cells) {
  return { w: Math.max(...cells.map((c) => c[0])) + 1, h: Math.max(...cells.map((c) => c[1])) + 1 };
}
function mgShapeConnected(cells) {
  if (!cells.length) return false;
  const set = new Set(cells.map((c) => c.join(',')));
  const seen = new Set([cells[0].join(',')]);
  const q = [cells[0]];
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = (x + dx) + ',' + (y + dy);
      if (set.has(k) && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); }
    }
  }
  return seen.size === set.size;
}
/* 정답 도형과 '매우 유사한' 오답 변형 목록 — 1칸 차이 / 요철 1칸 이동 / 좌우 반전 / 회전 */
function mgShapeVariants(cells) {
  const base = mgShapeNorm(cells);
  const baseKey = mgShapeKey(base);
  const out = new Map();
  const add = (arr, type) => {
    if (!arr || arr.length < 3 || !mgShapeConnected(arr)) return;
    const n = mgShapeNorm(arr);
    const k = mgShapeKey(n);
    if (k === baseKey || out.has(k)) return;
    out.set(k, { cells: n, key: k, type });
  };
  const set = new Set(base.map((c) => c.join(',')));
  // 1) 1칸 빼기 (연결이 유지되는 칸만)
  for (let i = 0; i < base.length; i++) add(base.filter((_, j) => j !== i), 'remove');
  // 2) 1칸 더하기 (도형에 맞닿은 빈 칸만)
  const bb = mgShapeBounds(base);
  for (let y = 0; y <= bb.h; y++) {
    for (let x = 0; x <= bb.w; x++) {
      if (set.has(x + ',' + y)) continue;
      if (base.some(([cx, cy]) => Math.abs(cx - x) + Math.abs(cy - y) === 1)) add(base.concat([[x, y]]), 'add');
    }
  }
  // 3) 요철(돌출 칸) 1칸 이동
  for (let i = 0; i < base.length; i++) {
    const rest = base.filter((_, j) => j !== i);
    const [cx, cy] = base[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (set.has(nx + ',' + ny)) continue;
      if (!rest.some(([rx, ry]) => Math.abs(rx - nx) + Math.abs(ry - ny) === 1)) continue;
      add(rest.concat([[nx, ny]]), 'move');
    }
  }
  // 4) 좌우 반전
  const b2 = mgShapeBounds(base);
  add(base.map(([x, y]) => [b2.w - 1 - x, y]), 'mirror');
  // 5) 회전 (90·180·270도)
  let rot = base;
  for (let r = 1; r <= 3; r++) { rot = mgShapeRot(rot); add(rot, 'rot'); }
  return Array.from(out.values());
}
function mgShapePickDistractors(correct, n, tier) {
  const all = mgShapeVariants(correct);
  // 1단계는 1칸 차이를 먼저, 3~4단계는 이동·반전·회전처럼 더 헷갈리는 변형을 먼저 배치
  const groups = tier === 1 ? [['remove', 'add'], ['move', 'mirror', 'rot']]
    : tier === 2 ? [['add', 'remove', 'mirror', 'rot'], ['move']]
      : [['move', 'mirror', 'rot'], ['remove', 'add']];
  const used = new Set();
  const out = [];
  const take = (types) => {
    const pool = mgShuffle(all.filter((v) => types.includes(v.type) && !used.has(v.key)));
    for (const v of pool) {
      if (out.length >= n) break;
      used.add(v.key);
      out.push(v);
    }
  };
  for (const g of groups) take(g);
  if (out.length < n) take(['remove', 'add', 'move', 'mirror', 'rot']);
  return out.slice(0, n);
}
function mgShapeTap(btn) {
  if (!MG || MG.done || !MG.shape) return;
  if (btn.dataset.correct === '1') {
    SFX.mgGood();
    btn.classList.add('right');
    mgSettle(true);
  } else {
    SFX.mgBad();
    mgBadFlash(btn);
    mgNote('다시! 빈칸 모양과 똑같은 도형을 고르세요');
  }
}
function mgBuildShape() {
  const tier = MG.tier;
  const optionN = tier === 1 ? 3 : tier === 2 ? 4 : tier === 3 ? 4 : 5;
  const BW = tier === 4 ? 5 : 4, BH = tier === 4 ? 5 : 4;
  const tpl = pick(MG_SHAPE_TEMPLATES);
  let correct = mgShapeNorm(tpl.cells);
  const rotN = ri(0, 3);
  for (let i = 0; i < rotN; i++) correct = mgShapeRot(correct);
  if (Math.random() < 0.5) {
    const b = mgShapeBounds(correct);
    correct = mgShapeNorm(correct.map(([x, y]) => [b.w - 1 - x, y]));
  }
  const correctKey = mgShapeKey(correct);
  const distractors = mgShapePickDistractors(correct, optionN - 1, tier);
  const options = [{ cells: correct, correct: true, type: 'correct', key: correctKey }]
    .concat(distractors.map((d) => ({ cells: d.cells, correct: false, type: d.type, key: d.key })));
  mgShuffle(options);
  const bb = mgShapeBounds(correct);
  const hx = ri(0, BW - bb.w);
  const hy = ri(0, BH - bb.h);
  const holeSet = new Set(correct.map(([x, y]) => (hy + y) * BW + (hx + x)));
  const palette = ['#ff7a9c', '#ffd166', '#7bdff2', '#b28dff', '#7ee081', '#ffa45c'];
  const board = [];
  for (let i = 0; i < BW * BH; i++) {
    if (holeSet.has(i)) board.push(`<div class="sh-cell hole" data-hole="1"></div>`);
    else board.push(`<div class="sh-cell fill" style="--c:${palette[(Math.floor(i / BW) + (i % BW)) % palette.length]}"></div>`);
  }
  const optHTML = options.map((o, oi) => {
    const b = mgShapeBounds(o.cells);
    const set = new Set(o.cells.map(([x, y]) => y * b.w + x));
    let mini = '';
    for (let i = 0; i < b.w * b.h; i++) mini += `<i class="${set.has(i) ? 'on' : 'off'}"></i>`;
    return `<button type="button" class="sh-opt" data-oi="${oi}" data-correct="${o.correct ? 1 : 0}" data-type="${o.type}" data-shape="${o.cells.map((c) => c.join(',')).join(';')}"><span class="sh-mini" style="grid-template-columns:repeat(${b.w},1fr)">${mini}</span></button>`;
  }).join('');
  MG.shape = { templateId: tpl.id, templateName: tpl.name, correctKey, optionN, BW, BH, optionTypes: options.map((o) => o.type), optionKeys: options.map((o) => o.key) };
  $('#mgBody').innerHTML = `<div class="mg-shape-board" id="mgShapeBoard" style="grid-template-columns:repeat(${BW},1fr);width:min(100%,${BW === 5 ? 144 : 118}px)">${board.join('')}</div>
    <div class="mg-shape-opts" id="mgShapeOpts">${optHTML}</div>
    <div class="mg-note" id="mgNote">빈칸 모양과 똑같은 도형을 고르세요!</div>`;
  $('#mgShapeOpts').querySelectorAll('.sh-opt').forEach((b) => b.addEventListener('click', () => mgShapeTap(b)));
}

/* ---- 14) 〰️ 파이프 길 잇기 — v10
   격자의 모든 칸(빈 공간 포함)을 파이프 타일로 빈틈없이 채우고,
   💧(입구)에서 🏁(출구)까지 물이 끊기지 않고 이어지면(BFS 연결 판정) 어떤 경로든 즉시 클리어.
   생성 시 출제 경로의 유효한 회전 해법이 최소 1개 이상 항상 존재한다. ---- */
const MG_PIPE_DECOYS = [3, 6, 12, 9, 5, 10, 7, 14, 13, 11, 15];
function mgPipeRot(bits, times = 1) {
  let v = bits;
  for (let i = 0; i < ((times % 4) + 4) % 4; i++) v = ((v << 1) | (v >> 3)) & 15;
  return v;
}
function mgPipeDirBetween(a, b, N) {
  const ar = Math.floor(a / N), ac = a % N, br = Math.floor(b / N), bc = b % N;
  if (br === ar - 1) return 1;   // N
  if (bc === ac + 1) return 2;   // E
  if (br === ar + 1) return 4;   // S
  return 8;                      // W
}
function mgPipeGenPath(N) {
  const total = N * N, start = 0, goal = total - 1;
  const minLen = N === 3 ? 5 : N === 4 ? 7 : 9;
  const maxLen = N === 3 ? 8 : N === 4 ? 11 : 15;
  for (let attempt = 0; attempt < 120; attempt++) {
    const path = [start];
    const seen = new Set([start]);
    const dfs = (cur) => {
      if (cur === goal) return true;
      if (path.length >= maxLen) return false;
      const r = Math.floor(cur / N), c = cur % N;
      const nb = mgShuffle([[r - 1, c], [r, c + 1], [r + 1, c], [r, c - 1]]
        .filter(([y, x]) => y >= 0 && y < N && x >= 0 && x < N)
        .map(([y, x]) => y * N + x)
        .filter((v) => !seen.has(v)));
      for (const nxt of nb) {
        seen.add(nxt); path.push(nxt);
        if (dfs(nxt)) return true;
        path.pop(); seen.delete(nxt);
      }
      return false;
    };
    if (dfs(start) && path.length >= minLen) return path.slice();
  }
  // 안전한 기본 경로 (ㄱ자)
  const fallback = [];
  for (let c = 0; c < N; c++) fallback.push(c);
  for (let r = 1; r < N; r++) fallback.push(r * N + (N - 1));
  return fallback;
}
/* 입구(0)에서 물이 닿는 모든 칸을 BFS로 구한다 — 출구가 포함되면 연결 성공 */
function mgPipeReach(bitsIn, NIn) {
  const p = MG && MG.pipe;
  const N = NIn || (p ? p.N : 0);
  const bits = bitsIn || (p ? p.bits : null);
  const seen = new Set();
  if (!N || !bits || !bits.length) return seen;
  const goal = N * N - 1;
  seen.add(0);
  const q = [0];
  while (q.length) {
    const cur = q.shift();
    if (cur === goal) continue;
    const r = Math.floor(cur / N), c = cur % N, b = bits[cur];
    const checks = [
      [b & 1, r - 1, c, 4], [b & 2, r, c + 1, 8], [b & 4, r + 1, c, 1], [b & 8, r, c - 1, 2],
    ];
    for (const [has, y, x, opp] of checks) {
      if (!has || y < 0 || y >= N || x < 0 || x >= N) continue;
      const nb = y * N + x;
      if (seen.has(nb)) continue;
      if (!(bits[nb] & opp)) continue;
      seen.add(nb);
      q.push(nb);
    }
  }
  return seen;
}
function mgPipeConnected() {
  const p = MG && MG.pipe;
  if (!p) return false;
  return mgPipeReach(p.bits, p.N).has(p.N * p.N - 1);
}
function mgPipeTileHTML(i) {
  const p = MG.pipe;
  const b = p.bits[i];
  const isStart = i === 0, isGoal = i === p.N * p.N - 1;
  const arms = (b & 1 ? '<i class="pp-arm n"></i>' : '') + (b & 2 ? '<i class="pp-arm e"></i>' : '') + (b & 4 ? '<i class="pp-arm s"></i>' : '') + (b & 8 ? '<i class="pp-arm w"></i>' : '');
  return `<button type="button" class="pp-cell pp-tile pp-n${p.N}${isStart ? ' start' : ''}${isGoal ? ' goal' : ''}" data-i="${i}" data-bits="${b}"><span class="pp-core"></span>${arms}${isStart ? '<b class="pp-mark">💧</b>' : isGoal ? '<b class="pp-mark">🏁</b>' : ''}</button>`;
}
function mgPipeTap(i) {
  if (!MG || MG.done || !MG.pipe) return;
  const p = MG.pipe;
  if (!p.bits[i]) return;
  p.bits[i] = mgPipeRot(p.bits[i], 1);
  SFX.ui();
  const el = $(`#mgPipe .pp-cell[data-i="${i}"]`);
  if (el) el.outerHTML = mgPipeTileHTML(i);
  p.moves++;
  const reach = mgPipeReach(p.bits, p.N);
  if (reach.has(p.N * p.N - 1)) {
    // 출제 경로든 다른 경로든, 💧와 🏁이 BFS로 연결되면 즉시 클리어
    p.bits.forEach((b, idx) => {
      const c = $(`#mgPipe .pp-cell[data-i="${idx}"]`);
      if (c && reach.has(idx)) c.classList.add('flow');
    });
    mgSettle(true);
  } else {
    mgNote(`파이프를 돌려 💧 → 🏁 길을 이으세요! (전체 ${p.N * p.N}칸 타일 · ${p.scrambled}칸 회전)`);
  }
}
function mgBuildPipe() {
  const tier = MG.tier;
  const N = tier <= 2 ? 3 : tier === 3 ? 4 : 5;
  const K = tier === 1 ? ri(1, 2) : tier === 2 ? ri(2, 3) : tier === 3 ? ri(3, 4) : ri(5, 7);
  const makeSol = (path) => {
    const sol = Array(N * N).fill(0);
    path.forEach((cur, idx) => {
      let b = 0;
      if (idx > 0) b |= mgPipeDirBetween(cur, path[idx - 1], N);
      if (idx < path.length - 1) b |= mgPipeDirBetween(cur, path[idx + 1], N);
      sol[cur] = b;
    });
    return sol;
  };
  let built = null;
  for (let attempt = 0; attempt < 40 && !built; attempt++) {
    const path = mgPipeGenPath(N);
    const sol = makeSol(path);
    // 1) 모든 칸을 파이프 타일로 꽉 채운다 — 경로 밖 칸도 빈 공간 없이 연결된 파이프 타일(장식)
    const bits = Array(N * N).fill(0);
    for (let i = 0; i < N * N; i++) bits[i] = sol[i] || pick(MG_PIPE_DECOYS);
    // 2) 경로 위 K칸을 돌려 놓는다 (해법: 경로 칸을 sol 방향으로 되돌리면 항상 연결됨)
    const picks = mgShuffle(path.slice()).slice(0, Math.min(K, path.length));
    picks.forEach((idx) => {
      let times = ri(1, 3);
      let guard = 0;
      while (mgPipeRot(sol[idx], times) === sol[idx] && guard++ < 4) times = ri(1, 3);
      if (mgPipeRot(sol[idx], times) === sol[idx]) return;
      bits[idx] = mgPipeRot(sol[idx], times);
    });
    // 3) 장식 타일을 통한 우연한 연결까지 포함해, 처음부터 연결돼 있으면 경로 칸을 더 틀어 끊는다
    let guard = 0;
    while (mgPipeReach(bits, N).has(N * N - 1) && guard++ < 24) {
      const idx = pick(path);
      bits[idx] = mgPipeRot(bits[idx], 1);
    }
    if (!mgPipeReach(bits, N).has(N * N - 1)) built = { N, path, sol, bits, scrambled: picks.length, moves: 0 };
  }
  if (!built) {
    // 최후 안전장치: 완성 경로 상태에서 시작 칸을 1칸 돌려 연결을 끊는다 (해법은 항상 존재)
    const path = mgPipeGenPath(N);
    const sol = makeSol(path);
    const bits = Array(N * N).fill(0);
    for (let i = 0; i < N * N; i++) bits[i] = sol[i] || pick(MG_PIPE_DECOYS);
    bits[0] = mgPipeRot(sol[0], 1);
    built = { N, path, sol, bits, scrambled: 1, moves: 0 };
  }
  MG.pipe = built;
  const NN = built.N;
  const w = NN === 3 ? 150 : NN === 4 ? 176 : 196;
  $('#mgBody').innerHTML = `<div class="mg-pipe" id="mgPipe" style="grid-template-columns:repeat(${NN},1fr);width:min(100%,${w}px)">${built.bits.map((_, i) => mgPipeTileHTML(i)).join('')}</div>
    <div class="mg-note" id="mgNote">파이프를 탭해 90° 회전! 💧 → 🏁 길을 이으세요 (전체 ${NN * NN}칸 타일 · ${built.scrambled}칸 회전)</div>`;
  $('#mgPipe').addEventListener('click', (e) => {
    const b = e.target.closest ? e.target.closest('.pp-cell.pp-tile') : null;
    if (b) mgPipeTap(+b.dataset.i);
  });
}

/* =========================================================
   🧪 v9: 미니게임 테스트 모드 — 로비에서 전투 없이 14종 × 4단계 난이도를 바로 체험
   결과(✅ 성공!/❌ 실패!)만 토스트로 알리고 세이브·재화·전투 상태는 건드리지 않는다.
   ========================================================= */
let mgTestTier = 1;

function renderMgTest() {
  document.querySelectorAll('#mgTestTabs .mgt-tab').forEach((b) => {
    b.classList.toggle('active', (+b.dataset.tier) === mgTestTier);
  });
  const list = $('#mgTestList');
  if (!list) return;
  list.innerHTML = MG_KEYS.map((type) => {
    const info = MG_INFO[type];
    return `<button type="button" class="mgt-card tier${mgTestTier}" data-type="${type}">
      <span class="mc-ico">${info.ico}</span>
      <span class="mc-main"><b>${info.name}</b><small>${info.desc}</small></span>
      <span class="mc-spec">${info.hints[mgTestTier - 1]}</span>
    </button>`;
  }).join('');
  list.querySelectorAll('.mgt-card').forEach((b) => b.addEventListener('click', () => startMgTest(b.dataset.type)));
}

function openMgTest() {
  if (MG) return;
  SFX.init();
  SFX.ui();
  renderMgTest();
  showScreen('mgTest');
  const list = $('#mgTestList');
  if (list) list.scrollTop = 0;
}

function closeMgTest() {
  if (MG) return;
  SFX.ui();
  renderLobby();
  showScreen('lobby');
}

/* #mgPanel 은 평소 #game 안에 있다가, 테스트 중에는 테스트 화면의 플레이 레이어로 옮겼다가 되돌린다 */
function mgPanelToTest(on) {
  const panel = $('#mgPanel');
  const play = $('#mgTestPlay');
  if (!panel || !play) return;
  if (on) {
    const host = $('#mgTestPlayIn');
    if (host) host.appendChild(panel);
    play.classList.remove('hidden');
  } else {
    play.classList.add('hidden');
    const game = $('#game');
    const dock = game ? game.querySelector('.dock') : null;
    if (dock) game.insertBefore(panel, dock);
    else game.appendChild(panel);
  }
}

function startMgTest(type) {
  if (MG || !MG_INFO[type]) return;
  SFX.init();
  playMinigame(type, { tier: mgTestTier, test: true }).then((win) => {
    toast(win ? '✅ 성공!' : '❌ 실패!', 1500);
  });
}

/* ---- 필살기 ---- */
async function ultimateStrike(enemies) {
  if (!enemies || !battleActive || !run || run.hp <= 0) return;
  const st = getStats();
  save.ults = (save.ults || 0) + 1;
  saveGame();

  const banner = fxEl('ult-banner');
  banner.innerHTML = '<span class="ult-main">ULTIMATE!</span><span class="ult-sub">필살기 발동!</span>';
  fxEl('ult-rays');
  for (let i = 0; i < 3; i++) {
    setTimeout(() => {
      const w = fxEl('ult-wave');
      setTimeout(() => w.remove(), 1000);
    }, i * 130);
  }
  for (let i = 0; i < 14; i++) {
    const s = fxEl('ult-star', '✦');
    const ang = (Math.PI * 2 * i) / 14;
    s.style.left = '50%';
    s.style.top = '48%';
    s.style.setProperty('--dx', Math.cos(ang) * 130 + 'px');
    s.style.setProperty('--dy', Math.sin(ang) * 130 + 'px');
    s.style.animationDelay = i * 0.02 + 's';
    setTimeout(() => s.remove(), 1000);
  }
  screenFlash('rgba(255,238,160,.8)');
  SFX.ultimate();
  shake(fxHost(), 12);
  await sleep(320);

  for (const e of aliveOf(enemies)) {
    if (e.dead) continue;
    const dmg = Math.max(1, Math.round(st.atk * 3.4 * (st.skillMul || 1) * rand(0.94, 1.08)));
    e.hp = Math.max(0, e.hp - dmg);
    applyDamageVisual(e, dmg, true);
    if (e.hp <= 0) downEnemy(e);
    await sleep(70);
  }
  updateHud();
  toast('⚡ <b>필살기 발동!</b> 적 전체에 치명타!', 1700);
  await sleep(780);
  if (banner.parentNode) banner.remove();
  if (!aliveOf(enemies).length) await allClearBanner();
}

/* =========================================================
   장비실 — 전용 장비 / 스킬 / 도감 화면
   ========================================================= */
let labTab = 'eq';
let labFrom = 'lobby';
let pvSel = null;
let pvBusy = false;

function openLab(tab) {
  if (busy) { toast('전투 중에는 열 수 없어요'); return; }
  SFX.init();
  SFX.ui();
  if (!$('#lab').classList.contains('active')) {
    labFrom = $('#game').classList.contains('active') ? 'game' : 'lobby';
  }
  const labCh = run ? run.stage : (save.bestStage || save.best || 1);
  $('#lab').dataset.theme = THEMES[stageThemeIdx(labCh) - 1].key;
  setLabTab(tab || labTab);
  showScreen('lab');
  renderLab();
}

function closeLab() {
  SFX.ui();
  renderLobby();
  if (labFrom === 'game' && run) {
    showScreen('game');
    updateHud();
  } else {
    showScreen('lobby');
  }
}

function setLabTab(tab) {
  labTab = tab;
  document.querySelectorAll('.lab-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $('#paneEq').classList.toggle('hidden', tab !== 'eq');
  $('#paneSk').classList.toggle('hidden', tab !== 'sk');
  const jp = $('#paneJob');
  if (jp) jp.classList.toggle('hidden', tab !== 'job');
  $('#paneCodex').classList.toggle('hidden', tab !== 'codex');
  $('#labTitle').textContent = tab === 'codex' ? '도감' : (tab === 'job' ? '직업 · 전직' : '장비실');
  $('#labSub').textContent = tab === 'eq'
    ? '장비 장착 · 강화(+15) · 분해'
    : tab === 'sk'
      ? '스킬 장착 · 이펙트 미리보기'
      : tab === 'job'
        ? '1차 전직 · 2차 초월 · 육성트리'
        : '수집 현황 · 영구 보너스';
  $('#labBody').scrollTop = 0;
}

function renderLab() {
  $('#labShards').textContent = won(save.shards);
  const st = $('#labStones');
  if (st) st.textContent = won(save.stones || 0);
  renderHero();
  renderGear();
  renderSkills();
  renderCodex();
  renderJobs();
  renderPvInfo();
}

/* =========================================================
   v12: 직업(전직) — 3갈래 공통 육성트리
   ========================================================= */
function jobUnlocked(n) {
  const best = Math.max(save.bestStage || 1, save.best || 1, save.stage || 1, run ? run.stage : 1);
  return best >= (JOB_UNLOCK[n] || 27);
}
function selectJob(id) {
  if (!JOBS[id]) return;
  if (!jobUnlocked(1)) { toast(`🔒 1차 전직은 26스테이지 돌파 후 가능해요 (현재 S${save.bestStage || 1})`, 2200); SFX.lose(); return; }
  if (save.job === id && !save.job2) { toast(`${JOBS[id].ico} 이미 ${JOBS[id].name}예요`, 1500); return; }
  if (save.job && save.job !== id) { toast('전직을 바꾸려면 골드로 초기화한 뒤 다시 선택하세요', 2200); SFX.lose(); return; }
  save.job = id;
  saveGame();
  SFX.legend();
  renderJobs(); renderLobby(); renderHero();
  if (run) updateHud();
  toast(`${JOBS[id].ico} <b>${JOBS[id].name}</b> 전직!<br><small>${JOBS[id].line.join(' · ')}</small>`, 2600);
}
function transcendJob() {
  if (!save.job) { toast('먼저 1차 전직을 선택하세요'); return; }
  if (!jobUnlocked(2)) { toast(`🔒 초월 전직은 50스테이지 돌파 후 가능해요 (현재 S${save.bestStage || 1})`, 2200); SFX.lose(); return; }
  if (save.job2) { toast('이미 초월 전직을 마쳤어요'); return; }
  save.job2 = true;
  saveGame();
  SFX.legend();
  renderJobs(); renderLobby(); renderHero();
  if (run) updateHud();
  const j = JOBS[save.job];
  toast(`🌌 <b>${j.t2.name}</b> 초월 전직!<br><small>${j.t2.line.join(' · ')}</small>`, 3000);
}
async function resetJob() {
  if (!save.job) { toast('초기화할 전직이 없어요'); return; }
  const cost = JOB_RESET_COST;
  if (!run) { toast(`🪙 전직 초기화는 탐험 중에만 가능해요 (${won(cost)} 골드 필요)`, 2400); return; }
  if (run.gold < cost) { toast(`🪙 골드가 ${won(cost - run.gold)} 부족해요`, 1800); SFX.lose(); return; }
  const ok = await askChoice({
    ico: '🧭', title: '전직 초기화',
    sub: `${jobName()} → 무직 · 🪙 ${won(cost)} 소모`,
    options: [{ label: '🧭 초기화한다', value: true, cls: 'danger' }, { label: '취소', value: false }],
  });
  if (!ok) return;
  run.gold -= cost;
  save.job = null;
  save.job2 = false;
  saveGame();
  updateHud();
  renderJobs(); renderLobby();
  toast('🧭 전직을 초기화했어요 · 다시 선택할 수 있습니다', 2000);
}
function renderJobs() {
  const host = $('#jobGrid');
  if (!host) return;
  const unlocked = jobUnlocked(1);
  const t2 = jobUnlocked(2);
  const intro = $('#jobIntro');
  if (intro) {
    intro.innerHTML = unlocked
      ? `<b>${jobIcon()} ${jobName()}</b><span>${save.job ? (save.job2 ? '초월 전직 완료 · 외형 오라 획득' : '1차 전직 완료 · 50스테이지 돌파 시 초월') : '1차 전직을 선택하세요 · 파트별 성장 상한 Lv.' + charGrowCap()}</span>`
      : `<b>🔒 1차 전직 잠김</b><span>1부 마지막 스테이지 <b>26</b>을 돌파하면 해금됩니다 · 현재 S${save.bestStage || 1}</span>`;
  }
  host.innerHTML = JOB_IDS.map((id) => {
    const j = JOBS[id];
    const on = save.job === id;
    const bonus = save.job2 && on ? j.t2.bonus : j.bonus;
    const lines = save.job2 && on ? j.t2.line : j.line;
    return `<div class="job-card${on ? ' on' : ''}${unlocked ? '' : ' locked'}" style="--jc:${j.color}">
      <div class="jc-head"><span class="jc-ico">${on && save.job2 ? j.t2.ico : j.ico}</span>
        <span class="jc-name">${on && save.job2 ? j.t2.name : j.name}</span>
        ${on ? '<span class="jc-on">현재 직업</span>' : ''}</div>
      <div class="jc-desc">${j.desc}</div>
      <ul class="jc-lines">${lines.map((l) => `<li>${l}</li>`).join('')}</ul>
      ${unlocked ? (on ? '' : `<button type="button" class="jc-pick" data-job="${id}">이 직업으로 전직</button>`) : '<div class="jc-lock">🔒 26스테이지 돌파 후</div>'}
    </div>`;
  }).join('');
  host.querySelectorAll('[data-job]').forEach((b) => b.addEventListener('click', () => selectJob(b.dataset.job)));
  const foot = $('#jobFoot');
  if (foot) {
    const j = save.job ? JOBS[save.job] : null;
    foot.innerHTML = `
      ${j && !save.job2 ? `<button type="button" class="main-btn small ${t2 ? '' : 'disabled'}" id="transBtn" ${t2 ? '' : 'disabled'}>🌌 초월 전직 (${j.t2.name}) ${t2 ? '가능' : '· 50스테이지 돌파 후'}</button>` : ''}
      <button type="button" class="text-btn" id="jobResetBtn">🧭 전직 초기화 (🪙 ${won(JOB_RESET_COST)})</button>`;
    const tb = $('#transBtn');
    if (tb) tb.addEventListener('click', transcendJob);
    const rb = $('#jobResetBtn');
    if (rb) rb.addEventListener('click', resetJob);
  }
  const guide = $('#jobGuide');
  if (guide) {
    guide.innerHTML = `
      <div class="jg-row"><b>1차 전직</b><span>1부 클리어(26스테이지 돌파) 시 ⚔️ 광전사 · 🧙 마도사 · 🛡️ 수호자 중 선택</span></div>
      <div class="jg-row"><b>2차 초월</b><span>2부 클리어(50스테이지 돌파) 시 초월 전직 · 상위 보너스 + 외형 오라</span></div>
      <div class="jg-row"><b>성장 상한</b><span>1부 Lv.30 · 2부 Lv.60 · 3부 Lv.100 (전투 경험치로 성장)</span></div>
      <div class="jg-row"><b>전직 초기화</b><span>골드 ${won(JOB_RESET_COST)}으로 초기화 후 다른 직업 선택 가능</span></div>`;
  }
}

function renderHero() {
  const fig = $('#heroFigEq');
  if (!fig) return;
  fig.innerHTML = figHTML();
  const look = charLook();
  const ch = CHARS.find((c) => c.id === save.char) || CHARS[0];
  const st = getStats();
  $('#heroCharName').textContent = ch.name;
  const rar = $('#heroRar');
  rar.textContent = look.top ? RAR_NAME[look.top] + ' 장비' : '장비 없음';
  rar.className = 'hero-rar r' + look.top;
  $('#heroStats').innerHTML = `<span>⚔️ ${st.atk}</span><span>❤️ ${st.maxHp}</span><span>🎯 ${Math.round(critChance(st))}%</span>`;
  $('#heroGears').innerHTML = [['무기', look.w], ['갑옷', look.a], ['장신구', look.c]]
    .map(([nm, it]) => (it
      ? `<span class="hg r${rarityIdx(it.r)}">${it.ico}<b>${it.name}</b><i>Lv.${save.eq[it.id] || 1}</i></span>`
      : `<span class="hg empty">${nm} 없음</span>`))
    .join('');
}

function syncLab() {
  const sh = $('#labShards');
  if (sh) sh.textContent = won(save.shards);
  const st = $('#labStones');
  if (st) st.textContent = won(save.stones || 0);
  if ($('#paneCodex')) renderCodex();
}

function renderCodex() {
  const c = codexCount();
  const pct = Math.round((c.total / c.max) * 100);
  $('#codexRing').style.setProperty('--p', pct + '%');
  $('#codexPct').textContent = pct + '%';
  $('#codexEqCnt').textContent = `${c.eq}/${EQUIPS.length}`;
  $('#codexSkCnt').textContent = `${c.sk}/${SKILLDEFS.length}`;
  $('#codexChCnt').textContent = `${c.ch}/${CHARS.length}`;
  const next = CODEX_TIERS.find((t) => c.total < t.n);
  $('#codexNext').textContent = next
    ? `다음 보너스까지 ${next.n - c.total}종 · ${next.txt}`
    : '모든 수집 보너스 획득 완료!';
  $('#codexEqPct').textContent = Math.round((c.eq / EQUIPS.length) * 100) + '%';
  $('#codexSkPct').textContent = Math.round((c.sk / SKILLDEFS.length) * 100) + '%';
  $('#codexChPct').textContent = Math.round((c.ch / CHARS.length) * 100) + '%';

  /* v12: 도감 필터 — 부위 · 등급 */
  const cxHost = $('#cxFilters');
  if (cxHost) {
    const slotItems = [{ v: 'all', l: '전체 부위' }, ...EQ_SLOTS.map((s) => ({ v: s.key, l: `${s.ico} ${s.name}` }))];
    const rItems = [{ v: 'all', l: '전체 등급' }, ...['common', 'rare', 'hero', 'legend', 'myth', 'trans'].map((r) => ({ v: r, l: RARITY[r].name }))];
    cxHost.innerHTML = `
      <div class="fl-row">${slotItems.map((it) => `<button type="button" class="fl-chip${it.v === cxFl.slot ? ' on' : ''}" data-cxs="${it.v}">${it.l}</button>`).join('')}</div>
      <div class="fl-row">${rItems.map((it) => `<button type="button" class="fl-chip${it.v === cxFl.r ? ' on' : ''}" data-cxr="${it.v}">${it.l}</button>`).join('')}</div>`;
    cxHost.querySelectorAll('[data-cxs]').forEach((b) => b.addEventListener('click', () => { cxFl.slot = b.dataset.cxs; renderCodex(); }));
    cxHost.querySelectorAll('[data-cxr]').forEach((b) => b.addEventListener('click', () => { cxFl.r = b.dataset.cxr; renderCodex(); }));
  }
  const cxEqList = EQUIPS.filter((it) => (cxFl.slot === 'all' || it.slot === cxFl.slot) && (cxFl.r === 'all' || it.r === cxFl.r));
  $('#codexEq').innerHTML = cxEqList.map((it) => {
    const own = !!save.eq[it.id];
    return `<div class="cx-cell r${rarityIdx(it.r)}${own ? '' : ' locked'}" title="${own ? it.name + ' +' + (save.eq[it.id] || 1) : '미획득'}">
      <span class="cx-ico">${own ? it.ico : '❔'}</span>
      ${own ? `<span class="cx-lv">${save.eq[it.id] || 1}</span>` : ''}
    </div>`;
  }).join('') + `<div class="cx-count">표시 ${cxEqList.length}종 / 전체 ${EQUIPS.length}종</div>`;

  $('#codexSk').innerHTML = SKILLDEFS.map((s) => {
    const own = !!save.sk[s.id];
    return `<div class="cx-cell r${rarityIdx(s.r)}${own ? '' : ' locked'}" title="${own ? s.name + ' Lv.' + (save.sk[s.id] || 1) : '미획득'}">
      <span class="cx-ico">${own ? s.ico : '❔'}</span>
      ${own ? `<span class="cx-lv">${save.sk[s.id] || 1}</span>` : ''}
    </div>`;
  }).join('');

  $('#codexCh').innerHTML = CHARS.map((ch) => {
    const own = save.chars.includes(ch.id);
    const tier = ch.tier || 'normal';
    const mythic = tier !== 'normal';
    const trans = tier === 'transcendent';
    // 미보유 히든·초월 신수는 ❔ 대신 외곽 실루엣만 보여 준다 (해금하면 원래 색)
    const sil = !own && mythic;
    return `<div class="cx-cell char${own ? '' : ' locked'}${mythic ? ' mythic' : ''}${trans ? ' trans' : ''}${sil ? ' silhouette' : ''}" title="${own ? ch.name + ' Lv.' + charLevel(ch.id) : '미해금'}">
      ${own || sil ? `<img src="${ch.img}" alt="${ch.name}" />` : '<span class="cx-ico">❔</span>'}
      <span class="cx-nm">${own ? ch.name : '???'}</span>
      ${own ? `<span class="cx-lv">Lv.${charLevel(ch.id)}</span>` : (trans ? '<span class="cx-hd tr">초월</span>' : mythic ? '<span class="cx-hd">히든</span>' : '')}
    </div>`;
  }).join('');

  $('#codexBonus').innerHTML = CODEX_TIERS.map((t) => {
    const on = c.total >= t.n;
    return `<div class="cx-bonus${on ? ' on' : ''}">
      <span class="cb-n">${on ? '✅' : '🔒'} ${t.n}종</span>
      <span class="cb-t">${t.txt}</span>
      <span class="cb-p">${Math.min(c.total, t.n)}/${t.n}</span>
    </div>`;
  }).join('');
}

function renderPvInfo() {
  const nameEl = $('#pvName');
  if (!nameEl) return;
  const def = pvSel ? SKILLDEFS.find((s) => s.id === pvSel) : null;
  const play = $('#pvPlay');
  const up = $('#pvUp');
  const un = $('#pvUn');
  const rarEl = $('#pvRar');
  if (!def || !save.sk[def.id]) {
    nameEl.textContent = '스킬 미리보기';
    rarEl.textContent = '대기';
    rarEl.className = 'pv-rar r0';
    $('#pvDesc').textContent = '장착하거나 보유한 스킬을 누르면 이펙트를 미리 볼 수 있어요';
    play.disabled = true;
    up.disabled = true;
    un.disabled = true;
    return;
  }
  const lv = save.sk[def.id] || 1;
  const equipped = save.slots.includes(def.id);
  nameEl.textContent = `${def.ico} ${def.name} · Lv.${lv}`;
  rarEl.textContent = RARITY[def.r].name + (equipped ? ' · 장착중' : '');
  rarEl.className = 'pv-rar r' + rarityIdx(def.r);
  $('#pvDesc').textContent = `${def.desc} · ${skillDesc(def, lv)}`;
  play.disabled = false;
  up.disabled = lv >= SK_MAX;
  un.disabled = false;
  un.textContent = equipped ? '✕ 해제' : '＋ 장착';
  un.className = 'mini-btn ' + (equipped ? 'danger' : 'ok');
}

function selectSkill(id) {
  if (!SKILLDEFS.some((s) => s.id === id)) return;
  pvSel = id;
  SFX.init();
  SFX.ui();
  renderSkills();
  renderPvInfo();
  const body = $('#labBody');
  if (body) body.scrollTo({ top: 0, behavior: 'smooth' });
}

async function previewSkill(id) {
  const def = SKILLDEFS.find((s) => s.id === id);
  const host = $('#pvArena');
  if (!def || !save.sk[id] || !host || pvBusy) return;
  pvBusy = true;
  SFX.init();
  host.classList.add('playing');
  host.innerHTML = `<div class="pv-sky"></div>
    <div class="pv-enemies" id="pvEnemies"></div>
    <div class="pv-char" id="pvChar"></div>
    <div class="pv-fx" id="pvFx"></div>
    <div class="pv-tag">${def.ico} ${def.name} 시연</div>`;
  const row = $('#pvEnemies');
  const pvPool = MONSTERS[stageThemeIdx(run ? run.stage : (save.bestStage || save.best || 1))].slice(0, 3);
  row.innerHTML = pvPool
    .map((e) => `<div class="enemy"><span class="e-spr">${svgIcon(e.v)}</span><span class="e-hp"><i style="width:100%"></i></span></div>`)
    .join('');
  pvEnemies = Array.from(row.children);
  $('#pvChar').innerHTML = figHTML('cf-pv');
  pvStage = host;
  try {
    const lv = save.sk[id] || 1;
    skillPopup(def, lv);
    await castFx(def);
    const st = getStats();
    const dmg = Math.round(st.atk * def.dmg * (1 + 0.12 * (lv - 1)) * (st.skillMul || 1));
    for (const el of pvEnemies) {
      el.classList.remove('hit');
      void el.offsetWidth;
      el.classList.add('hit');
      const p = elPosPct(el);
      popFx(String(dmg), 'crit', p.x, p.y);
    }
    await sleep(900);
  } catch (e) {
    /* 미리보기 중 탭을 옮겨도 게임 상태에는 영향이 없다 */
  } finally {
    pvStage = null;
    pvBusy = false;
    pvEnemies = [];
    if ($('#pvArena')) {
      $('#pvArena').classList.remove('playing');
      $('#pvArena').innerHTML = '<div class="pv-empty" id="pvEmpty"><span>▶</span>스킬을 골라<br />이펙트 미리보기</div>';
    }
  }
}

/* =========================================================
   v8: 🗺️ 원정 — 월드맵 자동 사냥 · 방치 정산 · 전리품
   ========================================================= */
/* 구역 4곳 = 보드의 4대 판타지 테마. 보상 배율 1 / 1.5 / 2.2 / 3배.
   goldPerMin·shardPerMin = 자리를 비운 동안(방치) 분당 적립량 (배율 포함 값).
   상한은 EXP_IDLE_CAP_MS(8시간). */
const EXP_IDLE_CAP_MS = 8 * 60 * 60 * 1000;
/* v12: 1~3부 서사에 맞춘 13개 원정 지역 — 파트별 구분 · 지역별 특산 보상
   perks   : 화면에 보이는 특산 보상 배지
   keyItem : 이 지역에서 처치를 쌓으면 얻는 분기 열쇠 (keyEvery 마리마다 1개, 1회)
   token   : 처치 보상 교환권 (equip 장비 조각 / skill 스킬 조각 / speed 원정 가속)
   potionEvery : 정화의 물약을 주는 처치 수 (외곽 마계의 '저주 저항 전리품') */
const EXP_REGIONS = [
  /* ---- 1부 대륙 ---- */
  { n: 1, part: 1, theme: 1, emoji: '🌳', name: '푸른 숲 마을', full: '1부 · 푸른 숲 마을', mult: 1, power: 110,
    goldPerMin: 12, shardPerMin: 0.40, stonePerMin: 0.12, keyItem: 'compass', keyEvery: 10,
    perks: [{ ico: '🧭', txt: '정령의 나침반 파밍 특화' }],
    desc: '입문 1~10 연동 · 이끼 슬라임과 버섯 요정이 사는 초보 원정지' },
  { n: 2, part: 1, theme: 2, emoji: '🪨', name: '거석의 대지 협곡', full: '1부 · 거석의 대지 협곡', mult: 1.4, power: 165,
    goldPerMin: 15, shardPerMin: 0.50, stonePerMin: 0.45,
    perks: [{ ico: '🪨', txt: '강화석 드롭량 대폭 상승' }],
    desc: '대지 구역 연동 · 거대한 바위 골렘이 길을 막는 협곡' },
  { n: 3, part: 1, theme: 1, emoji: '🌬️', name: '칼바람 고원', full: '1부 · 칼바람 고원', mult: 1.8, power: 220,
    goldPerMin: 30, shardPerMin: 0.55, stonePerMin: 0.18,
    perks: [{ ico: '🪙', txt: '골드 획득량 상승' }],
    desc: '바람 구역 연동 · 순풍이 부는 드넓은 고원' },
  { n: 4, part: 1, theme: 3, emoji: '🧊', name: '만년설 빙하', full: '1부 · 만년설 빙하', mult: 2.2, power: 285,
    goldPerMin: 20, shardPerMin: 1.05, stonePerMin: 0.22, token: 'skill', tokenEvery: 25,
    perks: [{ ico: '⭐', txt: '별 조각 보상 상승' }, { ico: '📜', txt: '스킬 조각 드롭' }],
    desc: '빙결 구역 연동 · 별빛이 얼음에 맺히는 설원' },
  { n: 5, part: 1, theme: 4, emoji: '🌋', name: '작열하는 화산지대', full: '1부 · 작열하는 화산지대', mult: 2.6, power: 360,
    goldPerMin: 26, shardPerMin: 0.80, stonePerMin: 0.30, keyItem: 'seal', keyEvery: 14,
    perks: [{ ico: '🔱', txt: '마계 균열 봉인석 파밍 특화' }],
    desc: '화염 구역 연동 · 용암이 흐르는 화산지대' },
  /* ---- 2부 마계 ---- */
  { n: 6, part: 2, theme: 2, emoji: '🌫️', name: '잿빛 외곽 마계', full: '2부 · 잿빛 외곽 마계', mult: 3.0, power: 470,
    goldPerMin: 30, shardPerMin: 1.00, stonePerMin: 1.00, potionEvery: 20,
    perks: [{ ico: '🪨', txt: '강화석 대량' }, { ico: '💊', txt: '저주 저항 전리품(정화의 물약)' }],
    desc: '발록 연동 · 잿더미와 저주가 뒤섞인 외곽' },
  { n: 7, part: 2, theme: 3, emoji: '🩸', name: '붉은 달 귀족 영지', full: '2부 · 붉은 달 귀족 영지', mult: 3.4, power: 590,
    goldPerMin: 60, shardPerMin: 1.10, stonePerMin: 0.50, token: 'equip', tokenEvery: 15,
    perks: [{ ico: '🪙', txt: '골드 대량' }, { ico: '🎒', txt: '고등급 장비 조각' }],
    desc: '마족 백작 연동 · 붉은 달 아래 피의 연회가 열리는 영지' },
  { n: 8, part: 2, theme: 2, emoji: '🖤', name: '칠흑의 심연 성채', full: '2부 · 칠흑의 심연 성채', mult: 3.8, power: 720,
    goldPerMin: 40, shardPerMin: 1.70, stonePerMin: 0.70, token: 'skill', tokenEvery: 12,
    perks: [{ ico: '⭐', txt: '별 조각 상승' }, { ico: '📜', txt: '2부 직업 스킬 조각' }],
    desc: '마족 공작 연동 · 빛이 닿지 않는 심연의 성채' },
  { n: 9, part: 2, theme: 4, emoji: '👑', name: '마왕의 흑성', full: '2부 · 마왕의 흑성', mult: 4.2, power: 900,
    goldPerMin: 55, shardPerMin: 1.50, stonePerMin: 1.10, keyItem: 'heaven', keyEvery: 18,
    perks: [{ ico: '🗝️', txt: '신계의 열쇠 파밍 특화' }],
    desc: '마왕 연동 · 마왕의 옥좌가 있는 흑성' },
  /* ---- 3부 신계 ---- */
  { n: 10, part: 3, theme: 3, emoji: '✨', name: '황금빛 제1신역', full: '3부 · 황금빛 제1신역', mult: 4.6, power: 1100,
    goldPerMin: 70, shardPerMin: 1.70, stonePerMin: 1.50,
    perks: [{ ico: '🪙', txt: '골드 상승' }, { ico: '🪨', txt: '강화석 상승' }],
    desc: '빛의 심판관 연동 · 황금빛 성광이 쏟아지는 신역' },
  { n: 11, part: 3, theme: 4, emoji: '⏳', name: '시계태엽 제2신역', full: '3부 · 시계태엽 제2신역', mult: 5.0, power: 1320,
    goldPerMin: 60, shardPerMin: 2.20, stonePerMin: 1.20, token: 'speed', tokenEvery: 15,
    perks: [{ ico: '⭐', txt: '별 조각 상승' }, { ico: '⏩', txt: '원정 가속 보상' }],
    desc: '시간의 감시자 연동 · 태엽이 도는 시간의 신역' },
  { n: 12, part: 3, theme: 3, emoji: '🕊️', name: '창공의 제3신역', full: '3부 · 창공의 제3신역', mult: 5.4, power: 1560,
    goldPerMin: 65, shardPerMin: 2.00, stonePerMin: 1.80, token: 'equip', tokenEvery: 10, token2: 'skill', tokenEvery2: 10,
    perks: [{ ico: '🎒', txt: '초월 장비 조각' }, { ico: '📜', txt: '초월 스킬 조각' }],
    desc: '창세의 대천사 연동 · 창공이 열린 신역' },
  { n: 13, part: 3, theme: 4, emoji: '🌟', name: '태초의 신전', full: '3부 · 태초의 신전', mult: 6.0, power: 1850,
    goldPerMin: 95, shardPerMin: 2.80, stonePerMin: 2.60, token: 'equip', tokenEvery: 12, token2: 'skill', tokenEvery2: 12,
    perks: [{ ico: '🪨', txt: '초월 강화석' }, { ico: '🪙', txt: '골드' }, { ico: '⭐', txt: '별 조각' }],
    desc: '태초의 신 연동 · 최고 효율 종합 파밍 지역' },
];
const EXP_PARTS = [
  { part: 1, name: '1부 · 대륙', ico: '🌿', desc: '5개 지역 · 사천왕' },
  { part: 2, name: '2부 · 마계', ico: '🕸️', desc: '4개 지역 · 마계 침공' },
  { part: 3, name: '3부 · 신계', ico: '✨', desc: '4개 지역 · 신계의 심판' },
];
const EXP_TOKEN_INFO = {
  equip: { ico: '🎒', name: '장비 조각', desc: '장비 1종 즉시 획득' },
  skill: { ico: '📜', name: '스킬 조각', desc: '스킬 1종 즉시 획득' },
  speed: { ico: '⏩', name: '원정 가속', desc: '30분치 방치 보상 즉시 적립' },
};
const EXP_KEY_ACCEL_COST = 5;      // ⚡ 원정 가속 1회 = 별 조각 5개 (짧은 원정 체험) */
/* 전투 보상 (처치 1마리 · 웨이브 전멸) — 구역 배율과 골드/별 보너스를 곱한다 */
const EXP_KILL_GOLD = 2.5;
const EXP_CLEAR_GOLD = 5.5;
const EXP_KILL_SHARD = 0.15;
const EXP_CLEAR_SHARD = 0.35;
const EXP_CLEAR_HEAL = 0.22;

/* --- 런타임 상태 (저장은 save.exp 에만) --- */
let expFrom = 'lobby';        // 원정 화면에 들어오기 전 화면 ('lobby' | 'game')
let expStop = true;           // 진행 중인 자동 사냥 루프 정지 플래그
let expCd = [];               // 장착 스킬 4칸의 남은 쿨타임
let expEnemies = [];          // 현재 웨이브 몬스터
let expEnemyEls = [];         // 그 몬스터의 DOM (.fx 이펙트 대상)
let expStageOn = false;       // 이펙트 목적지를 원정 무대로 돌리는 스위치
let expRunId = 0;             // 자동 사냥 루프 세대 (화면을 오가며 중복 실행되지 않게)
let expPickRegion = 1;        // 지도에서 고른 구역
let expPickChar = null;       // 지도에서 고른 대원

/* ---------------- 원정 데이터 헬퍼 ---------------- */
function expData() {
  if (!save.exp) save.exp = { active: null, kills: 0, regionKills: {}, bestRegion: 1, bankGold: 0 };
  if (!save.exp.regionKills) save.exp.regionKills = {};
  if (!save.exp.keyProgress) save.exp.keyProgress = { compass: 0, seal: 0, heaven: 0 };
  if (!save.exp.tokens) save.exp.tokens = { equip: 0, skill: 0, speed: 0 };
  if (!save.exp.potions) save.exp.potions = 0;
  return save.exp;
}
const expActive = () => !!(save.exp && save.exp.active);
const expRegion = (n) => EXP_REGIONS.find((r) => r.n === Math.round(n)) || EXP_REGIONS[0];
const expRegionKills = (n) => (expData().regionKills[n] || 0);
const expPartRegions = (part) => EXP_REGIONS.filter((r) => r.part === part);

/* 해금 규칙 (v12 · 13지역): 1지역은 기본, 같은 파트는 앞 지역 10처치,
   마계(6)·신계(10) 첫 지역은 해당 파트 스테이지 진입 또는 앞 파트 마지막 지역 20처치.
   → 열쇠로 막힌 곳에서도 원정으로 열쇠를 파밍해 이어갈 수 있다. */
function expUnlockReq(n) {
  const best = save.best || 1;
  const R = expRegion(n);
  const prev = EXP_REGIONS.find((r) => r.n === R.n - 1);
  if (R.n === 1) return { ok: true, txt: '기본 개방' };
  if (R.n === 6) {
    const k5 = expRegionKills(5);
    return { ok: best >= 27 || k5 >= 20, txt: `2부 진입(27스테이지) 또는 5지역 20처치 (${Math.min(k5, 20)}/20)` };
  }
  if (R.n === 10) {
    const k9 = expRegionKills(9);
    return { ok: best >= 51 || k9 >= 20, txt: `3부 진입(51스테이지) 또는 9지역 20처치 (${Math.min(k9, 20)}/20)` };
  }
  const pk = expRegionKills(prev.n);
  const need = R.n === 13 ? 20 : 10;
  return { ok: pk >= need, txt: `${prev.n}지역 ${need}처치 (${Math.min(pk, need)}/${need})` };
}

/* 원정 대원의 스탯 — 보드 런 버프를 제외한 장비·스킬·도감·캐릭터 값 그대로 */
function expStats(charId) { return getStats(charId, false); }
function expPower(st) {
  return Math.round(st.atk * 2 + st.maxHp * 0.6 + critChance(st) * 3 + st.luck * 2);
}
function expRates(region, st) {
  return {
    gold: region.goldPerMin * (st && st.goldMul ? st.goldMul : 1),
    shards: region.shardPerMin * (st && st.shardMul ? st.shardMul : 1),
    stones: (region.stonePerMin || 0) * (1 + (st && st.luck ? st.luck * 0.002 : 0)),
  };
}

/* 방치 정산 — 마지막 정산 시각부터 지금까지(최대 8시간) 분당 적립.
   보드게임 중이거나 창을 닫았다 다시 들어와도 이 함수가 쌓인 보상을 더한다. */
function expSettleOffline() {
  const a = expData().active;
  if (!a) return { gold: 0, shards: 0, ms: 0, capped: false };
  const now = Date.now();
  const from = a.lastSettle || a.startedAt || now;
  const raw = Math.max(0, now - from);
  const ms = Math.min(raw, EXP_IDLE_CAP_MS);
  const mins = ms / 60000;
  const st = expStats(a.char);
  const rates = expRates(expRegion(a.region), st);
  const gold = Math.round(mins * rates.gold);
  const shards = mins * rates.shards;
  const stones = mins * (rates.stones || 0);
  a.gold = (a.gold || 0) + gold;
  a.shards = (a.shards || 0) + shards;
  a.stones = (a.stones || 0) + stones;
  a.lastSettle = now;
  saveGame();
  return { gold, shards, stones, ms, capped: raw > EXP_IDLE_CAP_MS, mins };
}

/* 진행 중인 자동 사냥 루프를 세대 무효화와 함께 멈춘다 */
function expHalt() {
  expStop = true;
  expRunId++;
  expStageOn = false;
}

/* 저장 + 마지막 정산 시각 갱신 (진행 중에 부르면 그 시간은 방치로 계산되지 않는다) */
function expPersist() {
  const a = save.exp && save.exp.active;
  if (a) a.lastSettle = Date.now();
  saveGame();
}

/* ---------------- 지도 화면 ---------------- */
function renderExpMap() {
  const host = $('#expRegions');
  const st = expStats(save.chars.includes(expPickChar) ? expPickChar : save.char);
  const power = expPower(st);
  host.innerHTML = EXP_PARTS.map((pt) => {
    const rows = expPartRegions(pt.part).map((r) => {
      const u = expUnlockReq(r.n);
      const sel = r.n === expPickRegion && u.ok;
      const kp = expData().keyProgress || {};
      const keyTxt = r.keyItem
        ? (hasKey(r.keyItem)
          ? `<span class="er-key owned">${BRANCH_KEYS[r.keyItem].ico} ${BRANCH_KEYS[r.keyItem].name} 보유</span>`
          : `<span class="er-key">${BRANCH_KEYS[r.keyItem].ico} ${BRANCH_KEYS[r.keyItem].name} ${Math.min(kp[r.keyItem] || 0, r.keyEvery)}/${r.keyEvery}</span>`)
        : '';
      const perks = (r.perks || []).map((p) => `<span class="er-perk">${p.ico} ${p.txt}</span>`).join('');
      return `<button type="button" class="exp-region${sel ? ' sel' : ''}${u.ok ? '' : ' locked'}" data-r="${r.n}" ${u.ok ? '' : 'disabled'}>
        <span class="er-ico">${r.emoji}</span>
        <span class="er-main">
          <b>${r.n}지역 · ${r.name}</b>
          <small>권장 전투력 ${won(r.power)} · 보상 ×${r.mult}${r.theme ? ` · ${['', '숲', '석조', '별빛', '화염'][r.theme]}` : ''}</small>
          <span class="er-perks">${perks}${keyTxt}</span>
          <small class="er-hint ${u.ok ? 'er-desc' : 'er-lock'}">${u.ok ? r.desc : '🔒 ' + u.txt}</small>
        </span>
        <span class="er-mult">×${r.mult}</span>
      </button>`;
    }).join('');
    return `<div class="exp-part" data-part="${pt.part}">
      <div class="ep-head"><b>${pt.ico} ${pt.name}</b><small>${pt.desc}</small></div>
      ${rows}
    </div>`;
  }).join('');
  host.querySelectorAll('.exp-region').forEach((b) => {
    if (b.disabled) return;
    b.addEventListener('click', () => {
      expPickRegion = Math.round(b.dataset.r);
      SFX.init(); SFX.ui();
      expApplyTheme(expRegion(expPickRegion));
      renderExpMap();
    });
  });
  renderExpChars();
  renderExpSummary(power);
}

function renderExpChars() {
  const host = $('#expChars');
  if (!host) return;
  const owned = CHARS.filter((c) => save.chars.includes(c.id));
  const lockedHidden = CHARS.filter((c) => c.tier === 'hidden' && !save.chars.includes(c.id));
  if (!save.chars.includes(expPickChar)) expPickChar = save.char;
  host.innerHTML = owned.concat(lockedHidden).map((c) => {
    const has = save.chars.includes(c.id);
    const sel = has && c.id === expPickChar;
    return `<button type="button" class="exp-ch${sel ? ' sel' : ''}${has ? '' : ' sil'}" data-c="${c.id}" ${has ? '' : 'disabled title="미보유 히든 신수"'}>
      <img src="${c.img}" alt="${c.name}" />
      <b>${has ? c.name : '???'}</b>
      <small>${has ? 'Lv.' + charLevel(c.id) : '미보유'}</small>
    </button>`;
  }).join('');
  host.querySelectorAll('.exp-ch').forEach((b) => {
    if (b.disabled) return;
    b.addEventListener('click', () => {
      expPickChar = b.dataset.c;
      SFX.init(); SFX.ui();
      renderExpChars();
      renderExpSummary();
    });
  });
}

function renderExpSummary(powerMaybe) {
  const host = $('#expSummary');
  if (!host) return;
  const region = expRegion(expPickRegion);
  const charId = save.chars.includes(expPickChar) ? expPickChar : save.char;
  const st = expStats(charId);
  const power = powerMaybe != null ? powerMaybe : expPower(st);
  const rates = expRates(region, st);
  const ok = power >= region.power;
  const gearCnt = EQ_SLOTS.filter((sl) => save.equip[sl.key]).length;
  $('#expPickInfo').textContent = `보유 ${save.chars.length}명 · 1명 선택`;
  host.innerHTML = `
    <div class="es-row">
      <span class="es-pow ${ok ? 'ok' : 'low'}">내 전투력 <b>${won(power)}</b> / 권장 ${won(region.power)}</span>
      <span class="es-rate">분당 <b>+${won(rates.gold)} 🪙</b> · <b>+${rates.shards.toFixed(1)} ⭐</b> · <b>+${rates.stones.toFixed(1)} 🪨</b></span>
    </div>
    <div class="es-perks">${(region.perks || []).map((p) => `<span class="er-perk">${p.ico} ${p.txt}</span>`).join('')}</div>
    <div class="es-row sub">
      <span>🎒 장착 장비 ${gearCnt}/3</span>
      <span>📜 장착 스킬 ${save.slots.length}/4</span>
      <span>⏳ 최대 8시간 방치</span>
    </div>
    ${ok ? '' : '<div class="es-warn">권장 전투력보다 낮아 처치가 느릴 수 있어요 (그래도 자동으로 사냥합니다)</div>'}`;
}

function expApplyTheme(region) {
  const el = $('#expedition');
  if (!el) return;
  el.dataset.theme = (THEMES[(region.theme || 1) - 1] || THEMES[0]).key;
  for (let i = 1; i <= 4; i++) el.classList.toggle('exp-r' + i, i === ((region.n - 1) % 4) + 1);
  $('#expRegionNum').textContent = `${region.n}지역`;
  $('#expRegionName').textContent = region.full;
}

function expOpenMap() {
  expStop = true;
  expRunId++;
  expStageOn = false;
  expPersist();
  $('#expMap').classList.remove('hidden');
  $('#expField').classList.add('hidden');
  $('#expGoBtn').classList.remove('hidden');
  $('#expActions').classList.add('hidden');
  const a = expData().active;
  expPickRegion = a ? a.region : clamp(Math.round(expData().lastRegion || 1), 1, EXP_REGIONS.length);
  if (!expUnlockReq(expPickRegion).ok) expPickRegion = 1;
  expPickChar = save.char;
  expSyncTop();
  expApplyTheme(expRegion(expPickRegion));
  renderExpMap();
}

/* 원정 화면 상단 재화 표시 (지도·필드 공통) */
function expSyncTop() {
  const s = $('#expShards');
  if (s) s.textContent = won(save.shards);
  const g = $('#expGoldTop');
  if (g) g.textContent = won(run ? run.gold : (expData().bankGold || 0));
}

function expSyncHud() {
  expSyncTop();
  const a = expData().active;
  if (!a) return;
  const st = expStats(a.char);
  const region = expRegion(a.region);
  $('#expKills').textContent = won(a.kills || 0);
  $('#expLiveGold').textContent = won(Math.floor(a.gold || 0));
  $('#expLiveShards').textContent = won(Math.floor(a.shards || 0));
  const stEl = $('#expLiveStones');
  if (stEl) stEl.textContent = won(Math.floor(a.stones || 0));
  const ab = $('#expAccelBtn');
  if (ab) ab.classList.toggle('hidden', !a);
  const amt = $('#expClaimAmt');
  if (amt) amt.textContent = `🪙 ${won(Math.floor(a.gold || 0))} · ⭐ ${won(Math.floor(a.shards || 0))} · 🪨 ${won(Math.floor(a.stones || 0))}`;
  $('#expShards').textContent = won(save.shards);
  $('#expGoldTop').textContent = won(run ? run.gold : (expData().bankGold || 0));
  const el = Math.max(0, Date.now() - (a.startedAt || Date.now()));
  const total = Math.floor(el / 1000);
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  $('#expTime').textContent = hh > 0
    ? `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
    : `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  const hp = clamp(a.hp == null ? st.maxHp : a.hp, 0, st.maxHp);
  const pct = (hp / st.maxHp) * 100;
  const fill = $('#expHpFill');
  fill.style.width = pct + '%';
  fill.classList.toggle('low', pct <= 30);
  $('#expHpText').textContent = `${Math.round(hp)} / ${st.maxHp}`;
  $('#expStats').innerHTML = `
    <span class="xs"><b>⚔️ ${won(st.atk)}</b></span>
    <span class="xs"><b>🎯 ${Math.round(critChance(st))}%</b></span>
    <span class="xs"><b>❤️ ${won(st.maxHp)}</b></span>
    <span class="xs"><b>💰 +${Math.round((st.goldMul - 1) * 100)}%</b></span>
    <span class="xs region">${region.emoji} ×${region.mult}</span>`;
  $('#expClaimAmt').textContent = `🪙 ${won(Math.floor(a.gold || 0))} · ⭐ ${won(Math.floor(a.shards || 0))}`;
  expRenderSkills();
}

function expRenderSkills() {
  const host = $('#expSkills');
  if (!host) return;
  if (!save.slots.length) {
    host.innerHTML = '<span class="exp-sk-empty">📜 로비에서 스킬을 뽑아 장착하면 자동 발동!</span>';
    return;
  }
  host.innerHTML = save.slots.map((id, i) => {
    const def = SKILLDEFS.find((x) => x.id === id);
    if (!def) return '';
    const lv = save.sk[id] || 1;
    const cd = expCd[i] || 0;
    const max = skillCd(def, lv);
    const ready = cd <= 0;
    return `<div class="sk-slot ${RARITY[def.r].cls}${ready ? ' ready' : ''}" title="${def.name} Lv.${lv}">
      <span class="sk-ico">${def.ico}</span>
      <i class="sk-mask" style="height:${ready ? 0 : Math.round((cd / max) * 100)}%"></i>
      ${ready ? '' : `<span class="sk-num">${cd}</span>`}
    </div>`;
  }).join('');
}

/* ---------------- 필드 화면 (실시간 자동 사냥) ---------------- */
function renderExpEntry() {
  const sub = $('#expEntrySub');
  if (!sub) return;
  const gameBtn = $('#expBtn');
  if (expActive()) {
    const a = expData().active;
    const r = expRegion(a.region);
    sub.textContent = `${r.emoji} ${r.name} 원정 중 · 🪙 ${won(Math.floor(a.gold || 0))} ⭐ ${won(Math.floor(a.shards || 0))}`;
    $('#expEntryBadge').classList.remove('hidden');
    $('#expEntryBadge').textContent = '진행 중';
    if (gameBtn) gameBtn.classList.add('on');
  } else {
    sub.textContent = '월드맵 자동 사냥 · 최대 8시간 방치 보상';
    $('#expEntryBadge').classList.add('hidden');
    if (gameBtn) gameBtn.classList.remove('on');
  }
}

function openExpedition(from) {
  expFrom = from || 'lobby';
  SFX.init();
  SFX.ui();
  if (run && battleActive) { toast('⚔️ 전투 중에는 원정을 떠날 수 없어요', 1600); return; }
  showScreen('expedition');
  if (expActive()) expEnterField();
  else expOpenMap();
}

function expMakeWave(region) {
  const mons = MONSTERS[region.theme || 1] || MONSTERS[1];
  const count = ri(3, 5);
  const list = [];
  for (let i = 0; i < count; i++) {
    const m = pick(mons);
    const hp = Math.max(6, Math.round((26 + ri(0, 14)) * region.mult));
    list.push({
      name: m.n, svg: m.v, hp, maxHp: hp,
      atk: 2.2 * region.mult * rand(0.9, 1.15),
      frozen: 0, stun: 0, dead: false, boss: false,
    });
  }
  return list;
}

function expUpdateEnemyHp(e) {
  const el = expEnemyEls[e.i];
  if (!el) return;
  const bar = el.querySelector('.e-hp i');
  if (bar) bar.style.width = clamp((e.hp / e.maxHp) * 100, 0, 100) + '%';
}

function expLunge() {
  const c = $('#expCharWrap');
  if (!c) return;
  c.classList.remove('attack');
  void c.offsetWidth;
  c.classList.add('attack');
}

function expApplyDamage(e, dmg, crit) {
  const el = expEnemyEls[e.i];
  if (el) {
    el.classList.remove('hit');
    void el.offsetWidth;
    el.classList.add('hit');
    const p = elPosPct(el);
    popFx((crit ? '치명타 ' : '') + dmg, crit ? 'crit' : '', p.x, p.y);
    if (crit) critAt(p.x, p.y);
  }
  if (e.hp <= 0 && !e.dead) {
    e.dead = true;
    if (el) el.classList.add('down');
    expOnKill();
  } else if (el) {
    expUpdateEnemyHp(e);
  }
}

function expOnKill() {
  const a = expData().active;
  if (!a) return;
  const region = expRegion(a.region);
  const st = expStats(a.char);
  a.kills = (a.kills || 0) + 1;
  const d = expData();
  d.kills = (d.kills || 0) + 1;
  d.regionKills[a.region] = (d.regionKills[a.region] || 0) + 1;
  a.gold = (a.gold || 0) + EXP_KILL_GOLD * region.mult * (st.goldMul || 1) * rand(0.85, 1.2);
  a.shards = (a.shards || 0) + EXP_KILL_SHARD * region.mult * (st.shardMul || 1);
  a.stones = (a.stones || 0) + (region.stonePerMin || 0) * 0.22 * rand(0.7, 1.3);
  if (!a.tokens) a.tokens = { equip: 0, skill: 0, speed: 0 };
  /* 지역별 특산 보상 — 분기 열쇠 · 장비/스킬/가속 조각 · 정화의 물약 */
  if (region.keyItem && !hasKey(region.keyItem)) {
    const kp = d.keyProgress || (d.keyProgress = { compass: 0, seal: 0, heaven: 0 });
    kp[region.keyItem] = (kp[region.keyItem] || 0) + 1;
    if (kp[region.keyItem] >= (region.keyEvery || 15)) {
      grantKey(region.keyItem);
      kp[region.keyItem] = 0;
    }
  }
  const tok = region.token && region.tokenEvery ? region.token : null;
  if (tok) {
    a.tokProgress = (a.tokProgress || 0) + 1;
    if (a.tokProgress >= region.tokenEvery) { a.tokProgress = 0; a.tokens[tok] = (a.tokens[tok] || 0) + 1; }
  }
  const tok2 = region.token2 && region.tokenEvery2 ? region.token2 : null;
  if (tok2) {
    a.tokProgress2 = (a.tokProgress2 || 0) + 1;
    if (a.tokProgress2 >= region.tokenEvery2) { a.tokProgress2 = 0; a.tokens[tok2] = (a.tokens[tok2] || 0) + 1; }
  }
  if (region.potionEvery && (a.kills % region.potionEvery === 0)) {
    a.potions = (a.potions || 0) + 1;
  }
  expSyncHud();
  renderExpEntry();
}

/* ---------------- 분기 열쇠 · 원정 특산 보상 ---------------- */
const hasKey = (id) => !!(save && save.keys && save.keys[id]);
function grantKey(id) {
  const k = BRANCH_KEYS[id];
  if (!k) return false;
  if (!save.keys) save.keys = { compass: 0, seal: 0, heaven: 0 };
  if (save.keys[id]) return false;
  save.keys[id] = 1;
  saveGame();
  SFX.legend();
  toast(`🗝️ 분기 열쇠 <b>${k.name}</b> 획득!<br><small>${k.desc} · 영구 개방</small>`, 2800);
  return true;
}

function expPickEquip() {
  const part = partOf(Math.max(save.bestStage || 1, save.best || 1));
  const allowed = { common: 40, rare: 32, hero: 19, legend: 7, myth: part >= 2 ? 1.6 : 0, trans: part >= 3 ? 0.6 : 0 };
  const pool = EQUIPS.filter((e) => allowed[e.r] > 0);
  const total = pool.reduce((s, e) => s + allowed[e.r], 0);
  let roll = Math.random() * total;
  for (const e of pool) { roll -= allowed[e.r]; if (roll <= 0) return e; }
  return pool[0];
}
function expPickSkill() {
  const pool = skillPool();
  const w = { common: 40, rare: 32, hero: 20, legend: 8, myth: 0, trans: 0 };
  const total = pool.reduce((s, e) => s + (w[e.r] || 1), 0);
  let roll = Math.random() * total;
  for (const e of pool) { roll -= (w[e.r] || 1); if (roll <= 0) return e; }
  return pool[0];
}
/* 원정에서 모은 조각을 수령 시점에 실제 보상으로 바꾼다 */
function expGrantTokens(a) {
  const lines = [];
  const t = a.tokens || {};
  for (const kind of ['equip', 'skill', 'speed']) {
    let n = Math.floor(t[kind] || 0);
    if (n <= 0) continue;
    t[kind] = 0;
    n = Math.min(n, 20);
    for (let i = 0; i < n; i++) {
      if (kind === 'equip') {
        const it = expPickEquip();
        save.eq[it.id] = Math.min(EQ_MAX, (save.eq[it.id] || 0) + 1);
        lines.push(`🎒 ${it.ico} ${it.name}${save.eq[it.id] > 1 ? ` +${save.eq[it.id] - 1}` : ''} 획득`);
      } else if (kind === 'skill') {
        const sk = expPickSkill();
        save.sk[sk.id] = Math.min(SK_MAX, (save.sk[sk.id] || 0) + 1);
        lines.push(`📜 ${sk.ico} ${sk.name}${save.sk[sk.id] > 1 ? ` Lv.${save.sk[sk.id]}` : ''} 획득`);
      } else {
        const region = expRegion(a.region);
        const r = expRates(region, expStats(a.char));
        const g = Math.round(30 * r.gold), sh = 30 * r.shards, sn = 30 * (r.stones || 0);
        a.gold += g; a.shards += sh; a.stones = (a.stones || 0) + sn;
        lines.push(`⏩ 30분 가속 (+${won(g)} 🪙 · +${Math.round(sh)} ⭐)`);
      }
    }
  }
  return lines;
}

async function expSpawnWave(wave) {
  const row = $('#expRow');
  row.innerHTML = '';
  expEnemyEls = [];
  wave.forEach((e, i) => {
    const d = document.createElement('div');
    d.className = 'enemy exp-foe';
    d.style.animationDelay = (i * 55) + 'ms';
    d.innerHTML = `<span class="e-spr">${svgIcon(e.svg)}</span><span class="e-hp"><i></i></span>`;
    row.appendChild(d);
    expEnemyEls.push(d);
    e.i = i;
    expUpdateEnemyHp(e);
  });
  $('#expWave').textContent = `몬스터 ${wave.length}마리 등장!`;
  $('#expWave').classList.remove('hidden');
  SFX.ui();
  await sleep(480);
  $('#expWave').classList.add('hidden');
}

async function expBanner(text, cls) {
  const b = $('#expBanner');
  if (!b) return;
  b.textContent = text;
  b.className = 'exp-banner pop ' + (cls || '');
  await sleep(760);
  b.className = 'exp-banner hidden ' + (cls || '');
}

async function expNormalAttack(wave, st) {
  const target = wave.find((e) => !e.dead);
  if (!target) return;
  const crit = Math.random() * 100 < critChance(st);
  const dmg = Math.max(1, Math.round(st.atk * rand(0.9, 1.12) * (crit ? 2.1 : 1)));
  target.hp = Math.max(0, target.hp - dmg);
  expLunge();
  expApplyDamage(target, dmg, crit);
  SFX.hit(crit);
  await sleep(250);
}

async function expCastSkill(idx, wave, st) {
  const id = save.slots[idx];
  const def = SKILLDEFS.find((x) => x.id === id);
  if (!def) { await expNormalAttack(wave, st); return; }
  const a = expData().active;
  if (!a) return;
  const lv = save.sk[id] || 1;
  expCd[idx] = skillCd(def, lv);
  expRenderSkills();
  skillPopup(def, lv);
  expLunge();
  await castFx(def);
  const targets = def.all ? aliveOf(wave) : aliveOf(wave).slice(0, 1);
  const hits = def.hits || 1;
  const dmgMul = def.dmg * (1 + 0.12 * (lv - 1)) * (st.skillMul || 1);
  for (let h = 0; h < hits; h++) {
    for (const e of targets) {
      if (e.dead) continue;
      const crit = Math.random() * 100 < critChance(st);
      const dmg = Math.max(1, Math.round(st.atk * dmgMul * rand(0.95, 1.05) * (crit ? 2 : 1)));
      e.hp = Math.max(0, e.hp - dmg);
      expApplyDamage(e, dmg, crit);
    }
    if (h < hits - 1) { SFX.hit(false); await sleep(160); }
  }
  if (def.freeze) targets.forEach((e) => { if (!e.dead) e.frozen = 1; });
  if (def.stun) targets.forEach((e) => { if (!e.dead) e.stun = 1; });
  if (def.heal) {
    const heal = Math.round(st.maxHp * def.heal);
    a.hp = Math.min(st.maxHp, (a.hp || 0) + heal);
    popFx('+' + heal, 'heal', 24, 58);
  }
  expSyncHud();
  await sleep(170);
}

async function expEnemiesTurn(wave, st) {
  const a = expData().active;
  if (!a) return;
  for (const e of wave) {
    if (e.dead) continue;
    const el = expEnemyEls[e.i];
    if (e.frozen > 0) {
      e.frozen--;
      if (el) { const p = elPosPct(el); popFx('❄', 'freeze', p.x, p.y); }
      continue;
    }
    if (e.stun > 0) {
      e.stun--;
      if (el) { const p = elPosPct(el); popFx('💫', 'freeze', p.x, p.y); }
      continue;
    }
    if (Math.random() > 0.58) continue;
    const dmg = Math.max(1, Math.round(e.atk * rand(0.85, 1.15) * (st.dmgTaken || 1)));
    a.hp = Math.max(0, (a.hp || 0) - dmg);
    const c = $('#expCharWrap');
    if (c) { c.classList.remove('hurt'); void c.offsetWidth; c.classList.add('hurt'); }
    popFx('-' + dmg, 'hurt', 22 + rand(-5, 5), 60);
    if (Math.random() < 0.55) SFX.hurt();
    expSyncHud();
    if (a.hp <= 0) return;
    await sleep(90);
  }
}

async function expRetreat() {
  const a = expData().active;
  if (!a) return;
  const st = expStats(a.char);
  $('#expRow').innerHTML = '';
  expEnemyEls = [];
  await expBanner('후퇴! 회복 중…', 'retreat');
  await sleep(1200);
  const b = expData().active;
  if (!b) return;
  b.hp = Math.round(st.maxHp * 0.6);
  expSyncHud();
  expPersist();
}

async function expFight(wave, id) {
  const a = expData().active;
  if (!a) return false;
  let round = 0;
  while (aliveOf(wave).length && !expStop && id === expRunId && round++ < 70) {
    if (!$('#expedition').classList.contains('active')) return false;
    if (a.hp <= 0) { await expRetreat(); return false; }
    expCd = expCd.map((c) => Math.max(0, c - 1));
    const st = expStats(a.char);
    const idx = expCd.findIndex((c) => c <= 0);
    if (idx >= 0 && save.slots[idx]) await expCastSkill(idx, wave, st);
    else await expNormalAttack(wave, st);
    if (!aliveOf(wave).length) break;
    await sleep(110);
    await expEnemiesTurn(wave, st);
    expSyncHud();
    await sleep(150);
  }
  return aliveOf(wave).length === 0;
}

async function expWaveClear(wave) {
  const a = expData().active;
  if (!a) return;
  const region = expRegion(a.region);
  const st = expStats(a.char);
  a.gold = (a.gold || 0) + EXP_CLEAR_GOLD * region.mult * (st.goldMul || 1);
  a.shards = (a.shards || 0) + EXP_CLEAR_SHARD * region.mult * (st.shardMul || 1);
  a.hp = Math.min(st.maxHp, (a.hp || 0) + st.maxHp * EXP_CLEAR_HEAL + (st.healOnWin ? st.maxHp * st.healOnWin : 0));
  expSyncHud();
  renderExpEntry();
  expPersist();
  SFX.coin();
  await expBanner('웨이브 클리어!', 'clear');
}

async function expWalkPhase() {
  const row = $('#expRow');
  row.classList.add('walk');
  for (let i = 0; i < 3 && !expStop; i++) {
    if (!$('#expedition').classList.contains('active')) break;
    await sleep(190);
  }
  row.innerHTML = '';
  expEnemyEls = [];
  row.classList.remove('walk');
}

async function expRunLoop() {
  const id = ++expRunId;
  expStop = false;
  while (!expStop && id === expRunId && expActive() && $('#expedition').classList.contains('active')) {
    const a = expData().active;
    if (!a) break;
    const region = expRegion(a.region);
    const st = expStats(a.char);
    if (!a.hp || a.hp > st.maxHp) a.hp = st.maxHp;
    expSyncHud();
    const wave = expMakeWave(region);
    expEnemies = wave;
    await expSpawnWave(wave);
    if (expStop) break;
    const cleared = await expFight(wave, id);
    if (expStop || id !== expRunId) break;
    if (cleared) {
      await expWaveClear(wave);
      await expWalkPhase();
    } else {
      $('#expRow').innerHTML = '';
      expEnemyEls = [];
      await sleep(400);
    }
    expPersist();
  }
  expStageOn = false;
  expEnemies = [];
  expEnemyEls = [];
}

async function expEnterField() {
  const a = expData().active;
  if (!a) { expOpenMap(); return; }
  $('#expMap').classList.add('hidden');
  $('#expField').classList.remove('hidden');
  $('#expGoBtn').classList.add('hidden');
  $('#expActions').classList.remove('hidden');
  const region = expRegion(a.region);
  expApplyTheme(region);
  expStageOn = true;
  expCd = save.slots.map(() => 0);
  const st = expStats(a.char);
  if (!a.hp || a.hp > st.maxHp) a.hp = st.maxHp;
  $('#expFig').innerHTML = figHTMLFor(a.char);
  const settle = expSettleOffline();
  expSyncHud();
  if (settle.ms >= 60000) {
    const shTxt = settle.shards >= 10 ? won(Math.floor(settle.shards)) : settle.shards.toFixed(1);
    toast(`⏳ 자리를 비운 동안 <b>+${won(settle.gold)} 🪙 · +${shTxt} ⭐</b> 쌓였어요${settle.capped ? '<br><small>최대 8시간까지만 쌓입니다</small>' : ''}`, 3000);
  }
  renderExpEntry();
  expStop = true;
  expRunLoop();
}

function expStart() {
  if (expActive()) { toast('이미 원정 중이에요', 1500); return false; }
  const region = expRegion(expPickRegion);
  const req = expUnlockReq(region.n);
  if (!req.ok) { toast('🔒 ' + req.txt, 2000); SFX.lose(); return false; }
  const charId = save.chars.includes(expPickChar) ? expPickChar : save.char;
  const st = expStats(charId);
  const d = expData();
  d.active = {
    region: region.n, char: charId,
    startedAt: Date.now(), lastSettle: Date.now(),
    kills: 0, gold: 0, shards: 0, stones: 0, hp: st.maxHp,
    tokens: { equip: 0, skill: 0, speed: 0 }, tokProgress: 0, tokProgress2: 0, potions: 0,
  };
  d.bestRegion = Math.max(d.bestRegion || 1, region.n);
  d.lastRegion = region.n;
  saveGame();
  SFX.coin();
  expEnterField();
  return true;
}

function expClaim() {
  const a = expData().active;
  if (!a) return null;
  /* 특산 조각·가속을 먼저 적용해야 가속으로 생긴 골드까지 함께 수령된다 */
  const tokLines = expGrantTokens(a);
  const gold = Math.floor(a.gold || 0);
  const shards = Math.floor(a.shards || 0);
  const stones = Math.floor(a.stones || 0);
  const potions = Math.floor(a.potions || 0);
  if (gold <= 0 && shards <= 0 && stones <= 0 && !tokLines.length && potions <= 0) {
    toast('🎁 아직 모인 전리품이 없어요', 1500);
    return null;
  }
  a.gold -= gold;
  a.shards -= shards;
  a.stones = (a.stones || 0) - stones;
  a.potions = (a.potions || 0) - potions;
  save.shards += shards;
  save.stones = (save.stones || 0) + stones;
  if (potions > 0) {
    let left = potions;
    if (run) { const add = Math.min(left, ITEM_MAX - itemCount('purify')); run.items.purify += add; left -= add; }
    expData().potions = (expData().potions || 0) + left;
    renderItems();
  }
  let toRun = false;
  if (run) { run.gold += gold; toRun = true; }
  else expData().bankGold = (expData().bankGold || 0) + gold;
  saveGame();
  SFX.coin();
  popFx(`+${won(gold)} 🪙`, 'gain', 50, 30);
  popFx(`+${shards} ⭐`, 'gain', 66, 36);
  updateHudGoldBits();
  expSyncHud();
  expSyncTop();
  renderExpEntry();
  const extra = [stones > 0 ? `+${won(stones)} 🪨` : '', potions > 0 ? `정화의 물약 ×${potions}` : '', ...tokLines].filter(Boolean);
  toast(`🎁 전리품 수령! <b>+${won(gold)} 🪙 · +${won(shards)} ⭐</b>${extra.length ? '<br><small>' + extra.join(' · ') + '</small>' : ''}${toRun ? '' : '<br><small>골드는 보드 탐험을 시작하면 지급됩니다</small>'}`, 3600);
  renderLobby();
  return { gold, shards, stones, potions, tokens: tokLines };
}

function updateHudGoldBits() {
  if (run) { $('#hudGold').textContent = won(run.gold); }
  const s = $('#hudShards');
  if (s) s.textContent = won(save.shards);
  renderLobby();
}

async function expReturn() {
  const a = expData().active;
  if (!a) { expOpenMap(); return; }
  expHalt();
  expSettleOffline();
  const b = expData().active;
  const tokLines = expGrantTokens(b);
  const gold = Math.floor(b.gold || 0);
  const shards = Math.floor(b.shards || 0);
  const stones = Math.floor(b.stones || 0);
  const potions = Math.floor(b.potions || 0);
  const kills = b.kills || 0;
  const region = expRegion(b.region);
  const ch = CHARS.find((c) => c.id === b.char) || CHARS[0];
  save.shards += shards;
  save.stones = (save.stones || 0) + stones;
  if (potions > 0) expData().potions = (expData().potions || 0) + potions;
  if (run) run.gold += gold;
  else expData().bankGold = (expData().bankGold || 0) + gold;
  expData().active = null;
  expStageOn = false;
  $('#expRow').innerHTML = '';
  expEnemyEls = [];
  saveGame();
  SFX.win();
  const banked = !run && gold > 0;
  renderExpEntry();
  renderLobby();
  if (run) updateHud();
  await showResult({
    ico: '🏕️',
    title: '원정 귀환',
    sub: `${region.emoji} ${region.n}지역 · ${region.name} · ${ch.name}`,
    lines: [
      `⚔️ ${won(kills)}마리 처치`,
      `+${won(gold)} 🪙${banked ? ' (보관 → 다음 보드 탐험에서 지급)' : ''}`,
      `+${won(shards)} ⭐`,
      ...(stones > 0 ? [`+${won(stones)} 🪨 강화석`] : []),
      ...(potions > 0 ? [`💊 정화의 물약 ×${potions}`] : []),
      ...tokLines.slice(0, 4),
    ],
    btn: '돌아가기',
  });
  backFromExpedition();
}

function backFromExpedition() {
  if (expFrom === 'game' && run) {
    showScreen('game');
    updateHud();
    requestAnimationFrame(() => positionToken(false));
  } else {
    showScreen('lobby');
    renderLobby();
  }
  saveGame();
}

function expBack() {
  SFX.init();
  SFX.ui();
  expHalt();
  expStageOn = false;
  expPersist();
  if (expActive()) toast('🚶 원정은 계속 진행됩니다 · 전리품은 원정에서 수령', 2200);
  backFromExpedition();
}

/* =========================================================
   초기화
   ========================================================= */
function bindStatic() {
  $('#startBtn').addEventListener('click', () => {
    SFX.init(); SFX.ui();
    if (save.run) {
      resumeRun();
    } else {
      newRun();
    }
    showScreen('game');
    updateHud();
    setBusy(false);
    requestAnimationFrame(() => positionToken(false));
    saveGame();
  });

  $('#newRunBtn').addEventListener('click', () => {
    SFX.init(); SFX.ui();
    save.run = null;
    run = null;
    newRun();
    renderLobby();
    showScreen('game');
    updateHud();
    setBusy(false);
    requestAnimationFrame(() => positionToken(false));
    saveGame();
  });

  $('#mainBtn').addEventListener('click', onRoll);

  /* v6: 소모품 가방 · 탐험 상점 · 주사위 지정권 */
  buildItemStrip();
  $('#shopClose').addEventListener('click', () => { SFX.ui(); hideOverlay('shopOverlay'); });
  $('#pickClose').addEventListener('click', () => { SFX.ui(); hideOverlay('pickOverlay'); });

  $('#homeBtn').addEventListener('click', () => {
    if (busy) return;
    SFX.ui();
    saveGame();
    renderLobby();
    showScreen('lobby');
    arenaIdle();
  });

  const toggleMute = () => {
    save.mute = !save.mute;
    saveGame();
    syncMuteButtons();
    SFX.init();
    if (!save.mute) SFX.ui();
    toast(save.mute ? '🔇 소리 꺼짐' : '🔊 소리 켜짐', 1100);
  };
  $('#muteBtn').addEventListener('click', toggleMute);
  $('#muteBtnLobby').addEventListener('click', toggleMute);

  $('#draw1').addEventListener('click', async () => {
    SFX.init();
    if (save.shards < 10) return;
    save.shards -= 10;
    const res = drawRelics(1);
    saveGame(); renderLobby();
    await showGacha(res, '유물 1회 뽑기');
    renderLobby();
  });

  $('#draw5').addEventListener('click', async () => {
    SFX.init();
    if (save.shards < 45) return;
    save.shards -= 45;
    const res = drawRelics(5);
    saveGame(); renderLobby();
    await showGacha(res, '유물 5회 뽑기');
    renderLobby();
  });

  $('#charDraw1').addEventListener('click', () => doCharDraw(1));
  $('#charDraw5').addEventListener('click', () => doCharDraw(5));
  const fuseBtn = $('#charFuse');
  if (fuseBtn) fuseBtn.addEventListener('click', () => { if (!fuseBtn.disabled) doFuse(); else { SFX.init(); SFX.lose(); toast(`전설 신수 3종을 모두 보유해야 합성할 수 있어요 (${fuseState().count}/3)`, 1800); } });

  // v4: 로비 세계 미리보기 — 누르면 그 세계를 소개한다
  document.querySelectorAll('#worldStrip .world-chip').forEach((el, i) => {
    el.addEventListener('click', () => {
      SFX.init(); SFX.ui();
      const th = THEMES[i];
      toast(`${th.emoji} <b>${i + 1}장 · ${th.name}</b><br><small>한 바퀴를 완주하면 다음 세계로 넘어갑니다</small>`, 2300);
    });
  });

  // 장비실(전용 화면) 열기 — 장비 / 스킬 / 도감 탭
  $('#openGear').addEventListener('click', () => openLab('eq'));
  $('#openSkill').addEventListener('click', () => openLab('sk'));
  const oj = $('#openJob');
  if (oj) oj.addEventListener('click', () => openLab('job'));
  $('#openCodex').addEventListener('click', () => openLab('codex'));
  $('#gearBtn').addEventListener('click', () => openLab('eq'));
  $('#skillBtn').addEventListener('click', () => openLab('sk'));
  $('#labBack').addEventListener('click', closeLab);
  document.querySelectorAll('.lab-tab').forEach((b) => {
    b.addEventListener('click', () => {
      SFX.init(); SFX.ui();
      setLabTab(b.dataset.tab);
      renderLab();
    });
  });
  $('#pvPlay').addEventListener('click', () => { if (pvSel) previewSkill(pvSel); });
  $('#pvUp').addEventListener('click', () => {
    if (!pvSel) return;
    upgradeSkill(pvSel);
    renderPvInfo();
  });
  $('#pvUn').addEventListener('click', () => {
    if (!pvSel) return;
    equipSkill(pvSel);
    renderPvInfo();
  });

  $('#eqDraw1').addEventListener('click', () => doDraw('eq', 1));
  $('#eqDraw5').addEventListener('click', () => doDraw('eq', 5));
  $('#skDraw1').addEventListener('click', () => doDraw('sk', 1));
  $('#skDraw5').addEventListener('click', () => doDraw('sk', 5));

  $('#adBtn').addEventListener('click', openAdSlot);

  $('#hudSkills').parentElement.addEventListener('click', () => {
    if (!run) return;
    if (!save.slots.length) { toast('아직 장착한 스킬이 없어요', 1600); return; }
    const names = save.slots.map((id) => {
      const s = SKILLDEFS.find((x) => x.id === id);
      return s ? `${s.ico}${s.name}` : '';
    }).filter(Boolean);
    toast(`📜 ${names.join(' · ')}`, 2600);
  });

  /* v8: 🗺️ 원정 — 로비·보드에서 한 번에 진입 */
  $('#expEntryBtn').addEventListener('click', () => openExpedition('lobby'));
  /* 🧪 미니게임 테스트 */
  $('#mgTestEntry').addEventListener('click', openMgTest);
  $('#mgTestBack').addEventListener('click', closeMgTest);
  $('#mgTestTabs').addEventListener('click', (e) => {
    const b = e.target.closest ? e.target.closest('.mgt-tab') : null;
    if (!b || MG) return;
    SFX.ui();
    mgTestTier = clamp(Math.round(+b.dataset.tier) || 1, 1, 4);
    renderMgTest();
  });
  $('#expBtn').addEventListener('click', () => {
    if (busy) { toast('잠시만요 · 이동 중이에요', 1200); return; }
    saveGame();
    openExpedition('game');
  });
  $('#expBack').addEventListener('click', expBack);
  $('#expGoBtn').addEventListener('click', () => { expStart(); });
  const accel = $('#expAccelBtn');
  if (accel) accel.addEventListener('click', () => { SFX.init(); expAccelerate(); });
  $('#expClaimBtn').addEventListener('click', () => { expClaim(); });
  $('#expReturnBtn').addEventListener('click', () => { expReturn(); });

  // 창 크기 변화 시 토큰 재배치
  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => positionToken(false), 120);
  });
}

function syncMuteButtons() {
  const t = save.mute ? '🔇' : '🔊';
  $('#muteBtn').textContent = t;
  $('#muteBtnLobby').textContent = t;
}

function init() {
  save = loadGame();
  if (save.run) {
    run = save.run;
    run.bossPending = false;
    run.skillCd = save.slots.map(() => 0);
  } else {
    run = null;
  }
  bindStatic();
  buildBoard();
  syncMuteButtons();
  renderLobby();
  renderCharFigs(true);
  if (run) updateHud();
  showScreen('lobby');
  saveGame();

  /* 검수용 디버그 훅 — 주소에 ?debug 가 있을 때만 열린다 (실제 플레이 경로와 같은 함수를 호출) */
  if (new URLSearchParams(location.search).has('debug')) {
    window.__LDE = {
      playMinigame, ultimateStrike, previewSkill, openLab, setLabTab, renderLab, renderCodex,
      battle: () => { setBusy(false); return runBattle(makeWave(false)).then(() => { setBusy(false); updateHud(); }); },
      bossBattle: () => { setBusy(false); return runBattle(makeWave(true)).then(() => { setBusy(false); updateHud(); }); },
      state: () => ({ save, run, MG, battleActive, battleEnemies }),
      allClear: () => allClearBanner(),
      setChapter(n) {
        if (!run) newRun();
        run.stage = clamp(Math.round(n) || 1, 1, 9999);
        run.chapter = run.stage;
        run.lap = run.stage;   // v9: 미니게임 난이도는 바퀴 수(run.lap) 기준
        run.pos = 0; run.bossPending = false;
        run.tiles = boardTilesFor(run.stage); run.tilesStage = run.stage;
        arenaIdle(); buildBoard(); updateHud(); saveGame();
        return chapterInfo(run.stage);
      },
      setLap(n) {
        if (!run) newRun();
        run.lap = clamp(Math.round(n) || 1, 1, 9999);
        updateHud(); saveGame();
        return { lap: run.lap, tier: mgTierNow() };
      },
      /* 🧪 미니게임 테스트 모드 */
      mgTest: {
        open: () => { openMgTest(); return true; },
        close: () => { closeMgTest(); return true; },
        tier(t) { if (t) { mgTestTier = clamp(Math.round(t) || 1, 1, 4); renderMgTest(); } return mgTestTier; },
        start: (type) => { startMgTest(type); return true; },
        state: () => ({
          tier: mgTestTier,
          screen: !!$('#mgTest') && $('#mgTest').classList.contains('active'),
          listCount: document.querySelectorAll('#mgTestList .mgt-card').length,
          playing: !!$('#mgTestPlay') && !$('#mgTestPlay').classList.contains('hidden'),
          panelInTest: !!$('#mgTestPlay') && $('#mgTestPlay').contains($('#mgPanel')),
        }),
      },
      theme: () => ({ dataTheme: $('#game').dataset.theme, chapterClass: $('#game').className, info: run ? chapterInfo(run.stage) : null }),
      /* v10 미니게임 카탈로그 — 테스트·검수용 (패턴/도형 템플릿 목록) */
      mgCatalog: () => ({
        keys: MG_KEYS.slice(),
        info: MG_INFO,
        colorChances: MG_COLOR_CHANCES,
        luckFlipMs: MG_LUCK_FLIP_MS,
        beatPatterns: MG_BEAT_PATTERNS.map((p) => ({ id: p.id, name: p.name, u: p.u.slice() })),
        shapeTemplates: MG_SHAPE_TEMPLATES.map((t) => ({ id: t.id, name: t.name })),
      }),
      shards(n) { save.shards += n; saveGame(); renderLobby(); syncLab(); },
      charDraw(times) { return doCharDraw(times || 1); },
      charUpgrade(id) { upgradeChar(id); },
      chars: () => CHARS.map((c) => ({ id: c.id, name: c.name, tier: c.tier || 'normal', lv: charLevel(c.id), mul: charMul(c), cards: charCards(c.id), owned: save.chars.includes(c.id) })),
      unlockChar(id) {
        if (!CHARS.some((c) => c.id === id)) return null;
        if (!save.chars.includes(id)) { save.chars.push(id); save.charLv[id] = 1; }
        saveGame(); renderLobby(); syncLab();
        return save.chars.slice();
      },
      /* v13: 확률·합성 검수 훅 */
      rates: () => ({
        table: CHAR_GACHA_TABLE.map((t) => ({ ...t })),
        line1: CHAR_RATE_LINE1, line2: CHAR_RATE_LINE2, legend: CHAR_RATE_LEGEND,
        sum: CHAR_GACHA_TABLE.reduce((s, t) => s + t.rate, 0),
        text: CHAR_RATE_TEXT,
        success: FUSE_SUCCESS_RATE, materials: FUSE_MATERIALS.slice(), target: FUSE_TARGET,
        warn: FUSE_WARN_TEXT,
      }),
      rollCharId: () => rollCharId(),
      drawCharIds(n) { const out = []; for (let i = 0; i < (n || 1); i++) out.push(rollCharId()); return out; },
      setChars(ids) {
        const list = (ids || []).filter((id) => CHARS.some((c) => c.id === id));
        if (!list.includes('cloudpup')) list.unshift('cloudpup');
        save.chars = list;
        for (const id of list) if (!save.charLv[id]) save.charLv[id] = 1;
        if (!list.includes(save.char)) save.char = 'cloudpup';
        saveGame(); renderLobby(); renderCharFigs(true); syncLab();
        return save.chars.slice();
      },
      setCards(id, n) { save.charCards[id] = Math.max(0, Math.round(n) || 0); saveGame(); renderLobby(); return charCards(id); },
      setChar(id) { if (!save.chars.includes(id)) return null; save.char = id; saveGame(); renderLobby(); renderCharFigs(true); return save.char; },
      fuse: () => doFuse(),
      fuseState: () => fuseState(),
      /* v6 소모품 */
      items: () => ({
        counts: run ? { ...run.items } : null,
        furyActive: !!(run && run.furyActive),
        furyQueued: !!(run && run.furyQueued),
        badge: $('#buffBadge') ? !$('#buffBadge').classList.contains('hidden') : null,
        badgeText: $('#buffBadge') ? $('#buffBadge').textContent : null,
      }),
      grantItem, useItem, openShop, buyItem, renderItems,
      revive: tryFeatherRevive,
      enterRun() {
        if (!run) newRun();
        showScreen('game'); updateHud(); setBusy(false);
        requestAnimationFrame(() => positionToken(false));
        return true;
      },
      gold(n) { if (!run) return null; run.gold = Math.max(0, Math.round(n)); updateHud(); saveGame(); return run.gold; },
      hp(n) { if (!run) return null; run.hp = clamp(Math.round(n), 0, getStats().maxHp); updateHud(); saveGame(); return run.hp; },
      stats: () => getStats(),
      allGear() {
        EQUIPS.forEach((e, i) => { save.eq[e.id] = 1 + (i % 5); });
        save.equip.weapon = 'w7'; save.equip.armor = 'a7'; save.equip.acc = 'c7';
        saveGame(); renderLobby(); renderGear();
      },
      /* v8 원정 */
      /* v12: 스테이지 · 구역 · 전직 · 강화석 · 열쇠 검수 훅 */
      stage(n) {
        if (!run) newRun();
        const st = clamp(Math.round(n) || 1, 1, 9999);
        run.stage = st; run.chapter = st;
        run.tiles = boardTilesFor(st); run.tilesStage = st;
        run.pos = 0; run.bossPending = false;
        save.stage = Math.max(save.stage || 1, st);
        save.bestStage = Math.max(save.bestStage || 1, st);
        save.best = Math.max(save.best || 1, st);
        arenaIdle(); buildBoard(); updateHud(); saveGame();
        return chapterInfo(st);
      },
      zones: () => ZONES.map((z) => ({ ...z })),
      zoneOf: (n) => zoneOf(clamp(Math.round(n) || 1, 1, 9999)),
      gimmick: (n) => zoneGimmick(clamp(Math.round(n) || 1, 1, 9999)),
      keysState: () => ({ ...save.keys }),
      giveKey: (id) => { const ok = grantKey(id); saveGame(); return ok; },
      jobsInfo: () => ({ job: save.job, job2: save.job2, unlocked: jobUnlocked(1), transcend: jobUnlocked(2), bonus: jobBonus(), name: jobName() }),
      pickJob: (id) => { selectJob(id); return { job: save.job, job2: save.job2 }; },
      transcend: () => { transcendJob(); return { job2: save.job2 }; },
      resetJobCost: () => JOB_RESET_COST,
      stones: (n) => { save.stones = Math.max(0, Math.round(n)); saveGame(); renderLab(); renderLobby(); return save.stones; },
      stonesNow: () => save.stones || 0,
      enhance: (slotKey) => { upgradeEquip(slotKey); return save.eq[save.equip[slotKey]] || null; },
      grantEquip: (id) => { const it = EQUIPS.find((e) => e.id === id) || expPickEquip(); save.eq[it.id] = Math.max(1, save.eq[it.id] || 1); saveGame(); renderGear(); return it.id; },
      ownedEquips: () => Object.keys(save.eq),
      equipOf: (slot) => save.equip[slot],
      decompose: (id) => decomposeEquip(id),
      eqFilters: () => ({ ...eqFl, mode: labEqMode }),
      setEqFilter: (slot, r) => { if (slot) eqFl.slot = slot; if (r) eqFl.r = r; renderGear(); return { ...eqFl }; },
      skillPoolSize: () => skillPool().length,
      skillsInfo: () => SKILLDEFS.map((s) => ({ id: s.id, name: s.name, part: s.part, job: s.job, r: s.r, dmg: s.dmg, hits: s.hits, cd: s.cd, all: !!s.all, effects: ['pen', 'fixed', 'cleanse', 'reflect', 'lifesteal', 'shield', 'freeze', 'stun', 'heal'].filter((k) => s[k]) })),
      equipsInfo: () => ({ total: EQUIPS.length, base: EQUIP_BASE_COUNT, byRarity: EQUIPS.reduce((a, e) => { a[e.r] = (a[e.r] || 0) + 1; return a; }, {}) }),
      setStatus: (k, v) => { if (!run) return null; if (k === 'seal') run.status.seal = Array.isArray(v) ? v : [0]; else run.status[k] = v; renderStatusBadges(); updateSkillBar(); return { ...run.status }; },
      usePurify: () => { useItem('purify'); return { ...run.status }; },
      growCap: () => charGrowCap(),
      grow: () => ({ lv: charGrowLevel(save.char), xp: charXpNow(save.char), cap: charGrowCap() }),
      gainXp: (n) => gainCharXp(n || 50),
      expAccel: () => expAccelerate(),
      advanceStage: (n) => advanceStage(n || run.stage),
      battleWave: (boss) => { const w = makeWave(!!boss); return w.map((e) => ({ name: e.name, hp: e.hp, atk: e.atk, def: e.def, evade: e.evade, shield: e.shield, ls: e.ls, boss: !!e.boss })); },
      expUnlock: (n) => expUnlockReq(n),
      expRegionKills: (n) => expRegionKills(n),
      addExpKills: (n) => { const a = expData().active; if (!a) return null; for (let i = 0; i < (n || 1); i++) expOnKill(); saveGame(); return { kills: a.kills, tokens: { ...a.tokens }, keys: { ...save.keys }, keyProgress: { ...expData().keyProgress } }; }, 
      expRegions: () => EXP_REGIONS.map((r) => ({ ...r })),
      expParts: () => EXP_PARTS.map((p) => ({ ...p })),
      expTokens: () => ({ ...expData().tokens }),
      expKeyProgress: () => ({ ...expData().keyProgress }),
      exp: {
        regions: () => EXP_REGIONS,
        state: () => ({
          active: save.exp ? save.exp.active : null,
          data: save.exp || null,
          stage: expStageOn,
          cd: expCd.slice(),
          enemies: expEnemies.map((e) => ({ name: e.name, hp: e.hp, maxHp: e.maxHp, dead: e.dead })),
          screen: $('#expedition').classList.contains('active'),
          fieldShown: !$('#expField').classList.contains('hidden'),
          mapShown: !$('#expMap').classList.contains('hidden'),
        }),
        open: (from) => { openExpedition(from || 'lobby'); return true; },
        pick: (r, c) => { if (r) expPickRegion = r; if (c) expPickChar = c; renderExpMap(); return { region: expPickRegion, char: expPickChar }; },
        start: (r, c) => { if (r) expPickRegion = r; if (c) expPickChar = c; return expStart(); },
        unlock: (n) => expUnlockReq(n),
        rates: (n, c) => expRates(expRegion(n || 1), expStats(c || save.char)),
        power: (c) => expPower(expStats(c || save.char)),
        settle: () => expSettleOffline(),
        setLastSettle(ms) { if (!save.exp.active) return null; save.exp.active.lastSettle = ms; saveGame(); return save.exp.active.lastSettle; },
        claim: () => { expClaim(); return { shards: save.shards, gold: run ? run.gold : null, bank: save.exp.bankGold, active: save.exp.active }; },
        ret: () => expReturn(),
        back: () => expBack(),
        stop: () => { expStop = true; return true; },
        bank: () => (save.exp ? save.exp.bankGold : null),
      },
    };
  }
}

init();
