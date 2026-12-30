<script>
  // The base tactile atom for the whole system (design-bank.md §2 skeleton,
  // effects #1 "spark press"). Every button/card/plate in the app should be
  // built from this, not a one-off — that's what keeps "press travels into
  // a hard offset shadow" consistent everywhere instead of drifting per screen.
  export let accent = 'var(--accent-orange-pop)';
  export let onAccent = 'var(--on-accent-orange-pop)';
  export let disabled = false;

  import { sfx } from '../engine/sound.js';
  let pressed = false;
</script>

<button
  class="plate"
  class:pressed
  {disabled}
  style="--accent: {accent}; --on-accent: {onAccent};"
  on:pointerdown={() => (pressed = true)}
  on:pointerup={() => (pressed = false)}
  on:pointerleave={() => (pressed = false)}
  on:click
  on:click={() => sfx('tap')}
>
  <slot />
</button>

<style>
  .plate {
    font: 400 20px/1.2 var(--font-display); color: var(--on-accent); background: var(--accent);
    border: 0; border-radius: var(--radius); min-height: 54px; padding: 14px 22px; cursor: pointer;
    box-shadow: 0 var(--plate-shadow-y) 0 0 #00000059;
    transition: translate 90ms ease-out, box-shadow 90ms ease-out;
  }
  .plate.pressed { translate: 0 var(--plate-press-travel); box-shadow: 0 0 0 0 #0000; }
  .plate:disabled { opacity: 0.45; cursor: not-allowed; }
</style>
