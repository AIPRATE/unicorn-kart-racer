// Unicorn Kart GP — shared constants, the racer roster, and every visible string
// in English and Chinese. The Chinese page (index-zh.html) sets window.__LANG
// before loading the game, so both pages run the exact same code.

export const LANG = (typeof window !== 'undefined' && window.__LANG === 'zh') ? 'zh' : 'en';

export const WORLD = { w: 2900, h: 2050 };   // track world size in pixels
export const TRACK_HALF = 150;               // half the asphalt width
export const KERB_HALF = 168;                // asphalt + red/white kerb
export const TOTAL_LAPS = 3;
export const RACER_COUNT = 8;

// Driving feel, tuned so a drift held through a corner pays out a real boost.
export const DRIVE = {
  accel: 340,          // px/s^2 under power
  brake: 520,
  reverseMax: 150,
  topSpeed: 560,       // px/s on asphalt
  boostSpeed: 760,
  grassTop: 215,       // off-track cap: cutting grass is slow
  dirtTop: 430,        // the dirt shortcut is quicker than grass, slower than road
  steerRate: 2.9,      // rad/s at full lock
  grip: 7.5,           // how fast sideways velocity bleeds off (normal)
  driftGrip: 1.6,      // ... while drifting: the kart slides wide
  drag: 0.55,
};

// The eight racers. The player is Mia's unicorn driver: pink hair, blue eyes,
// a little gold horn, in a pink kart. Rivals are original animal drivers,
// each in a colour you can pick out of the pack at a glance.
export const RACERS = [
  { name: 'Mia',    zh: '米娅',   kart: '#ff5fa2', dark: '#c2185b', hair: '#ff9ecb', skin: '#ffd9c0', horn: true,  skill: 1.00 },
  { name: 'Bolt',   zh: '闪电兔', kart: '#29b6f6', dark: '#0277bd', hair: '#eceff1', skin: '#cfd8dc', ears: 'rabbit', skill: 0.968 },
  { name: 'Pepper', zh: '胡椒猫', kart: '#ff7043', dark: '#d84315', hair: '#37474f', skin: '#ffb74d', ears: 'cat',    skill: 0.958 },
  { name: 'Moss',   zh: '苔藓蛙', kart: '#66bb6a', dark: '#2e7d32', hair: '#1b5e20', skin: '#a5d6a7', ears: 'frog',   skill: 0.948 },
  { name: 'Vio',    zh: '紫罗兰', kart: '#ab47bc', dark: '#6a1b9a', hair: '#4a148c', skin: '#e1bee7', ears: 'cat',    skill: 0.938 },
  { name: 'Sunny',  zh: '小太阳', kart: '#ffee58', dark: '#f9a825', hair: '#ff8f00', skin: '#ffe082', ears: 'bear',   skill: 0.928 },
  { name: 'Frost',  zh: '冰霜熊', kart: '#4dd0e1', dark: '#00838f', hair: '#e0f7fa', skin: '#ffffff', ears: 'bear',   skill: 0.918 },
  { name: 'Cocoa',  zh: '可可熊', kart: '#8d6e63', dark: '#4e342e', hair: '#3e2723', skin: '#d7ccc8', ears: 'bear',   skill: 0.908 },
];

// Pick-up items. Boxes on the track roll one of these; trailing racers get
// the stronger ones more often, so a race is never decided on lap one.
export const ITEMS = {
  berry:  { icon: '🍓', en: 'Turbo Berry',    zh: '涡轮草莓', blurb: 'Instant boost',      blurbZh: '立刻加速' },
  star:   { icon: '⭐', en: 'Starlight',      zh: '星光护体', blurb: 'Invincible + fast',  blurbZh: '无敌加速' },
  banana: { icon: '🍌', en: 'Banana Peel',    zh: '香蕉皮',   blurb: 'Drop it behind you', blurbZh: '丢在身后' },
};

const STRINGS = {
  en: {
    title: 'UNICORN KART GP',
    subtitle: '8 racers · 3 laps · one rainbow finish',
    start: 'START RACE',
    controls: [
      'W A S D / Arrow keys — drive & steer',
      'SHIFT or SPACE (hold in a corner) — drift, release for boost',
      'E or mouse click — use item',
      'Grab the ? boxes: Turbo Berry, Starlight, Banana Peel',
      'Psst — there is a dirt shortcut past the S-bend…',
    ],
    lap: 'LAP',
    finalLap: 'FINAL LAP!',
    go: 'GO!',
    wrongWay: 'WRONG WAY!',
    you: 'YOU',
    placeSuffix: ['st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th'],
    finishFirst: '1st PLACE! 🏆',
    finish: (p) => `You finished ${p}!`,
    raceAgain: 'RACE AGAIN',
    results: 'RESULTS',
    bestLap: 'Best lap',
    totalTime: 'Race time',
    kmh: 'km/h',
    itemHint: 'E / click',
    paused: 'PAUSED — press P to resume',
    shortcutSign: 'SHORTCUT',
  },
  zh: {
    title: '独角兽卡丁车大奖赛',
    subtitle: '8 位车手 · 3 圈 · 彩虹终点线',
    start: '开始比赛',
    controls: [
      'W A S D / 方向键 —— 行驶与转向',
      '按住 SHIFT 或空格过弯 —— 漂移，松开获得加速',
      'E 键或鼠标点击 —— 使用道具',
      '吃 ? 道具箱：涡轮草莓、星光护体、香蕉皮',
      '小秘密 —— S 弯后面有一条土路近道…',
    ],
    lap: '圈',
    finalLap: '最后一圈！',
    go: '出发！',
    wrongWay: '方向反了！',
    you: '你',
    placeSuffix: ['名', '名', '名', '名', '名', '名', '名', '名'],
    finishFirst: '第 1 名！🏆',
    finish: (p) => `你获得了第 ${p} 名！`,
    raceAgain: '再来一局',
    results: '比赛结果',
    bestLap: '最快单圈',
    totalTime: '总用时',
    kmh: '公里/时',
    itemHint: 'E / 点击',
    paused: '已暂停 —— 按 P 继续',
    shortcutSign: '近道',
  },
};

export const T = STRINGS[LANG];

/** "1st" / "2nd" … in English, "第1名" style handled by callers in Chinese. */
export function placeLabel(place) {
  if (LANG === 'zh') return `第${place}名`;
  return `${place}${T.placeSuffix[place - 1] || 'th'}`;
}

/** Seconds -> "1:23.45" race-clock format. */
export function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Shortest signed angle from a to b, in (-PI, PI]. */
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
