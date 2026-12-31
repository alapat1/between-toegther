<script>
  import { confirmRequest } from '../engine/confirm.js';
</script>

<svelte:window on:keydown={(e) => e.key === 'Escape' && $confirmRequest && $confirmRequest.resolve(false)} />

{#if $confirmRequest}
  <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
  <div class="scrim" on:click={() => $confirmRequest.resolve(false)}></div>
  <div class="dialog" role="alertdialog" aria-modal="true" aria-label="please confirm">
    <p class="msg">{$confirmRequest.message}</p>
    <div class="row">
      <button class="btn cancel" on:click={() => $confirmRequest.resolve(false)}>{$confirmRequest.cancelLabel}</button>
      <button class="btn action" on:click={() => $confirmRequest.resolve(true)}>{$confirmRequest.actionLabel}</button>
    </div>
  </div>
{/if}

<style>
  .scrim { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.6); z-index: 90; }
  .dialog { border-radius: var(--radius);
    position: fixed;
    left: 50%;
    bottom: calc(15vh + env(safe-area-inset-bottom, 0px));
    transform: translateX(-50%);
    width: min(88vw, 380px);
    background: var(--surface);
    padding: 24px;
    z-index: 91;
    box-shadow: 0 4px 0 0 #00000059;
  }
  .msg { font-family: var(--font-body); font-size: 15px; margin: 0 0 20px; }
  .row { display: flex; gap: 10px; justify-content: flex-end; }
  .btn {
    font-family: var(--font-display); font-weight: 400; 
    border: none; padding: 12px 20px; cursor: pointer;
    box-shadow: 0 4px 0 0 #00000059; font-size: 20px;
  }
  .btn.cancel { border-radius: var(--radius); background: var(--surface-2); color: var(--text); }
  .btn.action { border-radius: var(--radius); background: var(--accent-fruit-dove); color: var(--on-accent-fruit-dove); }
</style>
