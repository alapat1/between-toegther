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

// iPhones 'interrupt' sound after a call or a trip to another app, and only a
// touch may bring it back. One request at a time, and never from a timer.
let waking = 0;
function wake() {
  if (!ctx || ctx.state !== 'interrupted' || Date.now() - waking < 2000) return;
  waking = Date.now();
  ctx.resume().catch(() => {});
}
if (import.meta.env.VITE_WAKE && typeof window !== 'undefined') window.addEventListener('click', () => setTimeout(wake, 0), true);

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

// Filtered noise: air, fire, cloth, clapping.
let hiss = null;
function noise(start, dur, vol, from, to = from, type = 'bandpass', q = 0.8) {
  const c = audio();
  if (!c) return;
  if (!hiss) { hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(); const f = c.createBiquadFilter(); const g = c.createGain(); const t = c.currentTime + start;
  s.buffer = hiss; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.04, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(c.destination); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
const clap = (n, spread, vol) => { for (let i = 0; i < n; i++) { const t = Math.random() ** 1.4 * spread; noise(t, 0.05, vol * (1 - t / spread / 1.4), 1100 + Math.random() * 1300, 900, 'bandpass', 1.4); } };

const SOUNDS = {
  wave: () => { noise(0, 0.8, 0.16, 300, 1900); [523, 659, 880].forEach((f, i) => tone(f, 0.3 + i * 0.07, 0.3, 'sine', 0.1)); },
  whoosh: () => { noise(0, 0.85, 0.24, 180, 1100); tone(98, 0.3, 0.5, 'sawtooth', 0.07, 55); tone(147, 0.36, 0.4, 'square', 0.04); },
  fire: () => { noise(0, 1.8, 0.2, 220, 900); for (let i = 0; i < 14; i++) noise(Math.random() * 1.6, 0.03, 0.14, 2600, 1500); },
  curtain: () => noise(0, 1.1, 0.12, 900, 350),
  bravo: () => { SOUNDS.match(); clap(60, 2.3, 0.2); },
  honest: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.1, 0.6, 'sine', 0.1)),
  boo: () => { [196, 185, 147].forEach((f, i) => tone(f, i * 0.05, 1.2, 'sawtooth', 0.045, f * 0.72)); },
  splat: () => { noise(0, 0.16, 0.3, 700, 180, 'lowpass'); tone(150, 0, 0.12, 'sine', 0.2, 60); },
  hmm: () => { tone(196, 0, 0.5, 'triangle', 0.14, 175); tone(175, 0.5, 0.7, 'triangle', 0.14, 247); },
  // a finger hitting the glass; heat 0-1 raises the pitch as you speed up
  thump: (heat = 0) => { tone(150 + heat * 190, 0, 0.07, 'triangle', 0.17, 70 + heat * 60); noise(0, 0.025, 0.09, 1800 + heat * 1800); },
  slam: () => { noise(0, 0.3, 0.34, 500, 90, 'lowpass'); tone(120, 0, 0.35, 'sine', 0.26, 38); },
  squish: () => tone(520, 0.02, 0.28, 'square', 0.05, 130),
  chalk: () => { noise(0, 0.13, 0.13, 2600, 3600, 'bandpass', 3); noise(0.17, 0.14, 0.13, 3300, 2400, 'bandpass', 3); },
  rub: () => { for (let i = 0; i < 4; i++) noise(i * 0.17, 0.15, 0.11, 700, 1300); },
  // a disc running down its slot and landing; rows is how far it fell
  clack: (rows = 4) => { const t = Math.sqrt(rows) * 0.105; tone(190, t, 0.09, 'triangle', 0.24, 120); noise(t, 0.04, 0.2, 1500, 900); noise(t + 0.14, 0.03, 0.08, 1500, 900); },
  spill: () => { for (let i = 0; i < 22; i++) { const t = 0.1 + Math.random() * 0.8; noise(t, 0.04, 0.12, 1200 + Math.random() * 900, 800); tone(150 + Math.random() * 90, t, 0.05, 'triangle', 0.07); } },
  line: () => { noise(0, 0.09, 0.07, 1800, 2600); tone(330, 0.05, 0.08, 'triangle', 0.08, 390); },
  // moving in: a doorbell that climbs with every box in the same go
  bell: (n = 1) => { const k = 2 ** (Math.min(n - 1, 12) / 12); tone(659 * k, 0, 0.3, 'sine', 0.13); tone(988 * k, 0.09, 0.4, 'sine', 0.12); },
  turn: () => { tone(587, 0, 0.09, 'triangle', 0.09); tone(784, 0.09, 0.14, 'triangle', 0.09); },
  buzzer: () => { tone(220, 0, 0.55, 'sawtooth', 0.08); tone(277, 0, 0.55, 'square', 0.04); },
  beat: () => tone(880, 0, 0.09, 'square', 0.06),
  crow: () => { SOUNDS.cluck(); [[620, 0.55, 0.12, 880], [880, 0.68, 0.12, 700], [760, 0.82, 0.5, 1180], [1180, 1.3, 0.35, 520]].forEach(([f, t, d, to]) => tone(f, t, d, 'sawtooth', 0.05, to)); },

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
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.2, 'triangle')); }
};

/** Play a named effect (no-op when muted or unsupported). */
export function sfx(name, arg) {
  if (!on) return;
  try { SOUNDS[name]?.(arg); } catch (e) { /* audio must never break a game */ }
}
