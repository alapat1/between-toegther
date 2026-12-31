<script>
  import { browserBars } from '../../lib/browserBars.js';
  // Truth or dare as a theatre: one player is in the spotlight, the other deals
  // and judges. The two phones show different things on purpose. All of it
  // follows the saved game state, so a reload lands back in the same moment.
  import { onMount, onDestroy, tick } from 'svelte';
  import '../../styles/stage.css';
  import '../../styles/spotlight.css';
  import Peep from '../../lib/Peep.svelte';
  import StageHud from '../../lib/StageHud.svelte';
  import Fx from './Fx.svelte';
  import * as engine from './engine.js';
  import { loadDeck, loadSeen, levelOf } from '../../engine/deck.js';
  import { ROSE, TOMATO, HALO, BROW } from './props.js';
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

  const viewOf = (phase) => ({ dealing: 'deal', prompt_active: 'card', judging: 'judge' })[phase] || 'turn';
  let view = viewOf(game.state.phase);  // turn | deal | card | judge | outcome | hotter
  let star = game.state.currentTurn;    // who is in the spotlight on screen
  let seen = (game.state.log || []).length - (finale ? 1 : 0);
  let shownRound = game.state.round;
  let duck = false;
  let result = null;                    // the entry being celebrated
  let busy = false;
  let moving = false;                   // behind a sweep: hold other changes
  let thrown = null;                    // 'truth' | 'dare' while my throw is saving
  let drag = null;
  let writing = false;
  let own = '';
  let answer = '';
  let late = false;                     // the other player has gone quiet
  let lateTimer;
  let dead = false;
  let front; let mid; let stage;
  onDestroy(() => { dead = true; clearTimeout(lateTimer); });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  onMount(() => {
    if (finale) return;
    loadDeck().catch(() => {}); loadSeen(game.id).catch(() => {}); // warm, so the first throw is instant
    if (view === 'turn' && !log.length) { sfx('curtain'); front.play('open'); }
  });

  $: follow(s, log);
  function follow() {
    if (moving || view === 'outcome' || view === 'hotter') return; // finish what's on screen first
    if (log.length > seen) { curtainCall(log[log.length - 1]); return; }
    const to = viewOf(s.phase);
    if (to === view) return;
    // a colour change sweeps the whole screen: the dealer's when a card arrives, the performer's when it lands
    const dealer = s.chooser === userId;
    const coloured = (v) => v === 'card' || v === 'judge' || (v === 'deal' && dealer);
    if (coloured(to) && !coloured(view) && front) {
      moving = true; sfx(s.choice === 'truth' ? 'wave' : 'whoosh'); buzz(s.choice === 'truth' ? [15, 40, 25] : [40, 30, 60]);
      front.play(s.choice, { onCover: () => { enter(to); } }).then(() => { moving = false; if (!dead) follow(); });
    } else enter(to);
  }
  function enter(to) {
    if (to === 'deal') { writing = !!s.forfeit; own = ''; }
    if (to === 'card') answer = '';
    if (to === 'judge') sfx('drum');
    if (to === 'deal' && view === 'card') { sfx(s.forfeit ? 'clash' : 'pop'); buzz([40, 30, 40]); }
    view = to; busy = false; thrown = null; drag = null;
    late = false; clearTimeout(lateTimer);
    if (to === 'deal') lateTimer = setTimeout(() => (late = true), 40000);
  }

  const SOUND = { did_dare: 'bravo', did_truth: 'honest', nope: 'boo', doubt: 'hmm', skip: 'crow', pass: 'go' };
  async function curtainCall(entry) {
    seen = log.length; result = entry; star = entry.u; view = 'outcome'; busy = false; thrown = null; writing = false;
    const fx = entry.r === 'did' ? `did_${entry.c}` : entry.r;
    sfx(SOUND[fx]); buzz(entry.r === 'did' ? [20, 40, 20, 40, 60] : [80, 30, 80]);
    await tick();
    mid?.play(fx, { onHit: () => { sfx('splat'); buzz(20); shake(); } });
    await wait($reducedMotion ? 1600 : 2900);
    if (dead) return;
    if (finale) { finale(); return; }
    duck = true; await wait(220);
    if (dead) return;
    const hotter = levelOf(s) > levelOf(s, shownRound);
    shownRound = s.round;
    if (hotter && s.phase === 'chooser_picks') {
      view = 'hotter'; result = null; sfx('fire'); buzz([30, 60, 30, 60, 90]); mid?.play('fire');
      await wait($reducedMotion ? 1100 : 1900);
      if (dead) return;
    }
    star = s.currentTurn; result = null; view = 'turn'; await tick(); duck = false; sfx('pop');
    follow();
  }
  function shake() { if (!$reducedMotion) stage?.animate?.([{ translate: '0 0' }, { translate: '-7px 5px' }, { translate: '6px -4px' }, { translate: '0 0' }], { duration: 170 }); }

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
    if (Math.hypot(x, y) < 10 || y < -50) play(card);
  }
  async function play(card) {
    if (busy || view !== 'turn' || !iPick || (card === 'truth' && locked)) return;
    thrown = card; sfx('duck');
    if (!(await act(() => engine.pickChoice(game, card, userId)))) thrown = null;
  }
  // One action at a time; if it didn't land, hand the buttons back and say so.
  async function act(fn) {
    if (busy) return false;
    busy = true; buzz(12);
    let res = null;
    try { res = await fn(); } catch (e) { toastError("couldn't get a card. check your connection and try again"); }
    if (!res?.ok) busy = false;
    return !!res?.ok;
  }
  async function swapCard() { sfx('duck'); if (await act(() => engine.swap(game, userId))) { busy = false; sfx('pop'); } }

  // Prompts are stored without capitals or question marks.
  function tidy(text) {
    const t = (text || '').trim();
    if (!t) return '';
    const q = /^(what|who|when|where|why|how|which|have|has|do|does|did|is|are|was|were|if|would|could|can|will)\b/i.test(t);
    return t[0].toUpperCase() + t.slice(1) + (/[.?!…)]$/.test(t) ? '' : s.choice === 'truth' && q ? '?' : '');
  }
  const size = (t) => (t.length <= 48 ? 1 : t.length <= 85 ? 0.84 : t.length <= 130 ? 0.68 : 0.58);

  $: locked = engine.mustDare(s);
  $: iAmStar = star === userId;
  $: truth = s.choice === 'truth';
  $: typed = s.place === 'text';
  $: prompt = tidy(view === 'deal' ? s.hand?.[s.at]?.text : s.prompt);
  $: colour = view === 'card' || view === 'judge' || (view === 'deal' && !iAmStar);
  $: night = ['#2b0d33', '#47103a', '#651233', '#7f1526'][levelOf(s, shownRound)];
  $: canPass = engine.hasPass(s, userId) && !s.forfeit;
  $: swapsLeft = Math.min(engine.MAX_SWAPS - (s.swaps || 0), (s.hand?.length || 0) - 1 - (s.at || 0));

  $: up = iAmStar ? "You're up" : `${partnerName}'s up`;
  $: hint = iPick ? (locked ? 'Two truths in a row. Dare time!' : self ? 'Throw a card' : `Throw one at ${partnerName}`) : self ? 'Truth or dare?' : `${partnerName} is picking for you`;
  $: face = view === 'outcome' ? { did: 'love', nope: 'rage', doubt: 'awe', skip: 'no', pass: 'big' }[result?.r]
    : view === 'judge' || view === 'deal' ? 'fear' : view === 'card' ? (truth ? 'awe' : 'fear') : iAmStar ? 'think' : 'smug';
  $: word = view === 'hotter' ? 'hotter!' : !result ? '' : { did: result.c === 'truth' ? 'honest!' : 'bravo!', nope: 'booo!', doubt: 'hmmm…', skip: 'chicken!', pass: 'free pass!' }[result.r];
  $: pips = Array.from({ length: s.totalRounds }, (_, i) => (log[i] ? (log[i].r === 'did' ? 'did' : 'no') : i === s.round ? 'now' : ''));

  $: lead = view === 'deal'
      ? (s.forfeit ? `${partnerName} is out of passes. Set a forfeit!` : s.gentle ? `${partnerName} asked for a different card` : `${partnerName} picked ${s.choice}. Send this one?`)
    : view === 'card'
      ? (iAmStar ? (s.forfeit ? 'Your forfeit' : s.own ? `${partnerName} wrote this one` : truth ? `${partnerName} wants the truth` : `${partnerName} dares you`) : typed ? `${partnerName} has your card` : `Read it out loud to ${partnerName}`)
    : '';
  $: verdictTitle = iAmStar ? (truth ? `Does ${partnerName} buy it?` : `${partnerName} is the judge`) : truth ? 'Do you buy it?' : `Did ${partnerName} do it?`;
  $: say = view === 'turn' ? `Round ${s.round + 1} of ${s.totalRounds}. ${up}. ${hint}` : view === 'deal' ? (iAmStar ? `${partnerName} is choosing your card` : `${lead} ${prompt}`)
    : view === 'card' ? `${lead}. ${prompt}` : view === 'judge' ? verdictTitle : view === 'hotter' ? 'It is getting hotter' : `${iAmStar ? 'You' : partnerName}: ${word}`;
