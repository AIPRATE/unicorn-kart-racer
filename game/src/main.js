// Final polish (main session): checked all three screenshots one by one —
// start grid, drift-boost action and the 1st-place podium each read at a
// glance with big karts and a full frame, so no re-shoot was needed.
// Unicorn Kart GP — game loop and race direction. States: title (logo over
// the start grid), countdown (3·2·1·GO under the rainbow arch), race
// (3 laps, 8 racers, items, drift boosts), finish (podium + results).
// Keyboard drives, the mouse clicks buttons and fires items. A ?shot=
// query poses the game for screenshots: start | play | end.

import { RACERS, TOTAL_LAPS, WORLD, T, LANG, clamp, formatTime, placeLabel } from './config.js';
import { CENTERLINE, N, START_INDEX, ITEM_ROWS, renderStaticTrack, drawRainbowArch, trackPoint } from './track.js';
import { Kart, aiInput, collideKarts, checkBananas } from './karts.js';
import { drawKart, drawItemBox, drawBanana, drawHUD, drawButton, drawLogo, drawPodium, bigText, Particles, FONT } from './render.js';
import { unlockAudio, sfx, setEngine } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let viewW = 1280, viewH = 800, dpr = 1;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  viewW = window.innerWidth; viewH = window.innerHeight;
  canvas.width = viewW * dpr; canvas.height = viewH * dpr;
}
window.addEventListener('resize', resize);
resize();

const staticTrack = renderStaticTrack();
const particles = new Particles();
const CONFETTI = ['#ff5fa2', '#ffd54f', '#4fc3f7', '#81c784', '#ba68c8', '#ff8a65'];

// ---------------------------------------------------------------------------
// Race state
// ---------------------------------------------------------------------------

let state = 'title'; // title | countdown | race | finish
let karts = [];
let player = null;
let bananas = [];
let itemBoxes = [];
let raceTime = 0;
let countdownT = 0;
let lastCount = 4;
let banner = null;
let paused = false;
let finishT = 0;
let wrongWayT = 0;
let camX = WORLD.w / 2, camY = WORLD.h / 2, camScale = 0.6;
let startButton = null, againButton = null;
const mouse = { x: -99, y: -99 };

function resetRace() {
  // Player starts 4th on the grid: a pack ahead to chase, mirrors full.
  const slots = [3, 0, 1, 2, 4, 5, 6, 7];
  karts = RACERS.map((racer, i) => new Kart(racer, slots[i], i === 0));
  player = karts[0];
  bananas = [];
  itemBoxes = ITEM_ROWS.flat().map((b) => ({ ...b, active: true, respawn: 0 }));
  raceTime = 0;
  banner = null;
  wrongWayT = 0;
  particles.list.length = 0;
  updatePlaces();
  snapCameraToGrid();
}

function snapCameraToGrid() {
  const p = CENTERLINE[START_INDEX];
  camX = p.x + 60; camY = p.y - 40; camScale = 0.78;
}

function startCountdown() {
  resetRace();
  state = 'countdown';
  countdownT = 3.9;
  lastCount = 4;
  unlockAudio();
  announce(T.title);
}

function announce(text) { if (statusEl) statusEl.textContent = text; }

