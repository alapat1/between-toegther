<script>
  import { browserBars } from './browserBars.js';
  import '../styles/onboard.css';
  // First screen for a new player: a name, and a character they can restyle
  // right here or simply keep. Coming from an invite link, the person who
  // invited them is already on screen and one tap joins.
  import AvatarPicker from './AvatarPicker.svelte';
  import Peep from './Peep.svelte';
  import { ensureProfile } from '../engine/auth.js';
  import { joinRoom } from '../engine/room.js';
  import { avatarStyle } from '../engine/prefs.js';
  import MusicButton from './MusicButton.svelte';
  import { aboveKeyboard } from './aboveKeyboard.js';
  import { randomAvatar } from '../engine/avatar.js';

  export let onReady; // (user, profile, joinProblem) => void
  export let code = null;    // the space they were invited to, if any
  export let inviter = null; // { name, avatar } from the link

  let name = '';
  const STYLES = [['woman', 'Woman'], ['man', 'Man'], ['any', 'Surprise me']];
  let avatar = randomAvatar($avatarStyle);
  let chosen = false;
  function setStyle(id) { $avatarStyle = id; chosen = true; avatar = randomAvatar(id); }
  let editing = false;
  let busy = false;
  let errorMsg = '';

  async function submit() {
    if (busy) return;
    const trimmed = name.trim();
    if (!trimmed) { errorMsg = 'Add your name first.'; return; }
    busy = true; errorMsg = '';
    const res = await ensureProfile(trimmed, avatar);
    if (!res.ok) { busy = false; errorMsg = "That didn't go through. Check your connection and try again."; return; }
    const joined = code ? await joinRoom(code) : null;
    busy = false;
    onReady(res.user, res.profile, joined && !joined.ok ? joined.reason : null);
  }
</script>

<div class="ob pink" use:browserBars>
  <div class="top"><span class="brand">between &amp; together</span><MusicButton /></div>
  <div class="body">
    <h2>{inviter ? `${inviter.name} wants to play with you` : code ? "You're invited to play" : 'What should we call you?'}</h2>
    <input
      class="field" bind:value={name} placeholder="Your name" maxlength="24" aria-label="your name" autocomplete="given-name" enterkeyhint="go"
      on:keydown={(e) => e.key === 'Enter' && submit()}
    />
    {#if errorMsg}<p class="error" role="alert">{errorMsg}</p>{/if}
    <div class="styles" role="group" aria-label="start my character as">
      <span>My character</span>
      {#each STYLES as [id, label]}<button type="button" class:on={chosen && $avatarStyle === id} aria-pressed={chosen && $avatarStyle === id} on:click={() => setStyle(id)}>{label}</button>{/each}
    </div>
    <button type="button" class="plain" aria-expanded={editing} on:click={() => (editing = !editing)}>{editing ? 'Done with my look' : 'Change my look'}</button>
    {#if editing}<div class="paper"><AvatarPicker bind:value={avatar} onChange={(v) => (avatar = v)} /></div>{/if}
  </div>
  {#if editing}
    <div class="room"></div>
  {:else}
    <div class="cast">
      {#if inviter}<div><Peep avatar={inviter.avatar} id={inviter.name} face="big" /></div>{/if}
      <div><Peep {avatar} face="rest" /></div>
    </div>
  {/if}
  <button class="ledge" use:aboveKeyboard disabled={busy} on:click={submit}>{busy ? 'Just a sec' : inviter ? `Join ${inviter.name}` : code ? 'Join' : 'Continue'}</button>
</div>

<style>
  .styles { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .styles span { width: 100%; font-weight: 700; font-size: 16px; }
  .styles button { min-height: 46px; padding: 0 17px; border: 0; border-radius: 99px; background: #ffffff8c; color: #15110d; font: 700 16px var(--font-body); cursor: pointer; }
  .styles button.on { background: #15110d; color: #fff; }
  /* the picker is drawn for dark screens: hand it this screen's colours */
  .paper { --bg: #ff8cc6; --surface: #ffffff8c; --surface-2: #fff; --text: #15110d; --accent-freesia: #15110d; --on-accent-freesia: #fff; }
  .room { flex: 1; min-height: 20px; }
</style>
