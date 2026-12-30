<script>
  // flows.md §2.8 — every game's setup screen. Rounds dialer + optional heat
  // dial. Since the 2026-07-10 rethink, whoever configures this and taps
  // the button is sending an invite, not starting the game outright — the
  // other partner accepts or declines (see Room.svelte's invite flow).
  // Still presence-gated: no point inviting an empty room.
  import PlateButton from './PlateButton.svelte';

  export let title;
  export let accent = 'var(--accent-orange-pop)';
  export let onAccent = 'var(--on-accent-orange-pop)';
  export let roundPresets = [6, 12, 20];
  export let showHeatDial = false;
  export let showModeToggle = false; // truth or dare: who picks truth/dare
  export let partnerPresent = false;
  export let partnerName = 'the other player';
  export let onBack = () => {};
  export let onStart; // (rounds, heat) => void — sends an invite, doesn't start directly

  let rounds = roundPresets[1] ?? roundPresets[0];
  let heat = 1; // 0=casual .. 3=unfiltered
  const heatLabels = ['casual', 'playful', 'romantic', 'unfiltered'];
  let mode = 'self'; // 'self' | 'dealer'

  function sendInvite() {
    if (partnerPresent) onStart(rounds, heatLabels[heat], mode);
  }
</script>

<div class="cabinet" style="--cab-accent: {accent}; --cab-on-accent: {onAccent};">
  <button type="button" class="back" on:click={onBack}>← All games</button>
  <h2 class="marquee">{title}</h2>

  <div class="dial-row">
    <label class="dial-label" for="rounds">Rounds</label>
    <input id="rounds" type="range" min={roundPresets[0]} max={roundPresets[roundPresets.length - 1]} step="1" bind:value={rounds} />
    <span class="dial-readout">{rounds}</span>
  </div>

  {#if showHeatDial}
    <div class="dial-row">
      <label class="dial-label" for="heat">Heat</label>
      <input id="heat" type="range" min="0" max="3" step="1" bind:value={heat} />
      <span class="dial-readout">{heatLabels[heat]}</span>
    </div>
  {/if}

  {#if showModeToggle}
    <div class="mode-row" role="group" aria-label="who picks truth or dare">
      <button type="button" class="mode-opt" class:active={mode === 'self'} aria-pressed={mode === 'self'} on:click={() => (mode = 'self')}>
        <strong>Pick your own</strong><span>You choose truth or dare for yourself</span>
      </button>
      <button type="button" class="mode-opt" class:active={mode === 'dealer'} aria-pressed={mode === 'dealer'} on:click={() => (mode = 'dealer')}>
        <strong>Pick for each other</strong><span>{partnerName} chooses for you, you choose for {partnerName}</span>
      </button>
    </div>
  {/if}

  <PlateButton accent={partnerPresent ? accent : 'var(--surface-2)'} onAccent={partnerPresent ? onAccent : 'var(--text-soft)'} disabled={!partnerPresent} on:click={sendInvite}>
    {partnerPresent ? `Ask ${partnerName} to play` : 'waiting for someone to join…'}
  </PlateButton>
</div>

<style>
  .mode-row { display: flex; flex-direction: column; gap: 8px; }
  .mode-opt {
    display: flex; flex-direction: column; gap: 2px; text-align: left; cursor: pointer;
    background: var(--surface); color: var(--text); border: 2px solid transparent; padding: 14px 16px; border-radius: var(--radius);
    font-family: var(--font-body);
  }
  .mode-opt strong { font-family: var(--font-display); font-size: 20px; }
  .mode-opt span { font-size: 14px; color: var(--text-soft); }
  .mode-opt.active { border-color: var(--cab-accent); }
  .back { align-self: flex-start; background: none; border: 0; color: var(--text-soft); font: 700 16px var(--font-body); padding: 0; min-height: 44px; cursor: pointer; }
  .cabinet {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .marquee { font: 400 34px/1.05 var(--font-display); color: var(--cab-accent); margin: -8px 0 0; }
  .dial-row { display: flex; align-items: center; gap: 10px; }
  .dial-label { font-family: var(--font-mono); font-size: 14px; color: var(--text-soft); flex: 1; }
  .dial-readout { font-family: var(--font-mono); font-size: 14px; min-width: 60px; text-align: right; }
</style>
