/* =========================================================
   럭키 주사위 탐험대 · 프로토타입 v2
   장비 뽑기·강화 / 스킬 뽑기·장착·자동 발동 / 다수 몬스터 웨이브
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

const CHARS = [
  { id: 'cloudpup', name: '구름멍', img: 'assets/cloudpup.png', cost: 0,
    passive: '구름발걸음 · 행운 +4, 시작 골드 +20' },
  { id: 'dumplingcat', name: '만두냥', img: 'assets/dumplingcat.png', cost: 30,
    passive: '든든한 한 끼 · 최대 체력 +15%, 승리 시 체력 8% 회복' },
  { id: 'acornsquirrel', name: '토리봇', img: 'assets/acornsquirrel.png', cost: 70,
    passive: '태엽 과부하 · 공격력 +12%' },
  { id: 'cactusdino', name: '뾰족콩', img: 'assets/cactusdino.png', cost: 120,
    passive: '다정한 방패 · 받는 피해 15% 감소' },
];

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
  { n: '1장', name: '숲속 오솔길', emoji: '🌳' },
  { n: '2장', name: '과자 동굴', emoji: '🍭' },
  { n: '3장', name: '별빛 성', emoji: '🌌' },
];
const MONSTERS = {
  1: [ { n: '버섯 슬라임', e: '🍄' }, { n: '도토리 도둑', e: '🐿️' }, { n: '엉겅퀴 벌', e: '🐝' }, { n: '이끼 두꺼비', e: '🐸' } ],
  2: [ { n: '젤리 골렘', e: '🍮' }, { n: '설탕 박쥐', e: '🍬' }, { n: '초코 게', e: '🦀' }, { n: '마시멜로 유령', e: '👻' } ],
  3: [ { n: '별먼지 정령', e: '✨' }, { n: '유성 슬라임', e: '☄️' }, { n: '달빛 늑대', e: '🌙' }, { n: '운석 거북', e: '🐢' } ],
  4: [ { n: '그림자 슬라임', e: '🟣' }, { n: '망령 기사', e: '🛡️' }, { n: '심연 박쥐', e: '🦇' }, { n: '혼돈의 눈', e: '👁️' } ],
};
const BOSSES = {
  1: { n: '숲의 대왕 멧돼지', e: '🐗' },
  2: { n: '케이크 마왕', e: '🍰' },
  3: { n: '별을 삼킨 자', e: '🌟' },
  4: { n: '그림자 군주', e: '💀' },
};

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

/* ---------------- 상태 ---------------- */
let save = null;
let run = null;
let busy = false;
let enemyEls = [];

function defaultSave() {
  return {
    v: 2, shards: 20, chars: ['cloudpup'], char: 'cloudpup',
    up: { atk: 0, hp: 0, crit: 0, luck: 0 },
    relics: {},
    eq: { w1: 1, a1: 1, c1: 1 },
    equip: { weapon: 'w1', armor: 'a1', acc: 'c1' },
    sk: { sk_heavy: 1 },
    slots: ['sk_heavy'],
    best: 1, runs: 0, mute: false, adCount: 0, run: null,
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
    };
    if (!Array.isArray(m.chars) || !m.chars.length) m.chars = ['cloudpup'];
    if (!CHARS.some((c) => c.id === m.char)) m.char = 'cloudpup';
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
      m.run = r;
    }
    m.v = 2;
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

