// Full-screen moments for the board games, one per world: chalk scribbles, discs
// raining past, fireworks over the rooftops. Same shape as the truth or dare ones.
const INK = '#15110d';
const TAU = Math.PI * 2;
const R = (a, b) => a + Math.random() * (b - a);
const clamp = (x) => Math.min(1, Math.max(0, x));
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const fade = (p, from) => 1 - clamp((p - from) / (1 - from));

// shapes as lists of points, so chalk can draw them bit by bit
const star = (r) => many(11, (i) => { const a = -TAU / 4 + (i / 10) * TAU; const q = i % 2 ? r * 0.45 : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
const swirl = (r) => many(40, (i) => { const a = (i / 40) * TAU * 2.6; return [Math.cos(a) * r * (i / 40), Math.sin(a) * r * (i / 40)]; });
const heart = (r) => many(31, (i) => { const a = (i / 30) * TAU; return [r * 0.065 * 16 * Math.sin(a) ** 3, -r * 0.065 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; });
const zig = (r) => many(9, (i) => [(i / 8 - 0.5) * 2 * r, i % 2 ? -r * 0.35 : r * 0.35]);

function ttt(w, h, u) {
  const kinds = [star, swirl, heart, zig]; const ink = ['#ffe27a', '#ff9fcf', '#9fe3ff', '#fff'];
  const bits = many(20, (i) => ({ x: ((i % 4) + R(0.2, 0.8)) * w / 4, y: (Math.floor(i / 4) + R(0.2, 0.8)) * h / 5, pts: kinds[i % 4](u * R(0.7, 1.25)), a: R(-0.5, 0.5), c: ink[(i * 7) % 4], d: R(0, 0.7) }));
  const dust = many(90, () => ({ x: w / 2, y: h * 0.45, a: R(0, TAU), v: R(1, 9) * u, r: R(0.03, 0.1) * u, c: ink[Math.floor(R(0, 4))] }));
  return { ms: 2300, cover: 1, draw(c, { t, p }) {
    c.lineCap = c.lineJoin = 'round';
    c.globalAlpha = fade(p, 0.75);
    for (const b of bits) {
      const q = clamp((t - b.d) / 0.5); if (!q) continue;
      c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.strokeStyle = b.c; c.lineWidth = u * 0.13; c.setLineDash([u * 0.3, u * 0.045, u * 0.12, u * 0.03]);
      c.beginPath(); b.pts.slice(0, Math.max(2, Math.ceil(q * b.pts.length))).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.restore();
    }
    for (const d of dust) { const e = 1 - Math.exp(-t * 2.4); c.globalAlpha = 0.8 * (1 - clamp(t / 1.5)); c.fillStyle = d.c; c.beginPath(); c.arc(d.x + Math.cos(d.a) * d.v * e, d.y + Math.sin(d.a) * d.v * e + t * t * u, d.r, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  } };
}

function c5(w, h, u) {
  const discs = many(34, (i) => ({ x: R(0, w), d: R(0, 1.1), r: u * R(0.6, 1.15), c: i % 2 ? '#ffc21f' : '#ff5fa8', vx: R(-1.2, 1.2) * u, s: R(1.5, 4), a: R(0, TAU) }));
  const g = h * 2.1; const floor = h - u;
  return { ms: 2700, cover: 1, draw(c, { t }) {
    for (const d of discs) {
      let q = t - d.d; if (q < 0) continue;
      // fall, then two shrinking bounces, then off the bottom
      const start = -d.r * 2; let v = 0; let y; const t1 = Math.sqrt((2 * (floor - start)) / g); const q0 = q;
      if (q < t1) y = start + 0.5 * g * q * q; else { v = g * t1 * 0.42; q -= t1; y = floor - v * q + 0.5 * g * q * q; }
      if (y > h + d.r * 2) continue;
      const x = d.x + d.vx * q0; const flat = Math.abs(Math.cos(d.a + q0 * d.s));
      c.save(); c.translate(x, y); c.rotate(d.a); c.scale(1, 0.25 + 0.75 * flat);
      c.fillStyle = d.c; c.strokeStyle = INK; c.lineWidth = u * 0.09; c.beginPath(); c.arc(0, 0, d.r, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = '#15110d40'; c.beginPath(); c.arc(0, 0, d.r * 0.62, 0, TAU); c.stroke(); c.restore();
    }
  } };
}

function dots(w, h, u) {
  const ink = ['#ffd75e', '#ff8cc6', '#8be9ff', '#fff']; const pops = many(7, (i) => ({ x: R(0.12, 0.88) * w, y: R(0.1, 0.45) * h, d: i * 0.27, c: ink[i % 4], n: 22, r: R(2.4, 4) * u, a: R(0, 1) }));
  return { ms: 2900, cover: 1, draw(c, { t }) {
    c.lineCap = 'round';
    for (const f of pops) {
      const q = t - f.d; if (q < 0) continue;
      if (q < 0.45) { const k = 1 - (1 - q / 0.45) ** 2; const y = h - (h - f.y) * k; c.strokeStyle = f.c; c.lineWidth = u * 0.1; c.globalAlpha = 0.9; c.beginPath(); c.moveTo(f.x, y); c.lineTo(f.x, y + u * (1 - k) * 1.6); c.stroke(); continue; }
      const k = clamp((q - 0.45) / 1.1); if (k >= 1) continue; const e = 1 - (1 - k) ** 3; c.globalAlpha = 1 - k * k;
      for (let i = 0; i < f.n; i++) {
        const a = f.a + (i / f.n) * TAU; const len = f.r * (i % 2 ? 1 : 0.62); const x = f.x + Math.cos(a) * len * e; const y = f.y + Math.sin(a) * len * e + k * k * u * 1.2;
        c.strokeStyle = i % 2 ? f.c : '#fff'; c.lineWidth = u * 0.13 * (1 - k * 0.6); c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(a) * u * 0.5 * (1 - k), y - Math.sin(a) * u * 0.5 * (1 - k)); c.stroke();
      }
    }
    c.globalAlpha = 1;
  } };
}

export const BOARD_EFFECTS = { ttt, c5, dots };