function updatePlaces() {
  const sorted = [...karts].sort((a, b) => {
    if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
    if (a.finishTime !== null) return -1;
    if (b.finishTime !== null) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((k, i) => { k.place = i + 1; });
  return sorted;
}

// ---------------------------------------------------------------------------
// Input: WASD/arrows drive, Shift/Space drift, E or click uses the item.
// ---------------------------------------------------------------------------

const keys = new Set();
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  unlockAudio();
  if (k === 'enter' && state === 'title') startCountdown();
  else if ((k === 'enter' || k === 'r') && state === 'finish' && finishT > 0.8) startCountdown();
  else if (k === 'p' && state === 'race') paused = !paused;
  else if ((k === 'e' || k === 'f') && state === 'race' && !keys.has(k)) usePlayerItem();
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener('mousedown', (e) => {
  unlockAudio();
  mouse.x = e.clientX; mouse.y = e.clientY;
  const hit = (r) => r && mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h;
  if (state === 'title' && hit(startButton)) { sfx.click(); startCountdown(); }
  else if (state === 'finish' && finishT > 0.8 && hit(againButton)) { sfx.click(); startCountdown(); }
  else if (state === 'race') usePlayerItem();
});

function playerInput() {
  const up = keys.has('w') || keys.has('arrowup');
  const down = keys.has('s') || keys.has('arrowdown');
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: keys.has('shift') || keys.has(' '),
  };
}

function usePlayerItem() {
  if (!player || paused) return;
  const events = [];
  const banana = player.useItem(events);
  if (banana) bananas.push(banana);
  handleEvents(events);
}

// ---------------------------------------------------------------------------
// Events -> sound + particles (only the player's are loud)
// ---------------------------------------------------------------------------

function handleEvents(events) {
  for (const ev of events) {
    const k = ev.kart;
    const mine = k.isPlayer;
    if (ev.type === 'boost' || ev.type === 'driftBoost') {
      if (mine) (ev.type === 'boost' ? sfx.boost : sfx.driftBoost)();
      particles.burst(k.x, k.y, ['#ffd54f', '#ff8a65', '#fff59d'], 14, 200);
    } else if (ev.type === 'star') {
      if (mine) sfx.star();
      particles.burst(k.x, k.y, CONFETTI, 30, 300);
    } else if (ev.type === 'spin') {
      if (mine) sfx.spin();
      particles.burst(k.x, k.y - 20, ['#ffeb3b', '#ffffff'], 12, 170);
    } else if (ev.type === 'bump') {
      if (mine) sfx.bump();
    } else if (ev.type === 'banana') {
      if (mine) sfx.banana();
    } else if (ev.type === 'itemReady' && mine) {
      sfx.itemReady();
    }
  }
}

// ---------------------------------------------------------------------------
// Simulation step
// ---------------------------------------------------------------------------

function stepRace(dt) {
  raceTime += dt;
  const events = [];
  const input = playerInput();

  for (const kart of karts) {
    let inp;
    if (kart.isPlayer) inp = input;
    else {
      inp = aiInput(kart, dt, player.progress, bananas);
      // Rivals use their items after a beat, bananas mostly on straights.
      kart.itemCooldown -= dt;
      if (kart.item && kart.itemCooldown <= 0 && kart.spin <= 0) {
        const banana = kart.useItem(events);
        if (banana) bananas.push(banana);
        kart.itemCooldown = 5 + Math.random() * 6;
      }
    }
    const lapBefore = kart.lap;
    kart.update(dt, inp, events);

    // Lap bookkeeping from unwrapped progress (0 = first crossing the line).
    const lapNow = clamp(Math.floor(kart.progress / N) + 1, 1, TOTAL_LAPS);
    if (lapNow > lapBefore) {
      const lapTime = raceTime - kart.lapStart;
      if (kart.lapStart > 0) kart.bestLap = Math.min(kart.bestLap, lapTime);
      kart.lapStart = raceTime;
      kart.lap = lapNow;
      if (kart.isPlayer) {
        if (lapNow === TOTAL_LAPS) { banner = { text: T.finalLap, until: perfT + 2.2, color: '#ffd54f' }; sfx.finalLap(); }
        else { banner = { text: `${T.lap} ${lapNow}/${TOTAL_LAPS}`, until: perfT + 1.6, color: '#ffffff' }; sfx.lap(); }
        particles.burst(kart.x, kart.y, CONFETTI, 24, 280);
      }
    }
    if (kart.finishTime === null && kart.progress >= TOTAL_LAPS * N) {
      kart.finishTime = raceTime;
      if (kart.isPlayer) finishRace();
    }

    // Surface and drift particles.
    if (kart.speed > 180 && Math.random() < 0.55) {
      const bx = kart.x - Math.cos(kart.angle) * 30, by = kart.y - Math.sin(kart.angle) * 30;
      if (kart.drifting) particles.spawn(bx, by, { color: 'rgba(240,240,240,0.8)', size: 8, life: 0.55, grow: 26, vx: -kart.vx * 0.12, vy: -kart.vy * 0.12 });
      else if (kart.surface === 'grass') particles.spawn(bx, by, { color: '#7cb342', size: 6, life: 0.5, grow: 12 });
      else if (kart.surface === 'dirt') particles.spawn(bx, by, { color: '#b3895a', size: 7, life: 0.6, grow: 16 });
      if (kart.boost > 0 || kart.star > 0) {
        particles.spawn(bx, by, { color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)], size: 6, life: 0.45, shape: 'star', vx: -kart.vx * 0.25, vy: -kart.vy * 0.25 });
      }
    }
  }

  collideKarts(karts, events);
  checkBananas(karts, bananas, dt, events);

  // Item boxes: pickup starts the roulette; boxes respawn after 6 seconds.
  for (const box of itemBoxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of karts) {
      if (kart.item || kart.roulette > 0 || kart.spin > 0) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 48) {
        box.active = false;
        box.respawn = 6;
        kart.roulette = 0.85;
        if (kart.isPlayer) sfx.pickup();
        particles.burst(box.x, box.y, ['#ffffff', '#ffd54f', '#81d4fa'], 16, 220);
        break;
      }
    }
  }

  updatePlaces();

  // Wrong-way detection for the player.
  const p = CENTERLINE[player.trackIndex];
  const facing = Math.cos(player.angle) * p.tx + Math.sin(player.angle) * p.ty;
  wrongWayT = facing < -0.45 && player.speed > 90 ? wrongWayT + dt : 0;

  handleEvents(events);
  setEngine(clamp(player.speed / 780, 0, 1), true);
}

