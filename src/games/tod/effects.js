// Full-screen effects for truth or dare, drawn on one canvas in the same flat,
// ink-outlined style as everything else. Each effect is { ms, draw(c, k) } where
// k = { t seconds, p progress 0-1, w, h, u } and u is a size unit that suits
// both phones and desktops.
import { ROSE, TOMATO, FEATHER, ROOSTER, TICKET } from './props.js';

const INK = '#15110d';
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const outBack = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const inOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// --- sprites, drawn once from SVG and then stamped ---
const ART = { rose: ROSE, tomato: TOMATO, feather: FEATHER, rooster: ROOSTER, ticket: TICKET };
const sprites = {};
export function loadSprites() {
  for (const k in ART) {
    if (sprites[k]) continue;
    const img = new Image();
    img.src = 'data:image/svg+xml,' + encodeURIComponent(ART[k].replace('<svg ', '<svg width="256" height="256" '));
    sprites[k] = img;
  }
}
function stamp(c, k, x, y, size, rot = 0, flip = 1) {
  const img = sprites[k];
  if (!img?.complete || !img.naturalWidth) return;
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(flip, 1);
  c.drawImage(img, -size / 2, -size / 2, size, size); c.restore();
}

// --- a wall of colour that sweeps up the screen; whatever changes, changes behind it ---
function wall(c, { w, h, t }, top, amp, color, kind, seed) {
  const n = Math.max(4, Math.round(w / (kind === 'fire' ? 85 : 110)));
  const s = w / n;
  c.fillStyle = color; c.beginPath(); c.moveTo(-s, top + h * 1.6); c.lineTo(-s, top);
  for (let i = -1; i <= n; i++) {
    const x = i * s; const lick = 0.55 + 0.45 * Math.sin(t * 9 + i * 1.9 + seed);
    if (kind === 'fire') {
      const px = x + s * (0.5 + 0.22 * Math.sin(t * 6 + i + seed)); const py = top - amp * lick;
      c.bezierCurveTo(x + s * 0.1, top - amp * 0.2, px - s * 0.28, py + amp * 0.35, px, py);
      c.bezierCurveTo(px + s * 0.02, py + amp * 0.5, x + s * 0.95, top - amp * 0.25, x + s, top);
    } else c.bezierCurveTo(x + s * 0.12, top - amp * 0.75 * lick, x + s * 0.88, top - amp * 0.75 * lick, x + s, top);
  }
  c.lineTo(w + s, top + h * 1.6); c.closePath(); c.fill();
}
function sweep(kind, colors) {
  const bubbles = many(22, () => ({ x: Math.random(), y: Math.random(), r: R(0.12, 0.5), v: R(0.4, 1) }));
  return {
    ms: 1000, cover: 0.5,
    draw(c, k) {
      const { p, w, h, u, t } = k; const top = h * (1.3 - 2.7 * p); const amp = u * 1.5;
      c.save();
      // the tail: the wall is one and a half screens tall, with a soft wavy end
      const end = top + h * 1.45;
      c.beginPath(); c.moveTo(0, -h); c.lineTo(w, -h);
      for (let i = 12; i >= 0; i--) c.lineTo((i / 12) * w, end + Math.sin(i * 1.3 + t * 7) * u * 0.35);
      c.closePath(); c.clip();
      colors.forEach((col, i) => wall(c, k, top + i * u * 0.75, amp, col, kind, i * 2));
      for (const b of bubbles) {
        const y = top + h * 0.1 + b.y * h * 1.2 - t * b.v * u;
        c.beginPath(); c.arc(b.x * w, y, b.r * u * (kind === 'fire' ? 0.28 : 0.6), 0, TAU);
        if (kind === 'fire') { c.fillStyle = '#ffe08a'; c.fill(); } else { c.lineWidth = u * 0.07; c.strokeStyle = '#ffffffcc'; c.stroke(); }
      }
      c.restore();
    }
  };
}

