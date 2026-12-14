/* =========================================================
   럭키 주사위 탐험대 · 프로토타입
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
const won = (n) => n.toLocaleString('ko-KR');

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

const RARITY = {
  common: { name: '일반', cls: 'common', w: 56 },
  rare: { name: '희귀', cls: 'rare', w: 28 },
  hero: { name: '영웅', cls: 'hero', w: 12 },
  legend: { name: '전설', cls: 'legend', w: 4 },
};

const SKILLS = [
  { id: 's1', r: 'common', ico: '👊', name: '단단한 주먹', desc: '공격력 +10%', eff: { atk: 0.10 } },
  { id: 's2', r: 'common', ico: '🧥', name: '튼튼한 가죽', desc: '최대 체력 +12%', eff: { hp: 0.12 } },
  { id: 's3', r: 'common', ico: '👀', name: '날카로운 눈', desc: '치명타 +4%', eff: { crit: 4 } },
  { id: 's4', r: 'common', ico: '🍀', name: '네잎클로버', desc: '행운 +3', eff: { luck: 3 } },
  { id: 's5', r: 'common', ico: '🧪', name: '응급 물약', desc: '즉시 체력 30% 회복', eff: { heal: 0.30 } },
  { id: 's6', r: 'rare', ico: '🗡️', name: '전사의 맹세', desc: '공격력 +18%, 체력 +8%', eff: { atk: 0.18, hp: 0.08 } },
  { id: 's7', r: 'rare', ico: '🌟', name: '행운의 별', desc: '행운 +6', eff: { luck: 6 } },
  { id: 's8', r: 'rare', ico: '🎯', name: '치명타 훈련', desc: '치명타 +7%', eff: { crit: 7 } },
  { id: 's9', r: 'rare', ico: '💰', name: '금빛 손길', desc: '골드 획득 +25%', eff: { gold: 0.25 } },
  { id: 's10', r: 'hero', ico: '🌪️', name: '폭풍의 일격', desc: '공격력 +30%', eff: { atk: 0.30 } },
  { id: 's11', r: 'hero', ico: '💗', name: '불굴의 심장', desc: '최대 체력 +28%', eff: { hp: 0.28 } },
  { id: 's12', r: 'hero', ico: '🦷', name: '흡혈 이빨', desc: '공격력 +10%, 입힌 피해의 15% 회복', eff: { atk: 0.10, lifesteal: 0.15 } },
  { id: 's13', r: 'legend', ico: '🐲', name: '용의 심장', desc: '공격력 +45%, 체력 +20%', eff: { atk: 0.45, hp: 0.20 } },
  { id: 's14', r: 'legend', ico: '🔮', name: '운명 개척자', desc: '행운 +10, 치명타 +8%', eff: { luck: 10, crit: 8 } },
  { id: 's15', r: 'legend', ico: '🎲', name: '황금 주사위', desc: '골드 +50%, 행운 +6', eff: { gold: 0.50, luck: 6 } },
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

/* ---------------- 상태 ---------------- */
let save = null;
let run = null;
let busy = false;

