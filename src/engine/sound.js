// Tiny synthesized sound effects (WebAudio, no asset files). Off-switch lives
// in Settings; browsers only allow audio after a tap, which every game has.
import { soundEnabled } from './prefs.js';

let ctx = null;
let on = true;
soundEnabled.subscribe((v) => (on = v));

/** the one shared audio context (null if unsupported) */
export const audioContext = () => audio();

function audio() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, start, dur, type = 'sine', vol = 0.06, to = 0) {
  const c = audio();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = c.currentTime + start;
  if (to) { o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

const SOUNDS = {
  tap: () => tone(520, 0, 0.06, 'triangle', 0.04),
  blip: () => tone(760, 0, 0.04, 'square', 0.025),
  tick: () => tone(440, 0, 0.08, 'sine', 0.05),
  go: () => { tone(660, 0, 0.1, 'triangle'); tone(990, 0.1, 0.18, 'triangle'); },
  match: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.28, 'triangle', 0.15)),
  clash: () => { tone(170, 0, 0.4, 'sawtooth', 0.1, 60); tone(233, 0.05, 0.35, 'square', 0.05, 82); },
  pop: () => tone(260, 0, 0.13, 'triangle', 0.18, 620),
  duck: () => tone(420, 0, 0.12, 'triangle', 0.1, 180),
  reveal: () => [392, 494, 587].forEach((f, i) => tone(f, i * 0.06, 0.22, 'triangle', 0.12)),
  drum: () => { for (let i = 0; i < 12; i++) tone(110 + (i % 2) * 14, i * 0.06, 0.06, 'triangle', 0.05 + i * 0.008); },
  cluck: () => [0, 0.16, 0.32].forEach((t, i) => tone(i === 2 ? 760 : 560, t, i === 2 ? 0.24 : 0.08, 'square', 0.05, i === 2 ? 420 : 380)),
  lock: () => tone(660, 0, 0.07, 'square', 0.05),
  spin: () => { for (let i = 0; i < 8; i++) tone(300 + i * 40, i * 0.12, 0.07, 'square', 0.025); },
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.2, 'triangle')); }
};

/** Play a named effect (no-op when muted or unsupported). */
export function sfx(name) {
  if (!on) return;
  try { SOUNDS[name]?.(); } catch (e) { /* audio must never break a game */ }
}