function finishRace() {
  state = 'finish';
  finishT = 0;
  updatePlaces();
  sfx.finish();
  setEngine(0, false);
  announce(player.place === 1 ? T.finishFirst : T.finish(placeLabel(player.place)));
  for (let i = 0; i < 5; i++) {
    particles.burst(player.x + (Math.random() - 0.5) * 500, player.y - 120 + Math.random() * 160, CONFETTI, 40, 380);
  }
}

// ---------------------------------------------------------------------------
// Camera and rendering
// ---------------------------------------------------------------------------

function updateCamera(dt) {
  let tx, ty, ts;
  if (state === 'title' || state === 'countdown') {
    const p = CENTERLINE[START_INDEX];
    tx = p.x + 130; ty = p.y - 30;
    ts = state === 'title' ? 0.72 : 0.86;
    if (state === 'title') tx += Math.sin(perfT * 0.16) * 260; // slow pan over the grid
  } else {
    tx = player.x + player.vx * 0.34;
    ty = player.y + player.vy * 0.34;
    ts = clamp(Math.min(viewW / 1420, viewH / 920), 0.5, 1.05);
    if (player.boost > 0 || player.star > 0) ts *= 0.94; // pull back a touch at speed
  }
  const k = Math.min(1, dt * (state === 'race' ? 4.2 : 2.2));
  camX += (tx - camX) * k;
  camY += (ty - camY) * k;
  camScale += (ts - camScale) * Math.min(1, dt * 2.4);
  const halfW = viewW / (2 * camScale), halfH = viewH / (2 * camScale);
  camX = clamp(camX, Math.min(halfW, WORLD.w / 2), Math.max(WORLD.w - halfW, WORLD.w / 2));
  camY = clamp(camY, Math.min(halfH, WORLD.h / 2), Math.max(WORLD.h - halfH, WORLD.h / 2));
}

function drawWorld(t) {
  ctx.save();
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(camScale, camScale);
  ctx.translate(-camX, -camY);
  ctx.drawImage(staticTrack, 0, 0);
  for (const box of itemBoxes) drawItemBox(ctx, box, t);
  for (const b of bananas) drawBanana(ctx, b, t);
  // Karts sorted by y so overlaps look right.
  for (const kart of [...karts].sort((a, b) => a.y - b.y)) drawKart(ctx, kart, t);
  particles.draw(ctx);
  drawRainbowArch(ctx); // overhead: racers pass underneath
  ctx.restore();
}

function drawTitle(t) {
  // Soft vignette so the logo pops over the sunny circuit.
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, 'rgba(43,16,85,0.55)');
  grad.addColorStop(0.45, 'rgba(43,16,85,0.12)');
  grad.addColorStop(1, 'rgba(43,16,85,0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);

  drawLogo(ctx, viewW / 2, viewH * 0.20, clamp(viewW / 1280, 0.62, 1.05));
  bigText(ctx, T.subtitle, viewW / 2, viewH * 0.20 + 128 * clamp(viewW / 1280, 0.62, 1.05), 30, '#ffe082');

  const hover = startButton && mouse.x >= startButton.x && mouse.x <= startButton.x + startButton.w
    && mouse.y >= startButton.y && mouse.y <= startButton.y + startButton.h;
  startButton = drawButton(ctx, `🏁 ${T.start}`, viewW / 2, viewH * 0.56, 380, 84, hover, t);

  // Controls card.
  const cardW = Math.min(760, viewW - 60), cardH = 196;
  const cx = viewW / 2 - cardW / 2, cy = viewH * 0.66;
  ctx.fillStyle = 'rgba(30,18,64,0.78)';
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(cx, cy, cardW, cardH, 20); ctx.fill(); ctx.stroke();
  T.controls.forEach((line, i) => {
    bigText(ctx, line, viewW / 2, cy + 34 + i * 36, LANG === 'zh' ? 23 : 21, i === 4 ? '#a5d6a7' : '#ffffff');
  });
}

