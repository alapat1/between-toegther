<script>
  // Gentle "add to home screen" nudge: native prompt on Android/Chrome,
  // step-by-step on iPhone, nothing when already installed or dismissed.
  import { installPrompt, isStandalone, isIos } from '../engine/connection.js';
  let dismissed = false;
  try { dismissed = localStorage.getItem('bt-install-dismissed') === '1'; } catch (e) { /* ignore */ }
  const ios = isIos();
  const show = () => !dismissed && !isStandalone() && ($installPrompt || ios);

  function dismiss() {
    dismissed = true;
    try { localStorage.setItem('bt-install-dismissed', '1'); } catch (e) { /* ignore */ }
  }
  async function install() {
    const p = $installPrompt;
    if (!p) return;
    p.prompt();
    await p.userChoice.catch(() => {});
    installPrompt.set(null);
  }
</script>

{#if show()}
  <div class="hint">
    <div>
      <p class="t">Keep us on your home screen</p>
      {#if $installPrompt}
        <p class="s">Opens full screen, like an app.</p>
      {:else}
        <p class="s">Tap the share button, then “Add to Home Screen”.</p>
      {/if}
    </div>
    <div class="btns">
      {#if $installPrompt}<button class="go" on:click={install}>Install</button>{/if}
      <button class="x" on:click={dismiss} aria-label="dismiss">Not now</button>
    </div>
  </div>
{/if}

<style>
  .hint { margin: 4px 20px 24px; background: var(--surface); border-radius: var(--radius); padding: 18px; display: flex; flex-direction: column; gap: 14px; }
  .t { font: 400 22px/1.15 var(--font-display); margin: 0; }
  .s { color: var(--text-soft); font-size: 16px; margin: 4px 0 0; }
  .btns { display: flex; gap: 10px; }
  button { border: 0; border-radius: 14px; min-height: 48px; padding: 0 18px; font: 700 16px var(--font-body); cursor: pointer; }
  .go { background: var(--accent-freesia); color: var(--on-accent-freesia); }
  .x { background: var(--surface-2); color: var(--text); }
</style>
