// Quiet background music, composed on the fly (no files to download): slow warm
// chords, a soft bass and a few drifting bell notes. Plays only after a tap (a
// browser rule), stops when the app is in the background.
import { audioContext } from './sound.js';
import { musicEnabled } from './prefs.js';

const hz = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI note -> frequency
const CHORDS = [[48, 55, 64, 71, 74], [45, 52, 60, 67, 71], [41, 53, 60, 64, 67], [43, 50, 59, 62, 69]];
const BELLS = [72, 74, 76, 79, 81, 84];
export const BAR = 4.8; // seconds

function voice(ctx, out, freq, type, t, attack, hold, release, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.setValueAtTime(vol, t + attack + hold);
  g.gain.linearRampToValueAtTime(0, t + attack + hold + release);
  o.connect(g).connect(out); o.start(t); o.stop(t + attack + hold + release + 0.05);
}

/** Fixed effects chain; returns { input, master }. */
export function buildChain(ctx) {
  const master = ctx.createGain(); master.gain.value = 0;
  const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1500;
  const echo = ctx.createDelay(1); echo.delayTime.value = 0.6;
  const feedback = ctx.createGain(); feedback.gain.value = 0.35;
  soft.connect(master); soft.connect(echo); echo.connect(feedback).connect(echo); feedback.connect(master);
  master.connect(ctx.destination);
  return { input: soft, master };
}

export function playBar(ctx, out, bar, t, rnd = Math.random) {
  const chord = CHORDS[bar % CHORDS.length];
  voice(ctx, out, hz(chord[0] - 12), 'sine', t, 0.05, 1.6, 1.8, 0.2);
  chord.forEach((n, i) => voice(ctx, out, hz(n) * (1 + (i % 2 ? 0.0015 : -0.0015)), 'triangle', t, 1.4, 2.2, 1.9, 0.07));
  for (let i = 0; i < 8; i++) if (rnd() < 0.38) voice(ctx, out, hz(BELLS[Math.floor(rnd() * BELLS.length)]), 'sine', t + i * BAR / 8, 0.012, 0.03, 0.9, 0.06 + rnd() * 0.03);
}

const VOLUME = 0.32;
let chain = null, timer = null, bar = 0, nextAt = 0, wanted = true, tapped = false;

function schedule() {
  const ctx = audioContext();
  if (!ctx) return;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.1;
  while (nextAt < ctx.currentTime + 2) { playBar(ctx, chain.input, bar++, nextAt); nextAt += BAR; }
}
function update() {
  if (typeof document === 'undefined' || !tapped) return;
  const on = wanted && document.visibilityState === 'visible';
  const ctx = audioContext();
  if (!ctx) return;
  if (on && !timer) {
    // a fresh chain each start, so notes queued before a pause never overlap
    chain = buildChain(ctx); nextAt = 0;
    chain.master.gain.setTargetAtTime(VOLUME, ctx.currentTime, 1);
    schedule(); timer = setInterval(schedule, 700);
  } else if (!on && timer) {
    clearInterval(timer); timer = null;
    const old = chain; old.master.gain.cancelScheduledValues(ctx.currentTime);
    old.master.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    setTimeout(() => old.master.disconnect(), 900);
  }
}

/** Call once at startup. */
export function initMusic() {
  musicEnabled.subscribe((v) => { wanted = v; update(); });
  document.addEventListener('visibilitychange', update);
  const first = () => { tapped = true; update(); removeEventListener('click', first, true); };
  addEventListener('click', first, true);
}
