<script>
  // Top row shared by the full-screen games: progress, music, sound, menu.
  import MusicButton from './MusicButton.svelte';
  import { soundEnabled } from '../engine/prefs.js';
  export let pips = []; // '' | 'now' | 'match' | 'clash' per round
  export let onMenu;
  export let calm = true; // false while hands are flying: only the menu stays
</script>

<div class="hud">
  <div class="pips" aria-hidden="true">{#each pips as p}<span class={p}></span>{/each}</div>
  {#if calm}<MusicButton />
  <button aria-label={$soundEnabled ? 'mute sound effects' : 'turn sound effects on'} on:click={() => ($soundEnabled = !$soundEnabled)}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z" fill="currentColor" />{#if $soundEnabled}<path d="M15.500 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12" />{:else}<path d="M16 9.500l5 5M21 9.500l-5 5" />{/if}</svg>
  </button>{/if}
  <button aria-label="game menu" on:click={onMenu}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button>
</div>
