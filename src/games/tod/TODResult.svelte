<script>
  // Curtain call: who was braver, and what each of them actually did.
  import '../../styles/stage.css';
  import '../../styles/spotlight.css';
  import Peep from '../../lib/Peep.svelte';
  import { tally } from './engine.js';
  import TOD from './TOD.svelte';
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
  // the last round gets its flowers or tomatoes before the tally
  let ending = !!game.state.log?.length;
  function finish() { ending = false; sfx('win'); }
  $: mine = tally(game.state, userId);
  $: theirs = tally(game.state, partnerId);
  $: lead = theirs.dodged - mine.dodged; // fewer dodges = braver
  $: headline = lead > 0 ? "You're the brave one" : lead < 0 ? `${partnerName} is the brave one` : mine.dodged ? 'Equally chicken' : 'Totally fearless';
</script>

{#if ending}
<TOD {game} {userId} {partnerId} {partnerName} {myAvatar} {partnerAvatar} finale={finish} />
{:else}
<div class="stage-wrap" style="background: #1c0722">
  <div class="stage tod over">
    <div class="beam"></div><div class="pool"></div>
    <h2 class="title">{headline}</h2>
    <div class="duo">
      <div class:champ={lead > 0}><Peep avatar={myAvatar} id={userId} face={lead >= 0 ? 'big' : 'fear'} /></div>
      <div class:champ={lead < 0}><Peep avatar={partnerAvatar} id={partnerId} face={lead <= 0 ? 'lol' : 'no'} /></div>
    </div>
    <div class="tally">
      <span class="n">You</span><span></span><span class="n">{partnerName}</span>
      <b>{mine.truths}</b><span>truths told</span><b>{theirs.truths}</b>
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
