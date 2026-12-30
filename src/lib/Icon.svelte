<script>
  import { ICONS } from './icons.js';
  export let name;
  export let size = 24;
  $: svg = (ICONS[name] || '').replace(/width="24"\s+height="24"/, `width="${size}" height="${size}"`).replace('stroke-width="2"', 'stroke-width="2.5"');
</script>

<span class="icon" style="--s: {size}px" aria-hidden="true">{@html svg}</span>

<style>
  .icon { display: inline-flex; width: var(--s); height: var(--s); flex: none; line-height: 0; }
  .icon :global(svg) { display: block; }
</style>
