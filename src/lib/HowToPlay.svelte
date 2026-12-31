<script>
  import { covers } from './browserBars.js';
  // First-time rules card for each game (and reopenable from the menu).
  import PlateButton from './PlateButton.svelte';
  export let type;      // the game's id, see RULES
  export let mode = ''; // the variant being played, if the game has any
  export let onClose;

  const RULES = {
    wyr: { title: 'Would you rather', steps: ['You each secretly pick one of two options.', 'Once you’ve both picked, the answers flip over — did you match or clash?', 'Tap next round when you’re ready. There’s no clock.'] },
    tod: { title: 'Truth or dare', steps: [
      'Take turns in the spotlight. Throw truth or dare; after two truths in a row it has to be a dare.',
      'The other person sees the card first. They can send it, swap it or write their own.',
      'You each get one free pass. After that, refusing means they set you a forfeit.',
      '“Too far” is always free. You get a gentler card, no questions asked.',
      'The other person decides if they believe you, or if the dare counts. The cards get bolder as you go.'] },
    ttt: { title: 'Tic-tac-toe', steps: ['Take turns to chalk a mark in an empty square.', 'Three in a row wins the round: across, down or corner to corner.', 'You take turns to start. Most rounds wins.'] },
    c5: { title: 'Connect 5', steps: ['Tap a column to drop your disc in. Hold and slide to aim first.', 'Five in a row wins the round: across, down or slanted.', 'You take turns to start. Most rounds wins.'] },
    dots: { title: 'Dots and boxes', steps: ['Take turns to draw a line between two dots.', 'Draw the fourth side of a box and you move in, then go again.', 'When every box is taken, whoever has the most wins the round.', 'Careful with the third side: it hands the box over.'] },
    fs: { title: 'Finger smash', steps: ['Tap ready together. A 3, 2, 1 starts the round.', 'Tap anywhere, as fast as you can, for 30 seconds. Two thumbs work best.', 'Pull ahead and your side takes over the screen. You’ll see their taps land too.', 'Most taps wins the round. Most rounds wins the match, and total taps settle a tie.'] }
  };
  $: info = RULES[type] || RULES.wyr;
  $: extra = type === 'tod' ? (mode === 'dealer' ? 'In this game, you choose truth or dare for each other.' : 'In this game, you each choose your own.') : type === 'ttt' && mode === 'fade' ? 'Fading rules: you keep three marks. Your fourth rubs out your oldest, which goes faint first.' : '';
</script>

<svelte:window on:keydown={(e) => e.key === 'Escape' && onClose()} />

<div class="howto" use:covers role="dialog" aria-modal="true" aria-label={'how to play ' + info.title}>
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