function defaultSave() {
  return {
    v: 1, shards: 20, chars: ['cloudpup'], char: 'cloudpup',
    up: { atk: 0, hp: 0, crit: 0, luck: 0 },
    relics: {}, best: 1, runs: 0, mute: false, adCount: 0, run: null,
  };
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const s = JSON.parse(raw);
    const d = defaultSave();
    const merged = { ...d, ...s, up: { ...d.up, ...(s.up || {}) }, relics: s.relics || {} };
    if (!Array.isArray(merged.chars) || !merged.chars.length) merged.chars = ['cloudpup'];
    if (!CHARS.some((c) => c.id === merged.char)) merged.char = 'cloudpup';
    return merged;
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

function getStats() {
  const rb = relicBonus();
  const ch = CHARS.find((c) => c.id === save.char) || CHARS[0];
  let atkMul = 1 + 0.06 * save.up.atk + rb.atk;
  let hpMul = 1 + 0.06 * save.up.hp + rb.hp;
  let crit = 10 + 2 * save.up.crit + rb.crit;
  let luck = 2 * save.up.luck + rb.luck;
  let goldMul = 1 + rb.gold;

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
    dmgTaken: ch.id === 'cactusdino' ? 0.85 : 1,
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

function shake(el) {
  if (!el) return;
  el.animate(
    [{ transform: 'translate(0,0)' }, { transform: 'translate(-4px,2px)' }, { transform: 'translate(4px,-2px)' }, { transform: 'translate(0,0)' }],
    { duration: 220, easing: 'ease-out' }
  );
}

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
    // 5×5 테두리를 시계방향으로 정확히 한 칸씩 도는 자리를 직접 지정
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
  battle: { title: '전투', text: '몬스터와 싸워 스킬 카드를 얻어요' },
  treasure: { title: '보물상자', text: '골드와 별 조각, 스킬 카드' },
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
  $('#hudSkills').textContent = run.skills.length;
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
  renderSkillStrip();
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

let skillStripKey = '';
function renderSkillStrip() {
  const list = $('#rsList');
  if (!list || !run) return;
  const key = run.skills.join(',');
  if (key === skillStripKey) return;
  skillStripKey = key;
  if (!run.skills.length) {
    list.innerHTML = '<span class="rs-empty">아직 배운 스킬이 없어요</span>';
    return;
  }
  list.innerHTML = run.skills.map((id) => {
    const s = SKILLS.find((x) => x.id === id);
    return s ? `<span class="skill-chip ${RARITY[s.r].cls}" title="${s.name}">${s.ico}</span>` : '';
  }).join('');
  list.scrollLeft = list.scrollWidth;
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

/* --------- 무대 --------- */
function arenaIdle() {
  $('#enemyWrap').classList.add('hidden');
  $('#arenaCharWrap').classList.add('hidden');
  $('#arenaIdle').classList.remove('hidden');
}

function arenaBattle(enemy) {
  $('#arenaIdle').classList.add('hidden');
  $('#enemyWrap').classList.remove('hidden');
  $('#arenaCharWrap').classList.remove('hidden');
  $('#enemyName').textContent = enemy.name;
  $('#enemySprite').textContent = enemy.emoji;
  $('#enemySprite').classList.toggle('boss', !!enemy.boss);
  updateEnemyHp(enemy);
}

function updateEnemyHp(enemy) {
  const pct = clamp((enemy.hp / enemy.maxHp) * 100, 0, 100);
  $('#enemyHpFill').style.width = pct + '%';
}

function popFx(text, cls, x = 50, y = 32) {
  const layer = $('#fxLayer');
  const span = document.createElement('span');
  span.className = 'dmg ' + (cls || '');
  span.textContent = text;
  span.style.left = x + '%';
  span.style.top = y + '%';
  layer.appendChild(span);
  setTimeout(() => span.remove(), 850);
}

function critFx() {
  const layer = $('#fxLayer');
  const ring = document.createElement('span');
  ring.className = 'crit-ring';
  layer.appendChild(ring);
  setTimeout(() => ring.remove(), 500);
  for (let i = 0; i < 8; i++) {
    const s = document.createElement('span');
    s.className = 'spark';
    const ang = (Math.PI * 2 * i) / 8;
    s.style.left = '50%'; s.style.top = '32%';
    s.style.setProperty('--dx', Math.cos(ang) * 70 + 'px');
    s.style.setProperty('--dy', Math.sin(ang) * 70 + 'px');
    s.style.background = i % 2 ? '#ffd23d' : '#ff9a3d';
    layer.appendChild(s);
    setTimeout(() => s.remove(), 600);
  }
}

function floatDice(face) {
  const layer = $('#fxLayer');
  layer.querySelectorAll('.dice-big').forEach((d) => d.remove());
  const d = document.createElement('div');
  d.className = 'dice-big';
  d.textContent = DICE_FACES[face];
  layer.appendChild(d);
  return d;
}

/* =========================================================
   플레이 흐름
   ========================================================= */
function newRun() {
  const st = getStats();
  run = {
    chapter: 1, lap: 0, pos: 0, hp: st.maxHp,
    gold: 40 + (save.char === 'cloudpup' ? 20 : 0),
    skills: [], buff: { atk: 0, hp: 0, crit: 0, luck: 0, gold: 0, lifesteal: 0 },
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

/* --------- 전투 --------- */
function makeEnemy(isBoss) {
  const tier = tierOf(run.chapter);
  const s = run.chapter - 1;
  if (isBoss) {
    const b = BOSSES[tier];
    const hp = Math.round(115 * Math.pow(1.5, s));
    return { name: b.n, emoji: b.e, hp, maxHp: hp, atk: 5.5 * Math.pow(1.34, s), boss: true };
  }
  const m = pick(MONSTERS[tier]);
  const hp = Math.round(40 * Math.pow(1.4, s) * rand(0.9, 1.12));
  return { name: m.n, emoji: m.e, hp, maxHp: hp, atk: 4 * Math.pow(1.3, s) * rand(0.9, 1.1), boss: false };
}

async function battleRegular() {
  const enemy = makeEnemy(false);
  toast(`⚔️ ${enemy.name} 출현!`, 1200);
  const won_ = await runBattle(enemy);
  if (!won_) return;
  const st = getStats();
  run.kills++;
  const gold = gainGold(ri(10, 16) + run.chapter * 3);
  run.gold += gold;
  const shards = gainShards(ri(2, 4));
  popFx(`+${gold} 🪙`, 'gain', 36, 52);
  popFx(`+${shards} ⭐`, 'gain', 64, 58);
  updateHud();
  await sleep(420);
  await draftSkill('승리! 스킬 카드를 골라요');
  if (st.healOnWin > 0) {
    const heal = Math.round(st.maxHp * st.healOnWin);
    run.hp = Math.min(st.maxHp, run.hp + heal);
    popFx(`+${heal}`, 'heal', 50, 76);
    updateHud();
  }
}

async function bossPhase() {
  if (!run) return;
  const enemy = makeEnemy(true);
  toast(`👑 보스 등장! ${enemy.name}`, 1800);
  SFX.boss();
  const b = $('#lapBadge');
  b.textContent = '보스 등장!';
  b.classList.remove('hidden');
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  await sleep(1000);
  b.classList.add('hidden');

  const won_ = await runBattle(enemy);
  if (!won_) return;

  const st = getStats();
  const gold = gainGold(ri(50, 70) + run.chapter * 10);
  run.gold += gold;
  const shards = gainShards(ri(14, 20));
  run.kills++;
  updateHud();
  SFX.win();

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
    lines: [`+${won(gold)} 🪙`, `+${shards} ⭐`, '체력 완전 회복 ❤️'],
    btn: '다음 챕터로',
  });
}

async function runBattle(enemy) {
  setMainBtn('⚔️ 자동 전투 중', true);
  arenaBattle(enemy);
  await sleep(420);

  let guard = 0;
  while (enemy.hp > 0 && run.hp > 0 && guard++ < 80) {
    // 플레이어 공격
    const st = getStats();
    const isCrit = Math.random() * 100 < critChance(st);
    let dmg = st.atk * rand(0.9, 1.12);
    if (isCrit) dmg *= 2.1;
    dmg = Math.max(1, Math.round(dmg));
    enemy.hp = Math.max(0, enemy.hp - dmg);

    const charWrap = $('#arenaCharWrap');
    charWrap.classList.remove('attack'); void charWrap.offsetWidth; charWrap.classList.add('attack');
    const spr = $('#enemySprite');
    spr.classList.remove('hit'); void spr.offsetWidth; spr.classList.add('hit');
    popFx((isCrit ? '치명타! ' : '') + dmg, isCrit ? 'crit' : '', 50 + rand(-8, 8), 30 + rand(-4, 4));
    if (isCrit) critFx();
    SFX.hit(isCrit);
    updateEnemyHp(enemy);
    if (st.lifesteal > 0 && dmg > 0) {
      const heal = Math.max(1, Math.round(dmg * st.lifesteal));
      run.hp = Math.min(st.maxHp, run.hp + heal);
      popFx(`+${heal}`, 'heal', 50, 80);
      updateHud();
    }
    if (enemy.hp <= 0) break;
    await sleep(250);

    // 적 공격
    const dmgTaken = Math.max(1, Math.round(enemy.atk * rand(0.85, 1.15) * st.dmgTaken));
    run.hp = Math.max(0, run.hp - dmgTaken);
    charWrap.classList.remove('hurt'); void charWrap.offsetWidth; charWrap.classList.add('hurt');
    popFx('-' + dmgTaken, 'hurt', 50, 74);
    SFX.hurt();
    shake($('#arena'));
    updateHud();
    await sleep(470);
  }

  if (run.hp <= 0) {
    arenaIdle();
    SFX.lose();
    await onDefeat();
    return false;
  }
  arenaIdle();
  SFX.win();
  await sleep(260);
  return true;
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
  await sleep(700);
  await draftSkill('보물상자! 스킬 카드를 골라요');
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
  { ico: '🪙', w: 30, type: 'gold' },
  { ico: '⭐', w: 24, type: 'shard' },
  { ico: '❤️', w: 18, type: 'heal' },
  { ico: '⚔️', w: 16, type: 'skill' },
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
  const layer = $('#fxLayer');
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
  } else if (res.type === 'skill') {
    toast('⚔️ 스킬 카드 등장!');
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
  await sleep(700);
  box.remove();
  arenaIdle();
  if (res.type === 'skill') await draftSkill('행운이 스킬 카드를 가져왔어요');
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
          toast(`⚒️ 강화 성공! 공격력·체력이 크게 올랐어요`, 1800);
        } else {
          SFX.lose();
          toast('💨 강화 실패… 골드만 사라졌어요', 1600);
        }
        updateHud();
        saveGame();
        $('#forgeOverlay').classList.remove('show');
        resolve();
      });
      list.appendChild(btn);
    });

    const close = document.createElement('button');
    close.className = 'text-btn';
    close.id = 'forgeClose';
    close.textContent = '그냥 지나가기';
    close.addEventListener('click', () => { $('#forgeOverlay').classList.remove('show'); resolve(); });
    // 기존 닫기 버튼 교체
    const old = $('#forgeClose');
    old.replaceWith(close);

    $('#forgeOverlay').classList.add('show');
  });
}

