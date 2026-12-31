<script>
  // An apartment block at night. Close a box and you move in: the light comes on
  // and your character is at the window. The shops below keep count.
  import Peep from '../../lib/Peep.svelte';
  import { DOTS, EDGES, edgeAt } from './rules.js';
  export let view; export let cast; export let faces; export let canMove; export let round; export let onMove;
  export let me; export let wins; export let total; export let mode = '';
  void mode;
  const { cols, rows } = DOTS;
  const edges = Array.from({ length: EDGES }, (_, i) => ({ i, ...edgeAt(i) }));
  const moods = ['big', 'smug', 'lol', 'love', 'awe', 'rest'];
  const stars = Array.from({ length: 26 }, (_, i) => [(i * 61) % 100, (i * 37) % 62, (i % 3) + 2]);

  let block; let aim = null; let held = false;
  // the closest line to the finger, so nobody has to hit a thin target
  function near(e) {
    const r = block.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * cols; const y = ((e.clientY - r.top) / r.height) * rows;
    let best = null; let d = 0.62;
    for (const g of edges) {
      if (view.edges[g.i] !== null) continue;
      const q = Math.hypot(x - (g.x + (g.across ? 0.5 : 0)), y - (g.y + (g.across ? 0 : 0.5)));
      if (q < d) { d = q; best = g.i; }
    }
    return best;
  }
  function down(e) { if (!canMove || (e.button ?? 0) > 0) return; held = true; aim = near(e); block.setPointerCapture?.(e.pointerId); }
  function drag(e) { if (held || (canMove && e.pointerType === 'mouse')) aim = near(e); }
  function up() { if (!held) return; held = false; const m = aim; aim = null; if (m !== null) onMove(m); }
  $: if (!canMove) { aim = null; held = false; }
  const where = (g) => (g.across ? `line across, row ${g.y + 1}, column ${g.x + 1}` : `line down, row ${g.y + 1}, position ${g.x + 1}`);

  let out = null; let seenRound = round; let kept = view;
  $: if (round !== seenRound) { seenRound = round; out = kept.cells; setTimeout(() => (out = null), 1000); }
  $: kept = view;
</script>

<svg class="sky" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{#each stars as [x, y, r], i}<circle cx={x} cy={y} r={r / 14} style="--i: {i}" />{/each}</svg>
<div class="moon" aria-hidden="true"></div>

<div class="tower">
  <div class="roof" aria-hidden="true"><i></i><i></i></div>
  <div class="walls">
    <!-- svelte-ignore a11y-no-static-element-interactions -->
    <div class="block" bind:this={block} on:pointerdown={down} on:pointermove={drag} on:pointerup={up} on:pointercancel={() => { held = false; aim = null; }} on:pointerleave={() => { if (!held) aim = null; }}>
      {#each view.cells as c, i (`${round}-${i}`)}
        <div class="room" style="--x: {i % cols}; --y: {Math.floor(i / cols)}">
          {#if out && out[i] !== null}<div class="home c{out[i]} leaving" style="--d: {(i * 137) % 600}ms"></div>{/if}
          {#if c !== null}<div class="home c{c}" class:fresh={view.closed.includes(i)}><Peep avatar={cast[c].avatar} id={cast[c].id} face={view.over ? (view.winner === c ? 'lol' : 'mad') : moods[(i * 7) % moods.length]} /></div>{/if}
        </div>
      {/each}
      {#each edges as g (g.i)}
        <button class="edge" class:across={g.across} class:drawn={view.edges[g.i] !== null} class:aim={aim === g.i} class:last={view.last === g.i && !view.over}
          class:c0={view.edges[g.i] === 0} class:c1={view.edges[g.i] === 1} style="--x: {g.x}; --y: {g.y}"
          tabindex={canMove && view.edges[g.i] === null ? 0 : -1} aria-disabled={!canMove || view.edges[g.i] !== null} aria-label={where(g) + (view.edges[g.i] === null ? '' : ', drawn')}
          on:click={(e) => e.detail === 0 && onMove(g.i)}></button>
      {/each}
      {#each Array((cols + 1) * (rows + 1)) as _, i}<i class="dot" style="--x: {i % (cols + 1)}; --y: {Math.floor(i / (cols + 1))}"></i>{/each}
    </div>
  </div>
  <div class="street">
    {#each [me, 1 - me] as p}
      <div class="shop c{p}" class:up={!view.over && view.turn === p} class:won={view.winner === p}>
        <div class="awning"></div>
        <b class="n">{#key view.score[p]}<span>{view.score[p]}</span>{/key}</b>
        <div class="keeper"><Peep avatar={cast[p].avatar} id={cast[p].id} face={faces[p]} /></div>
        <p>{cast[p].name}{#if total > 1}<em>{wins[p]} {wins[p] === 1 ? 'round' : 'rounds'}</em>{/if}</p>
      </div>
    {/each}
  </div>
</div>