const CONFETTI = ['#ffc21f', '#ff8cc6', '#7fdcff', '#fff1c9', '#6ee7b7'];
function confetti(n) {
  const bits = many(n, () => ({ side: Math.random() < 0.5, vx: R(0.25, 1.15), vy: R(1.1, 2.1), d: R(0, 0.35), c: CONFETTI[Math.floor(R(0, 5))], r: R(0, 6), s: R(0.14, 0.3) }));
  return (c, { t, w, h, u }) => {
    for (const b of bits) {
      const s = t - b.d; if (s < 0) continue;
      const x = b.side ? s * b.vx * w * 0.42 : w - s * b.vx * w * 0.42; const y = h * 0.95 - b.vy * h * s + 0.95 * h * s * s;
      if (y > h + 20) continue;
      c.save(); c.translate(x, y); c.rotate(b.r + s * 5); c.scale(1, Math.cos(s * 9 + b.r)); c.fillStyle = b.c; c.fillRect(-b.s * u / 2, -b.s * u, b.s * u, b.s * u * 2); c.restore();
    }
  };
}
const fadeEnd = (p, from = 0.86) => 1 - clamp((p - from) / (1 - from));

// --- flowers from every seat in the house ---
function roses() {
  const conf = confetti(70);
  const f = many(44, (i) => ({ x: R(0.02, 0.98), from: R(-0.2, 1.2), land: R(0.9, 1.01), peak: R(0.15, 0.5), d: i * 0.032, spin: R(-7, 7), s: R(1.1, 1.8), end: R(-1.2, 1.2) }));
  return {
    ms: 3100,
    draw(c, k) {
      const { t, w, h, u, p } = k; c.globalAlpha = fadeEnd(p); conf(c, k);
      for (const r of f) {
        const s = (t - r.d) / 1.15; if (s < 0) continue; const q = Math.min(1, s);
        const y = h * (1.1 * (1 - q) ** 2 + 2 * (1 - q) * q * (r.peak * 2 - 1) + r.land * q * q);
        stamp(c, 'rose', w * (r.from + (r.x - r.from) * q), y, r.s * u, r.end + r.spin * (1 - q));
      }
      c.globalAlpha = 1;
    }
  };
}

// --- tomatoes hit the glass between you and the stage ---
function splat(c, s, age, u) {
  const g = outBack(clamp(age / 0.16)); const r = s.r * u * g; const drip = Math.max(0, age - 0.12);
  const shape = (grow) => {
    c.beginPath(); c.arc(s.x, s.y, r + grow, 0, TAU);
    for (const l of s.lobes) { const lx = s.x + Math.cos(l.a) * r * l.d; const ly = s.y + Math.sin(l.a) * r * l.d; c.moveTo(lx + r * l.s + grow, ly); c.arc(lx, ly, r * l.s + grow, 0, TAU); }
    for (const d of s.drips) { const len = Math.min(d.max, drip * d.v) * u; const x = s.x + d.x * r; const wd = d.w * u + grow; c.moveTo(x + wd, s.y); c.lineTo(x + wd, s.y + r * 0.6 + len); c.arc(x, s.y + r * 0.6 + len, wd, 0, Math.PI); c.lineTo(x - wd, s.y); }
  };
  c.fillStyle = INK; shape(u * 0.09); c.fill();
  c.fillStyle = '#f0322d'; shape(0); c.fill();
  c.fillStyle = '#ff8b7a'; c.beginPath(); c.ellipse(s.x - r * 0.35, s.y - r * 0.4, r * 0.26, r * 0.15, -0.6, 0, TAU); c.fill();
  c.fillStyle = '#ffd9a0'; for (const l of s.lobes.slice(0, 5)) { c.beginPath(); c.ellipse(s.x + Math.cos(l.a) * r * 0.55, s.y + Math.sin(l.a) * r * 0.5, u * 0.1, u * 0.06, l.a, 0, TAU); c.fill(); }
}
function tomatoes(w, h, u, hit) {
  // around the face rather than on it: you still want to see them take it
  const spots = [[0.16, 0.3], [0.86, 0.4], [0.2, 0.68], [0.8, 0.72], [0.5, 0.9], [0.9, 0.16], [0.08, 0.92]];
  const balls = spots.map(([x, y], i) => ({
    x: w * (x + R(-0.04, 0.04)), y: h * (y + R(-0.03, 0.03)), sx: w * R(0.2, 0.8), d: 0.1 + i * 0.17, r: R(1.05, 1.75), done: false,
    lobes: many(10, (j) => ({ a: (j / 10) * TAU + R(-0.2, 0.2), d: R(0.8, 1.45), s: R(0.12, 0.34) })), drips: many(3, (j) => ({ x: -0.55 + j * 0.5 + R(-0.12, 0.12), w: R(0.09, 0.17), v: R(0.8, 2.2), max: R(1.2, 4) }))
  }));
  return {
    ms: 3100,
    draw(c, { t, u: unit, h: H, p }) {
      c.globalAlpha = fadeEnd(p);
      for (const b of balls) if (t - b.d >= 0.32) { if (!b.done) { b.done = true; hit?.(); } splat(c, b, t - b.d - 0.32, unit); }
      for (const b of balls) {
        const q = (t - b.d) / 0.32; if (q < 0 || q >= 1) continue;
        stamp(c, 'tomato', b.sx + (b.x - b.sx) * q, H * 1.1 + (b.y - H * 1.1) * q - Math.sin(q * Math.PI) * H * 0.16, unit * (0.8 + q * 3), q * 7);
      }
      c.globalAlpha = 1;
    }
  };
}