</script>

<div class="stage-wrap tod-wrap" style="background: {colour ? (truth ? '#7fdcff' : '#ff5b3a') : night}" use:browserBars={colour ? (truth ? '#7fdcff' : '#ff5b3a') : night}>
  <div bind:this={stage} class="stage tod {view}" class:colour class:truth class:dare={!truth} class:mine={iAmStar} class:typed class:writing={writing && view === 'deal' && !iAmStar} class:yes={result?.r === 'did'} class:rays={result?.r === 'did' && result.c === 'truth'} style="--night: {night}">
    <div class="rays"></div><div class="beam"></div><div class="pool"></div><div class="sheet"></div>

    {#if view === 'turn'}
      <h2 class="title">{up}<small>{hint}</small></h2>
      <div class="hand">
        {#if iPick}
          {#each [['truth', 'Truth', 'Answer honestly'], ['dare', 'Dare', 'Do it, no excuses']] as [id, name, line]}
            <button
              class="card {id}" class:held={drag?.card === id} class:thrown={thrown === id} class:left={(thrown && thrown !== id) || (id === 'truth' && locked)} disabled={busy || (id === 'truth' && locked)}
              style={drag?.card === id ? `--x: ${drag.x}px; --y: ${drag.y}px` : ''}
              on:pointerdown={(e) => hold(e, id)} on:pointermove={move} on:pointerup={release} on:pointercancel={() => (drag = null)}
              on:keydown={(e) => (e.key === 'Enter' || e.key === ' ') && play(id)}
            ><b>{name}</b><span>{id === 'truth' && locked ? 'Not this time' : line}</span></button>
          {/each}
        {:else}<div class="card back"></div><div class="card back"></div>{/if}
      </div>

    {:else if view === 'deal' && iAmStar}
      <h2 class="title">{s.forfeit ? 'Out of passes!' : s.gentle ? 'No problem' : `${partnerName} has it`}<small>{s.forfeit ? `${partnerName} is setting your forfeit` : s.gentle ? 'A gentler card is on its way' : 'Send it, swap it, or write one…'}</small></h2>
      <div class="hand"><div class="card sealed" class:truth class:dare={!truth}><b>?</b></div></div>
      {#if late}<button class="nudge" disabled={busy} on:click={() => act(() => engine.send(game, userId))}>No answer? Turn it over yourself</button>{/if}

    {:else if view === 'deal'}
      <div class="ask">
        <p>{lead}</p>
        {#if writing}
          <!-- svelte-ignore a11y-autofocus -->
          <textarea bind:value={own} autofocus maxlength={engine.MAX_CARD} rows="3" aria-label="write your own card" placeholder={truth ? `Ask ${partnerName} anything` : `What should ${partnerName} do?`}></textarea>
          <div class="pills">
            <button class="pill dark" disabled={busy || !own.trim()} on:click={() => act(() => engine.send(game, userId, own))}>Send mine</button>
            <button class="pill" on:click={() => (writing = false)}>{s.forfeit ? 'Use a card' : 'Back to the card'}</button>
          </div>
        {:else}
          {#key s.at}<h2 style="--fit: {size(prompt)}">{prompt}</h2>{/key}
          {#if !s.gentle}<div class="pills"><button class="pill" disabled={busy} on:click={() => (writing = true)}>Write my own</button></div>{/if}
        {/if}
      </div>
      {#if !writing}
        <div class="bar">
          {#if swapsLeft > 0}<button class="meh" disabled={busy} on:click={swapCard}>Swap ({swapsLeft} left)</button>{/if}
          <button disabled={busy} on:click={() => act(() => engine.send(game, userId))}>Send it</button>
        </div>
      {/if}

    {:else if view === 'card'}
      <div class="ask">
        <p>{lead}</p>
        <h2 style="--fit: {size(prompt)}">{prompt}</h2>
        {#if iAmStar && typed}
          <textarea bind:value={answer} maxlength={engine.MAX_ANSWER} rows="3" aria-label="your answer" placeholder={truth ? 'Your honest answer' : 'Say it here, or how it went'}></textarea>
        {/if}
        {#if iAmStar}
          <div class="pills">
            {#if typed}<button class="pill dark" disabled={busy || (truth && !answer.trim())} on:click={() => act(() => engine.done(game, userId, answer))}>{truth ? 'Send answer' : 'Did it'}</button>{/if}
            <button class="pill" disabled={busy} on:click={() => act(() => engine.tooFar(game, userId))}>Too far</button>
          </div>
        {/if}
      </div>
      <div class="bar">
        {#if iAmStar}
          <button class="meh" disabled={busy} on:click={() => act(() => engine.skip(game, userId))}>{canPass ? 'Use my free pass' : s.forfeit ? 'Chicken out' : 'Refuse, take a forfeit'}</button>
          {#if !typed}<button disabled={busy} on:click={() => act(() => engine.done(game, userId))}>{truth ? 'Told you' : 'Did it'}</button>{/if}
        {:else}<span class="wait">{truth ? `${partnerName} is answering…` : `${partnerName} is on it…`}</span>{/if}
      </div>

    {:else if view === 'judge'}
      <div class="ask">
        <p>{prompt}</p>
        {#if s.answer && !iAmStar}
          <h2 class="said" style="--fit: {s.answer.length > 130 ? 0.5 : size(s.answer) * 0.9}">{#each s.answer.split(' ') as w, i}<span style="animation-delay: {0.25 + Math.min(i * 0.07, 2.4)}s">{w}</span>{' '}{/each}</h2>
          <p class="after">{verdictTitle}</p>
        {:else}<h2>{verdictTitle}</h2>{/if}
      </div>
      {#if iAmStar}<div class="bar"><span class="wait">{truth ? 'Keep a straight face…' : 'Flowers or tomatoes?'}</span></div>
      {:else}
        <div class="verdict">
          <button disabled={busy} on:click={() => act(() => engine.judge(game, true, userId))}>{@html truth ? HALO : ROSE}{truth ? 'I believe you' : 'Yes!'}</button>
          <button disabled={busy} on:click={() => act(() => engine.judge(game, false, userId))}>{@html truth ? BROW : TOMATO}{truth ? 'Hmm, really?' : 'Nope'}</button>
        </div>
      {/if}
    {/if}

    <div class="star" class:duck={duck || view === 'hotter'}>
      <Peep avatar={iAmStar ? myAvatar : partnerAvatar} id={star} {face} />
    </div>
    <div class="asker"><Peep avatar={iAmStar ? partnerAvatar : myAvatar} id={iAmStar ? partnerId : userId} face={truth ? 'smug' : 'big'} /></div>

    <p class="word" class:long={word.length > 7} aria-hidden="true">{word}</p>
    <StageHud {pips} {onMenu} />
    <div class="sr-only" role="status">{say}</div>
  </div>
  <Fx bind:this={mid} z={8} />
  <Fx bind:this={front} z={20} />
</div>
