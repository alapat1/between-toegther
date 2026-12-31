<script>
  import { browserBars } from './browserBars.js';
  import '../styles/onboard.css';
  import Peep from './Peep.svelte';
  import MusicButton from './MusicButton.svelte';
  import { createRoom, joinRoom } from '../engine/room.js';

  export let userId;
  export let me = null; // my profile
  export let onHelp;
  export let onRoomReady; // (code) => void

  let joinCode = '';
  let busy = false;
  let errorMsg = '';

  async function handleCreate() {
    busy = true; errorMsg = '';
    const res = await createRoom(userId);
    busy = false;
    if (!res.ok) { errorMsg = "That didn't work. Check your connection and try again."; return; }
    onRoomReady(res.code);
  }

  async function handleJoin() {
    const code = joinCode.trim().toUpperCase();
    if (!code) { errorMsg = 'Type the 4-letter code first.'; return; }
    busy = true; errorMsg = '';
    const res = await joinRoom(code);
    busy = false;
    if (!res.ok) {
      errorMsg = res.reason === 'room-full' ? 'That space already has two people.'
        : res.reason === 'no-such-room' ? 'No space with that code. Check it with whoever sent it.'
        : "That didn't work. Try again.";
      return;
    }
    onRoomReady(code);
  }
</script>

<div class="ob start" use:browserBars>
  <div class="half a">
    <div class="top"><span class="brand">between &amp; together</span><span class="acts"><MusicButton /><button class="plain" on:click={onHelp}>Help</button></span></div>
    <div class="body">
      <h1>Invite anyone</h1>
      <p>Get a link, send it, play together.</p>
      <button class="pill" disabled={busy} on:click={handleCreate}>Get my link</button>
    </div>
    <div class="peek"><Peep avatar={me?.avatar} id={userId} face="big" /></div>
  </div>
  <span class="or" aria-hidden="true">or</span>
  <div class="half b">
    <div class="body">
      <h2>Got a code?</h2>
      <form class="join" on:submit|preventDefault={handleJoin}>
        <label class="sr-only" for="join-code">space code</label>
        <input id="join-code" class="field code" bind:value={joinCode} placeholder="ABCD" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" />
        <button class="pill" disabled={busy}>Join</button>
      </form>
      {#if errorMsg}<p class="error" role="alert">{errorMsg}</p>{/if}
    </div>
  </div>
</div>

<style>
  .half { position: relative; flex: 1; min-height: 300px; }
  .a { flex: 1.25; overflow: hidden; }
  .b { background: #2b46f0; color: #fff; padding-top: 34px; }
  .peek { position: absolute; right: 4px; bottom: 0; width: min(46vw, 200px); height: min(46vw, 200px); translate: 0 6%; animation: ob-pop 0.45s cubic-bezier(0.2, 1.5, 0.4, 1) 0.2s backwards; pointer-events: none; }
  .peek :global(img) { width: 100%; height: 100%; display: block; }
  .or { align-self: center; z-index: 2; width: 62px; height: 62px; margin: -31px 0; border-radius: 50%; background: #15110d; color: #fff; display: grid; place-items: center; font: 400 24px/1 var(--font-display); padding-bottom: 3px; }
  .pill { align-self: flex-start; background: #15110d; color: #fff; border: 0; border-radius: 18px; min-height: 58px; padding: 0 24px; font: 400 22px var(--font-display); cursor: pointer; position: relative; z-index: 1; }
  .pill:disabled { opacity: 0.6; }
  .join { display: flex; gap: 10px; }
  .code { flex: 1; font: 400 26px var(--font-display); letter-spacing: 0.12em; text-transform: uppercase; padding: 10px 18px; }
  .code::placeholder { color: #b8b4c6; }
  .b :focus-visible { outline-color: #fff; }
</style>