// --- chicken: a feather storm, and the bird itself ---
function chicken() {
  const f = many(64, () => ({ x: R(-0.05, 1.05), d: R(0, 1.1), v: R(0.34, 0.7), sway: R(0.03, 0.1), w: R(2, 4), r: R(-2, 2), s: R(0.9, 2) }));
  return {
    ms: 3100,
    draw(c, { t, w, h, u, p }) {
      c.globalAlpha = fadeEnd(p);
      for (const e of f) { const s = t - e.d; if (s < 0) continue; stamp(c, 'feather', (e.x + Math.sin(s * e.w + e.r) * e.sway) * w, -u * 2 + s * e.v * h, e.s * u, e.r + Math.sin(s * e.w) * 0.8); }
      const q = clamp((t - 0.35) / 2.1); const size = Math.min(w, h * 0.62) * 0.62;
      if (q > 0 && q < 1) stamp(c, 'rooster', w + size - q * (w + size * 2), h * 0.985 - size / 2 - Math.abs(Math.sin(t * 13)) * u * 0.8, size, Math.sin(t * 13) * 0.12);
      c.globalAlpha = 1;
    }
  };
}

// --- an honest answer: golden light and sparkle ---
function star(c, x, y, r, col) {
  c.fillStyle = col; c.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; const q = i % 2 ? r * 0.3 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath(); c.fill();
}
function honest() {
  const s = many(34, () => ({ x: Math.random(), y: Math.random(), d: R(0, 1.6), r: R(0.35, 1.05), c: Math.random() < 0.5 ? '#fff' : '#ffc21f' }));
  const conf = confetti(50);
  return {
    ms: 3000,
    draw(c, k) {
      const { t, w, h, u, p } = k; const a = Math.min(clamp(t / 0.35), fadeEnd(p, 0.8)); 
      c.globalAlpha = a; conf(c, k);
      for (const e of s) { const q = (t - e.d) / 0.8; if (q > 0 && q < 1) star(c, e.x * w, e.y * h, Math.sin(q * Math.PI) * e.r * u, e.c); }
      c.globalAlpha = 1;
    }
  };
}

// --- not buying it: the lights drop and the whole audience squints at you ---
function doubt() {
  const eyes = [[0.13, 0.3], [0.87, 0.27], [0.12, 0.47], [0.89, 0.44], [0.2, 0.7], [0.5, 0.72], [0.8, 0.7], [0.32, 0.8], [0.67, 0.81], [0.14, 0.89], [0.87, 0.9], [0.5, 0.92]]
    .map(([x, y]) => ({ x: x + R(-0.02, 0.02), y: y + R(-0.015, 0.015), s: R(0.55, 0.95), d: R(0.1, 0.9), b: R(1.2, 2.6) }));
  return {
    ms: 3000,
    draw(c, { t, w, h, u, p }) {
      const a = Math.min(clamp(t / 0.25), fadeEnd(p, 0.85)); c.globalAlpha = 0.5 * a; c.fillStyle = '#12030f'; c.fillRect(0, h * 0.665, w, h);
      c.globalAlpha = a;
      for (const e of eyes) {
        const g = clamp((t - e.d) / 0.18); if (!g) continue;
        const blink = Math.abs(t - e.b) < 0.09 ? 0.12 : 1; const open = 0.62 * outBack(g) * blink; const r = e.s * u * 0.62; const x = e.x * w; const y = e.y * h; const look = Math.atan2(h * 0.45 - y, w / 2 - x);
        for (const side of [-1, 1]) {
          const ex = x + side * r * 1.12; c.save(); c.translate(ex, y); c.rotate(side * -0.16); c.scale(1, Math.max(0.05, open));
          c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
          c.fillStyle = INK; c.beginPath(); c.arc(Math.cos(look) * r * 0.42, Math.sin(look) * r * 0.42, r * 0.46, 0, TAU); c.fill();
          c.fillStyle = '#4a1238'; c.fillRect(-r * 1.1, -r * 1.15, r * 2.2, r * 0.72); c.restore();
        }
      }
      c.globalAlpha = 1;
    }
  };
}

