<script>
  import { browserBars } from '../../lib/browserBars.js';
  // The end of a "would you rather" game: score, verdict, and one thing left to argue about.
  import { onMount } from 'svelte';
  import '../../styles/stage.css';
  import Peep from '../../lib/Peep.svelte';
  import { sfx } from '../../engine/sound.js';
  export let game;
  export let userId;
  export let partnerId;
  export let myAvatar = null;
  export let partnerAvatar = null;
  export let sharing = false;
  export let onShare;
  export let onRematch;
  export let onDone;

  let duck = true;
  onMount(() => { sfx('win'); const t = setTimeout(() => (duck = false), 250); return () => clearTimeout(t); });

  $: pips = game.state?.pips || [];
  $: n = pips.length;
  $: matches = pips.filter((p) => p === 'match').length;
  $: verdict = matches === n ? 'You share one brain' : matches * 2 > n ? 'Scarily in sync' : matches * 2 === n ? 'Half twins, half rivals' : matches ? 'Opposites, clearly' : 'Not one. Impressive.';
  const lower = (s) => s[0].toLowerCase() + s.slice(1);
  $: fought = (game.state?.prompts || [])[pips.indexOf('clash')];
  $: close = matches * 2 >= n;
</script>

<div class="stage-wrap" use:browserBars={'#ff8cc6'}>
  <div class="stage over">
    <div class="flood"></div>
    <p class="num" style="--digits: {`${matches}/${n}`.length}" aria-label="{matches} of {n} matched">{matches}/{n}</p>
    <div class="lines">
      <h2>{verdict}</h2>
      {#if fought}<p>Still to settle: {lower(fought[0])}, or {lower(fought[1])}?</p>{/if}
    </div>
    <div class="who me" class:duck><Peep avatar={myAvatar} id={userId} face={close ? 'big' : 'fear'} /></div>
    <div class="who them" class:duck><Peep avatar={partnerAvatar} id={partnerId} face={close ? 'love' : 'lol'} /></div>
    <div class="hud" style="justify-content: space-between">
      <button class="text" on:click={onDone}>Lobby</button>
      <button class="text" disabled={sharing} on:click={onShare}>{sharing ? 'Making it…' : 'Share'}</button>
    </div>
    <button class="go on" on:click={onRematch}>Rematch</button>
  </div>
</div>
