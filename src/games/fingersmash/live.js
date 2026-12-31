// Shows each player the other's taps as they happen. This is only for the eyes:
// the score that counts is the database's (engine.flushTaps).
import { sb } from '../../engine/supabase.js';

export const SEND_MS = 170;

/** onTaps({ round, total, points: [[x, y]] }) with x, y as 0-1 of their screen. */
export function joinTaps(gameId, userId, onTaps) {
  let ready = false;
  const channel = sb.channel(`fs:${gameId}`, { config: { broadcast: { self: false } } })
    .on('broadcast', { event: 'taps' }, ({ payload }) => {
      if (!payload || payload.from === userId) return;
      const points = (Array.isArray(payload.p) ? payload.p : []).slice(0, 12).filter((q) => Array.isArray(q) && q.every(Number.isFinite));
      onTaps({ round: payload.r, total: Number(payload.n) || 0, points });
    })
    .subscribe((status) => { ready = status === 'SUBSCRIBED'; });
  return {
    send(round, total, points) {
      if (ready) channel.send({ type: 'broadcast', event: 'taps', payload: { from: userId, r: round, n: total, p: points.slice(-12) } });
    },
    leave() { sb.removeChannel(channel); }
  };
}
