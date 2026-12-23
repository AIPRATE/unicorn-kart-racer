// The circuit: a closed Catmull-Rom spline through hand-placed control points,
// sampled into a centerline every other system measures against (AI steering,
// lap counting, off-track checks, the minimap). The static scenery — grass,
// kerbs, asphalt, grandstand, trees — is pre-rendered once to an offscreen
// canvas so the per-frame draw is a single blit plus the moving parts.

import { WORLD, TRACK_HALF, KERB_HALF, T, clamp } from './config.js';

// Control points, clockwise from the start straight along the bottom.
// The shape: a fast bottom straight, a sweeping right-hander, a hairpin at
// top-right, an S-bend across the top (with the dirt shortcut cutting it),
// then a flowing left side back to the start.
const CONTROL = [
  [620, 1620], [1250, 1680], [1850, 1620], [2280, 1420], [2430, 1060],
  [2180, 820], [2380, 540], [2080, 310], [1620, 390], [1360, 660],
  [1060, 520], [820, 300], [470, 390], [360, 760], [610, 1010], [430, 1330],
];

const SAMPLES_PER_SEGMENT = 44;

/** Catmull-Rom interpolation between p1 and p2 with neighbours p0, p3. */
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centerline: points with heading, normal and curvature. */
function buildCenterline() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT);
      pts.push({ x, y });
    }
  }
  const m = pts.length;
  for (let i = 0; i < m; i++) {
    const a = pts[(i - 1 + m) % m], b = pts[(i + 1) % m];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / len; pts[i].ty = dy / len;      // tangent (direction of travel)
    pts[i].nx = -pts[i].ty; pts[i].ny = pts[i].tx;   // left normal
    pts[i].angle = Math.atan2(dy, dx);
  }
  for (let i = 0; i < m; i++) {
    const a = pts[(i - 6 + m) % m], b = pts[(i + 6) % m];
    let d = b.angle - a.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    pts[i].curve = Math.abs(d); // how much the road bends here; AI brakes for it
  }
  return pts;
}

export const CENTERLINE = buildCenterline();
export const N = CENTERLINE.length;
// The start/finish line sits on the bottom straight, a little past CONTROL[0].
export const START_INDEX = 26;

/** Centerline point `ahead` samples past index i, offset sideways by `lat`. */
export function trackPoint(i, ahead = 0, lat = 0) {
  const p = CENTERLINE[((i + ahead) % N + N) % N];
  return { x: p.x + p.nx * lat, y: p.y + p.ny * lat, angle: p.angle, curve: p.curve };
}

/**
 * Nearest centerline index to (x, y), searching a window around `hint` so a
 * kart on one straight never snaps to the parallel straight beside it.
 * Returns { index, dist } with dist signed by side of the road.
 */
export function nearestOnTrack(x, y, hint = -1) {
  let best = 0, bestD2 = Infinity;
  const search = (i) => {
    const p = CENTERLINE[((i % N) + N) % N];
    const d2 = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d2 < bestD2) { bestD2 = d2; best = ((i % N) + N) % N; }
  };
  if (hint < 0) { for (let i = 0; i < N; i += 2) search(i); }
  else for (let i = hint - 70; i <= hint + 70; i++) search(i);
  const p = CENTERLINE[best];
  const side = Math.sign((x - p.x) * p.nx + (y - p.y) * p.ny) || 1;
  return { index: best, dist: Math.sqrt(bestD2) * side };
}

// The dirt shortcut: a chord cutting the S-bend dip near the top of the
// circuit. Quicker than grass, slower than asphalt, and the AI never takes
// it — finding it is the player's edge.
export const SHORTCUT = [
  [1560, 470], [1180, 560], [1010, 470], [1330, 330], [1620, 330],
];

function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** What surface is under (x, y): 'road' | 'kerb' | 'dirt' | 'grass'. */
export function surfaceAt(x, y, hint = -1) {
  const { dist } = nearestOnTrack(x, y, hint);
  const ad = Math.abs(dist);
  if (ad <= TRACK_HALF) return 'road';
  if (ad <= KERB_HALF) return 'kerb';
  if (pointInPolygon(x, y, SHORTCUT)) return 'dirt';
  return 'grass';
}

// Item-box rows: three boxes across the road at four places around the lap.
export const ITEM_ROWS = [120, 300, 470, 620].map((idx) =>
  [-80, 0, 80].map((lat) => ({ ...trackPoint(idx, 0, lat), row: idx })));

// ---------------------------------------------------------------------------
// Static scenery, pre-rendered once.
// ---------------------------------------------------------------------------

