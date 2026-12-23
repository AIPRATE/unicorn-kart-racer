// Kart physics and rival AI. A kart is a point with a heading and a velocity
// vector; grip bleeds off the sideways part of the velocity, which is what
// makes drifting (low grip, held through a corner) slide wide and then pay
// out a boost on release. AI rivals steer at a point ahead on the centerline
// with their own racing-line offset, brake for curvature, and rubber-band
// gently so the pack stays in sight without ever feeling scripted.

import { DRIVE, WORLD, clamp, angleDiff } from './config.js';
import { CENTERLINE, N, START_INDEX, trackPoint, nearestOnTrack, surfaceAt } from './track.js';

let nextId = 0;

export class Kart {
  constructor(racer, slot, isPlayer) {
    this.id = nextId++;
    this.racer = racer;
    this.isPlayer = isPlayer;
    // Grid slot: two columns behind the start line, player starts 4th so
    // there is a pack to chase from the first corner.
    const back = 55 + Math.floor(slot / 2) * 95;
    const lat = slot % 2 === 0 ? -72 : 72;
    const p = trackPoint(START_INDEX, -Math.round(back / 14), lat);
    this.x = p.x; this.y = p.y;
    this.angle = p.angle;
    this.vx = 0; this.vy = 0;
    this.steerVis = 0;          // smoothed steering for the front wheels
    this.trackIndex = nearestOnTrack(this.x, this.y).index;
    this.progress = -Math.round(back / 14); // samples behind the start line
    this.lap = 1;
    this.lapStart = 0;
    this.bestLap = Infinity;
    this.finishTime = null;
    this.place = slot + 1;
    this.item = null;           // 'berry' | 'star' | 'banana'
    this.roulette = 0;          // seconds of item roulette left
    this.boost = 0;             // seconds of boost left
    this.star = 0;              // seconds of Starlight invincibility left
    this.spin = 0;              // seconds of spin-out left (exactly one spin)
    this.drifting = false;
    this.driftCharge = 0;       // 0..1, full charge = longer boost
    this.driftDir = 0;
    this.surface = 'road';
    this.lineOffset = (slot % 2 === 0 ? -55 : 55) + (Math.random() * 40 - 20);
    this.wobble = Math.random() * Math.PI * 2;
    this.itemCooldown = 2 + Math.random() * 4;
  }

  get speed() { return Math.hypot(this.vx, this.vy); }
  get forwardSpeed() {
    return this.vx * Math.cos(this.angle) + this.vy * Math.sin(this.angle);
  }

  /** Roll an item: trailing racers draw stronger items more often. */
  rollItem() {
    const r = Math.random();
    const behind = (this.place - 1) / 7; // 0 leading .. 1 last
    if (r < 0.18 + behind * 0.30) return 'star';
    if (r < 0.62) return 'berry';
    return 'banana';
  }