function pass() {
  const f = many(26, () => ({ x: R(0.02, 0.98), d: R(0, 0.8), v: R(0.5, 0.95), r: R(-1, 1), s: R(1, 1.9), w: R(2, 4) }));
  return { ms: 2400, draw(c, { t, w, h, u, p }) { c.globalAlpha = fadeEnd(p); for (const e of f) { const s = t - e.d; if (s > 0) stamp(c, 'ticket', e.x * w, -u * 2 + s * e.v * h, e.s * u, e.r + Math.sin(s * e.w) * 0.7); } c.globalAlpha = 1; } };
}

// --- it's getting hotter: fire climbs the stage and dies down ---
function fire() {
  const sparks = many(40, () => ({ x: Math.random(), d: R(0, 1.3), v: R(0.4, 0.9), s: R(0.06, 0.15) }));
  return {
    ms: 2100,
    draw(c, k) {
      const { t, p, w, h, u } = k; const up = Math.sin(clamp(p * 1.05) * Math.PI) ** 0.7; const top = h * (1.12 - 0.5 * up);
      ['#ff5b3a', '#ff8a1f', '#ffc21f', '#fff1a8'].forEach((col, i) => wall(c, k, top + i * h * 0.105, u * 2.1, col, 'fire', i * 2.3));
      c.fillStyle = '#ffe08a'; for (const s of sparks) { const q = (t - s.d) * s.v; if (q > 0 && q < 1) { c.beginPath(); c.arc((s.x + Math.sin(q * 9 + s.x * 9) * 0.03) * w, h * (1 - q), s.s * u * (1 - q), 0, TAU); c.fill(); } }
    }
  };
}

// --- the curtain ---
function curtain(from, to, ms) {
  return {
    ms, hold: to > 0,
    draw(c, { p, w, h, u, t }) {
      const shut = from + (to - from) * inOut(p); const half = (w / 2 + u) * shut; if (half < 1) return;
      const n = Math.max(5, Math.round(w / 90)); const s = half / n;
      for (const side of [0, 1]) {
        c.save(); if (side) { c.translate(w, 0); c.scale(-1, 1); }
        for (let i = 0; i < n; i++) {
          const x = i * s; const sway = Math.sin(t * 5 + i) * s * 0.06;
          c.fillStyle = i % 2 ? '#a3122b' : '#c91f3a'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + s + 1, 0); c.lineTo(x + s + 1 + sway, h - u * 0.5); c.quadraticCurveTo(x + s / 2, h + u * 0.35, x + sway, h - u * 0.5); c.closePath(); c.fill();
        }
        c.fillStyle = '#ffc21f'; c.fillRect(half - Math.min(6, half), 0, Math.min(6, half), h); c.restore();
      }
      // the pelmet leaves with the curtain
      const drop = u * 1.7 * clamp(shut * 3); const m = Math.max(4, Math.round(w / 95)); const q = w / m;
      for (let i = 0; i < m; i++) { c.fillStyle = '#7d0c20'; c.beginPath(); c.ellipse((i + 0.5) * q, drop * 0.35, q * 0.56, drop * 0.75, 0, 0, Math.PI); c.fill(); c.fillRect(i * q, 0, q + 1, drop * 0.36); }
      c.fillStyle = '#ffc21f'; c.fillRect(0, drop * 0.3, w, u * 0.1 * clamp(shut * 3));
    }
  };
}

export const EFFECTS = {
  truth: () => sweep('wave', ['#fff', '#2b9fe0', '#7fdcff']),
  dare: () => sweep('fire', ['#ffe08a', '#ffa51f', '#ff5b3a']),
  did_dare: roses,
  did_truth: honest,
  nope: tomatoes,
  doubt,
  skip: chicken,
  pass,
  fire,
  open: () => curtain(1, 0, 1300),
  close: () => curtain(0, 1, 750),
  party: () => { const conf = confetti(130); return { ms: 3000, draw: conf }; }
};
