<script>
  import { browserBars } from '../../lib/browserBars.js';
  // The end of a match, in the world it was played in: a chalked tally, the toy's
  // podium, or the winner's name in lights on the roof.
  import '../../styles/stage.css';
  import '../../styles/boards.css';
  import { onMount } from 'svelte';
  import Peep from '../../lib/Peep.svelte';
  import Fx from '../tod/Fx.svelte';
  import { BOARD_EFFECTS } from './effects.js';
  import { score, look } from './engine.js';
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
  let fx;
  $: kind = game.state.kind;
  $: m = score(game.state, userId);
  $: draws = (game.state.results || []).filter((r) => r === null).length;
  $: title = m.lead > 0 ? 'You win!' : m.lead < 0 ? `${partnerName} wins!` : 'All square';
  // a single round of dots and boxes says more in boxes than as 1 to 0
  $: boxes = kind === 'dots' && game.state.totalRounds === 1 ? look(game.state).score : null;
  $: sides = [{ seat: m.me, n: boxes ? boxes[m.me] : m.mine, name: 'You', id: userId, avatar: myAvatar, best: m.lead >= 0 }, { seat: 1 - m.me, n: boxes ? boxes[1 - m.me] : m.theirs, name: partnerName, id: partnerId, avatar: partnerAvatar, best: m.lead <= 0 }];
  onMount(() => { sfx(m.lead ? 'win' : 'hmm'); if (!m.lead || game.state.totalRounds === 1) return; // one round: the board just celebrated
    const t = setTimeout(() => fx?.play(kind), 350); return () => clearTimeout(t); });
</script>

<div class="stage-wrap board-wrap {kind}" use:browserBars={kind === 'dots' ? '#17124a' : null}>
  <div class="stage board result {kind}">
    {#if kind === 'ttt'}<svg width="0" height="0" style="position: absolute" aria-hidden="true"><filter id="chalk"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" /><feDisplacementMap in="SourceGraphic" scale="3.5" /></filter></svg>{/if}
    <div class="final"><h2>{title}</h2><p class="after">{boxes ? 'Boxes won' : game.state.totalRounds === 1 && !draws ? 'One round, winner takes all' : `Rounds won${draws ? `, ${draws} drawn` : ''}`}</p></div>
    <div class="sides">
      {#each sides as p}
        <div class="side-of c{p.seat}" class:best={p.best && m.lead !== 0}>
          <div class="who-of"><Peep avatar={p.avatar} id={p.id} face={!m.lead ? 'smug' : p.best ? 'lol' : 'mad'} /></div>
          <div class="plinth">
            {#if kind === 'ttt'}
              <svg class="chalks" viewBox="0 0 100 60" aria-hidden="true">{#each Array(p.n) as _, i}<path pathLength="1" style="--i: {i}" d={i % 5 === 4 ? 'M6 44L74 14' : `M${16 + (i % 5) * 15} 8Q${13 + (i % 5) * 15} 30 ${17 + (i % 5) * 15} 52`} />{/each}</svg>
            {/if}
            <b>{p.n}</b><span>{p.name}</span>
          </div>
        </div>
      {/each}
    </div>
    <div class="hud" style="justify-content: space-between">
      <button class="text" on:click={onDone}>Lobby</button>
      <button class="text" disabled={sharing} on:click={onShare}>{sharing ? 'Making it…' : 'Share'}</button>
    </div>
    <button class="go on" on:click={onRematch}>Rematch</button>
  </div>
  <Fx bind:this={fx} effects={BOARD_EFFECTS} z={11} />
</div>
