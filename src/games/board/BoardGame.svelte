<script>
  import { browserBars } from '../../lib/browserBars.js';
  // Shared stage for tic-tac-toe, connect 5 and dots and boxes: whose go it is,
  // sending moves, and ending rounds. How each one looks lives in its own board
  // component and stylesheet section.
  import { onDestroy } from 'svelte';
  import '../../styles/stage.css';
  import '../../styles/boards.css';
  import StageHud from '../../lib/StageHud.svelte';
  import Fx from '../tod/Fx.svelte';
  import TicTacToe from './TicTacToe.svelte';
  import ConnectFive from './ConnectFive.svelte';
  import DotsBoxes from './DotsBoxes.svelte';
  import { look, play, next, tally } from './engine.js';
  import { RULES } from './rules.js';
  import { BOARD_EFFECTS } from './effects.js';
  import { sfx } from '../../engine/sound.js';
  import { buzz } from '../../engine/prefs.js';

  export let game;
  export let userId;
  export let partnerId;
  export let partnerName = 'the other player';
  export let myAvatar = null;
  export let partnerAvatar = null;
  export let onMenu = () => {};

  const BOARDS = { ttt: TicTacToe, c5: ConnectFive, dots: DotsBoxes };

  $: s = game.state;
  $: kind = s.kind;
  $: me = Math.max(0, s.players.indexOf(userId));
  $: cast = [0, 1].map((seat) => (seat === me ? { id: userId, avatar: myAvatar, name: 'You' } : { id: partnerId, avatar: partnerAvatar, name: partnerName }));

  // My own moves show at once and are saved one after another behind the scenes,
  // so closing a box and drawing the next line straight away just works.
  let queue = null; // { round, start, moves }
  $: ahead = queue && queue.round === s.round && s.phase === 'playing' ? queue.moves.slice(Math.max(0, s.moves.length - queue.start)) : [];
  $: view = look(s, ahead);
  $: over = view.over;
  $: myTurn = !over && view.turn === me;
  $: canMove = myTurn && s.phase === 'playing';

  let sending = false;
  async function move(m) {
    if (!canMove || !RULES[kind].legal(view, m)) return;
    buzz(12);
    queue = ahead.length ? { ...queue, moves: [...queue.moves, m] } : { round: s.round, start: s.moves.length, moves: [m] };
    if (sending) return;
    sending = true;
    let at = game; // the row my next move builds on
    while (queue) {
      const n = at.state.moves.length - queue.start;
      if (at.state.round !== queue.round || at.state.phase !== 'playing' || n < 0 || n >= queue.moves.length) break;
      const res = await play(at, userId, queue.moves[n]).catch(() => ({ ok: false }));
      // it didn't land (offline, or the board moved on): take it back
      if (!res.ok) { queue = null; break; }
      at = res.row;
    }
    sending = false;
  }

  // --- what just happened: sounds, effects, whose turn ---
  let fx; let settled = false; let timers = []; let prev = null;
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  $: count = s.moves.length + ahead.length;
  $: react(s.round, count, view);
  function react(round, n, v) {
    const was = prev; prev = { round, n, turn: v.turn };
    if (!was) { if (v.over) settled = true; return; }
    if (was.round !== round) { // a clean board
      timers.forEach(clearTimeout); timers = []; settled = false;
      sfx({ ttt: 'rub', c5: 'spill', dots: 'whoosh' }[kind]);
      return;
    }
    if (n < was.n) { settled = false; timers.forEach(clearTimeout); timers = []; return; } // a move was taken back
    if (n === was.n) return;
    if (kind === 'ttt') sfx('chalk');
    else if (kind === 'c5') sfx('clack', Math.floor(v.last / 8) + 1);
    else if (v.closed.length) sfx('bell', v.streak); else sfx('line');
    if (v.over) finish(v);
    else if (v.turn === me && was.turn !== me) { later(() => sfx('turn'), 380); buzz([25, 40, 25]); }
  }
  function finish(v) {
    const wait = { ttt: 700, c5: 950, dots: 700 }[kind];
    later(() => {
      sfx(v.winner === null ? 'hmm' : v.winner === me ? 'win' : 'boo'); buzz(v.winner === me ? [40, 40, 40, 40, 120] : 60);
      if (v.winner !== null) fx?.play(kind);
    }, wait);
    later(() => (settled = true), wait + 900); // let it sink in before anyone can move on
  }
  onDestroy(() => timers.forEach(clearTimeout));

  let busy = false;
  async function onward() {
    if (busy || s.phase !== 'round_over') return;
    busy = true; await next(game).catch(() => {}); busy = false;
  }

  $: match = tally(s);
  $: results = s.results || [];
  $: pips = s.totalRounds === 1 ? [] : Array.from({ length: s.totalRounds }, (_, i) => (i < results.length ? (results[i] === null ? 'tied' : `p${results[i]}`) : i === s.round ? 'now' : ''));
  $: headline = over
    ? view.winner === null ? 'Nobody wins' : view.winner === me ? (s.totalRounds === 1 ? 'You win!' : 'Your round!') : s.totalRounds === 1 ? `${partnerName} wins` : `${partnerName}'s round`
    : myTurn ? (kind === 'dots' && view.closed?.length ? 'Go again!' : 'Your turn') : kind === 'dots' && view.closed?.length ? `${partnerName} goes again` : `${partnerName}'s turn`;
  $: faces = [0, 1].map((p) => (over ? (view.winner === null ? 'no' : view.winner === p ? 'big' : 'mad') : view.turn === p ? 'think' : kind === 'dots' && view.score[p] < view.score[1 - p] - 3 ? 'fear' : 'smug'));
  $: button = match.settled ? 'See the result' : 'Next round';
</script>

<div class="stage-wrap board-wrap {kind}" use:browserBars={kind === 'dots' ? '#17124a' : null}>
  <div class="stage board {kind}" class:over class:mine={myTurn} class:settled>
    <h2 class="say" role="status">{#key headline}<span>{headline}</span>{/key}</h2>
    <svelte:component this={BOARDS[kind]} {view} {me} {cast} {faces} {canMove} round={s.round} mode={s.mode} wins={match.won} total={s.totalRounds} onMove={move} />
    <div class="fx"><Fx bind:this={fx} effects={BOARD_EFFECTS} z={9} /></div>
    <StageHud {pips} {onMenu} />
    <button class="go" class:on={over && settled && s.phase === 'round_over'} disabled={busy} on:click={onward}>{button}</button>
  </div>
</div>
