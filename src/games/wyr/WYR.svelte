<script>
  // Would you rather, full screen. Everything shown is driven by the database
  // (moves + game.state); the choreography only decides WHEN to show it, so a
  // reload or a dropped connection lands on the right screen.
  import { onDestroy, tick } from 'svelte';
  import '../../styles/stage.css';
  import Peep from '../../lib/Peep.svelte';
  import { makeChoice, bothChosen, markReadyForNext } from './engine.js';
  import { sfx } from '../../engine/sound.js';
  import { reducedMotion, soundEnabled, buzz } from '../../engine/prefs.js';
  import { toastError } from '../../engine/toast.js';

  export let game;        // state.prompts, state.round, state.pips, state.readyForNext
  export let userId;
  export let partnerId;
  export let partnerName = 'the other player';
  export let myAvatar = null;
  export let partnerAvatar = null;
  export let moves = [];  // wyr_moves rows for this game
  export let onMoved = () => {}; // refetch moves right after my own pick
  export let onMenu = () => {};

  const MATCH = ['snap!', 'same brain!', 'twins!', 'yes!!', 'obviously!'];
  const CLASH = ['clash!', 'what?!', 'nope!', 'really?!', 'excuse me?'];
  const FACES = ['lol', 'rage', 'love', 'awe', 'smug', 'big', 'mad'];

  $: round = game.state.round;
  $: total = game.state.prompts.length;
  // choice is an integer in the database: 0 = a, 1 = b
  // Only this game's answers count: right after a rematch the room can still hold the last game's.
  $: played = moves.filter((m) => m.game_id === game.id);
  $: myMove = played.find((m) => m.round === round && m.user_id === userId);
  $: theirMove = played.find((m) => m.round === round && m.user_id === partnerId);
  $: reveal = bothChosen(played, round, userId, partnerId);
  $: ready = game.state.readyForNext || {};
  $: iAmReady = !!ready[userId] || tappedNext === round;
  $: theyAreReady = !!ready[partnerId];

  let phase = 'ask';       // ask | wait | tease | match | clash
  let shown = -1;          // the round currently on screen
  let prompt = ['', ''];
  let split = 50;
  let picked = null;       // my side this round
  let pickedAt = 0;
  let tappedNext = -1;
  let canGo = false;
  let laugh = false, shake = false, fy = '50%';
  let beat = 0;
  let bits = [];
  let faceIdx = 0;
  let me = { duck: true, up: false, peek: true, face: 'think', tag: '', hop: 0 };
  let them = { duck: true, up: false, peek: true, face: 'rest', tag: '', hop: 0 };

  // Every new round cancels whatever choreography was still running.
  let run = 0;
  onDestroy(() => { run++; });
  const wait = (ms) => new Promise((r) => setTimeout(r, $reducedMotion ? Math.min(ms, 40) : ms));

  $: sync(round, !!myMove, !!reveal);
  function sync(r, mine, revealed) {
    if (r !== shown) { shown = r; enterRound(r, mine, revealed); return; }
    if (revealed && (phase === 'wait' || phase === 'ask')) playReveal();
    else if (mine && phase === 'ask' && !picked) showPick(myMove.choice === 0 ? 'a' : 'b'); // picked in another tab
  }
  $: if (phase === 'wait') them.tag = theirMove ? 'locked in' : 'dots';

  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
  const fit = (s) => (s.length <= 34 ? 1 : s.length <= 56 ? 0.82 : s.length <= 84 ? 0.66 : 0.54);

  async function enterRound(r, mine, revealed) {
    const t = ++run;
    canGo = false; laugh = false; shake = false;
    me.duck = them.duck = true; me.tag = them.tag = '';
    if (prompt[0]) await wait(220);
    if (t !== run) return;
    prompt = game.state.prompts[r].map(cap);
    picked = null; split = 50; me.up = them.up = false; me.peek = them.peek = true;
    me.face = 'think'; them.face = 'rest';
    phase = 'ask';
    if (revealed) { settle(); return; }                       // came back mid-reveal
    if (mine) { showPick(myMove.choice === 0 ? 'a' : 'b'); return; } // came back while waiting
    await wait(420);
    if (t !== run || phase !== 'ask') return;
    me.duck = false; sfx('pop');
    await wait(110);
    if (t !== run) return;
    them.duck = false;
    if (r === 0) { await wait(500); if (t === run && phase === 'ask') me.tag = 'tap a side'; }
  }

  async function jump(who, up, face) {
    const t = run;
    const c = who === 'me' ? me : them;
    c.duck = true; me = me; them = them;
    await wait(210);
    if (t !== run) return;
    c.peek = false; c.up = up; c.face = face; me = me; them = them;
    await tick(); await wait(30);
    if (t !== run) return;
    c.duck = false; me = me; them = them;
    sfx('pop');
  }

  function showPick(side) {
    picked = side; pickedAt = Date.now(); phase = 'wait';
    split = side === 'a' ? 62 : 38;
    me.tag = ''; them.duck = false; them.face = 'think';
    const t = run;
    jump('me', side === 'a', 'smug').then(async () => { await wait(260); if (t === run && phase === 'wait') me.tag = 'my pick'; });
  }

  async function choose(side) {
    if (phase !== 'ask' || picked) return;
    buzz(12);
    const r = round;
    showPick(side);
    const res = await makeChoice(game, userId, side);
    if (!res.ok) {
      if (round === r && phase === 'wait') { toastError("that didn't go through — tap again"); enterRound(r, false, false); }
      return;
    }
    onMoved();
  }

  const sides = () => ({ same: reveal.mine === reveal.theirs, meUp: reveal.mine === 'a', themUp: reveal.theirs === 'a' });

  async function playReveal() {
    const t = run;
    const { same, meUp, themUp } = sides();
    phase = 'tease';
    // They may already have been waiting on me: let my own jump land first.
    await wait(Math.max(0, 1000 - (Date.now() - pickedAt)));
    if (t !== run) return;
    them.tag = 'locked in'; them.face = 'big'; sfx('lock'); buzz(10);
    await wait(650);
    if (t !== run) return;
    them.tag = me.tag = ''; them.duck = true; split = 50; me.face = 'awe'; sfx('duck');
    for (let i = 0; i < 3; i++) { await wait(320); if (t !== run) return; beat++; sfx('tick'); }
    await wait(400);
    if (t !== run) return;
    await jump('them', themUp, same ? 'awe' : 'smug');
    await wait(450);
    if (t !== run) return;
    if (same) {
      fy = meUp ? '40%' : '80%'; phase = 'match'; me.duck = them.duck = true; sfx('match'); buzz([20, 40, 20, 40, 60]);
      await wait(360);
      if (t !== run) return;
      me = { ...me, up: false, duck: false, face: 'lol' }; them = { ...them, up: false, duck: false, face: 'lol' };
      laugh = true; confetti();
    } else {
      phase = 'clash'; shake = true; me.face = 'rage'; them.face = 'mad'; sfx('clash'); buzz([80, 30, 80]);
    }
    await wait(900);
    if (t !== run) return;
    shake = false; canGo = true;
    if (round === 0) me.tag = 'tap me!';
    const before = faceIdx;
    await wait(1000);
    if (t !== run || faceIdx !== before) return;
    me.face = same ? 'love' : 'no'; them.face = same ? 'big' : 'smug';
  }

  // Reopened on a finished reveal: show the result without the build-up.
  function settle() {
    const { same, meUp, themUp } = sides();
    picked = reveal.mine; phase = same ? 'match' : 'clash';
    me = { ...me, duck: false, peek: false, up: !same && meUp, face: same ? 'lol' : 'no' };
    them = { ...them, duck: false, peek: false, up: !same && themUp, face: same ? 'lol' : 'smug' };
    laugh = same; canGo = true;
  }

  function pullFace() {
    me.tag = ''; me.face = FACES[faceIdx++ % FACES.length]; me.hop++; sfx('pop'); buzz(8);
  }

  async function next() {
    if (iAmReady || !reveal) return;
    const r = round;
    tappedNext = r; sfx('duck');
    const res = await markReadyForNext(game, userId, partnerId, reveal.mine === reveal.theirs ? 'match' : 'clash');
    if (res && !res.ok && res.reason !== 'aborted') tappedNext = -1; // session.js already showed the error
  }

  function confetti() {
    if ($reducedMotion) return;
    const colors = ['#ffc21f', '#2b46f0', '#fff', '#ff4b33', '#15110d'];
    bits = Array.from({ length: 34 }, (_, i) => {
      const a = Math.PI * (1.05 + 0.9 * Math.random()), d = 140 + Math.random() * 330;
      return `background:${colors[i % 5]};--dx:${Math.cos(a) * d * 0.7}px;--dy:${Math.sin(a) * d}px;--r:${Math.random() * 900 - 450}deg;animation-delay:${Math.random() * 0.12}s`;
    });
    setTimeout(() => (bits = []), 1800);
  }

  const swell = (v) => { if (phase === 'ask' && !me.duck) split = v; };
  $: isReveal = phase === 'match' || phase === 'clash';
  $: pips = Array.from({ length: total }, (_, i) => (game.state.pips || [])[i] || (i === shown ? (isReveal ? phase : 'now') : ''));
  $: word = (phase === 'clash' ? CLASH : MATCH)[Math.max(0, shown) % 5];
  $: goLabel = iAmReady ? `Waiting for ${partnerName}…` : shown + 1 >= total ? 'See how you did' : 'Next one';
  $: partnerTag = isReveal && canGo && theyAreReady && !iAmReady ? 'ready!' : them.tag;
  $: say = phase === 'ask' ? `Round ${shown + 1} of ${total}` : phase === 'wait' ? (theirMove ? `${partnerName} has picked` : `${partnerName} is choosing`) : phase === 'match' ? `You matched. You both said ${prompt[picked === 'b' ? 1 : 0]}` : phase === 'clash' ? 'You clashed' : '';
