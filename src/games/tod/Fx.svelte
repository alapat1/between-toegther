<script>
  // Plays one full-screen effect at a time over its parent. Draws only while
  // something is playing, and never blocks taps.
  import { onDestroy } from 'svelte';
  import { reducedMotion } from '../../engine/prefs.js';
  import { EFFECTS, loadSprites } from './effects.js';
  export let z = 7;
  export let effects = EFFECTS; // other games bring their own
  let el;
  let raf = 0;
  let finish = null;
  if (effects === EFFECTS) loadSprites();

  function stop() { cancelAnimationFrame(raf); raf = 0; const f = finish; finish = null; f?.(); }
  onDestroy(stop);

  /** Resolves when the effect ends. onCover runs while the screen is hidden behind it. */
  export function play(name, { onCover = null, onHit = null } = {}) {
    stop();
    // hidden tabs get no animation frames: never let a game wait for one
    if (!el || $reducedMotion || document.visibilityState !== 'visible') { onCover?.(); return Promise.resolve(); }
    const box = el.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = box.width; const h = box.height;
    el.width = w * dpr; el.height = h * dpr;
    const c = el.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const u = Math.min(w * 0.1, h * 0.062, 58);
    const fx = effects[name](w, h, u, onHit);
    let cover = onCover;
    let start = 0;
    return new Promise((resolve) => {
      // safety net: if frames stop (phone locked mid-effect), the game still moves on
      const net = setTimeout(stop, fx.ms + 400);
      finish = () => { clearTimeout(net); if (!fx.hold) c.clearRect(0, 0, w, h); const f = cover; cover = null; f?.(); resolve(); };
      const frame = (now) => {
        if (!start) start = now;
        const ms = now - start; const p = Math.min(1, ms / fx.ms);
        c.clearRect(0, 0, w, h);
        fx.draw(c, { t: ms / 1000, p, w, h, u });
        if (cover && p >= fx.cover) { const f = cover; cover = null; f(); }
        if (p >= 1) stop(); else raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    });
  }
</script>

<canvas bind:this={el} aria-hidden="true" style="z-index: {z}"></canvas>

<style>
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
</style>
