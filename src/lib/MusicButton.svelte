<script>
  // One tap: background music on or off.
  import { musicEnabled } from '../engine/prefs.js';
</script>

<button type="button" class="music" aria-pressed={$musicEnabled} aria-label={$musicEnabled ? 'turn music off' : 'turn music on'} on:click={() => ($musicEnabled = !$musicEnabled)}>
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v12" /><circle cx="6.500" cy="18" r="2.500" /><circle cx="17.500" cy="16" r="2.500" />{#if !$musicEnabled}<path d="M3 3l18 18" />{/if}</svg>
</button>

<style>
  .music { width: 44px; height: 44px; display: grid; place-items: center; flex: none; background: none; border: 0; padding: 0; color: inherit; cursor: pointer; }
  svg { width: 25px; height: 25px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
</style>