function strokeCenterline(ctx, width, style, dash = null) {
  ctx.beginPath();
  CENTERLINE.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawTree(ctx, x, y, r, hue) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x + r * 0.25, y + r * 0.35, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${hue}, 55%, 30%)`;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${hue}, 60%, 40%)`;
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.65, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${hue}, 65%, 52%)`;
  ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.4, r * 0.35, 0, Math.PI * 2); ctx.fill();
}

/** Deterministic pseudo-random from a seed, so scenery is stable per load. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function drawGrandstand(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(-215, -58, 440, 128);
  // Tiered seats full of colourful crowd dots.
  const rand = seeded(777);
  const crowd = ['#ff5fa2', '#29b6f6', '#ffee58', '#66bb6a', '#ab47bc', '#ff7043', '#ffffff'];
  for (let row = 0; row < 5; row++) {
    ctx.fillStyle = ['#eceff1', '#cfd8dc', '#b0bec5', '#90a4ae', '#78909c'][row];
    ctx.fillRect(-220, -70 + row * 26, 440, 26);
    for (let i = 0; i < 44; i++) {
      ctx.fillStyle = crowd[Math.floor(rand() * crowd.length)];
      ctx.beginPath();
      ctx.arc(-208 + i * 9.6 + rand() * 4, -57 + row * 26 + rand() * 6, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Striped canopy roof.
  for (let i = 0; i < 11; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#e91e63';
    ctx.fillRect(-230 + i * 42, -104, 42, 36);
  }
  ctx.restore();
}

function drawStartLine(ctx) {
  const p = CENTERLINE[START_INDEX];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const sq = 25, rows = 2, cols = Math.floor((TRACK_HALF * 2) / sq);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#212121' : '#ffffff';
      ctx.fillRect(-sq + r * sq, -TRACK_HALF + c * sq, sq, sq);
    }
  }
  ctx.restore();
}

function drawGridSlots(ctx) {
  // Painted grid boxes behind the start line, two columns of four.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  for (let slot = 0; slot < 8; slot++) {
    const back = 55 + Math.floor(slot / 2) * 95;
    const lat = slot % 2 === 0 ? -72 : 72;
    const p = trackPoint(START_INDEX, -Math.round(back / 14), lat);
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.strokeRect(-42, -30, 84, 60);
    ctx.restore();
  }
}

/** Render the whole static circuit to an offscreen canvas (called once). */
export function renderStaticTrack() {
  const c = document.createElement('canvas');
  c.width = WORLD.w; c.height = WORLD.h;
  const ctx = c.getContext('2d');
  const rand = seeded(20261223);

  // Mown grass: alternating diagonal bands of green.
  ctx.fillStyle = '#58b368';
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = '#4da75f';
  for (let x = -WORLD.h; x < WORLD.w; x += 220) {
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 110, 0);
    ctx.lineTo(x + 110 + WORLD.h, WORLD.h); ctx.lineTo(x + WORLD.h, WORLD.h);
    ctx.closePath(); ctx.fill();
  }
  // Flower speckles and grass tufts away from the road.
  for (let i = 0; i < 900; i++) {
    const x = rand() * WORLD.w, y = rand() * WORLD.h;
    if (Math.abs(nearestOnTrack(x, y).dist) < KERB_HALF + 26) continue;
    ctx.fillStyle = ['#fff59d', '#f8bbd0', '#ffffff', '#c5e1a5'][Math.floor(rand() * 4)];
    ctx.beginPath(); ctx.arc(x, y, 3 + rand() * 3, 0, Math.PI * 2); ctx.fill();
  }

  // The dirt shortcut, drawn under the road edges so it reads as a cut.
  ctx.beginPath();
  SHORTCUT.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = '#c49a63'; ctx.fill();
  ctx.strokeStyle = '#a97e4c'; ctx.lineWidth = 8; ctx.stroke();
  for (let i = 0; i < 130; i++) {
    const x = 1000 + rand() * 650, y = 320 + rand() * 260;
    if (!pointInPolygon(x, y, SHORTCUT)) continue;
    ctx.fillStyle = rand() > 0.5 ? '#b3895a' : '#d3ab74';
    ctx.beginPath(); ctx.arc(x, y, 4 + rand() * 7, 0, Math.PI * 2); ctx.fill();
  }
  // Shortcut sign at the entry.
  ctx.save();
  ctx.translate(1645, 455); ctx.rotate(0.5);
  ctx.fillStyle = '#6d4c41'; ctx.fillRect(-5, 0, 10, 46);
  ctx.fillStyle = '#ffca28';
  ctx.beginPath(); ctx.roundRect(-86, -52, 172, 54, 10); ctx.fill();
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = '#4e342e';
  ctx.font = 'bold 30px "Arial Rounded MT Bold", Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`${T.shortcutSign} ➜`, 0, -24);
  ctx.restore();

  // Kerbs: white base ring, then red dashes over it.
  strokeCenterline(ctx, KERB_HALF * 2, '#f5f5f5');
  strokeCenterline(ctx, KERB_HALF * 2, '#e53935', [46, 46]);
  // Asphalt with a soft inner shading pass.
  strokeCenterline(ctx, TRACK_HALF * 2, '#4a4f5a');
  strokeCenterline(ctx, TRACK_HALF * 2 - 26, '#565c68');
  // Edge lines and a dashed centre line.
  strokeCenterline(ctx, 7, 'rgba(255,255,255,0.9)', null);
  ctx.save();
  ctx.translate(0, 0);
  ctx.restore();
  drawEdgeLines(ctx);
  strokeCenterline(ctx, 6, 'rgba(255,235,59,0.55)', [34, 40]);

  drawStartLine(ctx);
  drawGridSlots(ctx);

  // Grandstand overlooking the start straight, plus tyre stacks on corners.
  const gs = trackPoint(START_INDEX, 6, -330);
  drawGrandstand(ctx, gs.x, gs.y, gs.angle);
  for (const idx of [210, 262, 352, 520, 668]) {
    for (const lat of [KERB_HALF + 42, -(KERB_HALF + 42)]) {
      const p = trackPoint(idx, 0, lat);
      for (let s = 0; s < 3; s++) {
        ctx.fillStyle = s % 2 ? '#ffffff' : '#e53935';
        ctx.beginPath(); ctx.arc(p.x, p.y, 26 - s * 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#37474f';
        ctx.beginPath(); ctx.arc(p.x, p.y, 12 - s * 2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // Trees scattered off-road, denser in the infield.
  for (let i = 0; i < 150; i++) {
    const x = 60 + rand() * (WORLD.w - 120), y = 60 + rand() * (WORLD.h - 120);
    if (Math.abs(nearestOnTrack(x, y).dist) < KERB_HALF + 70) continue;
    if (pointInPolygon(x, y, SHORTCUT)) continue;
    drawTree(ctx, x, y, 26 + rand() * 30, 105 + rand() * 40);
  }
  // A pond in the infield with a sandy rim.
  ctx.fillStyle = '#ffe0b2';
  ctx.beginPath(); ctx.ellipse(1450, 1080, 300, 185, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath(); ctx.ellipse(1450, 1080, 272, 160, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(1360, 1030, 110, 34, 0.2, 0, Math.PI * 2); ctx.fill();
  return c;
}

function drawEdgeLines(ctx) {
  for (const side of [1, -1]) {
    ctx.beginPath();
    CENTERLINE.forEach((p, i) => {
      const x = p.x + p.nx * side * (TRACK_HALF - 9);
      const y = p.y + p.ny * side * (TRACK_HALF - 9);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 6;
    ctx.stroke();
  }
}

/**
 * The rainbow arch over the start/finish line, drawn after the karts each
 * frame so racers pass underneath it. Pillars sit on both kerbs.
 */
export function drawRainbowArch(ctx) {
  const p = CENTERLINE[START_INDEX];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const bands = ['#ef5350', '#ffa726', '#ffee58', '#66bb6a', '#42a5f5', '#ab47bc'];
  bands.forEach((color, i) => {
    ctx.fillStyle = color;
    const inset = i * 15;
    ctx.fillRect(-34 + inset * 0.4, -KERB_HALF - 46 + inset, 68 - inset * 0.8, (KERB_HALF + 46 - inset) * 2);
  });
  // White banner across the middle with the race name.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.roundRect(-46, -190, 92, 380, 18); ctx.fill();
  ctx.strokeStyle = '#e91e63'; ctx.lineWidth = 6; ctx.stroke();
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#c2185b';
  ctx.font = 'bold 44px "Arial Rounded MT Bold", Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('UNICORN KART GP', 0, 2);
  ctx.restore();
  // Pillar feet with stars.
  for (const side of [1, -1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, side * (KERB_HALF + 40), 40, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffca28';
    drawStar(ctx, 0, side * (KERB_HALF + 40), 26, 12);
  }
  ctx.restore();
}

/** A five-pointed star path, filled with the current fillStyle. */
export function drawStar(ctx, x, y, rOuter, rInner, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = rot + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

/** Minimap outline points scaled into a box, for the HUD. */
export function minimapPoints(boxW, boxH) {
  const sx = boxW / WORLD.w, sy = boxH / WORLD.h;
  return CENTERLINE.filter((_, i) => i % 6 === 0)
    .map((p) => ({ x: p.x * sx, y: p.y * sy }));
}

export const clampToWorld = (v, max) => clamp(v, 40, max - 40);
