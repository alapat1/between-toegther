<script>
  // A real pixel-art icon (pixelarticons) at a crisp integer size.
  import { ICONS } from './icons.js';
  export let name;
  export let size = 24; // use multiples of 24 so the pixels stay sharp
  $: svg = (ICONS[name] || '').replace(/width="24" height="24"/, `width="${size}" height="${size}"`);
</script>

<span class="px-icon" style="--s: {size}px" aria-hidden="true">{@html svg}</span>

<style>
  .px-icon { display: inline-flex; width: var(--s); height: var(--s); flex: none; line-height: 0; }
  .px-icon :global(svg) { display: block; shape-rendering: crispEdges; }
</style>