  /**
   * Advance one step. `input` is { throttle, brake, steer (-1..1), drift }
   * from the keyboard for the player, or from aiInput() for a rival.
   * `events` collects things the main loop turns into sound and particles.
   */
  update(dt, input, events) {
    const fx = Math.cos(this.angle), fy = Math.sin(this.angle);
    const fwd = this.forwardSpeed;
    this.surface = surfaceAt(this.x, this.y, this.trackIndex);

    if (this.spin > 0) {
      this.spin -= dt;
      this.angle += dt * Math.PI * 2; // one full spin over the spin-out
      input = { throttle: 0, brake: 0, steer: 0, drift: false };
    }
    if (this.boost > 0) this.boost -= dt;
    if (this.star > 0) this.star -= dt;
    if (this.roulette > 0) {
      this.roulette -= dt;
      if (this.roulette <= 0) { this.item = this.rollItem(); events.push({ type: 'itemReady', kart: this }); }
    }

    // --- steering & drifting ---------------------------------------------
    const wantDrift = input.drift && Math.abs(input.steer) > 0.1 && fwd > 240 && this.spin <= 0;
    if (wantDrift && !this.drifting) { this.drifting = true; this.driftDir = Math.sign(input.steer); this.driftCharge = 0; }
    if (this.drifting) {
      if (!input.drift || fwd < 150) {
        // Release: a charged drift pays out as boost flames.
        if (this.driftCharge > 0.35) {
          this.boost = Math.max(this.boost, 0.45 + this.driftCharge * 0.85);
          events.push({ type: 'driftBoost', kart: this, charge: this.driftCharge });
        }
        this.drifting = false; this.driftCharge = 0;
      } else {
        this.driftCharge = clamp(this.driftCharge + dt / 1.15, 0, 1);
      }
    }
    const steerAuthority = clamp(Math.abs(fwd) / 260, 0, 1) * (fwd < 0 ? -1 : 1);
    const steerRate = DRIVE.steerRate * (this.drifting ? 1.45 : 1);
    this.angle += input.steer * steerRate * steerAuthority * dt;
    this.steerVis += (input.steer - this.steerVis) * Math.min(1, dt * 10);

    // --- grip: kill sideways velocity, less of it while drifting ----------
    const nfx = Math.cos(this.angle), nfy = Math.sin(this.angle);
    const fSpeed = this.vx * nfx + this.vy * nfy;
    let latX = this.vx - nfx * fSpeed, latY = this.vy - nfy * fSpeed;
    const grip = this.drifting ? DRIVE.driftGrip : DRIVE.grip;
    const keep = Math.exp(-grip * dt);
    latX *= keep; latY *= keep;
    this.vx = nfx * fSpeed + latX;
    this.vy = nfy * fSpeed + latY;

    // --- engine, brakes, surface caps --------------------------------------
    let top = DRIVE.topSpeed * this.racer.skill;
    if (this.surface === 'grass') top = Math.min(top, DRIVE.grassTop);
    if (this.surface === 'dirt') top = Math.min(top, DRIVE.dirtTop);
    if (this.boost > 0 || this.star > 0) top = Math.max(top, DRIVE.boostSpeed);
    if (input.throttle > 0 && fSpeed < top) {
      const power = DRIVE.accel * (this.boost > 0 || this.star > 0 ? 1.9 : 1);
      this.vx += nfx * power * input.throttle * dt;
      this.vy += nfy * power * input.throttle * dt;
    }
    if (input.brake > 0) {
      if (fSpeed > 30) { this.vx -= nfx * DRIVE.brake * dt; this.vy -= nfy * DRIVE.brake * dt; }
      else if (fSpeed > -DRIVE.reverseMax) { this.vx -= nfx * DRIVE.accel * 0.6 * dt; this.vy -= nfy * DRIVE.accel * 0.6 * dt; }
    }
    // Drag plus a soft cap so boost speed settles instead of running away.
    const dragK = Math.exp(-DRIVE.drag * dt * (fSpeed > top ? 3.2 : 1));
    this.vx *= dragK; this.vy *= dragK;
    if (this.surface === 'grass' && this.boost <= 0 && this.star <= 0) {
      const g = Math.exp(-1.5 * dt); this.vx *= g; this.vy *= g;
    }

    this.x = clamp(this.x + this.vx * dt, 36, WORLD.w - 36);
    this.y = clamp(this.y + this.vy * dt, 36, WORLD.h - 36);

    // --- race progress: unwrap the centerline index into a distance -------
    const near = nearestOnTrack(this.x, this.y, this.trackIndex);
    let delta = near.index - this.trackIndex;
    if (delta > N / 2) delta -= N;
    if (delta < -N / 2) delta += N;
    this.progress += delta;
    this.trackIndex = near.index;
    this.offTrackDist = Math.abs(near.dist);
    void fx; void fy;
  }

