// All drawing: karts with their animal drivers, item boxes, bananas,
// particles, and the HUD (lap counter, big position, minimap, speedometer,
// item slot) plus the title, countdown and podium screens. Everything is
// drawn with canvas shapes — no image files — in a saturated, chunky style
// that stays readable when a screenshot is shrunk to a thumbnail.

import { T, LANG, ITEMS, TOTAL_LAPS, clamp, formatTime, placeLabel } from './config.js';
import { drawStar, minimapPoints } from './track.js';

export const FONT = '"Arial Rounded MT Bold", "PingFang SC", "Microsoft YaHei", Arial, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Outlined display text: white fill, dark outline, readable on anything. */
export function bigText(ctx, text, x, y, size, fill = '#ffffff', align = 'center') {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, size / 7);
  ctx.strokeStyle = 'rgba(38,20,60,0.9)';
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

// ---------------------------------------------------------------------------
// Karts and drivers (top-down, facing +x before rotation)
// ---------------------------------------------------------------------------

function drawDriverHead(ctx, racer, t) {
  // Hair back layer (the unicorn driver's long pink hair flows behind).
  if (racer.horn) {
    ctx.fillStyle = racer.hair;
    ctx.beginPath(); ctx.ellipse(-16, 0, 17, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-26, 7, 11, 8, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-26, -7, 11, 8, -0.5, 0, Math.PI * 2); ctx.fill();
  }
  // Ears for the animal rivals.
  ctx.fillStyle = racer.hair;
  if (racer.ears === 'rabbit') {
    for (const s of [1, -1]) {
      ctx.save(); ctx.translate(-4, s * 8); ctx.rotate(s * 0.35 + Math.sin(t * 9 + s) * 0.08);
      ctx.beginPath(); ctx.ellipse(-13, 0, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8bbd0';
      ctx.beginPath(); ctx.ellipse(-13, 0, 9, 2.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore(); ctx.fillStyle = racer.hair;
    }
  } else if (racer.ears === 'cat' || racer.ears === 'bear') {
    for (const s of [1, -1]) {
      ctx.beginPath(); ctx.arc(-3, s * 12, racer.ears === 'cat' ? 6 : 7.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (racer.ears === 'frog') {
    for (const s of [1, -1]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(8, s * 10, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#212121';
      ctx.beginPath(); ctx.arc(10, s * 10, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Face.
  ctx.fillStyle = racer.skin;
  ctx.beginPath(); ctx.arc(0, 0, 14.5, 0, Math.PI * 2); ctx.fill();
  // Hair cap.
  ctx.fillStyle = racer.hair;
  ctx.beginPath(); ctx.arc(-3.5, 0, 13.5, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-10, 0, 8.5, 13.5, 0, 0, Math.PI * 2); ctx.fill();
  if (racer.horn) {
    // Unicorn horn + a star hair clip.
    ctx.fillStyle = '#ffd54f';
    ctx.strokeStyle = '#f9a825'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, -4); ctx.lineTo(26, 0); ctx.lineTo(6, 4); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffeb3b';
    drawStar(ctx, -2, -11, 6, 2.8);
  }
  // Eyes (blue for the unicorn driver), looking where the kart goes.
  const eye = racer.horn ? '#1565c0' : '#263238';
  for (const s of [1, -1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(8, s * 5.5, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = eye;
    ctx.beginPath(); ctx.arc(9.2, s * 5.5, 2.1, 0, Math.PI * 2); ctx.fill();
  }
  // Cheeks and a determined little mouth.
  ctx.fillStyle = 'rgba(255,105,160,0.55)';
  for (const s of [1, -1]) { ctx.beginPath(); ctx.arc(6, s * 10, 3.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(11, 0, 3.4, -0.7, 0.7); ctx.stroke();
}

/**
 * One kart: chunky body, four wheels (front pair steers), spoiler, exhausts
 * with boost flames, driver on top, plus Starlight sparkle / spin stars.
 */
export function drawKart(ctx, kart, t) {
  const { racer } = kart;
  ctx.save();
  ctx.translate(kart.x, kart.y);

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(4, 7, 40, 25, kart.angle, 0, Math.PI * 2); ctx.fill();

  ctx.rotate(kart.angle);

  // Boost flames behind the exhausts.
  if (kart.boost > 0 || kart.star > 0) {
    const flick = 26 + Math.sin(t * 46 + kart.id * 3) * 10 + kart.speed * 0.03;
    for (const s of [1, -1]) {
      const grad = ctx.createLinearGradient(-34, s * 11, -34 - flick, s * 11);
      grad.addColorStop(0, '#fff9c4');
      grad.addColorStop(0.35, kart.star > 0 ? '#ea80fc' : '#ffb300');
      grad.addColorStop(1, 'rgba(255,87,34,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-32, s * 11 - 7);
      ctx.lineTo(-34 - flick, s * 11);
      ctx.lineTo(-32, s * 11 + 7);
      ctx.closePath(); ctx.fill();
    }
  }
  // Drift smoke is handled by particles; here, drift sparks at the tyres.
  if (kart.drifting) {
    ctx.fillStyle = kart.driftCharge >= 1 ? '#ea80fc' : kart.driftCharge > 0.35 ? '#40c4ff' : '#ffe082';
    for (const s of [1, -1]) drawStar(ctx, -26, s * 22, 7, 3, t * 6);
  }

  // Wheels.
  const wheel = (x, y, steer) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer);
    ctx.fillStyle = '#263238';
    rr(ctx, -11, -7, 22, 14, 6); ctx.fill();
    ctx.fillStyle = '#eceff1';
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = racer.dark;
    ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  wheel(24, -21, kart.steerVis * 0.45);
  wheel(24, 21, kart.steerVis * 0.45);
  wheel(-24, -22, 0);
  wheel(-24, 22, 0);

  // Body: nose, side pods, seat back, spoiler.
  ctx.fillStyle = racer.kart;
  ctx.strokeStyle = racer.dark; ctx.lineWidth = 3;
  rr(ctx, -34, -20, 72, 40, 16); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(30, 0, 16, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // White racing stripe down the nose.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  rr(ctx, 8, -6, 34, 12, 6); ctx.fill();
  // Side pods.
  ctx.fillStyle = racer.dark;
  rr(ctx, -16, -25, 34, 10, 5); ctx.fill();
  rr(ctx, -16, 15, 34, 10, 5); ctx.fill();
  // Seat.
  ctx.fillStyle = '#37474f';
  rr(ctx, -24, -15, 26, 30, 9); ctx.fill();
  // Spoiler.
  ctx.fillStyle = racer.dark;
  rr(ctx, -42, -24, 10, 48, 4); ctx.fill();
  ctx.fillStyle = '#ffffff';
  rr(ctx, -42, -24, 10, 9, 4); ctx.fill();
  rr(ctx, -42, 15, 10, 9, 4); ctx.fill();
  // Exhaust pipes.
  ctx.fillStyle = '#90a4ae';
  for (const s of [1, -1]) { ctx.beginPath(); ctx.arc(-35, s * 11, 4.6, 0, Math.PI * 2); ctx.fill(); }
  // Steering wheel.
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(12, 0, 8.5, 0, Math.PI * 2); ctx.stroke();

  // Driver.
  ctx.save();
  ctx.translate(-6, 0);
  drawDriverHead(ctx, racer, t);
  ctx.restore();

  // Starlight aura.
  if (kart.star > 0) {
    ctx.strokeStyle = `hsla(${(t * 320) % 360}, 100%, 70%, 0.9)`;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, 0, 52, 38, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff59d';
    for (let i = 0; i < 5; i++) {
      const a = t * 5 + (i * Math.PI * 2) / 5;
      drawStar(ctx, Math.cos(a) * 52, Math.sin(a) * 38, 8, 3.6, a);
    }
  }
  ctx.restore();

  // Spin-out stars circling the head, and a name tag for the player.
  if (kart.spin > 0) {
    ctx.fillStyle = '#ffeb3b';
    for (let i = 0; i < 3; i++) {
      const a = t * 7 + (i * Math.PI * 2) / 3;
      drawStar(ctx, kart.x + Math.cos(a) * 30, kart.y - 34 + Math.sin(a) * 8, 9, 4, a);
    }
  }
  if (kart.isPlayer) {
    const bob = Math.sin(t * 4) * 3;
    ctx.fillStyle = '#e91e63';
    ctx.beginPath();
    ctx.moveTo(kart.x - 11, kart.y - 58 + bob);
    ctx.lineTo(kart.x + 11, kart.y - 58 + bob);
    ctx.lineTo(kart.x, kart.y - 42 + bob);
    ctx.closePath(); ctx.fill();
    bigText(ctx, T.you, kart.x, kart.y - 74 + bob, 21, '#ffe082');
  }
}

/** A floating rainbow item box with a big "?" — impossible to miss. */
export function drawItemBox(ctx, box, t) {
  if (!box.active) return;
  const bob = Math.sin(t * 3 + box.x * 0.01) * 5;
  ctx.save();
  ctx.translate(box.x, box.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(0, 26 - bob, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(t * 2.2 + box.y * 0.01) * 0.14);
  const grad = ctx.createLinearGradient(-24, -24, 24, 24);
  grad.addColorStop(0, '#ff8a80'); grad.addColorStop(0.35, '#ffd180');
  grad.addColorStop(0.65, '#a7ffeb'); grad.addColorStop(1, '#82b1ff');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
  rr(ctx, -25, -25, 50, 50, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  rr(ctx, -25, -25, 50, 20, 12); ctx.fill();
  bigText(ctx, '?', 0, 2, 40, '#ffffff');
  ctx.restore();
}

/** A dropped banana peel, big and yellow so it reads before it hits. */
export function drawBanana(ctx, b, t) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.sin(b.x * 0.05) * 0.6);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(2, 5, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdd835';
  ctx.strokeStyle = '#c49002'; ctx.lineWidth = 2.5;
  for (const a of [-0.9, 0, 0.9]) {
    ctx.save(); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(13, 0, 15, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#8d6e63';
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  if (Math.sin(t * 5 + b.x) > 0.55) { ctx.fillStyle = '#fff59d'; drawStar(ctx, 14, -14, 7, 3); }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Particles (drift smoke, grass dust, confetti, boost trails)
// ---------------------------------------------------------------------------

export class Particles {
  constructor() { this.list = []; }
  spawn(x, y, opts = {}) {
    if (this.list.length > 700) return;
    this.list.push({
      x, y,
      vx: opts.vx ?? (Math.random() - 0.5) * 60,
      vy: opts.vy ?? (Math.random() - 0.5) * 60,
      life: opts.life ?? 0.7, age: 0,
      size: opts.size ?? 7,
      color: opts.color ?? '#ffffff',
      shape: opts.shape ?? 'circle', // circle | star | rect (confetti)
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 9,
      gravity: opts.gravity ?? 0,
      grow: opts.grow ?? 0,
    });
  }
  burst(x, y, colors, n = 26, speed = 260) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.spawn(x, y, {
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: 0.8 + Math.random() * 0.9, size: 5 + Math.random() * 7,
        color: colors[i % colors.length],
        shape: i % 3 === 0 ? 'star' : 'rect', gravity: 300,
      });
    }
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.age += dt;
      if (p.age >= p.life) { this.list.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.size += p.grow * dt;
    }
  }
  draw(ctx) {
    for (const p of this.list) {
      const fade = 1 - p.age / p.life;
      ctx.globalAlpha = clamp(fade * 1.4, 0, 1);
      ctx.fillStyle = p.color;
      if (p.shape === 'star') drawStar(ctx, p.x, p.y, p.size, p.size * 0.45, p.rot);
      else if (p.shape === 'rect') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------------------
// HUD and screens (screen space; w/h are the canvas CSS size)
// ---------------------------------------------------------------------------

function panel(ctx, x, y, w, h, fill = 'rgba(30,18,64,0.72)') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 16); ctx.fill(); ctx.stroke();
}

let minimapCache = null;
function drawMinimap(ctx, karts, x, y, w, h) {
  panel(ctx, x, y, w, h, 'rgba(24,42,30,0.78)');
  if (!minimapCache || minimapCache.w !== w) {
    minimapCache = { w, pts: minimapPoints(w - 24, h - 24) };
  }
  ctx.save();
  ctx.translate(x + 12, y + 12);
  ctx.beginPath();
  minimapCache.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#546e7a'; ctx.lineWidth = 4; ctx.stroke();
  for (const k of karts) {
    const px = (k.x / 2900) * (w - 24), py = (k.y / 2050) * (h - 24);
    ctx.fillStyle = k.racer.kart;
    ctx.strokeStyle = k.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = k.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(px, py, k.isPlayer ? 7.5 : 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawSpeedometer(ctx, player, x, y) {
  const kmh = Math.round(Math.abs(player.forwardSpeed) * 0.32);
  const ratio = clamp(Math.abs(player.forwardSpeed) / 780, 0, 1);
  panel(ctx, x - 92, y - 52, 184, 104);
  // Arc gauge.
  ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.arc(x, y + 26, 56, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  ctx.strokeStyle = ratio > 0.82 ? '#ff5252' : ratio > 0.55 ? '#ffb300' : '#69f0ae';
  ctx.beginPath(); ctx.arc(x, y + 26, 56, Math.PI * 0.95, Math.PI * (0.95 + 1.1 * ratio)); ctx.stroke();
  bigText(ctx, `${kmh}`, x, y - 12, 44, '#ffffff');
  bigText(ctx, T.kmh, x, y + 22, 17, '#cfd8dc');
}

function drawItemSlot(ctx, player, x, y, t) {
  panel(ctx, x, y, 104, 104, player.item ? 'rgba(74,20,140,0.85)' : 'rgba(30,18,64,0.72)');
  if (player.roulette > 0) {
    const icons = ['🍓', '⭐', '🍌'];
    ctx.font = `58px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(icons[Math.floor(t * 14) % 3], x + 52, y + 50);
  } else if (player.item) {
    const pulse = 1 + Math.sin(t * 6) * 0.07;
    ctx.save();
    ctx.translate(x + 52, y + 46); ctx.scale(pulse, pulse);
    ctx.font = `60px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ITEMS[player.item].icon, 0, 0);
    ctx.restore();
    bigText(ctx, LANG === 'zh' ? ITEMS[player.item].zh : ITEMS[player.item].en, x + 52, y + 88, 16, '#ffe082');
  } else {
    bigText(ctx, '?', x + 52, y + 46, 52, 'rgba(255,255,255,0.4)');
    bigText(ctx, T.itemHint, x + 52, y + 88, 15, 'rgba(255,255,255,0.65)');
  }
}

/** In-race HUD: lap, position, timer, standings strip, minimap, speed, item. */
export function drawHUD(ctx, state, w, h, t) {
  const { player, karts, raceTime, banner, wrongWay } = state;
  // Lap counter, top-left.
  panel(ctx, 18, 16, 196, 76);
  bigText(ctx, `${T.lap} ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 116, 46, 42, '#ffffff');
  bigText(ctx, formatTime(raceTime), 116, 76, 19, '#b3e5fc');
  // Position, top-right, huge.
  panel(ctx, w - 214, 16, 196, 92);
  bigText(ctx, placeLabel(player.place), w - 116, 56, 58, player.place === 1 ? '#ffd54f' : '#ffffff');
  bigText(ctx, `/ ${karts.length}`, w - 116, 92, 19, '#cfd8dc');
  // Standings strip under the lap panel: coloured dots in race order.
  const order = [...karts].sort((a, b) => a.place - b.place);
  panel(ctx, 18, 102, 196, 40);
  order.forEach((k, i) => {
    const x = 42 + i * 22;
    ctx.fillStyle = k.racer.kart;
    ctx.strokeStyle = k.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.45)';
    ctx.lineWidth = k.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(x, 122, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  drawMinimap(ctx, karts, w / 2 - 105, 16, 210, 148);
  drawItemSlot(ctx, player, 18, h - 122, t);
  drawSpeedometer(ctx, player, w - 112, h - 72);
  if (banner && banner.until > t) {
    const pop = 1 + Math.max(0, banner.until - t - 1.7) * 0.6;
    ctx.save();
    ctx.translate(w / 2, h * 0.3); ctx.scale(pop, pop);
    bigText(ctx, banner.text, 0, 0, 64, banner.color || '#ffd54f');
    ctx.restore();
  }
  if (wrongWay) {
    if (Math.sin(t * 8) > -0.2) bigText(ctx, `⚠ ${T.wrongWay}`, w / 2, h * 0.42, 46, '#ff5252');
  }
}

/** A chunky clickable button; returns its rect for hit-testing. */
export function drawButton(ctx, label, cx, cy, w, h, hover, t) {
  const pulse = hover ? 1.05 : 1 + Math.sin(t * 3.2) * 0.015;
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  rr(ctx, -w / 2, -h / 2 + 7, w, h, h / 2); ctx.fill();
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, hover ? '#ff80ab' : '#ff5fa2');
  grad.addColorStop(1, '#d81b60');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
  rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.stroke();
  bigText(ctx, label, 0, 2, Math.min(38, h * 0.52), '#ffffff');
  ctx.restore();
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/** Rainbow-striped title logo with a unicorn horn on the U. */
export function drawLogo(ctx, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(scale, scale);
  const word = LANG === 'zh' ? '独角兽卡丁车' : 'UNICORN KART';
  const colors = ['#ef5350', '#ffa726', '#fdd835', '#66bb6a', '#42a5f5', '#ab47bc', '#ec407a'];
  ctx.font = `bold ${LANG === 'zh' ? 92 : 96}px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const totalW = ctx.measureText(word).width;
  let x = -totalW / 2;
  ctx.textAlign = 'left';
  [...word].forEach((ch, i) => {
    const cw = ctx.measureText(ch).width;
    ctx.lineWidth = 13; ctx.strokeStyle = 'rgba(38,20,60,0.92)'; ctx.lineJoin = 'round';
    ctx.strokeText(ch, x, 0);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillText(ch, x, 0);
    x += cw;
  });
  // Horn + stars over the first letter.
  ctx.fillStyle = '#ffd54f';
  ctx.strokeStyle = '#f9a825'; ctx.lineWidth = 3;
  const hx = -totalW / 2 + 26;
  ctx.beginPath();
  ctx.moveTo(hx - 13, -52); ctx.lineTo(hx + 8, -108); ctx.lineTo(hx + 17, -48);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff59d';
  drawStar(ctx, totalW / 2 + 34, -46, 20, 9);
  drawStar(ctx, -totalW / 2 - 36, 26, 15, 7);
  if (LANG === 'en') bigText(ctx, 'G P', 0, 78, 54, '#ffffff');
  ctx.restore();
}

/** Podium + full results table for the finish screen. */
export function drawPodium(ctx, standings, player, cx, baseY, t) {
  const heights = [150, 108, 78];
  const order = [1, 0, 2]; // draw 2nd, 1st, 3rd left-to-right
  const xs = [cx - 190, cx, cx + 190];
  order.forEach((rankIdx, col) => {
    const kart = standings[rankIdx];
    if (!kart) return;
    const hgt = heights[rankIdx];
    const x = xs[col];
    ctx.fillStyle = ['#ffd54f', '#cfd8dc', '#ffab91'][rankIdx];
    ctx.strokeStyle = 'rgba(38,20,60,0.8)'; ctx.lineWidth = 4;
    rr(ctx, x - 82, baseY - hgt, 164, hgt, 10); ctx.fill(); ctx.stroke();
    bigText(ctx, `${rankIdx + 1}`, x, baseY - hgt / 2, 62, 'rgba(38,20,60,0.75)');
    // The racer standing on the step, bouncing if it is the player.
    const bounce = kart.isPlayer ? Math.abs(Math.sin(t * 5)) * 14 : Math.sin(t * 3 + col) * 3;
    ctx.save();
    ctx.translate(x, baseY - hgt - 52 - bounce);
    ctx.rotate(-Math.PI / 2); // face the camera on the podium, horn up
    ctx.scale(1.25, 1.25);
    drawDriverHead(ctx, kart.racer, t);
    ctx.restore();
    bigText(ctx, LANG === 'zh' ? kart.racer.zh : kart.racer.name, x, baseY - hgt - 108 - bounce, 27,
      kart.isPlayer ? '#ffd54f' : '#ffffff');
  });
  // 4th-8th as a compact list under the podium.
  const rest = standings.slice(3);
  rest.forEach((kart, i) => {
    const x = cx - 330 + (i % 3) * 250;
    const y = baseY + 42 + Math.floor(i / 3) * 40;
    ctx.fillStyle = kart.racer.kart;
    ctx.beginPath(); ctx.arc(x - 62, y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
    bigText(ctx, `${i + 4}. ${LANG === 'zh' ? kart.racer.zh : kart.racer.name}`,
      x - 40, y, 25, kart.isPlayer ? '#ffd54f' : '#ffffff', 'left');
  });
  void player;
}