function drawCountdown(t) {
  drawHUD(ctx, hudState(), viewW, viewH, t);
  const n = Math.ceil(countdownT - 0.9);
  if (countdownT > 0.9 && n >= 1 && n <= 3) {
    const frac = (countdownT - 0.9) % 1;
    const scale = 1 + (1 - frac) * 0.35;
    ctx.save();
    ctx.translate(viewW / 2, viewH * 0.34); ctx.scale(scale, scale);
    // Traffic-light dots.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < 4 - n ? '#ff1744' : 'rgba(255,255,255,0.35)';
      ctx.strokeStyle = 'rgba(38,20,60,0.9)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc((i - 1) * 92, -118, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    bigText(ctx, `${n}`, 0, 26, 170, '#ffffff');
    ctx.restore();
  } else if (countdownT > 0) {
    ctx.save();
    ctx.translate(viewW / 2, viewH * 0.34);
    const scale = 1 + (0.9 - countdownT) * 0.5;
    ctx.scale(scale, scale);
    bigText(ctx, T.go, 0, 0, 150, '#69f0ae');
    ctx.restore();
  }
}

function hudState() {
  return { player, karts, raceTime, banner, wrongWay: wrongWayT > 0.45 };
}

function drawFinish(t) {
  // Dim the track, keep confetti falling in screen space.
  ctx.fillStyle = 'rgba(43,16,85,0.52)';
  ctx.fillRect(0, 0, viewW, viewH);
  const standings = updatePlaces();
  const headline = player.place === 1 ? T.finishFirst : T.finish(placeLabel(player.place));
  const pop = clamp(finishT * 2.4, 0, 1);
  ctx.save();
  ctx.translate(viewW / 2, viewH * 0.13);
  ctx.scale(0.6 + pop * 0.4, 0.6 + pop * 0.4);
  bigText(ctx, headline, 0, 0, 76, player.place === 1 ? '#ffd54f' : '#ffffff');
  ctx.restore();
  bigText(ctx, `${T.totalTime} ${formatTime(player.finishTime ?? raceTime)}   ·   ${T.bestLap} ${formatTime(player.bestLap)}`,
    viewW / 2, viewH * 0.13 + 62, 27, '#b3e5fc');
  drawPodium(ctx, standings, player, viewW / 2, viewH * 0.72, t);
  const hover = againButton && mouse.x >= againButton.x && mouse.x <= againButton.x + againButton.w
    && mouse.y >= againButton.y && mouse.y <= againButton.y + againButton.h;
  againButton = drawButton(ctx, `↻ ${T.raceAgain}`, viewW / 2, viewH * 0.90, 340, 76, hover, t);
  if (Math.random() < 0.3) {
    particles.spawn(camX + (Math.random() - 0.5) * viewW / camScale, camY - viewH / (2 * camScale),
      { color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)], size: 8, life: 2.4, shape: 'rect', gravity: 130, vy: 40 });
  }
}

// ---------------------------------------------------------------------------
// Screenshot poses (?shot=start|play|end): the same scenes the entry's
// screenshots show, posed deterministically so anyone can re-render them.
// ---------------------------------------------------------------------------

