<script>
  import { browserBars } from '../../lib/browserBars.js';
  // The match result, in the same flattened style as every round.
  import '../../styles/stage.css';
  import '../../styles/smash.css';
  import { tick, onMount } from 'svelte';
  import Smashed from './Smashed.svelte';
  import Fx from '../tod/Fx.svelte';
  import { standing } from './engine.js';
  export let game;
  export let userId;
  export let partnerId;
  export let partnerName;
  export let myAvatar = null;
  export let partnerAvatar = null;
  export let sharing = false;
  export let onShare;
  export let onRematch;
  export let onDone;
  let fx;
  $: m = standing(game.state, userId, partnerId);
  $: many = m.rounds.length > 1;
  $: title = m.lead > 0 ? 'You win!' : m.lead < 0 ? `${partnerName} wins!` : 'Dead heat!';
  onMount(() => { const t = setTimeout(async () => { await tick(); if (m.lead >= 0) fx?.play('party'); }, 900); return () => clearTimeout(t); });
</script>

<div class="stage-wrap" style="background: {m.lead > 0 ? '#5fe8b0' : m.lead < 0 ? '#ff8cc6' : '#ffc21f'}" use:browserBars>
  <div class="stage fs result" class:lost={m.lead < 0} class:tie={!m.lead}>
    <!-- several rounds: rounds won up top, the taps of each round below -->
    <Smashed lead={m.lead} {title} mine={many ? m.won : m.mine} theirs={many ? m.lost : m.theirs} rounds={m.rounds} {partnerName} {userId} {partnerId} {myAvatar} {partnerAvatar} />
    <div class="hud" style="justify-content: space-between">
      <button class="text" on:click={onDone}>Lobby</button>
      <button class="text" disabled={sharing} on:click={onShare}>{sharing ? 'Making it…' : 'Share'}</button>
    </div>
    <button class="go on" on:click={onRematch}>Rematch</button>
  </div>
  <Fx bind:this={fx} z={11} />
</div>
