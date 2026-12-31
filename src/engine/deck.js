// The truth-or-dare deck: which card comes next.
//
// No repeats: every game saves the ids of the cards it showed, and past games
// are kept, so they ARE the memory. A card is skipped if the player has seen it
// in any earlier game, in any of their spaces, or if it has the same wording as
// one they saw. Only when a whole set is used up do cards return, oldest first.
import { sb } from './supabase.js';

// How a game heats up, per theme they agreed to. Casual and playful stop before
// the flirty sets, so nobody is walked past what they said yes to.
export const TIERS = {
  casual: ['easy', 'fun'],
  playful: ['easy', 'fun', 'wild'],
  romantic: ['easy', 'fun', 'wild', 'spicy'],
  unfiltered: ['easy', 'fun', 'wild', 'spicy']
};
const tiersOf = (theme) => TIERS[theme] || TIERS.casual;

/** Current step on the heat ladder: grows with the rounds, drops after a "too far". */
export function levelOf(state, round = state.round) {
  const n = tiersOf(state.theme).length;
  const step = Math.min(n - 1, Math.floor((round / Math.max(1, state.totalRounds)) * n));
  return Math.max(0, step - (state.cool || 0));
}

// ---- which cards work where ----
const BODY = '(hands?|lap|ear|neck|wrist|forehead|shoulders?|arms?|waist|hair|face|cheek|(?:bottom )?lips?|body|head|palm)';
const CAMERA = /\b(on|to|into|through|in) (the )?camera\b(?! roll)|\bthe camera (in )?close\b|\bon screen\b|\bmy screen\b|\bthese calls\b/i;
const APART = /\bif I (were|was) (right )?(there|lying)\b|\bas if I were\b|\bimagining it is mine\b|\bimagine your head on my\b/i;
const TOUCH = new RegExp([
  `^(?:[a-z ]*, )?(kiss|trace|cup|hold|brush|run|take|wrap|press|put|place|rest|touch|sit|pull|lean in|write)\\b.*\\b(my|both my|the back of my|against) ${BODY}\\b`,
  '\\b(pull me|sit (in|on|behind|next)|hug|(take|grab) my phone|your arms around me|spot on (me|my)|hold me|lean in (close|slowly)|photo of me right now|kiss my|kiss it|on my (hand|arm))\\b',
  '\\bmy (chest|stomach|jawline|hair for)\\b|\\bgrab me\\b|\\binterlock\\b|\\breach over\\b|\\blook only at me\\b|\\blook me (dead )?in the eyes\\b',
  '\\bone inch from my\\b|\\bboth close your eyes\\b'
].join('|'), 'i');
const LIVE = /^(do|recreate|hum|call|play) |\b(impression|act out|act like|acting|dance|sing|eye contact|look (right |straight |closely )?(at|into) (me|my)|accent|speak|perform|narrate|out loud|whisper|voice (low|to a)|your (most serious )?voice|robot|pretend|for (the next )?\d+ (seconds|minutes?)|\d+ seconds?|standup|recreation|courtroom|tutorial|commercial|turn the lights|bite your lip|take off one|this round)\b/i;
const FLIRTY = /\b(kiss|kissed|kissing|flirt\w*|sexy|hot|turn(ed)? on|attract\w*|naked|nude|revealing|hidden ones|my initial|make a move|intimate|seduc\w*|hook(ed)? up|in bed|wanted me)\b/i;

/** Can this card be played by these two, right now? place: together | call | text */
export function fits(text, place, theme, type = 'dare') {
  if ((theme === 'casual' || theme === 'playful') && FLIRTY.test(text)) return false;
  if (!place) return true;
  if (type === 'truth') return true; // answering works anywhere
  const camera = CAMERA.test(text);
  if (place === 'together') return !camera && !APART.test(text);
  if (!camera && !APART.test(text) && TOUCH.test(text)) return false;
  return place === 'call' || (!camera && !LIVE.test(text));
}

const norm = (t) => (t || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

let deck = null;
/** All cards, loaded once per visit, so swapping a card is instant. */
export function loadDeck() {
  if (!deck) {
    const page = (from) => sb.from('prompts').select('id, theme, tier, type, option_a').eq('game', 'tod').order('id').range(from, from + 999);
    deck = Promise.all([page(0), page(1000)]).then((pages) => {
      const failed = pages.find((p) => p.error);
      if (failed) throw failed.error;
      return pages.flatMap((p) => p.data).map((r) => ({ id: r.id, theme: r.theme, tier: r.tier, type: r.type, text: r.option_a }));
    });
    deck.catch(() => { deck = null; });
  }
  return deck;
}

const past = new Map();
/** Card ids from earlier games, newest first. Remembered for the current game. */
export function loadSeen(gameId) {
  if (!past.has(gameId)) {
    past.clear();
    const p = (async () => {
      const { data, error } = await sb.from('game_sessions').select('id, used:state->usedPrompts')
        .in('game_type', ['tod', 'spin']).order('created_at', { ascending: false }).limit(1000);
      if (error) throw error;
      return data.filter((g) => g.id !== gameId).flatMap((g) => [...(g.used || g.state?.usedPrompts || [])].reverse());
    })();
    p.catch(() => past.delete(gameId));
    past.set(gameId, p);
  }
  return past.get(gameId);
}

/** Pure choice of n cards, best first. `seen` is newest first. */
export function choose(cards, { theme, level, type, place, seen, now = [], n = 1, gentle = false }, rnd = Math.random) {
  const text = new Map(cards.map((c) => [c.id, norm(c.text)]));
  const age = new Map(); // wording -> how long ago (bigger = longer)
  [...[...now].reverse(), ...seen].forEach((id, i) => { const t = text.get(id); if (t && !age.has(t)) age.set(t, i); });
  const thisGame = new Set(now.map((id) => text.get(id)));
  const tiers = tiersOf(theme);
  const below = tiers.slice(0, level + 1).reverse();
  const order = gentle ? below : [...below, ...tiers.slice(level + 1)];
  let pool = cards.filter((c) => c.theme === theme && c.type === type && tiers.includes(c.tier) && fits(c.text, place, theme, type));
  const out = [];
  const taken = new Set();
  const take = (c) => { const t = text.get(c.id); if (out.length < n && !taken.has(t)) { taken.add(t); out.push(c); } };
  for (const tier of order) {
    const fresh = pool.filter((c) => c.tier === tier && !age.has(text.get(c.id)));
    for (let i = fresh.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [fresh[i], fresh[j]] = [fresh[j], fresh[i]]; }
    fresh.forEach(take);
  }
  if (out.length < n) {
    // everything has been played: the ones from longest ago, never this game's
    pool = pool.filter((c) => order.includes(c.tier)).sort((a, b) => age.get(text.get(b.id)) - age.get(text.get(a.id)));
    pool.filter((c) => !thisGame.has(text.get(c.id))).forEach(take);
    pool.forEach(take);
  }
  return out.map((c) => ({ id: c.id, text: c.text }));
}

export async function drawHand(game, type, n, { gentle = false, cool = game.state.cool || 0 } = {}) {
  const s = { ...game.state, cool };
  const [cards, seen] = await Promise.all([loadDeck(), loadSeen(game.id).catch(() => loadSeen(game.id)).catch(() => [])]);
  const hand = choose(cards, { theme: s.theme, level: levelOf(s), type, place: s.place, seen, now: s.usedPrompts || [], n, gentle });
  if (!hand.length) throw new Error('empty deck');
  return hand;
}
