<script>
  // The end of a round (and of the match): the loser gets flattened.
  import { onMount } from 'svelte';
  import Peep from '../../lib/Peep.svelte';
  import { FINGER } from './finger.js';
  import { sfx } from '../../engine/sound.js';
  import { buzz } from '../../engine/prefs.js';
  export let lead = 0;       // > 0 I won, < 0 they did, 0 a tie
  export let title;
  export let mine = 0;
  export let theirs = 0;
  export let partnerName;
  export let userId;
  export let partnerId;
  export let myAvatar = null;
  export let partnerAvatar = null;
  export let rounds = null;  // final screen: every round's numbers
  onMount(() => {
    const t = [setTimeout(() => { sfx('slam'); if (lead) sfx('squish'); buzz([70, 30, 40]); }, 620), setTimeout(() => sfx(lead > 0 ? 'win' : lead < 0 ? 'boo' : 'go'), 1000)];
    return () => t.forEach(clearTimeout);
  });
</script>

<div class="flood"></div>
<h2 class="title">{title}</h2>
<div class="versus" class:small={rounds && rounds.length > 1}>
  <div class:best={lead >= 0}><b>{mine}</b><span>You</span></div>
  <div class:best={lead <= 0}><b>{theirs}</b><span>{partnerName}</span></div>
</div>
{#if rounds && rounds.length > 1}
  <ol class="rounds" aria-label="taps each round, yours first">
    {#each rounds as r}<li><b class:top={r.mine > r.theirs}>{r.mine}</b><i></i><b class:top={r.theirs > r.mine}>{r.theirs}</b></li>{/each}
  </ol>
{/if}
<div class="pair" class:mewon={lead > 0} class:theywon={lead < 0}>
  {#each [[userId, myAvatar, lead >= 0], [partnerId, partnerAvatar, lead <= 0]] as [id, avatar, won]}
    <div class="body" class:flat={!won}><Peep {avatar} {id} face={won ? (lead ? 'lol' : 'big') : 'rage'} /></div>
  {/each}
  {#if lead}<div class="finger">{@html FINGER}</div><div class="dust"><i></i><i></i><i></i><i></i></div>{/if}
</div>