/* --------- 스킬 드래프트 --------- */
function rollRarity(luck = 0) {
  const boost = clamp(luck * 0.6, 0, 14);
  const table = [
    { r: 'legend', w: RARITY.legend.w + boost * 0.35 },
    { r: 'hero', w: RARITY.hero.w + boost * 0.65 },
    { r: 'rare', w: RARITY.rare.w + boost * 0.5 },
    { r: 'common', w: RARITY.common.w },
  ];
  const total = table.reduce((s, t) => s + t.w, 0);
  let x = Math.random() * total;
  for (const t of table) { x -= t.w; if (x <= 0) return t.r; }
  return 'common';
}

function draftSkill(sub) {
  return new Promise((resolve) => {
    const st = getStats();
    const cards = [];
    const used = new Set();
    const guarantee = true; // 매번 최소 1장은 희귀 이상
    for (let i = 0; i < 3; i++) {
      let r = rollRarity(st.luck);
      if (guarantee && i === 0 && (r === 'common')) r = 'rare';
      let pool = SKILLS.filter((s) => s.r === r && !used.has(s.id));
      if (!pool.length) pool = SKILLS.filter((s) => !used.has(s.id));
      if (!pool.length) break;
      const s = pick(pool);
      used.add(s.id);
      cards.push(s);
    }
    // 순서: 낮은 등급 먼저
    const order = { common: 0, rare: 1, hero: 2, legend: 3 };
    cards.sort((a, b) => order[a.r] - order[b.r]);

    $('#draftTitle').textContent = '스킬 카드를 선택!';
    $('#draftSub').textContent = '3장 중 1장만 고를 수 있어요';
    const wrap = $('#draftCards');
    wrap.innerHTML = '';
    cards.forEach((s) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card ' + RARITY[s.r].cls;
      btn.innerHTML = `<span class="rarity">${RARITY[s.r].name}</span>
        <span class="c-ico">${s.ico}</span>
        <span class="c-name">${s.name}</span>
        <span class="c-desc">${s.desc}</span>`;
      btn.addEventListener('click', () => {
        applySkill(s);
        $('#draftOverlay').classList.remove('show');
        resolve(s);
      });
      wrap.appendChild(btn);
    });

    const skip = $('#draftSkip');
    const skipHandler = () => {
      run.gold += gainGold(20);
      updateHud(); saveGame();
      toast('카드를 건너뛰고 골드 +20');
      $('#draftOverlay').classList.remove('show');
      resolve(null);
    };
    skip.onclick = skipHandler;

    $('#draftOverlay').classList.add('show');
    if (cards.some((c) => c.r === 'legend')) SFX.legend();
  });
}