</script>

<div class="stage-wrap">
  <div class="stage {phase}" class:laugh class:shake class:fight={shake} style="--split: {split}; --fy: {fy}">
    {#each ['a', 'b'] as side, i}
      <button
        class="side {side}" class:lost={phase === 'wait' && picked !== side}
        style="--fit: {fit(prompt[i])}" disabled={phase !== 'ask'}
        on:click={() => choose(side)}
        on:pointerdown={() => swell(side === 'a' ? 54 : 46)}
        on:pointerup={() => swell(50)} on:pointercancel={() => swell(50)} on:pointerleave={() => swell(50)}
      ><span class="opt">{prompt[i]}</span></button>
    {/each}
    {#key beat}<div class="or" class:beat={beat > 0} aria-hidden="true">or</div>{/key}

    <button class="who me" class:duck={me.duck} class:peek={me.peek && phase === 'ask'} class:up={me.up} disabled={!canGo} aria-label="pull a face" on:click={pullFace}>
      <Peep avatar={myAvatar} id={userId} face={me.face} bounce={me.hop} />
      {#if me.tag}<span class="tag">{me.tag}</span>{/if}
    </button>
    <div class="who them" class:duck={them.duck} class:peek={them.peek && !isReveal} class:up={them.up}>
      <Peep avatar={partnerAvatar} id={partnerId} face={them.face} />
      {#if partnerTag === 'dots'}<span class="tag"><i></i><i></i><i></i></span>{:else if partnerTag}<span class="tag">{partnerTag}</span>{/if}
    </div>

    <div class="flood"></div>
    {#each bits as b}<i class="bit" style={b}></i>{/each}
    <p class="word" aria-hidden="true" style={word.length > 8 ? 'font-size: min(20cqw, 12cqh)' : ''}>{word}</p>
    <p class="both" aria-hidden="true">{phase === 'match' ? `You both said: ${prompt[picked === 'b' ? 1 : 0]}` : ''}</p>

    <div class="hud">
      <div class="pips" aria-hidden="true">{#each pips as p}<span class={p}></span>{/each}</div>
      <button aria-label={$soundEnabled ? 'mute sound' : 'turn sound on'} on:click={() => ($soundEnabled = !$soundEnabled)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="#15110d" />{#if $soundEnabled}<path d="M15.5 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12" />{:else}<path d="M16 9.500l5 5M21 9.500l-5 5" />{/if}</svg>
      </button>
      <button aria-label="game menu" on:click={onMenu}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button>
    </div>

    <button class="go" class:on={canGo} disabled={!canGo || iAmReady} on:click={next}>{goLabel}</button>
    <div class="sr-only" role="status">{say}</div>
  </div>
</div>
