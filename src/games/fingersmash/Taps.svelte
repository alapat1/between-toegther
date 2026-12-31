<script>
  // Makes every tap visible: a white dot right under the finger and one ripple,
  // gone in under half a second so fast tapping never fills the screen.
  import { onMount, onDestroy } from 'svelte';
  import { reducedMotion } from '../../engine/prefs.js';
  let el; let c; let w = 0; let h = 0; let raf = 0; let live = []; let ro;
  const TAU = Math.PI * 2; const MS = 380;

  function size() {
    if (!el || !el.offsetWidth) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = el.offsetWidth; h = el.offsetHeight; el.width = w * dpr; el.height = h * dpr;
    c = el.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  onMount(() => { size(); ro = new ResizeObserver(() => { if (el && (el.offsetWidth !== w || el.offsetHeight !== h)) size(); }); ro.observe(el); });
  onDestroy(() => { cancelAnimationFrame(raf); ro?.disconnect(); });

  export function clear() { live = []; c?.clearRect(0, 0, w, h); }
  /** x, y in pixels; big marks every fiftieth tap. */
  export function hit(x, y, { big = false } = {}) {
    if (!c) return;
    if (live.length > 24) live.shift();
    live.push({ x, y, big, t0: performance.now() });
    if (!raf) raf = requestAnimationFrame(draw);
  }

  function draw(now) {
    c.clearRect(0, 0, w, h);
    live = live.filter((b) => now - b.t0 < MS);
    const u = Math.min(w * 0.075, 36);
    c.fillStyle = c.strokeStyle = '#fff';
    for (const b of live) {
      const q = Math.max(0, now - b.t0) / MS; const out = 1 - (1 - q) ** 3;
      c.globalAlpha = 1 - q; c.beginPath(); c.arc(b.x, b.y, u * ($reducedMotion ? 0.9 : 1 - q * 0.6), 0, TAU); c.fill();
      if ($reducedMotion) continue;
      c.globalAlpha = (1 - q) * 0.9; c.lineWidth = u * 0.24 * (1 - q) + 0.5; c.beginPath(); c.arc(b.x, b.y, u * (1 + out * (b.big ? 5 : 1.3)), 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
    raf = live.length ? requestAnimationFrame(draw) : 0;
  }
</script>

<canvas bind:this={el} aria-hidden="true"></canvas>

<style>
  canvas { display: block; width: 100%; height: 100%; pointer-events: none; }
</style>
