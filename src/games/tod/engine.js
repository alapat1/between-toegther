// Truth or dare. One round:
//   chooser_picks  someone throws truth or dare
//   dealing        the other player sees the card first: send, swap or write one
//   prompt_active  the performer does it, refuses, or says it's too far
//   judging        the other player decides (believe it? did they do it?)
// Every step is a guarded write, so double taps and stale phones can't skip or
// repeat one. Cards come from engine/deck.js (heat ladder, no repeats).
import { drawHand } from '../../engine/deck.js';
import { guardedGameWrite } from '../../engine/session.js';

export const MAX_SWAPS = 2;
export const MAX_CARD = 140;   // a hand-written card
export const MAX_ANSWER = 280; // a typed answer
const HAND = MAX_SWAPS + 2;    // the card, its swaps, and one for a forfeit

// mode: 'self' the performer picks truth or dare; 'dealer' the other player does.
// `chooser` is always the OTHER player: they deal and judge.
// place: 'together' | 'call' | 'text' (typed answers).
export function initialState(theme, totalRounds, firstTurnUserId, chooserUserId, mode = 'self', place = 'together') {
  return {
    mode, theme, place,
    round: 0,
    totalRounds,
    currentTurn: firstTurnUserId,
    chooser: chooserUserId,
    phase: 'chooser_picks',
    skips: {},
    passUsed: {},
    cool: 0,
    usedPrompts: [],
    log: []
  };
}

export function pickerOf(state) {
  return (state.mode || 'dealer') === 'self' ? state.currentTurn : state.chooser;
}

/** Two truths in a row, and the next one has to be a dare. */
export function mustDare(state) {
  const mine = (state.log || []).filter((e) => e.u === state.currentTurn).slice(-2);
  return mine.length === 2 && mine.every((e) => e.c === 'truth');
}
export const hasPass = (state, id) => !(state.passUsed || {})[id];

const write = (game, phase, fn) => guardedGameWrite(game.id, (current) => {
  if (current.state.phase !== phase) return null;
  return fn(current.state);
});
const to = (state) => ({ phase: state.phase, state });
const clean = (text, max) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, max);

export async function pickChoice(game, choice, userId) {
  if (choice === 'truth' && mustDare(game.state)) return { ok: false, reason: 'aborted' };
  const hand = await drawHand(game, choice, HAND);
  return write(game, 'chooser_picks', (s) => {
    if ((userId && pickerOf(s) !== userId) || s.round !== game.state.round) return null;
    if (choice === 'truth' && mustDare(s)) return null;
    return to({ ...s, choice, hand, at: 0, swaps: 0, forfeit: false, gentle: false, usedPrompts: [...(s.usedPrompts || []), hand[0].id], phase: 'dealing' });
  });
}

export async function swap(game, userId) {
  const seen = game.state.at; // a double tap swaps once
  return write(game, 'dealing', (s) => {
    if (s.chooser !== userId || s.at !== seen || s.swaps >= MAX_SWAPS || !s.hand[s.at + 1]) return null;
    const at = s.at + 1;
    return to({ ...s, at, swaps: s.swaps + 1, usedPrompts: [...s.usedPrompts, s.hand[at].id] });
  });
}

/** Send the card on top, or one you wrote. The performer may only send the top card (when the dealer has gone quiet). */
export async function send(game, userId, own = '') {
  const text = clean(own, MAX_CARD);
  return write(game, 'dealing', (s) => {
    if (text && (s.chooser !== userId || s.gentle)) return null;
    const card = s.hand[s.at];
    return to({ ...s, prompt: text || card.text, promptId: text ? null : card.id, own: !!text, answer: null, phase: 'prompt_active' });
  });
}

export async function done(game, userId, answer = '') {
  return write(game, 'prompt_active', (s) => {
    if (s.currentTurn !== userId) return null;
    return to({ ...s, answer: clean(answer, MAX_ANSWER) || null, completedBy: userId, phase: 'judging' });
  });
}

/** Refuse. First time is free; after that the other player sets you a forfeit; refuse that too and you're a chicken. */
export async function skip(game, userId) {
  return write(game, 'prompt_active', (s) => {
    if (s.currentTurn !== userId) return null;
    if (s.hand && !s.forfeit && hasPass(s, userId)) return advance({ ...s, passUsed: { ...s.passUsed, [userId]: true } }, 'pass');
    if (s.hand && !s.forfeit) {
      const at = Math.min(s.at + 1, s.hand.length - 1);
      return to({ ...s, forfeit: true, at, swaps: MAX_SWAPS, gentle: false, usedPrompts: [...s.usedPrompts, s.hand[at].id], phase: 'dealing' });
    }
    return advance({ ...s, skips: { ...s.skips, [userId]: (s.skips[userId] || 0) + 1 } }, 'skip');
  });
}

/** "Too far": always free. A gentler card comes, none can be written this round, and the whole game cools a step. */
export async function tooFar(game, userId) {
  const cool = Math.min(3, (game.state.cool || 0) + 1);
  const hand = await drawHand(game, game.state.choice, HAND, { gentle: true, cool });
  return write(game, 'prompt_active', (s) => {
    if (s.currentTurn !== userId || s.round !== game.state.round) return null;
    return to({ ...s, cool, hand, at: 0, swaps: 0, forfeit: false, gentle: true, usedPrompts: [...s.usedPrompts, hand[0].id], phase: 'dealing' });
  });
}

/** The other player's verdict. A doubted truth stings, but only a failed dare counts as a dodge. */
export async function judge(game, ok, userId) {
  return write(game, 'judging', (s) => {
    if (userId && s.chooser !== userId) return null;
    if (ok) return advance(s, 'did');
    if (s.choice === 'truth') return advance(s, 'doubt');
    return advance({ ...s, skips: { ...s.skips, [s.currentTurn]: (s.skips[s.currentTurn] || 0) + 1 } }, 'nope');
  });
}

/** One player's game in numbers. Games from before `log` existed only know skips. */
export function tally(state, id) {
  const mine = (state.log || []).filter((e) => e.u === id);
  const did = (c) => mine.filter((e) => e.c === c && e.r === 'did').length;
  return { truths: did('truth'), dares: did('dare'), dodged: (state.skips || {})[id] || 0 };
}

// `log` remembers how each round ended (u: who performed, c: truth|dare,
// r: did|nope|doubt|skip|pass). What was written or answered is wiped here: it
// was between two people, for one round.
function advance(prev, r) {
  const { hand, at, swaps, answer, prompt, promptId, own, forfeit, gentle, completedBy, ...rest } = prev;
  const state = { ...rest, choice: null, log: [...(prev.log || []), { u: prev.currentTurn, c: prev.choice, r }] };
  const round = prev.round + 1;
  if (round >= prev.totalRounds) {
    // ended_at releases unique_active_game_per_room for the next game.
    return { phase: 'end', ended_at: new Date().toISOString(), state: { ...state, phase: 'end' } };
  }
  return to({ ...state, round, currentTurn: prev.chooser, chooser: prev.currentTurn, phase: 'chooser_picks' });
}
