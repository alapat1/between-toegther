<script>
  import { covers } from './browserBars.js';
  // A game invite, over whatever screen you're on. Received: their character
  // asks, you play or pass. Sent: a quiet strip while you wait.
  import { onMount } from 'svelte';
  import Peep from './Peep.svelte';
  import { gameTitle } from '../engine/summary.js';
  import { sfx } from '../engine/sound.js';
  import { buzz } from '../engine/prefs.js';

  export let invite;
  export let mine = false;       // I sent it
  export let partner;            // { name, avatar, id }
  export let partnerAway = false;
  export let busy = false;
  export let onAccept;
  export let onDecline;
  export let onSendLink;

  const COLORS = { wyr: '#ff8cc6', tod: '#ff8a4c', fs: '#6ee7b7', ttt: '#ffe27a', c5: '#5cc8ff', dots: '#b9a5ff' };
  $: title = gameTitle(invite.game_type).replace(/^./, (c) => c.toUpperCase());
  $: detail = [`${invite.rounds} ${invite.rounds === 1 ? 'round' : 'rounds'}`, invite.config?.theme, { together: 'in the same room', call: 'on a call', text: 'by text' }[invite.config?.place], { dealer: 'pick for each other', fade: 'fading marks' }[invite.config?.mode]].filter(Boolean).join(', ');
  onMount(() => {
    if (mine) return;
    sfx('go'); buzz([60, 40, 60]);
    const before = document.title; // so a background tab shows it too
    document.title = `${partner.name} wants to play`;
    return () => { document.title = before; };
  });
</script>

{#if !mine}<div class="dim" use:covers></div>{/if}
<section class="sheet" class:mine style="--c: {COLORS[invite.game_type]}" role={mine ? 'status' : 'dialog'} aria-label="game invite">
  <div class="peep"><Peep avatar={partner.avatar} id={partner.id} face={mine ? 'think' : 'big'} /></div>
  {#if mine}
    <p class="ask">{partnerAway ? `${partner.name} isn't here right now` : `Asking ${partner.name}…`}</p>
    <p class="detail">{partnerAway ? `Your ${gameTitle(invite.game_type)} invite will be waiting when they open the app.` : `${title}, ${detail}`}</p>
    <div class="row">
      <button class="quiet" disabled={busy} on:click={onDecline}>Cancel</button>
      {#if partnerAway}<button class="main" on:click={onSendLink}>Send them a link</button>{/if}
    </div>
  {:else}
    <p class="ask">{partner.name} wants to play</p>
    <h2>{title}</h2>
    <p class="detail">{detail}</p>
    <div class="row">
      <button class="quiet" disabled={busy} on:click={onDecline}>Not now</button>
      <button class="main" disabled={busy} on:click={onAccept}>{busy ? 'Starting…' : 'Play'}</button>
    </div>
  {/if}
</section>

<style>
  .dim { position: fixed; inset: 0; z-index: 41; background: #0009; }
  .sheet { position: fixed; z-index: 42; bottom: 0; left: 50%; width: min(100vw, 480px); margin-left: calc(min(100vw, 480px) / -2); background: var(--c); color: #15110d; border-radius: 28px 28px 0 0; padding: 26px 20px calc(20px + env(safe-area-inset-bottom, 0px)); animation: up 0.42s cubic-bezier(0.2, 1.2, 0.4, 1); }
  @keyframes up { from { translate: 0 110%; } }
  /* they lean over the top edge of the sheet */
  .peep { position: absolute; right: 14px; bottom: calc(100% - 2px); width: 170px; height: 170px; animation: pop 0.45s cubic-bezier(0.2, 1.5, 0.4, 1) 0.25s backwards; pointer-events: none; }
  .mine .peep { width: 96px; height: 96px; }
  .peep :global(img) { width: 100%; height: 100%; display: block; scale: -1 1; }
  @keyframes pop { from { translate: 0 30%; opacity: 0; } }
  p { margin: 0; }
  .ask { font-weight: 700; font-size: 18px; }
  h2 { font: 400 38px/1 var(--font-display); margin: 6px 0 8px; }
  .detail { font-size: 16px; font-weight: 500; }
  .row { display: flex; gap: 10px; margin-top: 18px; }
  button { min-height: 56px; border: 0; border-radius: var(--radius); padding: 0 22px; font: 400 21px var(--font-display); cursor: pointer; }
  button:disabled { opacity: 0.6; }
  .main { flex: 1; background: #15110d; color: #fff; }
  .quiet { background: #15110d1f; color: #15110d; }
</style>