  /** Use the held item. Returns a banana to drop, or null. */
  useItem(events) {
    if (!this.item || this.spin > 0) return null;
    const item = this.item;
    this.item = null;
    if (item === 'berry') {
      this.boost = Math.max(this.boost, 1.15);
      events.push({ type: 'boost', kart: this });
    } else if (item === 'star') {
      this.star = 4.2;
      events.push({ type: 'star', kart: this });
    } else if (item === 'banana') {
      events.push({ type: 'banana', kart: this });
      return {
        x: this.x - Math.cos(this.angle) * 52,
        y: this.y - Math.sin(this.angle) * 52,
        owner: this, age: 0,
      };
    }
    return null;
  }
}

/**
 * Rival driving: aim at a point ahead on the racing line, brake when the
 * road bends harder than the current speed allows, and drift the hairpin.
 * `playerProgress` drives a gentle rubber band (max ±6% top speed).
 */
export function aiInput(kart, dt, playerProgress, bananas) {
  const speed = kart.speed;
  const lookAhead = Math.round(10 + speed / 26);
  kart.wobble += dt * 0.35;
  const lat = kart.lineOffset + Math.sin(kart.wobble) * 26;
  const target = trackPoint(kart.trackIndex, lookAhead, clamp(lat, -95, 95));

  // Steer toward the target; if a banana sits right on the line, swerve.
  let tx = target.x, ty = target.y;
  for (const b of bananas) {
    const d = Math.hypot(b.x - kart.x, b.y - kart.y);
    if (d < 150 && b.owner !== kart) {
      const side = Math.sign((b.x - kart.x) * Math.sin(kart.angle) - (b.y - kart.y) * Math.cos(kart.angle)) || 1;
      tx += Math.sin(kart.angle) * side * 90;
      ty -= Math.cos(kart.angle) * side * 90;
    }
  }
  const want = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = angleDiff(kart.angle, want);
  const steer = clamp(diff * 2.4, -1, 1);

  // Corner speed from curvature a little way ahead.
  let curve = 0;
  for (let i = 6; i < 34; i += 4) curve = Math.max(curve, CENTERLINE[(kart.trackIndex + i) % N].curve);
  const gap = (playerProgress - kart.progress) / N; // laps behind the player
  const rubber = clamp(1 + gap * 0.13, 0.915, 1.05);
  const cornerTop = clamp(605 - curve * 520, 245, 605) * kart.racer.skill * rubber;
  const throttle = speed < cornerTop ? 1 : 0;
  const brake = speed > cornerTop + 90 ? 1 : 0;
  const drift = curve > 0.62 && speed > 330 && Math.abs(steer) > 0.55;
  return { throttle, brake, steer, drift };
}

/** Kart-vs-kart bumps: soft separation, and Starlight spins whoever it hits. */
export function collideKarts(karts, events) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 58;
      if (d === 0 || d >= min) continue;
      const push = ((min - d) / 2) * 0.8;
      const ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      // Trade a little momentum so bumps feel physical, not sticky.
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) {
        a.vx += ux * rel * 0.45; a.vy += uy * rel * 0.45;
        b.vx -= ux * rel * 0.45; b.vy -= uy * rel * 0.45;
        events.push({ type: 'bump', kart: a });
      }
      if (a.star > 0 && b.star <= 0 && b.spin <= 0) { b.spin = 1.15; events.push({ type: 'spin', kart: b }); }
      if (b.star > 0 && a.star <= 0 && a.spin <= 0) { a.spin = 1.15; events.push({ type: 'spin', kart: a }); }
    }
  }
}

/** Banana peels: stepping on one spins you exactly once (Starlight is immune). */
export function checkBananas(karts, bananas, dt, events) {
  for (const b of bananas) b.age += dt;
  for (let i = bananas.length - 1; i >= 0; i--) {
    const b = bananas[i];
    if (b.age > 45) { bananas.splice(i, 1); continue; }
    for (const k of karts) {
      if (k === b.owner && b.age < 1.2) continue;
      if (Math.hypot(k.x - b.x, k.y - b.y) < 40) {
        bananas.splice(i, 1);
        if (k.star <= 0 && k.spin <= 0) {
          k.spin = 1.15;
          k.vx *= 0.35; k.vy *= 0.35;
          events.push({ type: 'spin', kart: k });
        }
        break;
      }
    }
  }
}
