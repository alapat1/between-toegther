<script>
  import Icon from './Icon.svelte';
  // Build your own look from Open Peeps parts: hair, face, beard, glasses, skin,
  // hair color, clothes, background. "surprise me" rolls a random one.
  import { parseAvatar, renderer, loadRenderer } from '../engine/avatar.js';
  import { HEADS, FACES, BEARDS, GLASSES, SKIN, CLOTHES, HAIR, CHOICES, hairFor, randomParts, encodeParts } from '../engine/avatarParts.js';
  import Avatar from './Avatar.svelte';
  import { avatarStyle } from '../engine/prefs.js';
  export let value = null;      // "dc:12.7.0.3.2.1.4.2" (or an older avatar)
  export let id = '';
  export let preview = true; // off when the screen already shows the character
  export let onChange = (v) => {};

  loadRenderer();

  // An older avatar (random seed or emoji) becomes a starting point we can edit.
  const start = parseAvatar(value, id);
  let parts = start.kind === 'dc' ? start.parts : randomParts();
  if (start.kind !== 'dc') emit();

  const TABS = [
    { id: 'h', label: 'hair', list: HEADS, also: { id: 'r', label: 'hair colour', list: HAIR } },
    { id: 'k', label: 'skin', list: SKIN, color: true },
    { id: 'f', label: 'face', list: FACES },
    { id: 'a', label: 'glasses', list: GLASSES, off: 1 },
    { id: 'b', label: 'beard', list: BEARDS, off: 1 },
    { id: 'c', label: 'top', list: CLOTHES, color: true }
  ];
  let tab = 'h';
  $: current = TABS.find((t) => t.id === tab);
  // A look saved before the choices were trimmed still shows its own part first.
  function offered(key, p, style) {
    const list = key === 'h' ? hairFor(style) : CHOICES[key];
    return list.includes(p[key]) ? list : [p[key], ...list];
  }
  // No hair on show, no hair colour to pick.
  $: swatches = current.color ? current : ['turban', 'noHair1'].includes(HEADS[parts.h]) ? null : current.also;

  // the parent can hand us a new look (e.g. after switching woman/man)
  $: if (value && value !== encodeParts(parts)) { const v = parseAvatar(value, id); if (v.kind === 'dc') parts = v.parts; }

  function emit() { value = encodeParts(parts); onChange(value); }
  function set(key, v) { parts = { ...parts, [key]: v }; emit(); }
  function surprise() { parts = randomParts($avatarStyle); emit(); }
</script>

<div class="picker">
  <div class="now">
    {#if preview}<Avatar avatar={value} {id} size={96} />{/if}
    <button type="button" class="surprise" on:click={surprise}><Icon name="zap" size={18} /> Surprise me</button>
  </div>

  <div class="tabs" role="tablist" aria-label="what to change">
    {#each TABS as t}
      <button type="button" role="tab" aria-selected={tab === t.id} class:on={tab === t.id} on:click={() => (tab = t.id)}>{t.label[0].toUpperCase() + t.label.slice(1)}</button>
    {/each}
  </div>

  {#if swatches}
    <div class="options swatches" role="group" aria-label={swatches.label}>
      {#each offered(swatches.id, parts, $avatarStyle) as idx, i}
        <button type="button" class="opt swatch" class:on={parts[swatches.id] === idx} aria-pressed={parts[swatches.id] === idx} aria-label="{swatches.label} {i + 1}" style="background: #{swatches.list[idx]}" on:click={() => set(swatches.id, idx)}></button>
      {/each}
    </div>
  {/if}
  {#if !current.color}
    <div class="options strip" class:two={current.id === 'h'} role="group" aria-label={current.label}>
      {#each offered(current.id, parts, $avatarStyle) as idx}
        {@const name = current.off ? (idx ? current.list[idx - 1] : 'none') : current.list[idx]}
        <button type="button" class="opt" class:on={parts[current.id] === idx} aria-pressed={parts[current.id] === idx} aria-label="{current.label} {name}" on:click={() => set(current.id, idx)}>
          {#if $renderer}<img src={$renderer.renderParts({ ...parts, [current.id]: idx })} alt="" draggable="false" />{:else}<span class="ph"></span>{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .picker { display: flex; flex-direction: column; gap: 14px; align-items: flex-start; width: 100%; }
  .now { display: flex; align-items: center; gap: 16px; }
  .now :global(.avatar) { border-radius: 24px; }
  .surprise { display: inline-flex; align-items: center; gap: 8px; background: var(--surface-2); color: var(--text); border: none; border-radius: 99px; padding: 12px 18px; font: 700 15px var(--font-body); cursor: pointer; }
  .tabs { display: flex; gap: 3px; flex-wrap: wrap; }
  .tabs button { background: var(--surface); color: var(--text); border: none; border-radius: 99px; min-height: 40px; padding: 8px 8px; font: 700 14px var(--font-body); cursor: pointer; }
  .tabs button.on { background: var(--accent-freesia); color: var(--on-accent-freesia); }
  /* a sideways strip keeps the picker short, so "continue" stays in reach */
  .strip { display: grid; grid-auto-flow: column; grid-auto-columns: 84px; justify-content: start; gap: 10px; width: 100%; overflow-x: auto; padding: 6px 6px 12px; scrollbar-width: none; }
  .strip.two { grid-template-rows: auto auto; }
  .swatches { display: flex; gap: 8px; width: 100%; padding: 6px; }
  .opt { background: var(--surface); border: none; border-radius: 16px; overflow: hidden; padding: 0; cursor: pointer; line-height: 0; }
  .opt img { width: 100%; height: auto; display: block; }
  .opt.on { box-shadow: 0 0 0 3px var(--bg), 0 0 0 6px var(--accent-freesia); }
  .opt.swatch { flex: 1 1 0; max-width: 44px; aspect-ratio: 1; border-radius: 50%; }
  .ph { display: block; aspect-ratio: 1; background: var(--surface-2); }
</style>
