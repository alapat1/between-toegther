<script>
  import Icon from './Icon.svelte';
  // Build your own look from Open Peeps parts: hair, face, beard, glasses, skin,
  // hair color, clothes, background. "surprise me" rolls a random one.
  import { parseAvatar, renderer, loadRenderer } from '../engine/avatar.js';
  import { HEADS, FACES, BEARDS, GLASSES, SKIN, CLOTHES, HAIR, BACKGROUNDS, randomParts, encodeParts } from '../engine/avatarParts.js';
  import Avatar from './Avatar.svelte';
  export let value = null;      // "dc:12.7.0.3.2.1.4.2" (or an older avatar)
  export let id = '';
  export let onChange = (v) => {};

  loadRenderer();

  // An older avatar (random seed or emoji) becomes a starting point we can edit.
  const start = parseAvatar(value, id);
  let parts = start.kind === 'dc' ? start.parts : randomParts();
  if (start.kind !== 'dc') emit();

  const TABS = [
    { id: 'h', label: 'hair', list: HEADS, kind: 'image' },
    { id: 'f', label: 'face', list: FACES, kind: 'image' },
    { id: 'b', label: 'beard', list: BEARDS, kind: 'image', none: true },
    { id: 'a', label: 'glasses', list: GLASSES, kind: 'image', none: true },
    { id: 'k', label: 'skin', list: SKIN, kind: 'color' },
    { id: 'r', label: 'hair color', list: HAIR, kind: 'color' },
    { id: 'c', label: 'clothes', list: CLOTHES, kind: 'color' },
    { id: 'g', label: 'background', list: BACKGROUNDS, kind: 'color' }
  ];
  let tab = 'h';
  $: current = TABS.find((t) => t.id === tab);

  function emit() { value = encodeParts(parts); onChange(value); }
  function set(key, v) { parts = { ...parts, [key]: v }; emit(); }
  function surprise() { parts = randomParts(); emit(); }
</script>

<div class="picker">
  <div class="top">
    <Avatar avatar={value} {id} size={96} />
    <button type="button" class="surprise" on:click={surprise}><Icon name="zap" size={18} /> surprise me</button>
  </div>

  <div class="tabs" role="tablist" aria-label="what to change">
    {#each TABS as t}
      <button type="button" role="tab" aria-selected={tab === t.id} class:on={tab === t.id} on:click={() => (tab = t.id)}>{t.label}</button>
    {/each}
  </div>

  <div class="options" class:swatches={current.kind === 'color'} role="group" aria-label={current.label}>
    {#if current.none}
      <button type="button" class="opt none" class:on={parts[current.id] === 0} aria-pressed={parts[current.id] === 0} on:click={() => set(current.id, 0)}>none</button>
    {/if}
    {#each current.list as item, i}
      {@const idx = current.none ? i + 1 : i}
      {#if current.kind === 'color'}
        <button type="button" class="opt swatch" class:on={parts[current.id] === idx} aria-pressed={parts[current.id] === idx} aria-label={current.label + ' ' + (i + 1)} style="background: #{item}" on:click={() => set(current.id, idx)}></button>
      {:else}
        <button type="button" class="opt" class:on={parts[current.id] === idx} aria-pressed={parts[current.id] === idx} aria-label={current.label + ' ' + item} on:click={() => set(current.id, idx)}>
          {#if $renderer}<img src={$renderer.renderParts({ ...parts, [current.id]: idx })} alt="" draggable="false" />{:else}<span class="ph"></span>{/if}
        </button>
      {/if}
    {/each}
  </div>
</div>

<style>
  .picker { display: flex; flex-direction: column; gap: 12px; align-items: flex-start; width: 100%; }
  .top { display: flex; align-items: flex-end; gap: 14px; }
  .surprise { background: var(--surface-2); color: var(--text); border: none; padding: 10px 14px; font-family: var(--font-mono); font-size: 12px; text-transform: uppercase; cursor: pointer; }
  .tabs { display: flex; gap: 6px; flex-wrap: wrap; }
  .tabs button { background: var(--surface); color: var(--text-soft); border: none; padding: 8px 12px; font-family: var(--font-mono); font-size: 11px; text-transform: uppercase; cursor: pointer; }
  .tabs button.on { background: var(--surface-2); color: var(--text); box-shadow: inset 0 -3px 0 var(--accent-blue-atoll); }
  .options { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; width: 100%; max-height: 340px; overflow-y: auto; padding-right: 2px; }
  .options.swatches { grid-template-columns: repeat(auto-fill, 52px); max-height: none; }
  .opt { background: var(--surface); border: 3px solid transparent; padding: 0; cursor: pointer; line-height: 0; color: var(--text); }
  .opt img { width: 100%; height: auto; display: block; }
  .opt.on { border-color: var(--text); }
  .opt.none { line-height: normal; font-family: var(--font-mono); font-size: 12px; text-transform: uppercase; aspect-ratio: 1; display: flex; align-items: center; justify-content: center; }
  .opt.swatch { width: 52px; height: 52px; }
  .ph { display: block; aspect-ratio: 1; background: var(--surface-2); }
</style>
