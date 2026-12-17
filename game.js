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
];

/* 캐릭터 성장 규칙 — 뽑기·카드 강화 */
const CHAR_TIER = {
  normal: { base: 1.00, per: 0.06, rate: 9.4, label: '일반' },
  hidden: { base: 1.45, per: 0.10, rate: 2.0, label: '히든' },
};
const CHAR_MAX_LV = 5;
/* 현재 Lv → 다음 Lv에 필요한 카드 수 */
const CHAR_CARD_NEED = { 1: 2, 2: 4, 3: 6, 4: 10 };
const CHAR_DRAW_COST = { 1: 25, 5: 110 };
const CHAR_RATE_TEXT = '일반 9.4% ×10종 · 히든 2.0% ×3종 (히든 합계 6%)';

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

/* 등급: 장비·스킬 공통 */
const RARITY = {
  common: { name: '일반', cls: 'common', w: 60 },
  rare:   { name: '희귀', cls: 'rare',   w: 27 },
  hero:   { name: '영웅', cls: 'hero',   w: 10 },
  legend: { name: '전설', cls: 'legend', w: 3 },
};
const RORDER = { common: 0, rare: 1, hero: 2, legend: 3 };
const rarityIdx = (r) => (RORDER[r] === undefined ? 0 : RORDER[r]) + 1;
const RATE_TEXT = '일반 60% · 희귀 27% · 영웅 10% · 전설 3%';

/* ---- 장비 ---- */
const EQ_MAX = 12;
const EQ_SLOTS = [
  { key: 'weapon', name: '무기', ico: '⚔️' },
  { key: 'armor',  name: '갑옷', ico: '🛡️' },
  { key: 'acc',    name: '장신구', ico: '💍' },
];
const EQUIPS = [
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
const EFF_LABEL = { atk: '공격력', hp: '체력', crit: '치명타', luck: '행운', gold: '골드', red: '피해 감소' };

/* ---- 스킬 (전투 중 자동 발동) ---- */
const SK_MAX = 10;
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
];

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

const EQ_COST = { common: 8, rare: 14, hero: 22, legend: 34 };
const SK_COST = { common: 10, rare: 16, hero: 24, legend: 36 };

/* ---- v6: 소모성 아이템 4종 (탐험 중 가방 슬롯 · 최대 각 9개) ----
   · potion    생명의 물약   : 즉시 최대 체력 40% 회복 (보드·전투 중 모두 사용 가능)
   · dice_pick 주사위 지정권 : 1~6 중 고른 숫자만큼 즉시 이동
   · fury      광폭 물약     : 다음 전투 1회 공격력 +50% (전투 중 사용 시 그 전투에 즉시 적용)
   · feather   부활의 깃털   : HP 0이 될 때 자동 소모되어 최대 체력 50%로 부활 (보유 수량만큼) */
const ITEM_MAX = 9;
const ITEMS = [
  { id: 'potion',    ico: '❤️', name: '생명의 물약',   price: 35, color: '#ff6b7d', desc: '최대 체력 40% 즉시 회복' },
  { id: 'dice_pick', ico: '🎯', name: '주사위 지정권', price: 50, color: '#4bc6ff', desc: '1~6 중 고른 숫자만큼 이동' },
  { id: 'fury',      ico: '🔥', name: '광폭 물약',     price: 45, color: '#ff9a3d', desc: '다음 전투 1회 공격력 +50%' },
  { id: 'feather',   ico: '🪶', name: '부활의 깃털',   price: 80, color: '#c9a0ff', desc: 'HP 0 → 체력 50%로 자동 부활' },
];
const ITEM_DEFAULTS = { potion: 0, dice_pick: 0, fury: 0, feather: 0 };
const ITEM_DROP_CHANCE = 0.38;   // 보물 칸에서 소모품이 함께 나올 확률