function setupShot(kind) {
  resetRace();
  if (kind === 'start') {
    state = 'countdown';
    countdownT = 0.75; // GO! just flashed, grid under the arch
    raceTime = 0;
  } else if (kind === 'play') {
    state = 'race';
    raceTime = 74.32;
    // Player mid-drift-boost on the top-right hairpin approach, 2nd on lap 2.
    const spots = [
      { idx: 268, lat: -30, lap: 2 }, { idx: 282, lat: 55, lap: 2 },
      { idx: 252, lat: 70, lap: 2 }, { idx: 240, lat: -75, lap: 2 },
      { idx: 228, lat: 30, lap: 2 }, { idx: 214, lat: -40, lap: 2 },
      { idx: 200, lat: 80, lap: 2 }, { idx: 186, lat: -70, lap: 1 },
    ];
    karts.forEach((kart, i) => {
      const s = spots[i];
      const p = trackPoint(s.idx, 0, s.lat);
      kart.x = p.x; kart.y = p.y; kart.angle = p.angle - (i === 0 ? 0.42 : 0.05);
      kart.vx = Math.cos(p.angle) * 620; kart.vy = Math.sin(p.angle) * 620;
      kart.trackIndex = s.idx;
      kart.progress = (s.lap - 1) * N + ((s.idx - START_INDEX + N) % N);
      kart.lap = s.lap;
    });
    player.boost = 0.9; player.drifting = true; player.driftCharge = 1;
    player.item = 'star';
    bananas = [{ x: player.x + 190, y: player.y + 60, owner: karts[2], age: 3 }];
    updatePlaces();
    camX = player.x + 120; camY = player.y; camScale = 0.92;
  } else if (kind === 'end') {
    state = 'finish';
    finishT = 2;
    raceTime = 168.45;
    const order = [0, 1, 2, 3, 4, 5, 6, 7];
    order.forEach((ki, rank) => {
      const kart = karts[ki];
      const p = trackPoint(START_INDEX + 30 - rank * 16, 0, (rank % 2 ? 70 : -70));
      kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
      kart.progress = TOTAL_LAPS * N + (8 - rank) * 40;
      kart.lap = TOTAL_LAPS;
      kart.finishTime = rank === 0 ? 168.45 : 168.45 + rank * 2.7;
      kart.bestLap = 54.2 + rank * 1.3;
    });
    player.bestLap = 54.2;
    updatePlaces();
    const p = CENTERLINE[START_INDEX];
    camX = p.x + 80; camY = p.y - 20; camScale = 0.8;
    for (let i = 0; i < 90; i++) {
      particles.spawn(camX + (Math.random() - 0.5) * 1300, camY + (Math.random() - 0.5) * 700,
        { color: CONFETTI[i % CONFETTI.length], size: 7 + Math.random() * 6, life: 3, shape: i % 3 ? 'rect' : 'star', gravity: 90 });
    }
  }
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------

let perfT = 0;
let lastTs = performance.now();

function frame(ts) {
  requestAnimationFrame(frame);
  const dt = clamp((ts - lastTs) / 1000, 0, 1 / 30);
  lastTs = ts;
  perfT += dt;
  const t = perfT;

  if (!paused) {
    if (state === 'countdown') {
      countdownT -= dt;
      const n = Math.ceil(countdownT - 0.9);
      if (n !== lastCount && n >= 1 && n <= 3) { lastCount = n; sfx.countBeep(); }
      if (countdownT <= 0.9 && lastCount !== 0) { lastCount = 0; sfx.goBeep(); }
      if (countdownT <= 0) { state = 'race'; raceTime = 0; for (const k of karts) k.lapStart = 0; }
      // Karts rev on the grid: exhaust puffs while waiting.
      if (Math.random() < 0.5) {
        const k = karts[Math.floor(Math.random() * karts.length)];
        particles.spawn(k.x - Math.cos(k.angle) * 40, k.y - Math.sin(k.angle) * 40,
          { color: 'rgba(240,240,240,0.75)', size: 6, life: 0.5, grow: 22, vx: -Math.cos(k.angle) * 90, vy: -Math.sin(k.angle) * 90 });
      }
    } else if (state === 'race') {
      stepRace(dt);
    } else if (state === 'finish') {
      finishT += dt;
      // Rivals keep cruising past the line behind the podium.
      const events = [];
      for (const kart of karts) {
        if (!kart.isPlayer) kart.update(dt, aiInput(kart, dt, player.progress, bananas), events);
        else { kart.vx *= Math.exp(-1.2 * dt); kart.vy *= Math.exp(-1.2 * dt); kart.x += kart.vx * dt; kart.y += kart.vy * dt; }
      }
      updatePlaces();
    }
    particles.update(dt);
    updateCamera(dt);
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#58b368';
  ctx.fillRect(0, 0, viewW, viewH);
  drawWorld(t);
  if (state === 'title') drawTitle(t);
  else if (state === 'countdown') drawCountdown(t);
  else if (state === 'race') drawHUD(ctx, hudState(), viewW, viewH, t);
  else if (state === 'finish') drawFinish(t);
  if (paused) {
    ctx.fillStyle = 'rgba(30,18,64,0.55)';
    ctx.fillRect(0, 0, viewW, viewH);
    bigText(ctx, T.paused, viewW / 2, viewH / 2, 44, '#ffffff');
  }
  ctx.font = `16px ${FONT}`; // keep the font warm for emoji item icons
}

resetRace();
const shot = new URLSearchParams(location.search).get('shot');
if (shot) setupShot(shot);
requestAnimationFrame(frame);
