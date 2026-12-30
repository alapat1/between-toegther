<script>
  // First-time rules card for each game (and reopenable from the menu).
  import PlateButton from './PlateButton.svelte';
  export let type;      // 'wyr' | 'tod' | 'spin' | 'fs'
  export let mode = ''; // tod: 'self' | 'dealer'
  export let onClose;

  const RULES = {
    wyr: { title: 'Would you rather', steps: ['You each secretly pick one of two options.', 'Once you’ve both picked, the answers flip over — did you match or clash?', 'Tap next round when you’re ready. There’s no clock.'] },
    tod: { title: 'Truth or dare', steps: [
      'Take turns in the spotlight. Throw truth or dare; after two truths in a row it has to be a dare.',
      'The other person sees the card first. They can send it, swap it or write their own.',
      'You each get one free pass. After that, refusing means they set you a forfeit.',
      '“Too far” is always free. You get a gentler card, no questions asked.',
      'The other person decides if they believe you, or if the dare counts. The cards get bolder as you go.'] },
    spin: { title: 'Spin the wheel', steps: ['The spinner spins for a truth or dare prompt.', 'Do it, then tap “i did it”. You can skip a prompt you don’t want.', 'The other person decides if it counts — a point if it does. Then you swap.'] },
    fs: { title: 'Finger smash', steps: ['Tap ready together. A short countdown starts the round.', 'Tap the big button as fast as you can for 30 seconds.', 'Most taps wins the round. Play a few rounds for the match.'] }
  };
  $: info = RULES[type] || RULES.wyr;
  $: extra = type === 'tod' ? (mode === 'dealer' ? 'In this game, you choose truth or dare for each other.' : 'In this game, you each choose your own.') : '';
</script>

<svelte:window on:keydown={(e) => e.key === 'Escape' && onClose()} />

<div class="howto" role="dialog" aria-modal="true" aria-label={'how to play ' + info.title}>
  <div class="card">
    <p class="kicker">How to play</p>
    <h2>{info.title}</h2>
    <ol>
      {#each info.steps as step}<li>{step}</li>{/each}
    </ol>
    {#if extra}<p class="extra">{extra}</p>{/if}
    <PlateButton accent="var(--accent-blue-atoll)" onAccent="var(--on-accent-blue-atoll)" on:click={onClose}>Got it</PlateButton>
  </div>
</div>

<style>
  .howto { position: fixed; inset: 0; z-index: 40; background: rgba(16, 13, 12, 0.92); display: flex; align-items: center; justify-content: center; padding: 24px; }
  .card { width: 100%; max-width: 420px; display: flex; flex-direction: column; gap: 14px; }
  .kicker { font-family: var(--font-mono); font-size: 16px; color: var(--text-soft); margin: 0; }
  h2 { font-family: var(--font-display); font-size: 20px; margin: 0; }
  ol { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 10px; color: var(--text); font-size: 16px; line-height: 1.45; }
  .extra { color: var(--accent-blue-atoll); font-size: 16px; margin: 0; }
</style>
