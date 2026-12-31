// Turn-taking and the match around tic-tac-toe, connect 5 and dots and boxes.
import { guardedGameWrite } from '../../engine/session.js';
import { RULES } from './rules.js';

/** players[0] always plays the first mark/colour; `first` says who starts a round. */
export function initialState(type, rounds, starterId, otherId, mode = 'classic') {
  return { kind: type, mode, totalRounds: rounds, round: 0, players: [starterId, otherId], first: 0, moves: [], results: [], phase: 'playing' };
}

/** The board now, or as it would be with some more moves played. */
export const look = (s, extra = []) => RULES[s.kind].replay([...s.moves, ...extra], s.first, s.mode);
export const canPlay = (s, uid, move, view = look(s)) => s.phase === 'playing' && s.players[view.turn] === uid && RULES[s.kind].legal(view, move);

/** Play a move on the board as I saw it (`seen` moves so far): a late retry or
 *  a double tap must never land on a board that has moved on. */
export async function play(game, uid, move) {
  const { round, moves: { length: seen } } = game.state;
  return guardedGameWrite(game.id, ({ state: s }) => {
    if (s.round !== round || s.moves.length !== seen || !canPlay(s, uid, move)) return null;
    const v = look(s, [move]);
    const moves = [...s.moves, move];
    if (!v.over) return { state: { ...s, moves } };
    return { state: { ...s, moves, phase: 'round_over', results: [...s.results, v.winner] } };
  });
}

/** Rounds won by each seat, and whether the match can still change hands. */
export function tally(s) {
  const won = [0, 1].map((p) => (s.results || []).filter((r) => r === p).length);
  const left = s.totalRounds - (s.results || []).length;
  return { won, left, settled: left <= 0 || Math.abs(won[0] - won[1]) > left };
}

/** After a round either player can move both phones on. */
export async function next(game) {
  const { round } = game.state;
  return guardedGameWrite(game.id, ({ state: s, ended_at }) => {
    if (ended_at || s.phase !== 'round_over' || s.round !== round) return null;
    if (tally(s).settled) return { phase: 'ended', ended_at: new Date().toISOString(), state: { ...s, phase: 'ended' } };
    return { state: { ...s, phase: 'playing', round: s.round + 1, first: 1 - s.first, moves: [] } };
  });
}

/** Final score from my side. */
export function score(s, uid) {
  const { won } = tally(s); const me = Math.max(0, (s.players || []).indexOf(uid));
  return { mine: won[me], theirs: won[1 - me], lead: won[me] - won[1 - me], me };
}
