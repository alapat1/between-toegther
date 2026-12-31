<script>
  // Help and privacy — plain-language, reachable from Settings and the start screen.
  export let section = 'help'; // 'help' | 'privacy'
  export let onClose;

  const TABS = [['help', 'Help'], ['privacy', 'Privacy']];

  const FAQ = [
    ['What is a space?', 'A private place for exactly two people. One of you opens it and shares the code or link; the other joins. Games are only ever played between the two of you.'],
    ['How do we start a game?', 'Either of you picks a game and sends an invite. The other taps “play”. Nobody is pulled into a game without saying yes.'],
    ['What if one of us loses signal?', 'Your game is saved. When the connection comes back, it picks up where you left off. If the other person drops off, you’ll see a note while you wait.'],
    ['I got a new phone — how do I get back in?', 'Your seat in a space is tied to the device you joined from. On your old phone, open the menu and choose “leave this space”, then join again from the new phone with the same code. If you no longer have the old phone, the space may show as full.'],
    ['Can I change my name or look?', 'Yes — open the menu, then settings. The other person sees the update right away.'],
    ['Do truth or dare cards repeat?', 'Not until you have seen every card that fits your game. We remember the cards from your past games in this app.'],
    ['Are my answers saved?', 'Typed answers and cards you write yourself are deleted as soon as the round ends.'],
    ['How do I make text bigger or turn off sound?', 'Settings has text size, sound, haptics and reduced motion.']
  ];
</script>

<svelte:window on:keydown={(e) => e.key === 'Escape' && onClose()} />

<div class="info" role="dialog" aria-modal="true" aria-label="help and information">
  <div class="head">
    <p class="title">Help &amp; info</p>
    <button class="close" on:click={onClose}>Done</button>
  </div>
  <div class="tabs" role="tablist">
    {#each TABS as [id, label]}
      <button role="tab" aria-selected={section === id} class:on={section === id} on:click={() => (section = id)}>{label}</button>
    {/each}
  </div>

  {#if section === 'help'}
    {#each FAQ as [q, a]}
      <div class="item"><h3>{q}</h3><p>{a}</p></div>
    {/each}
    <div class="item"><h3>Credits</h3><p>Avatars are made with DiceBear (MIT) using the Open Peeps style by Pablo Stanley (public domain, CC0). QR codes by qrcode-generator (MIT). Icons by Lucide (ISC). Flowers, tomatoes and feathers from Microsoft Fluent Emoji (MIT).</p></div>
  {:else}
    <div class="item"><h3>What we keep</h3><p>Your first name or nickname, your avatar, the spaces you belong to, and the game state while you play (for example, which option you picked in would you rather). There are no accounts, passwords or email addresses.</p></div>
    <div class="item"><h3>Who can see it</h3><p>Only the two people in a space can see what happens in it. We don’t sell data, show ads, or run advertising trackers.</p></div>
    <div class="item"><h3>Technical reports</h3><p>When something fails, the app can send a short technical error report (what failed and the kind of device) so we can fix it. It doesn’t include your answers.</p></div>
    <div class="item"><h3>Third parties</h3><p>Posters in the screening room come from TMDB. data is stored with our hosting provider, Supabase.</p></div>
    <div class="item"><h3>Your choices</h3><p>You can change your name and look in settings, and leave a space any time. This summary describes how the app works today.</p></div>
  {/if}
</div>

<style>
  .info { position: fixed; inset: 0; z-index: 39; background: var(--bg); overflow-y: auto; padding: 20px max(24px, calc((100vw - 480px) / 2 + 24px)) 48px; display: flex; flex-direction: column; gap: 14px; }
  .head { display: flex; justify-content: space-between; align-items: center; }
  .title { font-family: var(--font-display); font-weight: 400; font-size: 32px; margin: 0; }
  .close { background: none; border: none; color: var(--accent-blue-atoll); font-family: var(--font-mono); font-size: 16px; cursor: pointer; padding: 8px 0; }
  .tabs { display: flex; gap: 6px; }
  .tabs button { border-radius: var(--radius); flex: 1; background: var(--surface); color: var(--text-soft); border: none; padding: 10px 0; font-family: var(--font-mono); font-size: 16px; cursor: pointer; }
  .tabs button.on { border-radius: var(--radius); background: var(--surface-2); color: var(--text); box-shadow: inset 0 -3px 0 var(--accent-blue-atoll); }
  .item { border-radius: var(--radius); background: var(--surface); padding: 14px 16px; }
  h3 { font-family: var(--font-display); font-size: 20px; margin: 0 0 6px; }
  p { color: var(--text-soft); font-size: 16px; line-height: 1.55; margin: 0; }
</style>
