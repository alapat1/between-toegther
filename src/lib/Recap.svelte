<script>
  // End of a game: picks that game's own result screen and gives it share,
  // rematch (the same invite again) and back to lobby.
  import WYRResult from '../games/wyr/WYRResult.svelte';
  import TODResult from '../games/tod/TODResult.svelte';
  import BoardResult from '../games/board/BoardResult.svelte';
  import { isBoard } from '../games/board/rules.js';
  import FSResult from '../games/fingersmash/FSResult.svelte';
  import { summarizeGame } from '../engine/summary.js';
  import { shareCard } from '../engine/shareCard.js';
  import { toast } from '../engine/toast.js';
  export let game;        // the FINAL game_sessions row (ended)
  export let userId;
  export let partnerId;
  export let partnerName = 'them';
  export let myName = 'you';
  export let myAvatar = null;
  export let partnerAvatar = null;
  export let onRematch;   // (gameType, rounds, config) => void
  export let onDone;      // () => void

  $: s = game.state || {};
  $: type = game.game_type;

  function rematchConfig() {
    if (type === 'wyr') return { rounds: (s.prompts || []).length || s.totalRounds || 10, config: {} };
    if (type === 'tod') return { rounds: s.totalRounds || 6, config: { theme: s.theme, mode: s.mode || 'dealer', place: s.place || 'together', firstTurnUserId: userId, chooserUserId: partnerId } };
    // whoever started last time goes second
    if (isBoard(type)) return { rounds: s.totalRounds || 3, config: { mode: s.mode, firstTurnUserId: s.players?.[1], otherUserId: s.players?.[0] } };
    return { rounds: s.totalRounds || 5, config: {} };
  }

  let sharing = false;
  async function share() {
    if (sharing) return;
    sharing = true;
    try {
      const sum = summarizeGame(game, userId, partnerId, partnerName);
      const res = await shareCard({
        title: sum.title, headline: sum.headline, sub: sum.sub,
        me: { name: myName, avatar: myAvatar, id: userId, stat: sum.mine },
        them: { name: partnerName, avatar: partnerAvatar, id: partnerId, stat: sum.theirs }
      });
      if (res.how === 'downloaded') toast('result saved as an image', 'success');
    } catch (e) { toast("couldn't make the image — try again", 'error'); }
    sharing = false;
  }

  function rematch() {
    const { rounds, config } = rematchConfig();
    onRematch(type, rounds, config);
  }
</script>

{#if type === 'wyr'}
<WYRResult {game} {userId} {partnerId} {myAvatar} {partnerAvatar} {sharing} onShare={share} onRematch={rematch} {onDone} />
{:else if type === 'tod'}
<TODResult {game} {userId} {partnerId} {partnerName} {myAvatar} {partnerAvatar} {sharing} onShare={share} onRematch={rematch} {onDone} />
{:else if isBoard(type)}
<BoardResult {game} {userId} {partnerId} {partnerName} {myAvatar} {partnerAvatar} {sharing} onShare={share} onRematch={rematch} {onDone} />
{:else if type === 'fs'}
<FSResult {game} {userId} {partnerId} {partnerName} {myAvatar} {partnerAvatar} {sharing} onShare={share} onRematch={rematch} {onDone} />
{/if}