function applySkill(s) {
  const before = getStats().maxHp;
  for (const k of Object.keys(s.eff)) {
    if (k === 'heal') continue;
    if (run.buff[k] === undefined) run.buff[k] = 0;
    run.buff[k] += s.eff[k];
  }
  run.skills.push(s.id);
  const st = getStats();
  // 최대 체력이 늘어난 만큼 현재 체력도 함께 올려 준다
  run.hp = run.hp + Math.max(0, st.maxHp - before);
  if (s.eff.heal) {
    const heal = Math.round(st.maxHp * s.eff.heal);
    run.hp = Math.min(st.maxHp, run.hp + heal);
    popFx(`+${heal}`, 'heal', 50, 60);
  }
  run.hp = clamp(run.hp, 1, st.maxHp);
  updateHud();
  saveGame();
  SFX.heal();
  toast(`${s.ico} <b>${s.name}</b> 획득!`, 1500);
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
      $('#resultOverlay').classList.remove('show');
      b.removeEventListener('click', done);
      resolve();
    };
    b.addEventListener('click', done);
    $('#resultOverlay').classList.add('show');
  });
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

function rarityIdx(r) { return { common: 1, rare: 2, hero: 3, legend: 4 }[r] || 1; }

function upCost(key, lv) {
  const base = key === 'crit' || key === 'luck' ? 10 : 8;
  return Math.round(base * Math.pow(1.42, lv));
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
      // 만렙 중복 → 별 조각 환급
      const refund = { common: 4, rare: 8, hero: 15, legend: 30 }[r];
      save.shards += refund;
      results.push({ relic, dup: true, lv: 5, refund });
    } else {
      save.relics[relic.id] = cur + 1;
      results.push({ relic, dup: cur > 0, lv: cur + 1, refund: 0 });
    }
  }
  return results;
}

