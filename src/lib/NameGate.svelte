<script>
  // First screen for a new player: a name, and a character they can restyle
  // right here or simply keep. Coming from an invite link, the person who
  // invited them is already on screen and one tap joins.
  import PlateButton from './PlateButton.svelte';
  import AvatarPicker from './AvatarPicker.svelte';
  import Peep from './Peep.svelte';
  import { ensureProfile } from '../engine/auth.js';
  import { joinRoom } from '../engine/room.js';
  import { randomAvatar } from '../engine/avatar.js';

  export let onReady; // (user, profile, joinProblem) => void
  export let code = null;    // the space they were invited to, if any
  export let inviter = null; // { name, avatar } from the link

  let name = '';
  let avatar = randomAvatar();
  let editing = false;
  let busy = false;
  let errorMsg = '';

  async function submit() {
    if (busy) return;
    const trimmed = name.trim();
    if (!trimmed) { errorMsg = 'add your name first'; return; }
    busy = true; errorMsg = '';
    const res = await ensureProfile(trimmed, avatar);
    if (!res.ok) { busy = false; errorMsg = "that didn't go through. check your connection and try again."; return; }
    const joined = code ? await joinRoom(code) : null;
    busy = false;
    onReady(res.user, res.profile, joined && !joined.ok ? joined.reason : null);
  }
</script>

<div class="gate">
  <div class="scene" class:duo={!!inviter}>
    {#if inviter}<div class="p left"><Peep avatar={inviter.avatar} id={inviter.name} face="big" /></div>{/if}
    <div class="p right"><Peep {avatar} face="rest" /></div>
  </div>
  <div class="form">
    <h2>{inviter ? `${inviter.name} wants to play with you` : code ? "you're invited to play" : 'what should we call you?'}</h2>
    <input
      class="name-input" bind:value={name} placeholder="your name" maxlength="24" aria-label="your name" autocomplete="given-name"
      on:keydown={(e) => e.key === 'Enter' && submit()}
    />
    <button type="button" class="look" aria-expanded={editing} on:click={() => (editing = !editing)}>{editing ? 'done with my look' : 'change my look'}</button>
    {#if editing}<AvatarPicker bind:value={avatar} preview={false} onChange={(v) => (avatar = v)} />{/if}
    {#if errorMsg}<p class="error" role="alert">{errorMsg}</p>{/if}
    <div class="cta">
      <PlateButton accent="var(--accent-freesia)" onAccent="var(--on-accent-freesia)" disabled={busy} on:click={submit}>
        {busy ? 'just a sec' : inviter ? `join ${inviter.name}` : code ? 'join' : 'continue'}
      </PlateButton>
    </div>
  </div>
</div>

<style>
  .scene { position: relative; height: 210px; margin-top: 12px; background: var(--accent-blue-atoll); overflow: hidden; display: flex; justify-content: center; align-items: flex-end; }
  .p { width: 200px; height: 200px; animation: pop 0.45s cubic-bezier(0.2, 1.5, 0.4, 1) backwards; }
  .duo .p { width: 188px; height: 188px; }
  .duo .right { margin-left: -14px; animation-delay: 0.18s; }
  .duo .right :global(img) { scale: -1 1; }
  .p :global(img) { width: 100%; height: 100%; display: block; }
  @keyframes pop { from { translate: 0 100%; } }
  .form { padding: 24px 20px calc(24px + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; gap: 14px; }
  h2 { font: 400 30px/1.1 var(--font-display); margin: 0; text-wrap: balance; overflow-wrap: anywhere; }
  .name-input { width: 100%; background: #fff; color: #15110d; border: 0; border-radius: var(--radius); padding: 16px 18px; font: 600 18px var(--font-body); }
  .name-input::placeholder { color: #6b6675; }
  .look { align-self: flex-start; background: none; border: 0; color: var(--text); font: 700 16px var(--font-body); text-decoration: underline; text-underline-offset: 4px; min-height: 44px; padding: 0; cursor: pointer; }
  .cta { display: grid; }
  .error { color: var(--danger); font-size: 15px; margin: 0; }
</style>
