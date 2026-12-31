<script>
  import { browserBars } from '../../lib/browserBars.js';
  // Curtain call: who was braver, and what each of them actually did.
  import { tick, onMount } from 'svelte';
  import '../../styles/stage.css';
  import '../../styles/spotlight.css';
  import Peep from '../../lib/Peep.svelte';
  import TOD from './TOD.svelte';
  import Fx from './Fx.svelte';
  import { tally } from './engine.js';
  import { sfx } from '../../engine/sound.js';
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
  // the last round gets its flowers or tomatoes, the curtain falls, and rises on the result
  let ending = !!game.state.log?.length;
  let gone = false;
  let fx;
  onMount(() => { if (!ending) sfx('win'); return () => (gone = true); });
  async function finish() {
    sfx('curtain'); await fx?.play('close');
    if (gone) return;
    ending = false; await tick(); sfx('win');
    await fx?.play('open');
    if (!gone) fx?.play('party');
  }
  $: mine = tally(game.state, userId);
  $: theirs = tally(game.state, partnerId);
  $: lead = theirs.dodged - mine.dodged; // fewer dodges = braver
  $: headline = lead > 0 ? "You're the brave one" : lead < 0 ? `${partnerName} is the brave one` : mine.dodged ? 'Equally chicken' : 'Totally fearless';
</script>

{#if ending}
<TOD {game} {userId} {partnerId} {partnerName} {myAvatar} {partnerAvatar} finale={finish} />
{:else}
<div class="stage-wrap" style="background: #2b0d33" use:browserBars>
  <div class="stage tod over">
    <div class="beam"></div><div class="pool"></div>
    <h2 class="title">{headline}</h2>
    <div class="duo">
      <div class:champ={lead > 0}><Peep avatar={myAvatar} id={userId} face={lead >= 0 ? 'big' : 'fear'} /></div>
      <div class:champ={lead < 0}><Peep avatar={partnerAvatar} id={partnerId} face={lead <= 0 ? 'lol' : 'no'} /></div>
    </div>
    <div class="tally">
      <span class="n">You</span><span></span><span class="n">{partnerName}</span>
      <b>{mine.truths}</b><span>honest truths</span><b>{theirs.truths}</b>
      <b>{mine.dares}</b><span>dares done</span><b>{theirs.dares}</b>
      <b>{mine.dodged}</b><span>chickened out</span><b>{theirs.dodged}</b>
    </div>
    <div class="hud" style="justify-content: space-between">
      <button class="text" on:click={onDone}>Lobby</button>
      <button class="text" disabled={sharing} on:click={onShare}>{sharing ? 'Making it…' : 'Share'}</button>
    </div>
    <button class="go on" on:click={onRematch}>Rematch</button>
  </div>
</div>
{/if}
<div class="over-all"><Fx bind:this={fx} z={1} /></div>

<style>
  .over-all { position: fixed; inset: 0; z-index: 31; pointer-events: none; }
</style>
