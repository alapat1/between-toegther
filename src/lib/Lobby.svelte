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
  export let partnerName = 'your person';
  export let roomCode = '';
  export let onCopyInvite = () => {};
  export let onStartWYR;   // (rounds) => void — actually sends an invite now, see Room.svelte
  export let onStartTOD;   // (rounds, theme, mode) => void
  export let onStartSpin;  // (rounds) => void
  export let onStartFS;    // (rounds) => void
  export let onOpenScreeningRoom; // () => void — no ArcadeCabinet, opens directly

  // No host/joiner split (2026-07-10 rethink) — either partner can propose
  // any game; Room.svelte turns the "start" call into an invite the other
  // partner accepts or declines, rather than starting it immediately.
  $: away = !partner || partnerStatus === 'away' || !partnerStatus;
  // Someone arriving is worth a grin.
  let cheer = false, wasAway = true, t;
  $: if (away !== wasAway) { wasAway = away; clearTimeout(t); cheer = !away; if (cheer) t = setTimeout(() => (cheer = false), 2200); }
  onDestroy(() => clearTimeout(t));

  let picked = null; // 'wyr' | 'tod' | 'spin' | 'fs' | null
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
    <span><b>{me?.name || 'you'}</b>you</span>
    <span>{#if partner}<b>{partner.name}</b>{away ? 'not here right now' : 'here now'}{:else}<b>your person</b>not here yet{/if}</span>
  </div>

  {#if !partnerPresent}
    <div class="solo-card">
      <p class="solo-title">bring your person in</p>
      <p class="solo-sub" role="status">send them this once. after that you stay connected, every time you both open the app.</p>
      <InviteShare code={roomCode} {me} />
    </div>
  {/if}
  {#if !picked}
    <h2 class="select">pick a game</h2>
    <div class="menu">
      <button class="row" style="--c: var(--accent-blue-atoll)" on:click={() => (picked = 'wyr')}>
        <span class="ico"><Icon name="wyr" size={36} /></span>
        <span class="txt"><span class="t">would you rather</span><span class="d">two options · no timer</span></span>
        <Icon name="chevron" size={24} />
      </button>
      <button class="row" style="--c: var(--accent-orange-pop)" on:click={() => (picked = 'tod')}>
        <span class="ico"><Icon name="tod" size={36} /></span>
        <span class="txt"><span class="t">truth or dare</span><span class="d">4 heat levels</span></span>
        <Icon name="chevron" size={24} />
      </button>
      <button class="row" style="--c: var(--accent-freesia)" on:click={() => (picked = 'spin')}>
        <span class="ico"><Icon name="spin" size={36} /></span>
        <span class="txt"><span class="t">spin the wheel</span><span class="d">take turns</span></span>
        <Icon name="chevron" size={24} />
      </button>
      <button class="row" style="--c: var(--accent-summer-green)" on:click={() => (picked = 'fs')}>
        <span class="ico"><Icon name="fs" size={36} /></span>
        <span class="txt"><span class="t">finger smash</span><span class="d">30 seconds · most taps wins</span></span>
        <Icon name="chevron" size={24} />
      </button>
      <button class="row" style="--c: var(--accent-fruit-dove)" on:click={onOpenScreeningRoom}>
        <span class="ico"><Icon name="screening" size={36} /></span>
        <span class="txt"><span class="t">screening room</span><span class="d">pick a movie together</span></span>
        <Icon name="chevron" size={24} />
      </button>
    </div>
  {:else if picked === 'wyr'}
    <ArcadeCabinet onBack={() => (picked = null)} title="would you rather" accent="var(--accent-blue-atoll)" onAccent="var(--on-accent-blue-atoll)" roundPresets={[5, 10, 20]} {partnerPresent} {partnerName} onStart={(rounds) => onStartWYR(rounds)} />
  {:else if picked === 'tod'}
    <ArcadeCabinet onBack={() => (picked = null)} title="truth or dare" accent="var(--accent-orange-pop)" onAccent="var(--on-accent-orange-pop)" roundPresets={[6, 12, 20]} showHeatDial showModeToggle {partnerPresent} {partnerName} onStart={(rounds, heat, mode) => onStartTOD(rounds, heat, mode)} />
  {:else if picked === 'spin'}
    <ArcadeCabinet onBack={() => (picked = null)} title="spin" accent="var(--accent-freesia)" onAccent="var(--on-accent-freesia)" roundPresets={[6, 10, 16]} {partnerPresent} {partnerName} onStart={(rounds) => onStartSpin(rounds)} />
  {:else if picked === 'fs'}
    <ArcadeCabinet onBack={() => (picked = null)} title="finger smash" accent="var(--accent-summer-green)" onAccent="var(--on-accent-summer-green)" roundPresets={[3, 5, 9]} {partnerPresent} {partnerName} onStart={(rounds) => onStartFS(rounds)} />
  {/if}
</div>
<InstallHint />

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

  .solo-card { background: var(--surface); border-radius: var(--radius); padding: 18px; display: flex; flex-direction: column; gap: 10px; }
  .solo-title { font: 400 22px/1.2 var(--font-display); margin: 0; }
  .solo-sub { color: var(--text-soft); font-size: 16px; margin: 0; }
</style>
