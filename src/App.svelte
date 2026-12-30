<script>
  import { onMount } from 'svelte';
  import { sb } from './engine/supabase.js';
  import { findMyMostRecentRoomCode } from './engine/room.js';
  import NameGate from './lib/NameGate.svelte';
  import Landing from './lib/Landing.svelte';
  import Room from './routes/Room.svelte';
  import Toast from './lib/Toast.svelte';
  import ConfirmDialog from './lib/ConfirmDialog.svelte';
  import Splash from './lib/Splash.svelte';
  import Welcome from './lib/Welcome.svelte';
  import { reducedMotion, textScale } from './engine/prefs.js';
  import { updateReady } from './engine/connection.js';
  import NotFound from './lib/NotFound.svelte';
  import Info from './lib/Info.svelte';
  import InstallHint from './lib/InstallHint.svelte';
  import { parseHash } from './engine/link.js';
  import { loadRenderer } from './engine/avatar.js';

  // Reduced motion: settings toggle (defaults to the OS preference) collapses
  // animations app-wide via a body class the token sheet can key off.
  $: if (typeof document !== 'undefined') {
    document.body.classList.toggle('reduced-motion', $reducedMotion);
  }

  let notFound = false;
  let offlineBoot = false; // has an identity on this device but can't reach the server right now
  let infoOpen = false;
  let user = null;
  let profile = null;
  let roomCode = null;
  let inviter = null;     // who sent the link, if it says
  let joinProblem = null; // joining from the link failed: 'room-full' | 'no-such-room' | 'unknown'
  let booting = true; // splash until the session check finishes
  let welcomed = false;
  try { welcomed = localStorage.getItem('bt-welcomed') === '1'; } catch (e) { /* private mode */ }
  function finishWelcome() {
    welcomed = true;
    try { localStorage.setItem('bt-welcomed', '1'); } catch (e) { /* ignore */ }
  }

  function readHash() {
    const m = parseHash(window.location.hash);
    roomCode = m ? m.code : null;
    inviter = m ? m.inviter : null;
    const h = window.location.hash;
    notFound = !m && h !== '' && h !== '#' && h !== '#/';
  }

  function goHome() { window.location.hash = ''; notFound = false; roomCode = null; }

  function goToRoom(code) {
    window.location.hash = '/r/' + code;
    roomCode = code;
  }

  // Auto-return to the space you already belong to, instead of always
  // dropping back on the landing/code-entry screen. The code becomes an
  // invite/recovery mechanism, not something you re-type every session.
  async function tryAutoRejoin(userId) {
    if (roomCode) return; // hash already points somewhere specific
    const code = await findMyMostRecentRoomCode(userId);
    if (code) goToRoom(code);
  }

  async function handleReady(u, p, problem = null) {
    joinProblem = problem;
    user = u;
    profile = p;
    await tryAutoRejoin(u.id);
  }

  onMount(async () => {
    // The static splash from index.html hands over to the in-app one.
    document.getElementById('boot')?.remove();
    loadRenderer(); // avatar generator loads in the background
    readHash();
    window.addEventListener('hashchange', readHash);
    try {
      // If a session already exists (persisted anon auth), skip the name gate.
      const { data: { user: existing }, error: authErr } = await sb.auth.getUser();
      if (!existing && authErr) {
        // Couldn't verify — but if this device already has a saved sign-in, never
        // show the new-player screen (that would mint a second identity).
        const { data: { session } } = await sb.auth.getSession();
        if (session) offlineBoot = true;
      }
      if (existing) {
        const { data: prof } = await sb.from('profiles').select('*').eq('id', existing.id).maybeSingle();
        if (prof) {
          user = existing; profile = prof;
          await tryAutoRejoin(existing.id);
        }
      }
    } catch (e) {
      // Offline or backend hiccup: fall through to the name gate rather than hang on the splash.
    } finally {
      // Hold the splash just long enough to feel intentional, never longer.
      const minMs = 600 - Math.min(600, performance.now());
      await new Promise((r) => setTimeout(r, minMs));
      booting = false;
    }
  });
</script>

<main style="zoom: {$textScale};">
  {#if $updateReady}
    <button class="update-banner" on:click={() => location.reload()}>a new version is ready — tap to refresh</button>
  {/if}
  {#if booting}
    <Splash />
  {:else if offlineBoot}
    <div class="offline-card" role="status">
      <p class="oc-title">you’re offline</p>
      <p class="oc-sub">we can’t reach your space right now. check your connection and try again — nothing is lost.</p>
      <button class="oc-btn" on:click={() => location.reload()}>try again</button>
    </div>
  {:else if notFound}
    <NotFound onHome={goHome} />
  {:else if !user && !welcomed && !roomCode}
    <Welcome onDone={finishWelcome} />
  {:else}
  <header class:compact={!!roomCode && !!user}>
    <h1>between &amp; together</h1>
  </header>

  {#if !user || !profile}
    <NameGate onReady={handleReady} code={roomCode} {inviter} />
  {:else if !roomCode}
    <Landing userId={user.id} onRoomReady={goToRoom} />
    <InstallHint />
  {:else}
    {#key roomCode}<Room code={roomCode} userId={user.id} {inviter} {joinProblem} />{/key}
  {/if}
  {#if !roomCode}
    <button class="help-link" on:click={() => (infoOpen = true)}>help &amp; privacy</button>
  {/if}
  {/if}
  {#if infoOpen}<Info onClose={() => (infoOpen = false)} />{/if}
</main>

<Toast />
<ConfirmDialog />

<style>
  main {
    max-width: 480px;
    margin: 0 auto;
    min-height: 100vh;
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
  header {
    padding: 32px 24px 0;
  }
  .offline-card { padding: 64px 24px; display: flex; flex-direction: column; gap: 12px; }
  .oc-title { font-family: var(--font-display); font-weight: 400; font-size: 20px; margin: 0; }
  .oc-sub { color: var(--text-soft); line-height: 1.5; margin: 0; }
  .oc-btn { margin-top: 8px; background: var(--accent-blue-atoll); color: var(--on-accent-blue-atoll); border: none; padding: 16px; font-family: var(--font-display); font-weight: 400; cursor: pointer; box-shadow: 0 4px 0 0 #00000059; }
  .update-banner { display: block; width: 100%; border: none; background: var(--accent-summer-green); color: var(--on-accent-summer-green); font-family: var(--font-mono); font-size: 14px; padding: 12px; cursor: pointer; position: sticky; top: 0; z-index: 60; }
  .help-link { display: block; margin: 28px 24px 0; background: none; border: none; color: var(--text-soft); font-family: var(--font-mono); font-size: 14px; cursor: pointer; padding: 8px 0; text-decoration: underline; }
  header.compact { padding: 14px 24px 0; }
  header.compact h1 { font-size: 13px; opacity: 0.7; }
  h1 {
    font-family: var(--font-display);
    font-weight: 400;
    font-size: 20px;
    margin: 0;
  }
</style>