/* ---- 도감 수집 보너스 (총 24 + 11 + 13 = 48종) ---- */
const CODEX_TIERS = [
  { n: 5,  txt: '공격력 +2%',                 atk: 0.02 },
  { n: 10, txt: '최대 체력 +3%',               hp: 0.03 },
  { n: 15, txt: '별 조각 획득 +5%',             shard: 0.05 },
  { n: 20, txt: '공격력 +3% · 치명타 +2%',      atk: 0.03, crit: 2 },
  { n: 26, txt: '최대 체력 +4%',               hp: 0.04 },
  { n: 32, txt: '별 조각 획득 +8%',             shard: 0.08 },
  { n: 48, txt: '공격력 +5% · 체력 +5% · 별 조각 +10%', atk: 0.05, hp: 0.05, shard: 0.10 },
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
    v: 5, shards: 20, chars: ['cloudpup'], char: 'cloudpup',
    charLv: { cloudpup: 1 }, charCards: {},
    up: { atk: 0, hp: 0, crit: 0, luck: 0 },
    relics: {},
    eq: { w1: 1, a1: 1, c1: 1 },
    equip: { weapon: 'w1', armor: 'a1', acc: 'c1' },
    sk: { sk_heavy: 1 },
    slots: ['sk_heavy'],
    best: 1, runs: 0, mute: false, adCount: 0, run: null,
    mgPlays: 0, mgWins: 0, ults: 0,
    /* v8: 🗺️ 원정 — 진행 중인 원정(active) · 누적 처치 · 구역별 처치 · 보관 골드 */
    exp: { active: null, kills: 0, regionKills: {}, bestRegion: 1, lastRegion: 1, bankGold: 0 },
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
      m.run = r;
    }
    /* v8: 원정 세이브 — 시작 시각·구역·대원·마지막 정산 시각이 남아 있으면 이어서 정산한다 */
    const dExp = d.exp;
    const sExp = s.exp || {};
    m.exp = { ...dExp, ...sExp, regionKills: { ...((sExp && sExp.regionKills) || {}) }, active: null };
    m.exp.kills = Math.max(0, Math.round(m.exp.kills || 0));
    m.exp.bankGold = Math.max(0, Math.round(m.exp.bankGold || 0));
    m.exp.bestRegion = clamp(Math.round(m.exp.bestRegion || 1), 1, 4);
    m.exp.lastRegion = clamp(Math.round(m.exp.lastRegion || 1), 1, 4);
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
        hp: ea.hp == null ? null : Math.max(1, Math.round(ea.hp)),
      };
    }
    m.v = 5;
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
  const b = { atk: 0, hp: 0, crit: 0, luck: 0, gold: 0, red: 0 };
  for (const sl of EQ_SLOTS) {
    const id = save.equip[sl.key];
    const it = EQUIPS.find((e) => e.id === id);
    if (!it) continue;
    const lv = save.eq[id] || 1;
    const m = 1 + 0.25 * (lv - 1);
    for (const k of Object.keys(it.eff)) b[k] = (b[k] || 0) + it.eff[k] * m;
  }
  return b;
}

function effText(it, lv) {
  const m = 1 + 0.25 * (lv - 1);
  return Object.keys(it.eff).map((k) => {
    const v = it.eff[k] * m;
    const txt = (k === 'crit' || k === 'luck') ? String(Math.round(v * 10) / 10) : Math.round(v * 100) + '%';
    return `${EFF_LABEL[k]} +${txt}`;
  }).join(' · ');
}

/* ---------------- 도감(수집) ---------------- */
function codexCount() {
  const eq = EQUIPS.filter((e) => save.eq[e.id]).length;
  const sk = SKILLDEFS.filter((s) => save.sk[s.id]).length;
  const ch = CHARS.filter((c) => save.chars.includes(c.id)).length;
  return { eq, sk, ch, total: eq + sk + ch, max: CODEX_MAX };
}

