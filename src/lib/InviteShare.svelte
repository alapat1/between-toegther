<script>
  // Everything needed to get one other person into this space: the code,
  // a tappable link, the phone's native share sheet, and a QR code for
  // when you're sitting next to each other.
  import qrcode from 'qrcode-generator';
  import { toast } from '../engine/toast.js';
  import { inviteLink } from '../engine/link.js';
  export let code;
  export let me = null; // { name, avatar }: shown to whoever opens the link

  $: link = inviteLink(location.origin + location.pathname, code, me);
  $: svg = (() => {
    const qr = qrcode(0, 'M');
    qr.addData(link);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  })();
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;
  let showQr = false;

  async function share() {
    try {
      await navigator.share({ title: 'between & together', text: 'come play with me:', url: link });
    } catch (e) { /* user closed the sheet */ }
  }
  function copy() {
    navigator.clipboard?.writeText(link).then(
      () => toast('Link copied', 'success'),
      () => toast(`Your code is ${code}`)
    );
  }
</script>

<div class="share">
  {#if canShare}<button class="primary" on:click={share}>Send the link</button>{/if}
  <div class="row">
    <button class:primary={!canShare} on:click={copy}>Copy link</button>
    <button on:click={() => (showQr = !showQr)} aria-expanded={showQr}>{showQr ? 'Hide QR' : 'Show QR'}</button>
  </div>
  {#if showQr}
    <div class="qr" role="img" aria-label="QR code for the invite link">{@html svg}</div>
    <p class="hint">Scan it with their phone camera.</p>
  {/if}
  <p class="hint">Or tell them the code <b aria-label={code.split('').join(' ')}>{code}</b></p>
</div>

<style>
  .share { display: flex; flex-direction: column; gap: 10px; width: 100%; color: #15110d; }
  .row { display: flex; gap: 10px; }
  button { flex: 1; background: #15110d1f; color: #15110d; border: 0; border-radius: var(--radius); min-height: 56px; padding: 0 14px; font: 400 20px var(--font-display); cursor: pointer; }
  button.primary { background: #15110d; color: #fff; }
  .share > button { flex: none; }
  .qr { align-self: center; border-radius: var(--radius); background: #fff; padding: 10px; width: 210px; height: 210px; }
  .qr :global(svg) { width: 100%; height: 100%; display: block; }
  .hint { font-size: 16px; font-weight: 500; margin: 0; text-align: center; }
  .hint b { font: 400 22px var(--font-display); letter-spacing: 0.08em; }
</style>