function showGacha(results, title) {
  return new Promise((resolve) => {
    $('#gachaTitle').textContent = title || '유물 뽑기 결과';
    const legendCnt = results.filter((r) => r.relic.r === 'legend').length;
    const heroCnt = results.filter((r) => r.relic.r === 'hero').length;
    $('#gachaSub').textContent = legendCnt ? '✨ 전설 유물 등장!' : heroCnt ? '영웅 유물 획득!' : '유물을 획득했어요';
    const grid = $('#gachaGrid');
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = `repeat(${Math.min(results.length, 5)}, 1fr)`;
    grid.style.maxWidth = results.length === 1 ? '108px' : '';
    grid.style.margin = results.length === 1 ? '0 auto' : '';
    results.forEach((res, i) => {
      const el = document.createElement('div');
      el.className = 'gacha-cell r' + rarityIdx(res.relic.r);
      el.style.animationDelay = i * 90 + 'ms';
      el.innerHTML = `<span class="g-ico">${res.relic.ico}</span>
        <span class="g-nm">${res.relic.name}</span>
        ${res.dup ? '' : '<span class="newtag">NEW</span>'}
        ${res.lv > 1 ? `<span class="g-lv">Lv.${res.lv}</span>` : ''}`;
      grid.appendChild(el);
    });
    if (legendCnt) SFX.legend(); else if (heroCnt) SFX.win(); else SFX.coin();
    const btn = $('#gachaClose');
    const done = () => {
      $('#gachaOverlay').classList.remove('show');
      btn.removeEventListener('click', done);
      resolve();
    };
    btn.addEventListener('click', done);
    $('#gachaOverlay').classList.add('show');
  });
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

  $('#adBtn').addEventListener('click', openAdSlot);

  $('#hudSkills').parentElement.addEventListener('click', () => {
    if (!run) return;
    const names = run.skills.map((id) => {
      const s = SKILLS.find((x) => x.id === id);
      return s ? `${s.ico}${s.name}` : '';
    }).filter(Boolean);
    toast(names.length ? `📜 ${names.join(' · ')}` : '아직 배운 스킬이 없어요', 2600);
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
    // 이전 세션에서 전투 중이었으면 안전하게 무대로 복귀
    run.bossPending = false;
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