function codexBonus() {
  const b = { atk: 0, hp: 0, crit: 0, shard: 0 };
  const { total } = codexCount();
  const active = CODEX_TIERS.filter((t) => total >= t.n);
  for (const t of active) {
    if (t.atk) b.atk += t.atk;
    if (t.hp) b.hp += t.hp;
    if (t.crit) b.crit += t.crit;
    if (t.shard) b.shard += t.shard;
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
  const ch = CHARS.find((c) => c.id === (charId || save.char)) || CHARS[0];
  const e = ch.eff || {};
  const cm = charMul(ch);
  let atkMul = (1 + 0.06 * save.up.atk + rb.atk + eb.atk + cb.atk) * cm * (1 + (e.atk || 0));
  let hpMul = (1 + 0.06 * save.up.hp + rb.hp + eb.hp + cb.hp) * cm * (1 + (e.hp || 0));
  let crit = 10 + 2 * save.up.crit + rb.crit + eb.crit + cb.crit + (e.crit || 0);
  let luck = 2 * save.up.luck + rb.luck + eb.luck + (e.luck || 0);
  let goldMul = 1 + rb.gold + eb.gold + (e.gold || 0);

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
    dmgTaken: 1 - clamp((e.red || 0) + eb.red, 0, 0.7),
    healOnWin: e.healOnWin || 0,
    tileBonus: e.tileBonus || 0,
    startGold: e.startGold || 0,
    mgBonus: e.mgBonus || 0,
    skillMul: 1 + (e.skillDmg || 0),
    lifesteal: (run && useRun) ? run.buff.lifesteal : 0,
    shardMul: (1 + cb.shard) * (1 + (e.shardGain || 0)),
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

function chapterInfo(ch) {
  const th = themeOf(ch);
  const idx = themeIdxOf(ch);
  const base = CHAPTERS[idx - 1];
  const infinite = ch > CHAPTERS.length ? `무한 회랑 +${ch - CHAPTERS.length}` : '';
  return { n: `${ch}장`, name: base.name, emoji: th.emoji, theme: th.key, themeIdx: idx, infinite };
}
function tierOf(ch) { return Math.min(ch, 4); }

function buildBoard() {
  const board = boardEl();
  board.querySelectorAll('.tile').forEach((t) => t.remove());
  cellEls = [];
  TILES.forEach((tile, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `tile t-${tile.t}`;
    el.innerHTML = `<span class="t-num">${i === 0 ? '' : i}</span><span class="t-ico">${tile.ico}</span><span class="t-lb">${tile.lb}</span>`;
    el.style.gridRow = RING[i][0];
    el.style.gridColumn = RING[i][1];
    el.addEventListener('click', () => {
      if (busy) return;
      const tbl = TILE_INFO[tile.t];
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
  const ch = chapterInfo(run.chapter);
  $('#chapterNum').textContent = ch.n;
  $('#chapterName').textContent = ch.name;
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
  const thIdx = themeIdxOf(run.chapter);
  for (let i = 1; i <= 4; i++) gameEl.classList.remove('chapter-' + i);
  gameEl.classList.add('chapter-' + thIdx);
  gameEl.dataset.theme = THEMES[thIdx - 1].key;
  renderCharFigs();
  const chNow = chapterInfo(run.chapter);
  $('#ltChapter').textContent = `${chNow.emoji} ${chNow.n} · ${chNow.name}`;
  updateLapTrack();
  updateSkillBar();
  updateArenaTip();
  renderItems();
}

function updateLapTrack() {
  if (!run) return;
  const lapEl = $('#ltLap');
  if (!lapEl) return;
  lapEl.textContent = `${Math.max(1, run.lap || 1)}번째 바퀴`;
  $('#ltFill').style.width = Math.round((run.pos / 16) * 100) + '%';
  $('#ltWins').textContent = `⚔️ ${run.kills || 0}승`;
  $('#ltBoss').textContent = run.bossPending ? '보스가 기다려요!' : `보스까지 ${16 - run.pos}칸`;
}

/* --------- 스킬 바 --------- */
function skillCd(def, lv) { return clamp(def.cd - Math.floor((lv - 1) / 3), 2, 9); }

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
    const ready = cd <= 0;
    return `<div class="sk-slot ${RARITY[def.r].cls}${ready ? ' ready' : ''}" title="${def.name}">
      <span class="sk-ico">${def.ico}</span>
      <i class="sk-mask" style="height:${ready ? 0 : Math.round((cd / max) * 100)}%"></i>
      ${ready ? '' : `<span class="sk-num">${cd}</span>`}
    </div>`;
  }).join('');
}

function updateArenaTip() {
  if (!run || !$('#arenaTip')) return;
  const ch = chapterInfo(run.chapter);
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
function newRun() {
  const st = getStats();
  run = {
    chapter: 1, lap: 1, pos: 0, hp: st.maxHp,
    gold: 40 + (st.startGold || 0) + Math.max(0, Math.round(expData().bankGold || 0)),
    buff: { atk: 0, hp: 0, crit: 0, luck: 0, gold: 0, lifesteal: 0 },
    skillCd: save.slots.map(() => 0),
    rolls: 0, kills: 0, bossPending: false, started: Date.now(),
    items: { ...ITEM_DEFAULTS }, furyActive: false, furyQueued: false,
  };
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

  const v = ri(1, 6);
  const d = floatDice(1);
  for (let i = 0; i < 9; i++) {
    d.textContent = DICE_FACES[ri(1, 6)];
    SFX.tick();
    await sleep(52);
  }
  d.textContent = DICE_FACES[v];
  d.classList.add('stop');
  SFX.tone(880, 0.1, 'square', 0.1);
  await sleep(300);
  d.remove();

  await advanceBoard(v);
}

/* 주사위·지정권 공통 — v칸 이동 → 칸 이벤트 → 한 바퀴면 보스 */
async function advanceBoard(v) {
  if (!run) return;
  run.rolls++;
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
  const tile = TILES[run.pos];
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
  }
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

/* --------- 몬스터 웨이브 --------- */
function makeWave(isBoss) {
  const tier = themeIdxOf(run.chapter);
  const s = run.chapter - 1;
  const hpScale = Math.pow(1.42, s);
  const atkScale = Math.pow(1.32, s);
  const list = [];

  if (isBoss) {
    const b = BOSSES[tier];
    const bh = Math.round(100 * Math.pow(1.5, s));
    list.push({ name: b.n, svg: b.v, hp: bh, maxHp: bh, atk: 5 * atkScale, boss: true, frozen: 0, stun: 0, dead: false });
    const adds = ri(2, 3);
    for (let i = 0; i < adds; i++) {
      const m = pick(MONSTERS[tier]);
      const hp = Math.max(8, Math.round(18 * hpScale));
      list.push({ name: m.n, svg: m.v, hp, maxHp: hp, atk: 1.9 * atkScale * rand(0.9, 1.1), boss: false, frozen: 0, stun: 0, dead: false });
    }
    return list;
  }

  const roll = Math.random();
  const count = roll < 0.6 ? ri(3, 5) : roll < 0.85 ? 2 : 1;
  const total = 40 * hpScale * rand(0.92, 1.1);
  const per = total / count;
  const atkEach = 4 * atkScale * (count === 1 ? 1 : count === 2 ? 0.62 : 0.42);
  for (let i = 0; i < count; i++) {
    const m = pick(MONSTERS[tier]);
    const hp = Math.max(6, Math.round(per * rand(0.88, 1.14)));
    list.push({ name: m.n, svg: m.v, hp, maxHp: hp, atk: atkEach * rand(0.9, 1.1), boss: false, frozen: 0, stun: 0, dead: false });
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
  const gold = gainGold(ri(10, 16) + run.chapter * 3);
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

  const gold = gainGold(ri(50, 70) + run.chapter * 10);
  run.gold += gold;
  const shards = gainShards(ri(14, 20));
  run.kills++;
  updateHud();
  SFX.win();
  const skillMsg = giveSkillPiece();

  const cleared = run.chapter;
  run.chapter++;
  run.lap = Math.max(1, run.lap || 1) + 1;   // 한 바퀴 완주 → 다음 바퀴 (미니게임 난이도 단계 상승)
  run.pos = 0;
  const st2 = getStats();
  run.hp = st2.maxHp;
  save.best = Math.max(save.best || 1, run.chapter);
  buildBoard();
  updateHud();
  saveGame();

  const next = chapterInfo(run.chapter);
  await showResult({
    ico: '🎉',
    title: `${cleared}장 돌파!`,
    sub: `${next.emoji} ${next.n} ${next.name}로 진출합니다`,
    lines: [`+${won(gold)} 🪙`, `+${shards} ⭐`, skillMsg || '체력 완전 회복 ❤️'],
    btn: '다음 챕터로',
  });
}

function tickCds() {
  if (!run || !run.skillCd) return;
  run.skillCd = save.slots.map((_, i) => Math.max(0, (run.skillCd[i] || 0) - 1));
}

function readySkillIdx() {
  if (!run || !run.skillCd) return -1;
  for (let i = 0; i < save.slots.length; i++) if ((run.skillCd[i] || 0) <= 0) return i;
  return -1;
}

async function runBattle(enemies) {
  setMainBtn('⚔️ 자동 전투 중', true);
  // 🔥 광폭 물약을 보드에서 미리 썼다면 이번 전투부터 적용
  if (run.furyQueued) { run.furyQueued = false; run.furyActive = true; renderItems(); }
  arenaBattle(enemies);
  run.skillCd = save.slots.map(() => 0);
  updateSkillBar();
  battleActive = true;
  battleEnemies = enemies;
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
    tickCds();
    updateSkillBar();
    const idx = readySkillIdx();
    if (idx >= 0) await castSkillSlot(idx, enemies);
    else await normalAttack(enemies);

    if (!aliveOf(enemies).length) break;
    await sleep(140);
    await enemiesTurn(enemies);
    updateHud();
  }

  battleActive = false;
  battleEnemies = null;
  mgForceClose();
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

async function normalAttack(enemies) {
  const st = getStats();
  const target = enemies.find((e) => !e.dead);
  if (!target) return;
  const crit = Math.random() * 100 < critChance(st);
  let dmg = st.atk * rand(0.9, 1.12);
  if (crit) dmg *= 2.1;
  dmg = Math.max(1, Math.round(dmg));
  target.hp = Math.max(0, target.hp - dmg);

  const charWrap = $('#arenaCharWrap');
  charWrap.classList.remove('attack'); void charWrap.offsetWidth; charWrap.classList.add('attack');
  applyDamageVisual(target, dmg, crit);
  SFX.hit(crit);
  if (target.hp <= 0) downEnemy(target);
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
  run.skillCd[slotIdx] = skillCd(def, lv);
  updateSkillBar();

  skillPopup(def, lv);
  await castFx(def);

  const targets = def.all ? aliveOf(enemies) : aliveOf(enemies).slice(0, 1);
  const hits = def.hits || 1;
  const dmgMul = def.dmg * (1 + 0.12 * (lv - 1)) * (st.skillMul || 1);

  for (let h = 0; h < hits; h++) {
    for (const e of targets) {
      if (e.dead) continue;
      const crit = Math.random() * 100 < critChance(st);
      let dmg = st.atk * dmgMul * rand(0.95, 1.05) * (crit ? 2 : 1);
      dmg = Math.max(1, Math.round(dmg));
      e.hp = Math.max(0, e.hp - dmg);
      applyDamageVisual(e, dmg, crit);
      if (e.hp <= 0) downEnemy(e);
    }
    if (h < hits - 1) { SFX.hit(false); await sleep(170); }
  }

  if (def.freeze) targets.forEach((e) => { if (!e.dead) e.frozen = 1; });
  if (def.stun) targets.forEach((e) => { if (!e.dead) e.stun = 1; });
  if (def.heal) {
    const heal = Math.round(st.maxHp * def.heal);
    run.hp = Math.min(st.maxHp, run.hp + heal);
    popFx(`+${heal}`, 'heal', 50, 74);
  }
  updateHud();
  await sleep(180);
  if (!aliveOf(enemies).length) await allClearBanner();
}

async function enemiesTurn(enemies) {
  const st = getStats();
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
    const dmg = Math.max(1, Math.round(e.atk * rand(0.85, 1.15) * st.dmgTaken));
    run.hp = Math.max(0, run.hp - dmg);
    const charWrap = $('#arenaCharWrap');
    charWrap.classList.remove('hurt'); void charWrap.offsetWidth; charWrap.classList.add('hurt');
    popFx('-' + dmg, 'hurt', 50 + rand(-6, 6), 76);
    SFX.hurt();
    shake($('#arena'));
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
  const def = pick(SKILLDEFS.filter((s) => s.r === r));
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
  const gold = gainGold(Math.round((ri(20, 34) + run.chapter * 4) * tb));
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

/* =========================================================
   장비 · 스킬 관리
   ========================================================= */
function eqCost(it, lv) { return Math.round((EQ_COST[it.r] || 10) * Math.pow(1.3, lv - 1)); }
function skCost(def, lv) { return Math.round((SK_COST[def.r] || 10) * Math.pow(1.3, lv - 1)); }

function equipItem(id) {
  const it = EQUIPS.find((e) => e.id === id);
  if (!it || !save.eq[id]) return;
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
  if (lv >= EQ_MAX) { toast('이미 최대 강화 단계예요'); return; }
  const cost = eqCost(it, lv);
  if (save.shards < cost) { toast(`⭐ 별 조각이 ${cost - save.shards}개 부족해요`); SFX.lose(); return; }
  save.shards -= cost;
  save.eq[id] = lv + 1;
  saveGame();
  SFX.heal();
  renderGear(); renderLobby();
  if (run) updateHud();
  toast(`⬆ <b>${it.name}</b> Lv.${lv + 1}<br><small>${effText(it, lv + 1)}</small>`, 2200);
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
      row.innerHTML = `<span class="eq-slot">${sl.ico}</span>
        <span class="eq-main"><b>${it.ico} ${it.name}</b><small>${effText(it, lv)}</small></span>
        <span class="eq-rar r${rarityIdx(it.r)}">${RARITY[it.r].name}</span>
        <span class="eq-lv">Lv.${lv}</span>
        ${lv < EQ_MAX ? `<button class="eq-up" data-slot="${sl.key}">⬆ ${eqCost(it, lv)}⭐</button>` : '<span class="eq-max">MAX</span>'}`;
      const up = row.querySelector('.eq-up');
      if (up) up.onclick = (ev) => { ev.stopPropagation(); upgradeEquip(sl.key); };
    } else {
      row.innerHTML = `<span class="eq-slot">${sl.ico}</span>
        <span class="eq-main"><b>${sl.name} 비어 있음</b><small>아래에서 장비를 골라 장착하세요</small></span>`;
    }
    wrap.appendChild(row);
  });

  const ids = Object.keys(save.eq).sort((a, b) => {
    const ia = EQUIPS.find((e) => e.id === a), ib = EQUIPS.find((e) => e.id === b);
    return (rarityIdx(ib.r) - rarityIdx(ia.r)) || (ib.r === ia.r ? (save.eq[b] || 1) - (save.eq[a] || 1) : 0);
  });
  const inv = $('#eqInv');
  inv.innerHTML = '';
  ids.forEach((id) => {
    const it = EQUIPS.find((e) => e.id === id);
    if (!it) return;
    const lv = save.eq[id] || 1;
    const equipped = save.equip[it.slot] === id;
    const cell = document.createElement('div');
    cell.className = 'inv-cell r' + rarityIdx(it.r) + (equipped ? ' equipped' : '');
    cell.innerHTML = `<span class="iv-ico">${it.ico}</span><span class="iv-lv">${lv}</span>
      ${equipped ? '<span class="iv-eq">장착</span>' : ''}`;
    cell.title = `${it.name} Lv.${lv} · ${effText(it, lv)}`;
    cell.onclick = () => equipItem(id);
    inv.appendChild(cell);
  });
  if (!ids.length) inv.innerHTML = '<span class="inv-empty">아직 장비가 없어요. 뽑기로 모아 보세요!</span>';

  $('#gearSub').textContent = `보유 ${ids.length}/${EQUIPS.length}종 · 슬롯 3칸`;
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

  const ids = Object.keys(save.sk).sort((a, b) => {
    const da = SKILLDEFS.find((s) => s.id === a), db = SKILLDEFS.find((s) => s.id === b);
    return (rarityIdx(db.r) - rarityIdx(da.r)) || ((save.sk[b] || 1) - (save.sk[a] || 1));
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
  if (skCnt) skCnt.textContent = `보유 ${ids.length}/${SKILLDEFS.length}종`;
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
      save.shards += 8;
      out.push({ ico: it.ico, name: it.name, r: it.r, lv: EQ_MAX, isNew: false, note: '+⭐8' });
    }
  }
  return out;
}

function drawSkills(times) {
  const out = [];
  for (let i = 0; i < times; i++) {
    const r = rollRarity(0);
    const def = pick(SKILLDEFS.filter((x) => x.r === r));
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
  const hidden = c.tier === 'hidden';
  return `<div class="char-card${sel ? ' sel' : ''}${owned ? '' : ' locked'}${hidden ? ' tier-hidden' : ''}" data-char="${c.id}" role="button" tabindex="0">
    ${hidden ? '<span class="hd-badge">히든</span>' : ''}
    <img src="${c.img}" alt="${c.name}" />
    <span class="nm">${c.name}</span>
    ${owned
      ? `<span class="lv">Lv.${lv}${lv >= CHAR_MAX_LV ? ' MAX' : ''}</span>
         ${lv < CHAR_MAX_LV ? `<span class="cards">카드 ${Math.min(cards, need)}/${need}</span>` : ''}`
      : `<span class="lock">${hidden ? '뽑기 전용' : '⭐ ' + c.cost}</span>`}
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

function drawChars(times) {
  const results = [];
  for (let i = 0; i < times; i++) {
    const roll = Math.random() * 100;
    const tier = roll < CHAR_TIER.normal.rate * 10 ? 'normal' : 'hidden';
    const pool = CHARS.filter((c) => (c.tier || 'normal') === tier);
    const c = pick(pool);
    const hidden = tier === 'hidden';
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
   로비
   ========================================================= */
function renderLobby() {
  $('#lobbyShards').textContent = won(save.shards);
  $('#footChapter').textContent = `최고 기록 ${save.best || 1}장`;
  $('#footRuns').textContent = `탐험 ${save.runs || 0}회`;
  renderMgTest();

  /* v4: 지금 진행 중인 세계 / 다음 세계 표시 */
  const curCh = save.run ? save.run.chapter : (save.best || 1);
  const curIdx = themeIdxOf(curCh);
  document.querySelectorAll('#worldStrip .world-chip').forEach((el, i) => {
    const n = i + 1;
    el.classList.toggle('on', n === curIdx);
    el.classList.toggle('next', n === (curIdx % THEMES.length) + 1);
  });
  const wh = $('#worldHint');
  if (wh) wh.textContent = save.run
    ? `${themeOf(curCh).name} 진행 중`
    : `다음 모험 · ${themeOf(curCh).name}`;

  // 캐릭터 — 일반 10 + 히든 신수 3
  renderCharRow($('#charRow'), CHARS.filter((c) => (c.tier || 'normal') !== 'hidden'));
  renderCharRow($('#charRowHidden'), CHARS.filter((c) => c.tier === 'hidden'));

  const cur = CHARS.find((c) => c.id === save.char) || CHARS[0];
  const curLv = charLevel(cur.id);
  const hid = cur.tier === 'hidden' ? ` · 히든 신수 ×${charMul(cur).toFixed(2)}` : ` · 능력치 ×${charMul(cur).toFixed(2)}`;
  $('#charPassive').innerHTML = `<b>${cur.name}</b> Lv.${curLv}${hid} · ${cur.passive}`;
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
    const ch = chapterInfo(save.run.chapter);
    startBtn.textContent = `▶ 이어서 탐험 (${ch.n})`;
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
  const isHidden = ch.tier === 'hidden';
  return `<div class="char-fig t${look.tier}${look.top === 4 ? ' islegend' : ''}${isHidden ? ' is-hidden' : ''}${extraCls ? ' ' + extraCls : ''}">
    <span class="cf-halo"></span>
    <span class="cf-ring"></span>
    <span class="cf-sparks"><i></i><i></i><i></i><i></i><i></i><i></i></span>
    <img class="cf-img" src="${ch.img}" alt="${ch.name}" />
    ${gears.map(([k, it]) => (it ? `<span class="cf-gear ${k} r${rarityIdx(it.r)}" title="${it.name}">${it.ico}</span>` : '')).join('')}
    ${look.top === 4 ? '<span class="cf-crown">👑</span>' : ''}
    ${isHidden ? '<span class="cf-mythic">히든 신수</span>' : ''}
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
    token.className = 'token' + (look.tier >= 3 ? ' glow t' + look.tier : '') + (ch.tier === 'hidden' ? ' mythic' : '');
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
  const labCh = run ? run.chapter : (save.best || 1);
  $('#lab').dataset.theme = themeOf(labCh).key;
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
  $('#paneCodex').classList.toggle('hidden', tab !== 'codex');
  $('#labTitle').textContent = tab === 'codex' ? '도감' : '장비실';
  $('#labSub').textContent = tab === 'eq'
    ? '장비 장착 · 강화 · 캐릭터 외형'
    : tab === 'sk'
      ? '스킬 장착 · 이펙트 미리보기'
      : '수집 현황 · 영구 보너스';
  $('#labBody').scrollTop = 0;
}

function renderLab() {
  $('#labShards').textContent = won(save.shards);
  renderHero();
  renderGear();
  renderSkills();
  renderCodex();
  renderPvInfo();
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

  $('#codexEq').innerHTML = EQUIPS.map((it) => {
    const own = !!save.eq[it.id];
    return `<div class="cx-cell r${rarityIdx(it.r)}${own ? '' : ' locked'}" title="${own ? it.name + ' Lv.' + (save.eq[it.id] || 1) : '미획득'}">
      <span class="cx-ico">${own ? it.ico : '❔'}</span>
      ${own ? `<span class="cx-lv">${save.eq[it.id] || 1}</span>` : ''}
    </div>`;
  }).join('');

  $('#codexSk').innerHTML = SKILLDEFS.map((s) => {
    const own = !!save.sk[s.id];
    return `<div class="cx-cell r${rarityIdx(s.r)}${own ? '' : ' locked'}" title="${own ? s.name + ' Lv.' + (save.sk[s.id] || 1) : '미획득'}">
      <span class="cx-ico">${own ? s.ico : '❔'}</span>
      ${own ? `<span class="cx-lv">${save.sk[s.id] || 1}</span>` : ''}
    </div>`;
  }).join('');

  $('#codexCh').innerHTML = CHARS.map((ch) => {
    const own = save.chars.includes(ch.id);
    const hidden = ch.tier === 'hidden';
    // 미보유 히든 신수는 ❔ 대신 외곽 실루엣만 보여 준다 (해금하면 원래 색)
    const sil = !own && hidden;
    return `<div class="cx-cell char${own ? '' : ' locked'}${hidden ? ' mythic' : ''}${sil ? ' silhouette' : ''}" title="${own ? ch.name + ' Lv.' + charLevel(ch.id) : '미해금'}">
      ${own || sil ? `<img src="${ch.img}" alt="${ch.name}" />` : '<span class="cx-ico">❔</span>'}
      <span class="cx-nm">${own ? ch.name : '???'}</span>
      ${own ? `<span class="cx-lv">Lv.${charLevel(ch.id)}</span>` : (hidden ? '<span class="cx-hd">히든</span>' : '')}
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
  const pvPool = MONSTERS[themeIdxOf(run ? run.chapter : (save.best || 1))].slice(0, 3);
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
const EXP_REGIONS = [
  { n: 1, key: 'forest', emoji: '🌿', name: '마법 숲', full: '동화빛 마법 숲', mult: 1, power: 110,
    goldPerMin: 12, shardPerMin: 0.40, desc: '이끼 슬라임·버섯 요정이 어슬렁거리는 초보 원정지' },
  { n: 2, key: 'castle', emoji: '🏰', name: '기사단 던전', full: '중세 기사단 던전', mult: 1.5, power: 190,
    goldPerMin: 18, shardPerMin: 0.60, desc: '스켈레톤 병사가 지키는 습한 석조 회랑' },
  { n: 3, key: 'starlight', emoji: '🌌', name: '별빛 탑', full: '별빛 마법사 탑', mult: 2.2, power: 300,
    goldPerMin: 26, shardPerMin: 0.90, desc: '성운 정령이 떠도는 마법진 층' },
  { n: 4, key: 'dragon', emoji: '🔥', name: '용의 계곡', full: '용의 계곡 유적', mult: 3, power: 430,
    goldPerMin: 36, shardPerMin: 1.20, desc: '용암이 흐르는 흑요석 폐허 · 최고 보상' },
];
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
  return save.exp;
}
const expActive = () => !!(save.exp && save.exp.active);
const expRegion = (n) => EXP_REGIONS.find((r) => r.n === Math.round(n)) || EXP_REGIONS[0];
const expRegionKills = (n) => (expData().regionKills[n] || 0);

/* 해금: 1구역은 기본, 나머지는 보드 챕터 진행 또는 앞 구역 처치 수로 열린다.
   (초반에도 1구역 8처치면 2구역이 바로 열려 최소 1~2구역은 체험 가능) */
function expUnlockReq(n) {
  const best = save.best || 1;
  const k1 = expRegionKills(1);
  const k2 = expRegionKills(2);
  const k3 = expRegionKills(3);
  switch (n) {
    case 1: return { ok: true, txt: '기본 개방' };
    case 2: return { ok: best >= 2 || k1 >= 8, txt: `2장 진출 또는 1구역 8처치 (${Math.min(k1, 8)}/8)` };
    case 3: return { ok: best >= 3 || k1 >= 40, txt: `3장 진출 또는 1구역 40처치 (${Math.min(k1, 40)}/40)` };
    case 4: return { ok: best >= 4 || k2 >= 30, txt: `4장 진출 또는 2구역 30처치 (${Math.min(k2, 30)}/30)` };
    default: return { ok: false, txt: '알 수 없는 구역' };
  }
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
  a.gold = (a.gold || 0) + gold;
  a.shards = (a.shards || 0) + shards;
  a.lastSettle = now;
  saveGame();
  return { gold, shards, ms, capped: raw > EXP_IDLE_CAP_MS, mins };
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
  host.innerHTML = EXP_REGIONS.map((r) => {
    const u = expUnlockReq(r.n);
    const sel = r.n === expPickRegion && u.ok;
    return `<button type="button" class="exp-region${sel ? ' sel' : ''}${u.ok ? '' : ' locked'}" data-r="${r.n}" ${u.ok ? '' : 'disabled'}>
      <span class="er-ico">${r.emoji}</span>
      <span class="er-main">
        <b>${r.n}구역 · ${r.name}</b>
        <small>권장 전투력 ${won(r.power)} · 보상 ×${r.mult}</small>
        <small class="er-hint ${u.ok ? 'er-desc' : 'er-lock'}">${u.ok ? r.desc : '🔒 ' + u.txt}</small>
      </span>
      <span class="er-mult">×${r.mult}</span>
    </button>`;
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
      <span class="es-rate">분당 <b>+${won(rates.gold)} 🪙</b> · <b>+${rates.shards.toFixed(1)} ⭐</b></span>
    </div>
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
  el.dataset.theme = region.key;
  for (let i = 1; i <= 4; i++) el.classList.toggle('exp-r' + i, i === region.n);
  $('#expRegionNum').textContent = `${region.n}구역`;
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
  expPickRegion = a ? a.region : clamp(Math.round(expData().lastRegion || 1), 1, 4);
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
  const mons = MONSTERS[region.n] || MONSTERS[1];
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
  expSyncHud();
  renderExpEntry();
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
    kills: 0, gold: 0, shards: 0, hp: st.maxHp,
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
  const gold = Math.floor(a.gold || 0);
  const shards = Math.floor(a.shards || 0);
  if (gold <= 0 && shards <= 0) {
    toast('🎁 아직 모인 전리품이 없어요', 1500);
    return null;
  }
  a.gold -= gold;
  a.shards -= shards;
  save.shards += shards;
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
  toast(`🎁 전리품 수령! <b>+${won(gold)} 🪙 · +${won(shards)} ⭐</b>${toRun ? '' : '<br><small>골드는 보드 탐험을 시작하면 지급됩니다</small>'}`, 3400);
  return { gold, shards };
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
  const gold = Math.floor(b.gold || 0);
  const shards = Math.floor(b.shards || 0);
  const kills = b.kills || 0;
  const region = expRegion(b.region);
  const ch = CHARS.find((c) => c.id === b.char) || CHARS[0];
  save.shards += shards;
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
    sub: `${region.emoji} ${region.n}구역 · ${region.name} · ${ch.name}`,
    lines: [
      `⚔️ ${won(kills)}마리 처치`,
      `+${won(gold)} 🪙${banked ? ' (보관 → 다음 보드 탐험에서 지급)' : ''}`,
      `+${won(shards)} ⭐`,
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
        run.chapter = clamp(Math.round(n) || 1, 1, 99);
        run.lap = run.chapter;   // v9: 미니게임 난이도는 바퀴 수(run.lap) 기준
        run.pos = 0; run.bossPending = false;
        arenaIdle(); buildBoard(); updateHud(); saveGame();
        return chapterInfo(run.chapter);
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
      theme: () => ({ dataTheme: $('#game').dataset.theme, chapterClass: $('#game').className, info: run ? chapterInfo(run.chapter) : null }),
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
