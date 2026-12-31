<script>
  import { browserBars } from '../../lib/browserBars.js';
  // Tap faster than the other person for 30 seconds. The screen is the score:
  // your side at the bottom grows as you pull ahead. Both players' taps show up
  // live, where they land. The database keeps the count that matters.
  import { onMount, onDestroy } from 'svelte';
  import '../../styles/stage.css';
  import '../../styles/smash.css';
  import Peep from '../../lib/Peep.svelte';
  import StageHud from '../../lib/StageHud.svelte';
  import Taps from './Taps.svelte';
  import Smashed from './Smashed.svelte';
  import * as engine from './engine.js';
  import { joinTaps, SEND_MS } from './live.js';
  import { sfx } from '../../engine/sound.js';
  import { reducedMotion, buzz } from '../../engine/prefs.js';

  export let game;
  export let userId;
  export let partnerId;
  export let partnerName = 'the other player';
  export let myAvatar = null;
  export let partnerAvatar = null;
  export let onMenu = () => {};

  $: s = game.state;
  $: iAmReady = !!(s.readyTaps || {})[userId];
  $: theyReady = !!(s.readyTaps || {})[partnerId];

  let now = Date.now();
  let mine = 0;            // my taps this round, as shown
  let theirs = 0;          // theirs, as shown
  let unsent = 0;          // not yet in the database
  let points = [];         // not yet shown to them
  let lastRound = null;
  let recent = [];         // times of my last second of taps
  let heat = 0;            // 0-1 from my speed
  let theirHeat = 0;
  let stage; let burst; let myPuck; let theirPuck;
  let live = null;
  let starting = false; let ending = false; let endAttemptAt = 0; let flushing = false;
  let second = null;
  let busy = false;

  // One phone (the leader) closes the round first; the other only steps in as a
  // fallback, so they never fight over the same write.
  $: isLeader = String(userId) < String(partnerId);
  $: engine.noticeStart(s.phase === 'countdown' ? s.roundStartedAt : null);

  // A new round starts clean. Coming back mid-round picks up the saved count.
  $: if (`${s.round}:${s.roundStartedAt || ''}` !== lastRound) {
    lastRound = `${s.round}:${s.roundStartedAt || ''}`;
    mine = (s.taps || {})[userId] || 0; theirs = (s.taps || {})[partnerId] || 0;
    unsent = 0; points = []; recent = []; heat = 0; theirHeat = 0; endAttemptAt = 0; second = null;
    burst?.clear();
  }

  $: until = now && s.roundStartedAt ? engine.msUntilPlay(s) : null;
  $: left = now && s.roundStartedAt ? engine.msLeftInRound(s) : null;
  $: view = s.phase === 'ready_gate' ? (s.rounds?.length ? 'result' : 'gate') : until > 0 ? 'count' : left > 0 ? 'play' : 'time';
  $: secs = left === null ? 30 : Math.min(30, Math.max(0, Math.ceil(left / 1000)));
  $: last = view === 'play' && secs <= 10;

  // the line: every tap of a lead counts, but it never runs off the screen
  $: lead = view === 'play' || view === 'time' ? mine - theirs : 0;
  $: split = 50 + 20 * Math.tanh(lead / 16) * -1;

  $: myFace = view === 'count' ? 'think' : view === 'gate' ? 'rest' : heat > 0.75 ? 'rage' : lead >= 6 ? 'big' : lead <= -6 ? 'mad' : 'smug';
  $: theirFace = view === 'count' ? 'think' : view === 'gate' ? 'smug' : theirHeat > 0.75 ? 'rage' : lead <= -6 ? 'big' : lead >= 6 ? 'mad' : 'smug';

  // --- my taps ---
  function lunge(el, dir) {
    if ($reducedMotion || !el?.animate) return;
    el.animate([{ transform: 'none' }, { transform: `translateY(${dir * 9}%) scale(1.1, .9)` }, { transform: 'none' }], { duration: 130, easing: 'ease-out' });
  }
  let lastThump = 0;
  function tapAt(x, y, w, h) {
    const t = performance.now();
    recent = [...recent.filter((q) => t - q < 1000), t];
    heat = Math.min(1, Math.max(0, (recent.length - 3) / 8));
    if (view === 'time') return; // too late
    if (view === 'play') { mine += 1; unsent += 1; }
    const big = view === 'play' && mine % 50 === 0;
    burst?.hit(x, y, { big }); lunge(myPuck, -1);
    points.push([Math.round((x / w) * 100) / 100, Math.round((y / h) * 100) / 100]);
    if (t - lastThump > 45) { lastThump = t; sfx(big ? 'go' : 'thump', heat); buzz(8); }
  }
  function onPointer(e) {
    const r = stage.getBoundingClientRect();
    tapAt(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
  }
  function onKey(e) {
    if (e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return;
    e.preventDefault();
    const w = stage.clientWidth; const h = stage.clientHeight;
    tapAt(w * (0.25 + Math.random() * 0.5), h * (0.78 + Math.random() * 0.14), w, h);
  }
  // stops double-tap zoom, long-press menus and scrolling under fast fingers
  function still(node) {
    const stop = (e) => e.preventDefault();
    node.addEventListener('touchstart', stop, { passive: false });
    node.addEventListener('contextmenu', stop);
    return { destroy() { node.removeEventListener('touchstart', stop); node.removeEventListener('contextmenu', stop); } };
  }

  // --- their taps, on their side of the line, as if they sat across from me ---
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  function showTheirs(n, pts) {
    const w = stage?.clientWidth; const h = stage?.clientHeight;
    if (!w || n <= 0) return;
    const shown = Math.min(n, 3); // enough to feel them, not a crowd
    theirHeat = Math.min(1, theirHeat * 0.6 + (Math.min(n, 8) / 2) * 0.4);
    for (let i = 0; i < shown; i++) {
      const [px, py] = pts[pts.length - shown + i] || [0.2 + Math.random() * 0.6, 0.65 + Math.random() * 0.3];
      later(() => {
        const zone = (split / 100) * h; const top = 58;
        const x = Math.min(0.94, Math.max(0.06, 1 - px)) * w; const y = top + Math.min(1, Math.max(0, (1 - py) * 1.3)) * (zone - top - 24);
        burst?.hit(x, y); lunge(theirPuck, 1);
      }, (i / shown) * SEND_MS);
    }
  }
  function onTheirTaps({ round, total, points: pts }) {
    if (view === 'gate') { showTheirs(pts.length, pts); return; }
    if (round !== s.round || total <= theirs || (view !== 'play' && view !== 'time')) return;
    const n = total - theirs; theirs = total;
    showTheirs(n, pts);
  }
  // The saved count is the backup if a live message goes missing.
  $: saved = (s.taps || {})[partnerId] || 0;
  $: if (saved > theirs && s.phase === 'playing') { const n = saved - theirs; theirs = saved; showTheirs(n, []); }

  // --- saving, and moving the round along ---
  async function flush() {
    // before the round is open in the database it ignores taps, so hold them
    if (flushing || unsent <= 0 || s.phase !== 'playing') return;
    const n = unsent; const round = lastRound;
    unsent = 0; flushing = true;
    const res = await engine.flushTaps(game, userId, n).catch(() => ({ ok: false }));
    flushing = false;
    if (!res.ok && round === lastRound) unsent += n; // never lose taps: the next flush retries
  }
  function tick() {
    now = Date.now();
    const t = performance.now();
    if (recent.length && t - recent[recent.length - 1] > 250) { recent = recent.filter((q) => t - q < 1000); heat = Math.min(1, Math.max(0, (recent.length - 3) / 8)); }
    theirHeat *= 0.97;
    if (s.phase === 'countdown' && engine.msUntilPlay(s) <= 0 && !starting) {
      starting = true;
      engine.beginPlaying(game).finally(() => (starting = false));
    }
    if (s.phase === 'playing') {
      const ms = engine.msLeftInRound(s);
      if (ms <= 0 && !ending) {
        flush();
        // a short grace lets both phones' last taps land first
        if (-ms >= (isLeader ? 1200 : 3200) && now >= endAttemptAt) {
          ending = true;
          engine.endRound(game)
            .then((res) => { if (!res.ok && res.reason !== 'aborted') endAttemptAt = Date.now() + 600; })
            .finally(() => (ending = false));
        }
      }
    }
  }
  // sounds on the beat
  $: beat(view, view === 'count' ? Math.ceil(until / 1000) : view === 'play' ? secs : 0);
  function beat(v, n) {
    const key = v + n;
    if (key === second) return;
    const before = second; second = key;
    if (v === 'count') { sfx('tick'); buzz(20); }
    else if (v === 'play' && before?.startsWith('count')) { sfx('go'); buzz([30, 20, 60]); }
    else if (v === 'play' && n <= 10) sfx('beat');
    else if (v === 'time' && before?.startsWith('play')) { sfx('buzzer'); buzz([120, 40, 120]); }
  }

  let ticker; let flusher; let sender;
  onMount(() => {
    live = joinTaps(game.id, userId, onTheirTaps);
    ticker = setInterval(tick, 80);
    flusher = setInterval(() => { if (engine.msLeftInRound(s) > 0) flush(); }, 600);
    sender = setInterval(() => { if (points.length) { live.send(s.round, mine, points); points = []; } }, SEND_MS);
  });
  onDestroy(() => { clearInterval(ticker); clearInterval(flusher); clearInterval(sender); timers.forEach(clearTimeout); live?.leave(); });

  async function ready() {
    if (busy || iAmReady) return;
    busy = true; buzz(); sfx('lock');
    await engine.tapReady(game, userId, partnerId).catch(() => {});
    busy = false;
  }

  $: past = engine.standing(s, userId, partnerId).rounds;
  $: done = past[past.length - 1];
  $: won = done ? done.mine - done.theirs : 0;
  $: pips = Array.from({ length: s.totalRounds }, (_, i) => (past[i] ? (past[i].mine > past[i].theirs ? 'mine' : past[i].mine < past[i].theirs ? 'theirs' : 'tied') : i === s.round ? 'now' : ''));
  $: label = iAmReady ? `Waiting for ${partnerName}…` : view === 'result' ? (s.round + 1 === s.totalRounds ? 'Last round' : 'Next round') : "I'm ready";
  $: say = view === 'gate' ? (theyReady ? `${partnerName} is ready` : `Round ${s.round + 1} of ${s.totalRounds}`) : view === 'play' && (secs === 30 || secs === 10) ? (secs === 30 ? 'Go' : '10 seconds left') : view === 'time' ? `Time. You ${mine}, ${partnerName} ${theirs}` : '';
</script>

<div class="stage-wrap" style="background: linear-gradient({view === 'result' ? (won > 0 ? '#5fe8b0, #5fe8b0' : won < 0 ? '#ff8cc6, #ff8cc6' : '#ffc21f, #ffc21f') : `#ff8cc6 ${split}%, #5fe8b0 ${split}%`})" use:browserBars={view === 'result' && won > 0 ? '#5fe8b0' : view === 'result' && !won ? '#ffc21f' : '#ff8cc6'}>
  <div bind:this={stage} class="stage fs {view}" class:last class:lost={view === 'result' && won < 0} class:tie={view === 'result' && !won} style="--split: {split}; --left: {left === null ? 1 : Math.max(0, left / engine.ROUND_DURATION_MS)}">
    {#if view === 'result'}
      {#key past.length}
        <Smashed lead={won} mine={done.mine} theirs={done.theirs} {partnerName} {userId} {partnerId} {myAvatar} {partnerAvatar}
          title={won > 0 ? `Round ${past.length} is yours!` : won < 0 ? `${partnerName} takes round ${past.length}` : 'Dead heat!'} />
      {/key}
    {:else}
      <div class="zone t"></div>
      <div class="zone m"></div>

      <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
      <div class="arena" use:still role="button" tabindex="0" aria-label={view === 'gate' ? 'warm up: tap anywhere' : 'tap anywhere, as fast as you can'} on:pointerdown={onPointer} on:keydown={onKey}></div>

      <div class="puck t" class:hot={theirHeat > 0.75 && view === 'play'} bind:this={theirPuck}><div><Peep avatar={partnerAvatar} id={partnerId} face={theirFace} /></div></div>
      <div class="puck m" class:hot={heat > 0.75 && view === 'play'} bind:this={myPuck}><div><Peep avatar={myAvatar} id={userId} face={myFace} /></div></div>

      {#if view === 'gate'}
        <div class="intro t"><h2>{theyReady ? `${partnerName} is ready` : `You vs ${partnerName}`}</h2><p>{s.totalRounds === 1 ? 'One round' : `${s.totalRounds} rounds`}, 30 seconds each. Most taps wins.</p></div>
        <div class="intro m"><h2>Warm up</h2><p>Tap anywhere. Two thumbs work best.</p></div>
      {:else}
        <div class="count t" class:long={theirs > 99}><span>{partnerName}</span><b>{theirs}</b></div>
        <div class="count m" class:long={mine > 99}><b>{mine}</b><span>You</span></div>
        <div class="clock" aria-hidden="true"><b>{secs}</b></div>
      {/if}
      <div class="burst"><Taps bind:this={burst} /></div>

      {#if view === 'count'}{#key Math.ceil(until / 1000)}<p class="shout" aria-hidden="true">{Math.ceil(until / 1000)}</p>{/key}
      {:else if view === 'play' && left > engine.ROUND_DURATION_MS - 900}<p class="shout word gone" aria-hidden="true">smash!</p>
      {:else if view === 'time'}<p class="shout word" aria-hidden="true">time!</p>{/if}
    {/if}

    <StageHud {pips} {onMenu} calm={view === 'gate' || view === 'result'} />
    <button class="go" class:on={view === 'gate' || view === 'result'} disabled={iAmReady || busy} on:click={ready}>{label}</button>
    <div class="sr-only" role="status">{say}</div>
  </div>
</div>
