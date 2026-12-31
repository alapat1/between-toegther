<script>
  // Chalk on a playground. Marks are drawn stroke by stroke, never twice the same.
  import Peep from '../../lib/Peep.svelte';
  import { TTT_LINES } from './rules.js';
  export let view; export let cast; export let faces; export let canMove; export let round; export let onMove;
  export let me; export let mode = ''; void mode; export let wins; export let total;

  const at = (i) => [(i % 3) * 100 + 50, Math.floor(i / 3) * 100 + 50];
  // a little wobble per square, the same on both phones
  const w = (i, k) => (((i * 37 + round * 53 + k * 71) % 17) - 8);
  const cross = (i) => { const [x, y] = at(i); return [`M${x - 28 + w(i, 1) / 2} ${y - 29 + w(i, 2) / 2}Q${x + w(i, 3)} ${y + w(i, 4) / 2} ${x + 29} ${y + 28 + w(i, 5) / 2}`, `M${x + 28 + w(i, 6) / 2} ${y - 28}Q${x + w(i, 7) / 2} ${y + w(i, 8)} ${x - 29} ${y + 29 + w(i, 9) / 2}`]; };
  const ring = (i) => { const [x, y] = at(i); return [`M${x + 6 + w(i, 1) / 2} ${y - 31}C${x - 24} ${y - 35} ${x - 35 + w(i, 2) / 3} ${y - 10} ${x - 31} ${y + 8}C${x - 26} ${y + 34 + w(i, 3) / 3} ${x + 14} ${y + 37} ${x + 29} ${y + 14}C${x + 40 + w(i, 4) / 3} ${y - 10} ${x + 18} ${y - 34} ${x - 5 + w(i, 5) / 2} ${y - 29}`]; };
  const GRID = ['M102 6Q97 150 101 295', 'M199 4Q203 140 198 296', 'M5 99Q150 103 296 98', 'M4 201Q160 197 295 202'];
  $: strike = view.line && (() => { const [x1, y1] = at(view.line[0]); const [x2, y2] = at(view.line[2]); const l = Math.hypot(x2 - x1, y2 - y1); const [dx, dy] = [((x2 - x1) / l) * 38, ((y2 - y1) / l) * 38]; return `M${x1 - dx} ${y1 - dy}Q150 ${y1 === y2 ? y1 - 5 : 150} ${x2 + dx} ${y2 + dy}`; })();

  // the last board stays for a moment while the duster goes over it
  let old = null; let seenRound = round; let kept = view;
  $: if (round !== seenRound) { seenRound = round; old = { cells: kept.cells, id: round }; setTimeout(() => (old = null), 900); }
  $: kept = view;
  const names = ['top left', 'top middle', 'top right', 'middle left', 'centre', 'middle right', 'bottom left', 'bottom middle', 'bottom right'];
</script>

<svg class="doodles" viewBox="0 0 390 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <g filter="url(#chalk)">
    <g class="y"><circle cx="30" cy="196" r="17" /><path d="M30 168v-14M50 176l10-10M58 196h14M50 216l10 10M30 224v14" /></g>
    <path class="p" d="M352 600q-14-22-26-6t26 34q38-18 26-34t-26 6" />
    <path class="b" d="M330 178q8-20 24-8q16-10 18 8q14 14-6 18h-30q-20-4-6-18" />
    <path class="p" d="M20 560l9 18 20 2-15 13 5 20-19-11-17 11 5-20-15-13 20-2z" />
  </g>
</svg>

<div class="slab">
  <svg viewBox="-8 -8 316 316" aria-hidden="true">
    <defs>
      <filter id="chalk" x="-15%" y="-15%" width="130%" height="130%">
        <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" result="d" />
        <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5 3.5" result="m" />
        <feComposite in="d" in2="m" operator="in" />
      </filter>
    </defs>
    <g class="grid" filter="url(#chalk)">{#each GRID as d, i}<path {d} pathLength="1" style="--i: {i}" />{/each}</g>
    {#if old}
      <g class="old" filter="url(#chalk)">{#each old.cells as c, i}{#if c !== null}<g class="s{c}">{#each c ? ring(i) : cross(i) as d}<path {d} />{/each}</g>{/if}{/each}</g>
    {/if}
    <g filter="url(#chalk)">
      {#each view.cells as c, i (`${round}-${i}`)}
        {#if c !== null}
          <g class="mark s{c}" class:fading={view.fading === i} class:won={view.line?.includes(i)}>
            {#each c ? ring(i) : cross(i) as d, k}<path {d} pathLength="1" style="--i: {k}" />{/each}
          </g>
        {/if}
      {/each}
      {#if strike}<path class="strike" d={strike} pathLength="1" />{/if}
    </g>
  </svg>
  {#if old}<div class="duster"></div>{/if}
  <div class="squares">
    {#each view.cells as c, i}
      <button disabled={!canMove || c !== null} aria-label="{names[i]}: {c === null ? 'empty' : cast[c].name === 'You' ? 'yours' : cast[c].name}" on:click={() => onMove(i)}></button>
    {/each}
  </div>
</div>

<div class="crew">
  {#each [me, 1 - me] as p, k}
    <div class="kid" class:up={!view.over && view.turn === p} class:won={view.winner === p} class:right={k === 1}>
      <div class="bubble"><svg viewBox="0 0 100 100" aria-hidden="true"><g class="s{p}">{#each p ? ring(0) : cross(0) as d}<path {d} />{/each}</g></svg></div>
      <Peep avatar={cast[p].avatar} id={cast[p].id} face={faces[p]} />
      <p>{cast[p].name}{#if total > 1}<b>{wins[p]}</b>{/if}</p>
    </div>
  {/each}
</div>
