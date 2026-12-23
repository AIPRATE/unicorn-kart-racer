// Tiny WebAudio sound effects, all synthesized — no audio files, no network.
// Everything is guarded: if the browser has no AudioContext (or it is still
// locked before the first click/keypress), the game simply stays silent.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;

/** Create/resume the context. Call from a user gesture (click or key). */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* silent is fine */ }
}

function tone(freq, dur, type = 'square', vol = 0.5, slideTo = null, delay = 0) {
  if (!ctx || !master) return;
  try {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  } catch { /* ignore */ }
}

export const sfx = {
  countBeep: () => tone(440, 0.16, 'square', 0.45),
  goBeep: () => { tone(880, 0.45, 'square', 0.55); tone(1320, 0.45, 'triangle', 0.4, null, 0.02); },
  pickup: () => { tone(990, 0.09, 'triangle', 0.5); tone(1480, 0.14, 'triangle', 0.5, null, 0.08); },
  itemReady: () => tone(1560, 0.12, 'sine', 0.5),
  boost: () => tone(320, 0.5, 'sawtooth', 0.32, 980),
  driftBoost: () => tone(420, 0.4, 'sawtooth', 0.3, 1240),
  star: () => [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.22, 'triangle', 0.45, null, i * 0.09)),
  spin: () => tone(900, 0.55, 'square', 0.35, 180),
  bump: () => tone(140, 0.12, 'square', 0.4, 80),
  banana: () => tone(700, 0.18, 'sine', 0.4, 350),
  lap: () => { tone(784, 0.14, 'triangle', 0.5); tone(1046, 0.22, 'triangle', 0.5, null, 0.13); },
  finalLap: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'triangle', 0.5, null, i * 0.11)),
  finish: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, 'triangle', 0.55, null, i * 0.16)),
  click: () => tone(660, 0.07, 'triangle', 0.4),
};

/** A soft engine hum whose pitch follows the player's speed. */
export function setEngine(speedRatio, racing) {
  if (!ctx || !master) return;
  try {
    if (racing && !engineOsc) {
      engineOsc = ctx.createOscillator();
      engineGain = ctx.createGain();
      engineOsc.type = 'sawtooth';
      engineGain.gain.value = 0.0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 700;
      engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(master);
      engineOsc.start();
    }
    if (engineOsc) {
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(70 + speedRatio * 190, t, 0.08);
      engineGain.gain.setTargetAtTime(racing ? 0.055 : 0.0, t, 0.1);
    }
  } catch { /* ignore */ }
}
