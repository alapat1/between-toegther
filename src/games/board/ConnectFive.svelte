<script>
  // A big plastic toy: aim, let go, and the disc rattles down. Between rounds the
  // bottom opens and everything falls out.
  import Peep from '../../lib/Peep.svelte';
  import { C5 } from './rules.js';
  export let view; export let cast; export let faces; export let canMove; export let round; export let onMove;
  export let me; export let wins; export let total; export let mode = '';
  void mode;
  const { cols, rows } = C5;
  let grid; let aim = null; let held = false;

  const colAt = (e) => { const r = grid.getBoundingClientRect(); return Math.min(cols - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * cols))); };
  function down(e) { if (!canMove || (e.button ?? 0) > 0) return; held = true; aim = colAt(e); grid.setPointerCapture?.(e.pointerId); }
  function drag(e) { if (held || (canMove && e.pointerType === 'mouse')) aim = colAt(e); }
  function drop(e) {
    if (!held) return;
    held = false; const c = colAt(e); const r = grid.getBoundingClientRect();
    // sliding well away from the toy cancels
    const off = e.clientY < r.top - 120 || e.clientY > r.bottom + 60; aim = null;
    if (!off) onMove(c);
  }
  // finger and mouse go through the pointer events; a click with no pointer is a keyboard or screen reader
  $: if (!canMove) { aim = null; held = false; }

  let spill = null; let seenRound = round; let kept = view;
  $: if (round !== seenRound) { seenRound = round; spill = kept.cells; setTimeout(() => (spill = null), 1100); }
  $: kept = view;
  $: hover = aim ?? 3.5;
</script>

<div class="sun" aria-hidden="true"></div>
<div class="behind">
  {#each [me, 1 - me] as p, k}
    <div class="pal" class:up={!view.over && view.turn === p} class:won={view.winner === p} class:right={k === 1}><Peep avatar={cast[p].avatar} id={cast[p].id} face={faces[p]} /></div>
  {/each}
</div>

<div class="toy">
  {#if !view.over}<div class="held c{view.turn}" class:wait={view.turn !== me} class:aiming={aim !== null} style="--x: {hover}"></div>{/if}
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div class="frame">
    <div class="well" bind:this={grid} on:pointerdown={down} on:pointermove={drag} on:pointerup={drop} on:pointercancel={() => { held = false; aim = null; }} on:pointerleave={() => { if (!held) aim = null; }}>
      {#if aim !== null}<div class="lane" style="--x: {aim}"></div>{/if}
      {#if spill}{#each spill as c, i}{#if c !== null}<i class="disc c{c} spill" style="--x: {i % cols}; --y: {Math.floor(i / cols)}; --d: {(rows - 1 - Math.floor(i / cols)) * 45 + (i * 29) % 90}ms"></i>{/if}{/each}{/if}
      {#each view.cells as c, i (`${round}-${i}`)}
        {#if c !== null}<i class="disc c{c}" class:last={view.last === i && !view.over} class:five={view.line?.includes(i)} class:dim={view.line && !view.line.includes(i)} style="--x: {i % cols}; --y: {Math.floor(i / cols)}; --t: {Math.sqrt(Math.floor(i / cols) + 1) * 0.17}s; --k: {view.line ? view.line.indexOf(i) : 0}">{#if view.line?.includes(i)}<span><Peep avatar={cast[c].avatar} id={cast[c].id} face="big" /></span>{/if}</i>{/if}
      {/each}
      <div class="face"></div>
      <div class="cols">
        {#each Array(cols) as _, c}<button tabindex={canMove ? 0 : -1} aria-disabled={!canMove || view.height[c] >= rows} aria-label="column {c + 1}, {view.height[c]} of {rows} filled" on:click={(e) => e.detail === 0 && onMove(c)}></button>{/each}
      </div>
    </div>
    <div class="latch" class:open={!!spill}></div>
  </div>
  <div class="feet"><p><i class="chip c{me}"></i><span>You</span>{#if total > 1}<b>{wins[me]}</b>{/if}</p><p>{#if total > 1}<b>{wins[1 - me]}</b>{/if}<span>{cast[1 - me].name}</span><i class="chip c{1 - me}"></i></p></div>
</div>
