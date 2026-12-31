<script>
  import { browserBars } from './browserBars.js';
  // First screen for someone arriving without an invite.
  import '../styles/onboard.css';
  import Peep from './Peep.svelte';
  import MusicButton from './MusicButton.svelte';
  export let onDone;
  export let onHelp;
</script>

<div class="ob" use:browserBars>
  <div class="top"><span class="brand">between &amp; together</span><span class="acts"><MusicButton /><button class="plain" on:click={onHelp}>Help</button></span></div>
  <div class="body">
    <h1>Two phones. One silly game.</h1>
    <p>Send a link to anyone and play together, live. No sign-up.</p>
  </div>
  <div class="cast">
    <div><Peep avatar="dc:6.24.0.0.4.1.5.0" face="lol" /></div>
    <div><Peep avatar="dc:40.23.0.3.1.4.6.0" face="big" /></div>
  </div>
  <button class="ledge" on:click={onDone}>Let’s go</button>
</div>
