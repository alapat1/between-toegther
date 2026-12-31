<script>
  import { onDestroy } from 'svelte';
  // flows.md §2.5 — orbit hub arrangement. Simplified to a row for this pass
  // (no orbit physics yet); picking a game opens its ArcadeCabinet.
  import ArcadeCabinet from './ArcadeCabinet.svelte';
  import InviteShare from './InviteShare.svelte';
  import InstallHint from './InstallHint.svelte';
  import Icon from './Icon.svelte';
  import Peep from './Peep.svelte';

  export let partnerPresent;
  export let partnerStatus = null;
  export let me = null;       // { name, avatar, id }
  export let partner = null;  // { name, avatar, id } or null until they join
  export let partnerName = 'the other player';
  export let roomCode = '';
  export let onStartWYR;   // (rounds) => void — actually sends an invite now, see Room.svelte
  export let onStartTOD;   // (rounds, theme, mode) => void
  export let onStartBoard; // (type, rounds, mode) => void

  // No host/joiner split (2026-07-10 rethink) — either partner can propose
  // any game; Room.svelte turns the "start" call into an invite the other
  // partner accepts or declines, rather than starting it immediately.
  $: away = !partner || partnerStatus === 'away' || !partnerStatus;
  // Someone arriving is worth a grin.
  let cheer = false, wasAway = true, t;
  $: if (away !== wasAway) { wasAway = away; clearTimeout(t); cheer = !away; if (cheer) t = setTimeout(() => (cheer = false), 2200); }
  onDestroy(() => clearTimeout(t));

  // Finger smash and the screening room still work, they're just not offered here for now.
  const GAMES = [
    { id: 'wyr', name: 'Would you rather', note: 'Two options, no timer', color: 'var(--accent-blue-atoll)' },
    { id: 'tod', name: 'Truth or dare', note: 'Throw a card, face the crowd', color: 'var(--accent-orange-pop)' },
    { id: 'ttt', name: 'Tic-tac-toe', note: 'Chalk on the playground', color: '#ffe27a', rounds: [1, 3, 5],
      modes: [['classic', 'Classic', 'Three in a row wins. Fill the board and it’s a draw.'], ['fade', 'Fading', 'You keep three marks. Your fourth rubs out your oldest.']] },
    { id: 'c5', name: 'Connect 5', note: 'Drop discs, line up five', color: '#5cc8ff', rounds: [1, 3, 5] },
    { id: 'dots', name: 'Dots and boxes', note: 'Close the box, move right in', color: '#b9a5ff', rounds: [1, 3, 5] }
  ];
  let picked = null; // a game's id
</script>

<div class="lobby">
  <div class="scene">
    <div class="player">
      <div class="body"><Peep avatar={me?.avatar} id={me?.id || 'me'} face={cheer ? 'big' : 'rest'} /></div>
    </div>
    {#if partner}
      <div class="player them" class:away>
        <div class="body"><Peep avatar={partner.avatar} id={partner.id} face={cheer ? 'big' : 'rest'} /></div>
      </div>
    {:else}
      <div class="player"><span class="gap" aria-hidden="true">?</span></div>
    {/if}
  </div>
  <div class="names">
    <span><b>{me?.name || 'You'}</b>You</span>
    <span>{#if partner}<b>{partner.name}</b>{away ? 'Not here right now' : 'Here now'}{:else}<b>Free seat</b>invite anyone{/if}</span>
  </div>

  {#if !partnerPresent}
    <div class="solo-card">
      <h2 class="solo-title">Invite anyone</h2>
      <p class="solo-sub" role="status">Send this link. Once they join, you stay connected and can pick a game.</p>
      <InviteShare code={roomCode} {me} />
    </div>
  {:else if !picked}
    <h2 class="select">Pick a game</h2>
    <div class="menu">
      {#each GAMES as g}
        <button class="row" style="--c: {g.color}" on:click={() => (picked = g.id)}>
          <span class="ico"><Icon name={g.id} size={36} /></span>
          <span class="txt"><span class="t">{g.name}</span><span class="d">{g.note}</span></span>
          <Icon name="chevron" size={24} />
        </button>
      {/each}
    </div>
  {:else if picked === 'wyr'}
    <ArcadeCabinet onBack={() => (picked = null)} title="Would you rather" accent="var(--accent-blue-atoll)" onAccent="var(--on-accent-blue-atoll)" roundPresets={[5, 10, 20]} {partnerPresent} {partnerName} onStart={(rounds) => onStartWYR(rounds)} />
  {:else if picked === 'tod'}
    <ArcadeCabinet onBack={() => (picked = null)} title="Truth or dare" accent="var(--accent-orange-pop)" onAccent="var(--on-accent-orange-pop)" roundPresets={[6, 12, 20]} showHeatDial showModeToggle {partnerPresent} {partnerName} onStart={(rounds, heat, mode, place) => onStartTOD(rounds, heat, mode, place)} />
  {:else}
    {@const g = GAMES.find((x) => x.id === picked)}
    <ArcadeCabinet onBack={() => (picked = null)} title={g.name} accent={g.color} onAccent="#15110d" roundPresets={g.rounds} modes={g.modes} {partnerPresent} {partnerName} onStart={(rounds, _heat, mode) => onStartBoard(g.id, rounds, mode)} />
  {/if}
</div>
{#if partnerPresent}<InstallHint />{/if}

<style>
  .lobby { padding: 12px 20px 20px; display: flex; flex-direction: column; gap: 18px; }

  .scene { margin: 0 -20px; height: 168px; background: var(--accent-freesia); display: flex; justify-content: center; align-items: flex-end; overflow: hidden; }
  .player { width: 164px; height: 164px; position: relative; }
  .body { width: 100%; height: 100%; transition: translate 0.45s cubic-bezier(0.2, 1.5, 0.4, 1); animation: pop 0.45s cubic-bezier(0.2, 1.5, 0.4, 1) backwards; }
  .body :global(img) { width: 100%; height: 100%; display: block; }
  .them .body { animation-delay: 0.15s; }
  .them :global(img) { scale: -1 1; }
  .away .body { translate: 0 52%; }
  @keyframes pop { from { translate: 0 100%; } }
  .gap { position: absolute; inset: auto 32px 24px; height: 100px; border: 3px dashed #15110d66; border-radius: 50px; display: grid; place-items: center; color: #15110d99; font: 400 40px var(--font-display); }
  .names { display: flex; text-align: center; margin-top: -6px; }
  .names span { flex: 1; min-width: 0; font-size: 15px; color: var(--text-soft); display: flex; flex-direction: column; }
  .names b { font-size: 18px; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .select { margin: 8px 0 0; font: 400 30px/1.1 var(--font-display); }

  .menu { display: flex; flex-direction: column; gap: 10px; }
  .row {
    display: flex; align-items: center; gap: 14px; text-align: left; cursor: pointer;
    background: var(--c); color: #15110d; border: 0; border-radius: var(--radius);
    padding: 14px 16px; font-family: var(--font-body); transition: scale 0.12s ease-out;
  }
  .row:active { scale: 0.98; }
  .ico { display: inline-flex; }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .t { font: 400 22px/1.15 var(--font-display); }
  .d { font-size: 15px; font-weight: 500; }

  .solo-card { background: var(--accent-blue-atoll); color: #15110d; border-radius: 24px; padding: 22px 20px 20px; display: flex; flex-direction: column; gap: 10px; }
  .solo-title { font: 400 38px/1 var(--font-display); margin: 0; }
  .solo-sub { font-size: 17px; font-weight: 500; margin: 0 0 6px; }
</style>
