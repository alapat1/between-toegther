<script>
  // Truth or dare as a theatre: one player is in the spotlight, the other is
  // the audience. The two phones show different things on purpose. All of it
  // follows the saved game state, so a reload lands back in the same moment.
  import { onDestroy } from 'svelte';
  import '../../styles/stage.css';
  import '../../styles/spotlight.css';
  import Peep from '../../lib/Peep.svelte';
  import StageHud from '../../lib/StageHud.svelte';
  import * as engine from './engine.js';
  import { ROSE, TOMATO, FEATHER } from './props.js';
  import { sfx } from '../../engine/sound.js';
  import { reducedMotion, buzz } from '../../engine/prefs.js';
  import { toastError } from '../../engine/toast.js';

  export let game;
  export let userId;
  export let partnerId;
  export let partnerName = 'the other player';
  export let myAvatar = null;
  export let partnerAvatar = null;
  export let onMenu = () => {};
  export let finale = null; // set when the game is over: show the last round's outcome, then call this

  $: s = game.state;
  $: log = s.log || [];
  $: self = (s.mode || 'dealer') === 'self';
  $: iPick = engine.pickerOf(s) === userId;

  const viewOf = (phase) => ({ prompt_active: 'card', judging: 'judge' })[phase] || 'turn';
  let view = viewOf(game.state.phase);  // turn | card | judge | outcome
  let star = game.state.currentTurn;    // who is in the spotlight on screen
  let seen = (game.state.log || []).length - (finale ? 1 : 0);
  let duck = false;
  let result = null;                    // the entry being celebrated
  let props = [];
  let busy = false;
  let thrown = null;                    // 'truth' | 'dare' while my throw is saving
  let drag = null;
  let dead = false;
  onDestroy(() => (dead = true));
  const wait = (ms) => new Promise((r) => setTimeout(r, $reducedMotion ? Math.min(ms, 900) : ms));

  $: follow(s, log);
  function follow() {
    if (view === 'outcome') return;               // finish the curtain call first
    if (log.length > seen) { curtainCall(log[log.length - 1]); return; }
    const to = viewOf(s.phase);
    if (to === view) return;
    view = to; busy = false; thrown = null;
    if (to === 'card') { sfx('reveal'); buzz([15, 40, 25]); }
    if (to === 'judge') sfx('drum');
  }

  async function curtainCall(entry) {
    seen = log.length; result = entry; star = entry.u; view = 'outcome'; busy = false; thrown = null;
    sfx({ did: 'match', nope: 'clash', skip: 'cluck' }[entry.r]); buzz(entry.r === 'did' ? [20, 40, 20, 40, 60] : [80, 30, 80]);
    throwThings(entry.r);
    await wait(2500);
    if (dead) return;
    if (finale) { finale(); return; }
    duck = true; await wait(240);
    if (dead) return;
    star = s.currentTurn; result = null; props = []; view = viewOf(s.phase); duck = false; sfx('pop');
    follow();
  }

  function throwThings(r) {
    if ($reducedMotion) return;
    const art = { did: ROSE, nope: TOMATO, skip: FEATHER }[r];
    props = Array.from({ length: r === 'did' ? 12 : 9 }, (_, i) => {
      const x = Math.random() * 84 - 50;
      const y = r === 'did' ? -30 - Math.random() * 7 : r === 'nope' ? -40 - Math.random() * 24 : -28 - Math.random() * 12;
      return { art, style: `--from:${Math.random() * 70 - 40}cqw;--dx:${x}cqw;--dy:${y}cqh;--peak:${y - 14}cqh;--r:${Math.random() * 500 - 250}deg;animation-delay:${0.15 + i * 0.1}s` };
    });
  }

  // --- throwing a card: flick it up, or just tap it ---
  function hold(e, card) {
    if (busy) return;
    drag = { card, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function move(e) { if (drag) drag = { ...drag, x: e.clientX - drag.x0, y: Math.min(30, e.clientY - drag.y0) }; }
  function release() {
    if (!drag) return;
    const { card, x, y } = drag;
    drag = null;
    const tap = Math.hypot(x, y) < 10;
    if (tap || y < -50) play(card);
  }
  async function play(card) {
    if (busy || view !== 'turn' || !iPick) return;
    busy = true; thrown = card; sfx('duck'); buzz(15);
    const round = s.round;
    const res = await engine.pickChoice(game, card, userId).catch(() => null);
    if (!res?.ok && view === 'turn' && s.round === round) { busy = false; thrown = null; toastError("that card didn't go through. try again"); }
  }
  async function act(fn) {
    if (busy) return;
    busy = true; buzz(12);
    const res = await fn().catch(() => null);
    if (!res?.ok) busy = false; // the engine reports real failures itself
  }

  // Prompts are stored without capitals or question marks.
  function tidy(text) {
    const t = (text || '').trim();
    if (!t) return '';
    const q = /^(what|who|when|where|why|how|which|have|has|do|does|did|is|are|was|were|if|would|could|can|will)\b/i.test(t);
    return t[0].toUpperCase() + t.slice(1) + (/[.?!…)]$/.test(t) ? '' : s.choice === 'truth' && q ? '?' : '');
  }
  $: prompt = tidy(s.prompt);
  $: fit = prompt.length <= 48 ? 1 : prompt.length <= 85 ? 0.84 : prompt.length <= 130 ? 0.68 : 0.56;

  $: iAmStar = star === userId;
  $: starName = iAmStar ? 'You' : partnerName;
  $: up = iAmStar ? "You're up" : `${partnerName}'s up`;
  $: hint = iPick ? (self ? 'Throw a card' : `Throw one at ${partnerName}`) : self ? 'Truth or dare?' : `${partnerName} is picking for you`;
  $: truth = s.choice === 'truth';
  $: face = view === 'outcome' ? { did: 'love', nope: 'rage', skip: 'no' }[result?.r]
    : view === 'judge' ? 'fear' : view === 'card' ? (truth ? 'awe' : 'fear') : iAmStar ? 'think' : 'smug';
  $: word = !result ? '' : { did: result.c === 'truth' ? 'honest!' : 'bravo!', nope: 'booo!', skip: 'chicken!' }[result.r];
  $: pips = Array.from({ length: s.totalRounds }, (_, i) => (log[i] ? (log[i].r === 'did' ? 'did' : 'no') : i === s.round ? 'now' : ''));
  $: say = view === 'turn' ? `Round ${s.round + 1} of ${s.totalRounds}. ${up}. ${hint}` : view === 'card' ? `${truth ? 'Truth' : 'Dare'}: ${prompt}` : view === 'judge' ? (iAmStar ? `${partnerName} is deciding` : `Did ${partnerName} do it?`) : `${starName}: ${word}`;
</script>

<div class="stage-wrap" style="background: #1c0722">
  <div class="stage tod {view}" class:truth={truth} class:dare={s.choice === 'dare'} class:waiting={iAmStar} class:yes={result?.r === 'did'}>
    <div class="beam"></div><div class="pool"></div><div class="sheet"></div>

    {#if view === 'turn'}
      <h2 class="title">{up}<small>{hint}</small></h2>
      <div class="hand">
        {#if iPick}
          {#each [['truth', 'Truth', 'Answer honestly'], ['dare', 'Dare', 'Do it, no excuses']] as [id, name, line]}
            <button
              class="card {id}" class:held={drag?.card === id} class:thrown={thrown === id} class:left={thrown && thrown !== id} disabled={busy}
              style={drag?.card === id ? `--x: ${drag.x}px; --y: ${drag.y}px` : ''}
              on:pointerdown={(e) => hold(e, id)} on:pointermove={move} on:pointerup={release} on:pointercancel={() => (drag = null)}
              on:keydown={(e) => (e.key === 'Enter' || e.key === ' ') && play(id)}
            ><b>{name}</b><span>{line}</span></button>
          {/each}
        {:else}<div class="card back"></div><div class="card back"></div>{/if}
      </div>
    {:else if view === 'card'}
      <div class="ask">
        <p>{iAmStar ? (truth ? `${partnerName} wants the truth` : `${partnerName} dares you`) : `Read it out loud to ${partnerName}`}</p>
        <h2 style="--fit: {fit}">{prompt}</h2>
      </div>
      <div class="bar">
        {#if iAmStar}
          <button class="meh" disabled={busy} on:click={() => act(() => engine.skip(game, userId))}>Chicken out</button>
          <button disabled={busy} on:click={() => act(() => engine.done(game, userId))}>{truth ? 'Told you' : 'Did it'}</button>
        {:else}<span class="wait">{truth ? `${partnerName} is answering…` : `${partnerName} is on it…`}</span>{/if}
      </div>
    {:else if view === 'judge'}
      <div class="ask">
        <p>{prompt}</p>
        <h2>{iAmStar ? `${partnerName} is the judge` : `Did ${partnerName} do it?`}</h2>
      </div>
      {#if iAmStar}<div class="bar"><span class="wait">Flowers or tomatoes?</span></div>
      {:else}
        <div class="verdict">
          <button disabled={busy} on:click={() => act(() => engine.judgeConfirm(game, true))}>{@html ROSE}Yes!</button>
          <button disabled={busy} on:click={() => act(() => engine.judgeConfirm(game, false))}>{@html TOMATO}Nope</button>
        </div>
      {/if}
    {/if}

    <div class="star" class:duck>
      <Peep avatar={iAmStar ? myAvatar : partnerAvatar} id={star} {face} />
    </div>
    <div class="asker"><Peep avatar={iAmStar ? partnerAvatar : myAvatar} id={iAmStar ? partnerId : userId} face={truth ? 'smug' : 'big'} /></div>

    {#each props as p}<div class="prop" class:float={result?.r === 'skip'} style={p.style}>{@html p.art}</div>{/each}
    <p class="word" aria-hidden="true">{word}</p>
    <StageHud {pips} {onMenu} />
    <div class="sr-only" role="status">{say}</div>
  </div>
</div>