function getStats() {
  const rb = relicBonus();
  const eb = equipBonus();
  const ch = CHARS.find((c) => c.id === save.char) || CHARS[0];
  let atkMul = 1 + 0.06 * save.up.atk + rb.atk + eb.atk;
  let hpMul = 1 + 0.06 * save.up.hp + rb.hp + eb.hp;
  let crit = 10 + 2 * save.up.crit + rb.crit + eb.crit;
  let luck = 2 * save.up.luck + rb.luck + eb.luck;
  let goldMul = 1 + rb.gold + eb.gold;

  if (ch.id === 'cloudpup') luck += 4;
  if (ch.id === 'acornsquirrel') atkMul *= 1.12;
  if (ch.id === 'dumplingcat') hpMul *= 1.15;

  if (run) {
    atkMul += run.buff.atk;
    hpMul += run.buff.hp;
    crit += run.buff.crit;
    luck += run.buff.luck;
    goldMul += run.buff.gold;
  }
  return {
    atk: Math.max(1, Math.round(10 * atkMul)),
    maxHp: Math.max(10, Math.round(100 * hpMul)),
    crit: clamp(crit, 0, 90),
    luck,
    goldMul,
    char: ch,
    dmgTaken: (ch.id === 'cactusdino' ? 0.85 : 1) * (1 - clamp(eb.red, 0, 0.5)),
    healOnWin: ch.id === 'dumplingcat' ? 0.08 : 0,
    lifesteal: run ? run.buff.lifesteal : 0,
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
  if (ch <= CHAPTERS.length) return CHAPTERS[ch - 1];
  return { n: `${ch}장`, name: `무한 회랑 +${ch - CHAPTERS.length}`, emoji: '♾️' };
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
  for (let i = 1; i <= 4; i++) gameEl.classList.remove('chapter-' + i);
  gameEl.classList.add('chapter-' + Math.min(run.chapter, 4));
  $('#idleChar').src = st.char.img;
  $('#arenaChar').src = st.char.img;
  $('#token').src = st.char.img;
  const chNow = chapterInfo(run.chapter);
  $('#ltChapter').textContent = `${chNow.emoji} ${chNow.n} ${chNow.name}`;
  updateLapTrack();
  updateSkillBar();
  updateArenaTip();
}

function updateLapTrack() {
  if (!run) return;
  const lapEl = $('#ltLap');
  if (!lapEl) return;
  lapEl.textContent = `${run.lap + 1}번째 바퀴`;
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
const fxLayer = () => $('#fxLayer');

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
    d.innerHTML = `<span class="e-spr">${e.emoji}</span>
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
  const a = $('#arena').getBoundingClientRect();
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
  const arena = $('#arena');
  const ar = arena.getBoundingClientRect();
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.classList.add('fx-bolt');
  const charEl = $('#arenaChar');
  const cr = charEl.getBoundingClientRect();
  const sx = ((cr.left + cr.width / 2 - ar.left) / ar.width) * 100;
  const sy = ((cr.top + cr.height * 0.35 - ar.top) / ar.height) * 100;
  let any = false;
  enemyEls.forEach((el) => {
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
    shake($('#arena'), 8);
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
  shake($('#arena'), 5);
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
  const target = enemyEls.find((el) => el && !el.classList.contains('down'));
  const p = target ? elPosPct(target) : { x: 50, y: 40 };
  const star = fxEl('impact', '✦');
  star.style.left = p.x + '%'; star.style.top = p.y + '%';
  setTimeout(() => star.remove(), 700);
  shake($('#arena'), 7);
}

function skillPopup(def, lv) {
  const p = fxEl('sk-pop');
  p.style.setProperty('--c', def.color);
  p.innerHTML = `<span class="sp-ico">${def.ico}</span><span class="sp-name">${def.name}</span><span class="sp-lv">Lv.${lv}</span>`;
  setTimeout(() => p.remove(), 1200);
}

async function castFx(def) {
  switch (def.type) {
    case 'bolt': lightningFx(false); screenFlash('rgba(255,245,180,.3)'); shake($('#arena'), 4); break;
    case 'thunder': lightningFx(true); screenFlash('rgba(215,225,255,.55)'); shake($('#arena'), 10); break;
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
  b.innerHTML = '<span class="ac-main">일소!</span><span class="ac-sub">ALL CLEAR</span>';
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
    chapter: 1, lap: 0, pos: 0, hp: st.maxHp,
    gold: 40 + (save.char === 'cloudpup' ? 20 : 0),
    buff: { atk: 0, hp: 0, crit: 0, luck: 0, gold: 0, lifesteal: 0 },
    skillCd: save.slots.map(() => 0),
    rolls: 0, kills: 0, bossPending: false, started: Date.now(),
  };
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
  save.shards += n;
  return n;
}

/* --------- 몬스터 웨이브 --------- */
function makeWave(isBoss) {
  const tier = tierOf(run.chapter);
  const s = run.chapter - 1;
  const hpScale = Math.pow(1.42, s);
  const atkScale = Math.pow(1.32, s);
  const list = [];

  if (isBoss) {
    const b = BOSSES[tier];
    const bh = Math.round(100 * Math.pow(1.5, s));
    list.push({ name: b.n, emoji: b.e, hp: bh, maxHp: bh, atk: 5 * atkScale, boss: true, frozen: 0, stun: 0, dead: false });
    const adds = ri(2, 3);
    for (let i = 0; i < adds; i++) {
      const m = pick(MONSTERS[tier]);
      const hp = Math.max(8, Math.round(18 * hpScale));
      list.push({ name: m.n, emoji: m.e, hp, maxHp: hp, atk: 1.9 * atkScale * rand(0.9, 1.1), boss: false, frozen: 0, stun: 0, dead: false });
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
    list.push({ name: m.n, emoji: m.e, hp, maxHp: hp, atk: atkEach * rand(0.9, 1.1), boss: false, frozen: 0, stun: 0, dead: false });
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
  run.lap = 0;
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
  arenaBattle(enemies);
  run.skillCd = save.slots.map(() => 0);
  updateSkillBar();
  await sleep(420);

  let guard = 0;
  while (aliveOf(enemies).length && run.hp > 0 && guard++ < 140) {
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
  const dmgMul = def.dmg * (1 + 0.12 * (lv - 1));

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
  const gold = gainGold(ri(20, 34) + run.chapter * 4);
  run.gold += gold;
  const shards = gainShards(ri(3, 6));
  updateHud();
  SFX.coin();
  popFx(`+${gold} 🪙`, 'gain', 40, 44);
  popFx(`+${shards} ⭐`, 'gain', 62, 52);
  toast(`🎁 보물상자! 골드 ${won(gold)} · 별 조각 ${shards}`, 1500);
  await sleep(650);
  const msg = giveLoot(false);
  toast(msg, 1800);
  SFX.coin();
  await sleep(600);
}

/* --------- 회복 --------- */
async function campHeal() {
  const st = getStats();
  const gap = st.maxHp - run.hp;
  const heal = Math.min(gap, Math.round(st.maxHp * 0.35));
  run.hp += heal;
  updateHud();
  SFX.heal();
  popFx(`+${heal}`, 'heal', 50, 40);
  toast(`❤️ 회복 캠프! 체력 ${heal} 회복`, 1400);
  await sleep(700);
}

/* --------- 행운 룰렛 --------- */
const ROULETTE = [
  { ico: '🪙', w: 28, type: 'gold' },
  { ico: '⭐', w: 24, type: 'shard' },
  { ico: '❤️', w: 18, type: 'heal' },
  { ico: '🎒', w: 18, type: 'loot' },
  { ico: '🎉', w: 8, type: 'jackpot' },
  { ico: '❔', w: 4, type: 'nothing' },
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
      cell.className = 'sk-slot-card r' + rarityIdx(def.r);
      cell.innerHTML = `<span class="ss-ico">${def.ico}</span>
        <span class="ss-rar">${RARITY[def.r].name}</span>
        <span class="ss-name">${def.name}</span>
        <span class="ss-lv">Lv.${lv}</span>
        <button class="ss-x" aria-label="해제">✕</button>
        ${lv < SK_MAX ? `<button class="ss-up">⬆${skCost(def, lv)}</button>` : ''}`;
      const x = cell.querySelector('.ss-x');
      if (x) x.onclick = (ev) => { ev.stopPropagation(); equipSkill(id); };
      const up = cell.querySelector('.ss-up');
      if (up) up.onclick = (ev) => { ev.stopPropagation(); upgradeSkill(id); };
      cell.onclick = () => toast(`${def.ico} <b>${def.name}</b> Lv.${lv}<br><small>${skillDesc(def, lv)}</small>`, 2200);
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
    cell.className = 'inv-cell r' + rarityIdx(def.r) + (equipped ? ' equipped' : '');
    cell.innerHTML = `<span class="iv-ico">${def.ico}</span><span class="iv-lv">${lv}</span>
      ${equipped ? '<span class="iv-eq">장착</span>' : ''}`;
    cell.title = `${def.name} Lv.${lv} · ${skillDesc(def, lv)}`;
    cell.onclick = () => equipSkill(id);
    inv.appendChild(cell);
  });
  if (!ids.length) inv.innerHTML = '<span class="inv-empty">아직 스킬이 없어요. 뽑기로 모아 보세요!</span>';

  $('#skHint').textContent = save.slots.length >= 4
    ? '스킬을 탭하면 4번 칸과 교체됩니다 · ✕로 해제 · ⬆로 강화'
    : '스킬을 탭해 장착 · 장착 칸의 ✕로 해제 · ⬆로 강화';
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
    $('#gachaSub').textContent = legendCnt ? '✨ 전설 등장!' : heroCnt ? '영웅 획득!' : '새로운 전리품을 얻었어요';
    const grid = $('#gachaGrid');
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = `repeat(${Math.min(entries.length, 5)}, 1fr)`;
    grid.style.maxWidth = entries.length === 1 ? '108px' : '';
    grid.style.margin = entries.length === 1 ? '0 auto' : '';
    entries.forEach((res, i) => {
      const el = document.createElement('div');
      el.className = 'gacha-cell r' + rarityIdx(res.r);
      el.style.animationDelay = i * 90 + 'ms';
      el.innerHTML = `<span class="g-ico">${res.ico}</span>
        <span class="g-rar r${rarityIdx(res.r)}">${RARITY[res.r].name}</span>
        <span class="g-nm">${res.name}</span>
        ${res.isNew ? '<span class="newtag">NEW</span>' : ''}
        ${res.note ? `<span class="g-lv">${res.note}</span>` : ''}`;
      grid.appendChild(el);
    });
    if (legendCnt) SFX.legend(); else if (heroCnt) SFX.win(); else SFX.coin();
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

/* =========================================================
   로비
   ========================================================= */
function renderLobby() {
  $('#lobbyShards').textContent = won(save.shards);
  $('#footChapter').textContent = `최고 기록 ${save.best || 1}장`;
  $('#footRuns').textContent = `탐험 ${save.runs || 0}회`;

  // 캐릭터
  const row = $('#charRow');
  row.innerHTML = '';
  CHARS.forEach((c) => {
    const owned = save.chars.includes(c.id);
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'char-card' + (save.char === c.id ? ' sel' : '') + (owned ? '' : ' locked');
    el.innerHTML = `<img src="${c.img}" alt="${c.name}" />
      <span class="nm">${c.name}</span>
      ${owned ? '' : `<span class="lock">⭐ ${c.cost}</span>`}`;
    el.addEventListener('click', () => {
      SFX.init(); SFX.ui();
      if (owned) {
        save.char = c.id;
        saveGame();
        renderLobby();
      } else if (save.shards >= c.cost) {
        save.shards -= c.cost;
        save.chars.push(c.id);
        save.char = c.id;
        saveGame();
        SFX.win();
        toast(`🎉 ${c.name} 해금!`, 1600);
        renderLobby();
      } else {
        SFX.lose();
        toast(`⭐ 별 조각이 ${c.cost - save.shards}개 부족해요`, 1500);
      }
    });
    row.appendChild(el);
  });

  const cur = CHARS.find((c) => c.id === save.char) || CHARS[0];
  $('#charPassive').innerHTML = `<b>${cur.name}</b> · ${cur.passive}`;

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

  // 장비·스킬 열기
  const openGear = () => {
    if (busy) { toast('전투 중에는 열 수 없어요'); return; }
    SFX.init(); SFX.ui();
    renderGear();
    showOverlay('gearOverlay');
  };
  const openSkill = () => {
    if (busy) { toast('전투 중에는 열 수 없어요'); return; }
    SFX.init(); SFX.ui();
    renderSkills();
    showOverlay('skillOverlay');
  };
  $('#openGear').addEventListener('click', openGear);
  $('#openSkill').addEventListener('click', openSkill);
  $('#gearBtn').addEventListener('click', openGear);
  $('#skillBtn').addEventListener('click', openSkill);
  $('#gearClose').addEventListener('click', () => { hideOverlay('gearOverlay'); renderLobby(); });
  $('#skillClose').addEventListener('click', () => { hideOverlay('skillOverlay'); renderLobby(); });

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
  if (run) updateHud();
  showScreen('lobby');
  saveGame();
}

init();
