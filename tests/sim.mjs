// Two-player simulation of every game engine against an in-memory fake of the
// Supabase tables the engines use. Run: `npm test`.
//
// What it emulates from the real schema (verified against the live project):
//   - game_sessions.version bumped by a BEFORE UPDATE trigger
//   - unique_active_game_per_room (partial unique index, ended_at IS NULL)
//   - wyr_moves primary key (game_id, user_id, round), integer choice 0/1
//   - random network latency so both "phones" genuinely interleave
//
// Everything is driven through the real engine modules; only sb.from() is faked.
import assert from 'node:assert/strict';
import { sb } from '../src/engine/supabase.js';

// ---------- fake backend ----------
const db = { game_sessions: [], wyr_moves: [], prompts: [] };
let idSeq = 0;
const latency = () => new Promise((r) => setTimeout(r, Math.random() * 12));
const clone = (x) => JSON.parse(JSON.stringify(x));

function builder(table) {
  const q = { table, op: 'select', filters: [], payload: null, wantRows: false, single: false, maybe: false };
  const b = {
    select() { q.wantRows = true; return b; },
    insert(p) { q.op = 'insert'; q.payload = p; return b; },
    update(p) { q.op = 'update'; q.payload = p; return b; },
    eq(c, v) { q.filters.push((r) => r[c] === v); return b; },
    is(c, v) { q.filters.push((r) => (v === null ? r[c] == null : r[c] === v)); return b; },
    not(c, _op, list) {
      const ids = list.replace(/[()]/g, '').split(',').map(Number);
      q.filters.push((r) => !ids.includes(r[c]));
      return b;
    },
    in(c, list) { q.filters.push((r) => list.includes(r[c])); return b; },
    range(from, to) { q.range = [from, to]; return b; },
    order() { return b; },
    limit() { return b; },
    single() { q.single = true; return b; },
    maybeSingle() { q.maybe = true; return b; },
    then(res, rej) { return run(q).then(res, rej); }
  };
  return b;
}

async function run(q) {
  await latency();
  const rows = db[q.table];
  const match = () => rows.filter((r) => q.filters.every((f) => f(r)));
  let data;
  let error = null;

  if (q.op === 'insert') {
    const row = { id: `id${++idSeq}`, version: 0, ended_at: null, created_at: new Date().toISOString(), ...clone(q.payload) };
    const dupActive = q.table === 'game_sessions' && rows.some((r) => r.room_id === row.room_id && !r.ended_at);
    const dupMove = q.table === 'wyr_moves' && rows.some((r) => r.game_id === row.game_id && r.user_id === row.user_id && r.round === row.round);
    if (dupActive || dupMove) error = { code: '23505', message: 'duplicate key' };
    else { rows.push(row); data = [clone(row)]; }
  } else if (q.op === 'update') {
    const hit = match();
    // The whole match+apply is synchronous => atomic, like a row lock.
    for (const r of hit) {
      Object.assign(r, clone(q.payload));
      if (q.table === 'game_sessions') r.version += 1; // bump_game_version trigger
    }
    data = hit.map(clone);
  } else {
    data = match().map(clone);
    if (q.range) data = data.slice(q.range[0], q.range[1] + 1);
  }

  if (error) return { data: null, error };
  if (q.single) return data.length === 1 ? { data: data[0], error: null } : { data: null, error: { code: 'PGRST116', message: 'no row' } };
  if (q.maybe) return { data: data[0] ?? null, error: null };
  return { data, error: null };
}

sb.from = (t) => builder(t);
// Stub the realtime/auth bits so nothing tries to open a socket.
// fs_add_taps: atomic increment, like the real SQL function (still bumps the version trigger).
sb.rpc = async (name, args) => {
  await latency();
  if (name !== 'fs_add_taps') return { data: null, error: { message: 'unknown rpc ' + name } };
  const g = db.game_sessions.find((r) => r.id === args.p_game);
  if (g && !g.ended_at && g.state.phase === 'playing') {
    g.state.taps = g.state.taps || {};
    g.state.taps[args.p_user] = (g.state.taps[args.p_user] || 0) + Math.min(Math.max(args.p_n, 0), 200);
    g.version += 1;
  }
  return { data: null, error: null };
};
sb.channel = () => ({ on() { return this; }, subscribe() { return this; } });
sb.removeChannel = () => {};

for (let i = 1; i <= 40; i++) {
  db.prompts.push({ id: i, game: 'tod', theme: 'casual', tier: 'easy', type: i % 2 ? 'truth' : 'dare', option_a: `prompt ${i}` });
}

for (const [t, tier] of ['easy', 'fun', 'wild', 'spicy'].entries()) for (let i = 1; i <= 24; i++) {
  for (const theme of ['playful', 'romantic']) db.prompts.push({ id: 1000 + t * 100 + i + (theme === 'romantic' ? 5000 : 0), game: 'tod', theme, tier, type: i % 2 ? 'truth' : 'dare', option_a: `${theme} ${tier} card number ${i}` });
}

// ---------- engines under test ----------
const { startGame, reconcileActiveGame } = await import('../src/engine/session.js');
const fs = await import('../src/games/fingersmash/engine.js');
const board = await import('../src/games/board/engine.js');
const wyr = await import('../src/games/wyr/engine.js');
const tod = await import('../src/games/tod/engine.js');

const A = 'user-A';
const B = 'user-B';
const game = (id) => db.game_sessions.find((g) => g.id === id);
// Each "phone" works from its own possibly-stale snapshot of the row, exactly
// like the Svelte components do.
const snap = (id) => clone(game(id));

let passed = 0;
async function test(name, fn) {
  const rooms = db.game_sessions.length;
  try { await fn(`room-${rooms}-${Math.random()}`); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { console.error(`  ✗ ${name}\n    ${e.message}`); process.exitCode = 1; }
}

console.log('engine simulation (2 players, random latency)');

await test('startGame: both phones start at once -> exactly one active game', async (room) => {
  const [r1, r2] = await Promise.all([
    startGame(room, 'fs', 2, fs.initialState(2)),
    startGame(room, 'fs', 2, fs.initialState(2))
  ]);
  assert.ok(r1.ok && r2.ok);
  assert.equal(db.game_sessions.filter((g) => g.room_id === room && !g.ended_at).length, 1);
  assert.equal(r1.game.id, r2.game.id, 'loser must reconcile onto the winner');
});

await test('Finger Smash: full 2-round match, taps scored once, game ends', async (room) => {
  const { game: g0 } = await startGame(room, 'fs', 2, fs.initialState(2));
  const id = g0.id;
  for (let round = 0; round < 2; round++) {
    await Promise.all([fs.tapReady(snap(id), A, B), fs.tapReady(snap(id), B, A)]);
    assert.equal(game(id).state.phase, 'countdown', 'both ready -> countdown');
    assert.ok(game(id).state.roundStartedAt, 'shared clock anchor written');
    await Promise.all([fs.beginPlaying(snap(id)), fs.beginPlaying(snap(id))]);
    assert.equal(game(id).state.phase, 'playing');
    await Promise.all([fs.flushTaps(snap(id), A, 10), fs.flushTaps(snap(id), B, 7), fs.flushTaps(snap(id), A, 5)]);
    // both clients race to close the round
    await Promise.all([fs.endRound(snap(id)), fs.endRound(snap(id))]);
    // a straggler flush after close must not leak into next round
    await fs.flushTaps(snap(id), A, 99);
  }
  const s = game(id).state;
  assert.equal(s.phase, 'ended');
  assert.deepEqual([s.scores[A], s.scores[B]], [30, 14], 'no double-scoring, no leaked straggler taps');
  assert.ok(game(id).ended_at, 'ended_at set so the room is freed');
  assert.deepEqual(s.rounds, [{ [A]: 15, [B]: 7 }, { [A]: 15, [B]: 7 }], 'every round is remembered');
  assert.deepEqual([fs.standing(s, A, B).won, fs.standing(s, B, A).lead], [2, -2]);
});

await test('Would You Rather: both pick (A=0 must work), both confirm -> advances once, ends', async (room) => {
  const prompts = [['a1', 'b1'], ['a2', 'b2']];
  const { game: g0 } = await startGame(room, 'wyr', 2, { prompts, pips: [], totalRounds: 2 });
  const id = g0.id;
  for (let round = 0; round < 2; round++) {
    const [m1, m2] = await Promise.all([wyr.makeChoice(snap(id), A, 'a'), wyr.makeChoice(snap(id), B, 'b')]);
    assert.ok(m1.ok && m2.ok);
    const dup = await wyr.makeChoice(snap(id), A, 'b'); // double tap / re-vote
    assert.ok(dup.ok, 'duplicate vote is tolerated');
    const moves = clone(db.wyr_moves.filter((m) => m.game_id === id));
    assert.equal(moves.find((m) => m.user_id === A && m.round === round).choice, 0, 'first vote kept');
    const reveal = wyr.bothChosen(moves, round, A, B);
    assert.deepEqual(reveal, { mine: 'a', theirs: 'b' });
    await Promise.all([
      wyr.markReadyForNext(snap(id), A, B, 'clash'),
      wyr.markReadyForNext(snap(id), B, A, 'clash'),
      wyr.markReadyForNext(snap(id), A, B, 'clash') // double tap
    ]);
  }
  assert.ok(game(id).ended_at, 'game ended');
  assert.deepEqual(game(id).state.pips, ['clash', 'clash'], 'exactly one pip per round');
});

const tst = (id) => game(id).state;
// one full round, every tap doubled, as real thumbs do
async function todRound(id, choice, how = 'did') {
  const { currentTurn: me, chooser: them } = tst(id);
  const twice = (fn) => Promise.all([fn(), fn()]);
  await twice(() => tod.pickChoice(snap(id), choice, tod.pickerOf(tst(id))));
  assert.equal(tst(id).phase, 'dealing');
  await twice(() => tod.send(snap(id), them));
  if (how === 'refuse') return twice(() => tod.skip(snap(id), me));
  await twice(() => tod.done(snap(id), me));
  assert.equal(tst(id).phase, 'judging');
  await twice(() => tod.judge(snap(id), how === 'did', them));
}
const startTod = async (room, rounds, mode = 'self', theme = 'casual') => (await startGame(room, 'tod', rounds, tod.initialState(theme, rounds, A, B, mode, 'call'))).game.id;

for (const mode of ['self', 'dealer']) {
  await test(`Truth or Dare (${mode} mode): right player acts at each step, turns rotate, ends`, async (room) => {
    const id = await startTod(room, 4, mode);
    const wrong = tod.pickerOf(tst(id)) === A ? B : A;
    await tod.pickChoice(snap(id), 'truth', wrong);
    assert.equal(tst(id).phase, 'chooser_picks', 'wrong player cannot pick');
    await tod.pickChoice(snap(id), 'truth', tod.pickerOf(tst(id)));
    await tod.swap(snap(id), A); await tod.send(snap(id), A, 'my own easy question');
    assert.equal(tst(id).phase, 'dealing', 'the performer cannot swap or write their own card');
    assert.equal(tst(id).at, 0);
    await tod.send(snap(id), B, '  what did you   really think? ');
    assert.equal(tst(id).prompt, 'what did you really think?');
    await tod.done(snap(id), B); assert.equal(tst(id).phase, 'prompt_active', 'only the performer can finish');
    await tod.done(snap(id), A, 'honestly, great');
    assert.equal(tst(id).answer, 'honestly, great');
    await tod.judge(snap(id), true, A); assert.equal(tst(id).phase, 'judging', 'you cannot judge yourself');
    await tod.judge(snap(id), true, B);
    assert.ok(!('answer' in tst(id)) && !('prompt' in tst(id)), 'answers and hand-written cards are wiped');
    for (const c of ['dare', 'truth', 'dare']) await todRound(id, c);
    assert.deepEqual(tst(id).log.map((e) => [e.u, e.c, e.r]), [[A, 'truth', 'did'], [B, 'dare', 'did'], [A, 'truth', 'did'], [B, 'dare', 'did']]);
    assert.equal(tst(id).phase, 'end'); assert.ok(game(id).ended_at);
    assert.deepEqual(tod.tally(tst(id), B), { truths: 0, dares: 2, dodged: 0 });
  });
}

await test('Truth or Dare: one free pass, then a forfeit, then chicken', async (room) => {
  const id = await startTod(room, 6);
  await todRound(id, 'dare', 'refuse');
  assert.equal(tst(id).log[0].r, 'pass'); assert.equal(tod.tally(tst(id), A).dodged, 0);
  await todRound(id, 'dare');
  await todRound(id, 'dare', 'refuse');
  assert.equal(tst(id).phase, 'dealing'); assert.equal(tst(id).forfeit, true);
  await tod.send(snap(id), B, 'sing the chorus'); await tod.skip(snap(id), A);
  assert.equal(tst(id).log[2].r, 'skip'); assert.equal(tod.tally(tst(id), A).dodged, 1);
  assert.equal(tod.hasPass(tst(id), B), true, 'each player has their own pass');
});

await test('Truth or Dare: "too far" is free, cools the game, and stops hand-written cards', async (room) => {
  const id = await startTod(room, 2, 'self', 'playful');
  await tod.pickChoice(snap(id), 'dare', A); await tod.send(snap(id), B, 'something nasty');
  await Promise.all([tod.tooFar(snap(id), A), tod.tooFar(snap(id), A)]);
  assert.equal(tst(id).phase, 'dealing'); assert.equal(tst(id).cool, 1);
  await tod.send(snap(id), B, 'something nasty again'); assert.equal(tst(id).phase, 'dealing');
  await tod.send(snap(id), B); assert.equal(tst(id).own, false);
  assert.equal(tod.hasPass(tst(id), A), true); assert.deepEqual(tst(id).skips, {});
});

await test('Truth or Dare: after two truths the next has to be a dare', async (room) => {
  const id = await startTod(room, 6);
  for (const c of ['truth', 'truth', 'truth', 'truth']) await todRound(id, c);
  assert.equal(tod.mustDare(tst(id)), true);
  await tod.pickChoice(snap(id), 'truth', A); assert.equal(tst(id).phase, 'chooser_picks');
  await todRound(id, 'dare'); assert.equal(tst(id).log[4].c, 'dare');
});

await test('Truth or Dare: swaps are limited and a double tap swaps once', async (room) => {
  const id = await startTod(room, 2);
  await tod.pickChoice(snap(id), 'dare', A);
  const stale = snap(id); await Promise.all([tod.swap(stale, B), tod.swap(stale, B)]);
  assert.equal(tst(id).at, 1);
  for (let i = 0; i < 4; i++) await tod.swap(snap(id), B);
  assert.equal(tst(id).swaps, tod.MAX_SWAPS); assert.equal(tst(id).usedPrompts.length, 3);
});

await test('Truth or Dare: no card comes back, across games and spaces, until the set runs out', async (room) => {
  const seen = [];
  const before = db.game_sessions.length;
  for (let g = 0; g < 3; g++) {
    const id = await startTod(`${room}-${g}`, 6, 'self', 'romantic');
    for (const c of ['dare', 'dare', 'dare', 'dare', 'dare', 'dare']) {
      const r = tst(id).round; await tod.pickChoice(snap(id), c, tst(id).currentTurn);
      await tod.swap(snap(id), tst(id).chooser); await tod.send(snap(id), tst(id).chooser);
      await tod.done(snap(id), tst(id).currentTurn); await tod.judge(snap(id), true, tst(id).chooser);
      if (r === 5) seen.push(...tst(id).usedPrompts);
    }
  }
  assert.equal(seen.length, 36); assert.equal(new Set(seen).size, 36, 'a card repeated');
  db.game_sessions.length = before;
});



await test('stress: 30 simultaneous tap flushes are ALL counted, none dropped', async (room) => {
  const { game: g0 } = await startGame(room, 'fs', 1, fs.initialState(1));
  const id = g0.id;
  await Promise.all([fs.tapReady(snap(id), A, B), fs.tapReady(snap(id), B, A)]);
  await fs.beginPlaying(snap(id));
  const results = await Promise.all(Array.from({ length: 30 }, (_, i) => fs.flushTaps(snap(id), i % 2 ? A : B, 1)));
  assert.equal(results.filter((r) => !r.ok).length, 0, 'no flush fails');
  assert.equal((game(id).state.taps[A] || 0) + (game(id).state.taps[B] || 0), 30, 'every tap counted');
});

await test('board games: turns are enforced, and double taps or races play one move', async (room) => {
  for (const [kind, one, two, three] of [['ttt', 4, 0, 8], ['c5', 3, 3, 3], ['dots', 0, 9, 20]]) {
    const { game: g0 } = await startGame(room + kind, kind, 3, board.initialState(kind, 3, A, B)); const id = g0.id;
    await board.play(snap(id), B, one); assert.equal(game(id).state.moves.length, 0, 'not your turn');
    const old = snap(id);
    await Promise.all([board.play(old, A, one), board.play(old, A, two), board.play(old, A, one)]);
    assert.equal(game(id).state.moves.length, 1, kind + ': one tap, one move');
    await board.play(old, B, three); assert.equal(game(id).state.moves.length, 1, 'a move aimed at an old board is dropped');
    await board.play(snap(id), B, three); assert.equal(game(id).state.moves.length, 2);
    await board.play(snap(id), A, 999); assert.equal(game(id).state.moves.length, 2, 'illegal');
  }
});

await test('board games: a full match on every board, both phones pressing next, ends once', async (room) => {
  for (const [kind, mode] of [['ttt', 'classic'], ['ttt', 'fade'], ['c5', 'classic'], ['dots', 'classic']]) {
    const { game: g0 } = await startGame(room + kind + mode, kind, 3, board.initialState(kind, 3, A, B, mode)); const id = g0.id;
    const starts = [];
    for (let guard = 0; guard < 900 && !game(id).ended_at; guard++) {
      const s = game(id).state;
      if (s.phase === 'round_over') { const r = s.round; await Promise.all([board.next(snap(id)), board.next(snap(id))]); if (!game(id).ended_at) assert.equal(game(id).state.round, r + 1, 'one step only'); continue; }
      const v = board.look(s); if (!s.moves.length) starts.push(s.first);
      const all = Array.from({ length: 60 }, (_, i) => i).filter((m) => board.canPlay(s, s.players[v.turn], m, v));
      await board.play(snap(id), s.players[v.turn], all[Math.floor(Math.random() * all.length)]);
    }
    const s = game(id).state; const t = board.tally(s);
    assert.ok(game(id).ended_at, kind + ' finished'); assert.equal(s.phase, 'ended'); assert.ok(t.settled); assert.equal(starts.length, s.results.length);
    assert.ok(starts.every((f, i) => f === i % 2), 'they take turns to start');
    assert.equal(board.score(s, A).lead + board.score(s, B).lead, 0);
  }
}, 60000);

await test('a left-over spin game no longer blocks a space', async (room) => {
  const { game: old } = await startGame(room, 'spin', 6, {});
  assert.equal(await reconcileActiveGame(room), null);
  assert.ok(game(old.id).ended_at, 'closed');
  const next = await startGame(room, 'wyr', 5, {});
  assert.equal((await reconcileActiveGame(room)).id, next.game.id);
});

await test('Finger Smash: rounds won decide the match, total taps only split a tie', async () => {
  const st = (rounds) => ({ rounds, scores: rounds.reduce((t, r) => ({ [A]: (t[A] || 0) + r[A], [B]: (t[B] || 0) + r[B] }), {}) });
  assert.ok(fs.standing(st([{ [A]: 10, [B]: 9 }, { [A]: 10, [B]: 9 }, { [A]: 0, [B]: 99 }]), A, B).lead > 0);
  assert.ok(fs.standing(st([{ [A]: 10, [B]: 9 }, { [A]: 5, [B]: 9 }]), A, B).lead < 0);
  assert.equal(fs.standing(st([{ [A]: 7, [B]: 7 }]), A, B).lead, 0);
});

await test('Finger Smash: a phone with a wrong clock still starts with the other one', async () => {
  const at = (ms) => new Date(Date.now() + ms).toISOString();
  for (const off of [60000, -60000]) { const state = { roundStartedAt: at(off) }; fs.noticeStart(state.roundStartedAt); const left = fs.msUntilPlay(state); assert.ok(left > 2500 && left <= 3000, `off by ${off}: ${left}`); }
  const fine = { roundStartedAt: at(-400) }; fs.noticeStart(fine.roundStartedAt); assert.ok(Math.abs(fs.msUntilPlay(fine) - 2600) < 60, 'a normal delay keeps the shared clock');
});

await test('Finger Smash: the round ENDS even while both phones are still streaming taps', async (room) => {
  const { game: g0 } = await startGame(room, 'fs', 1, fs.initialState(1));
  const id = g0.id;
  await Promise.all([fs.tapReady(snap(id), A, B), fs.tapReady(snap(id), B, A)]);
  await fs.beginPlaying(snap(id));
  const stream = Array.from({ length: 40 }, (_, i) => (async () => { await new Promise((r) => setTimeout(r, i * 6)); return fs.flushTaps(snap(id), i % 2 ? A : B, 1); })());
  const [end1, end2] = await Promise.all([fs.endRound(snap(id)), fs.endRound(snap(id)), ...stream].slice(0, 2).concat([]));
  await Promise.all(stream);
  assert.ok(end1.ok || end2.ok, 'one of the two enders wins');
  assert.equal(game(id).state.phase, 'ended', 'round closed despite the tap stream');
  assert.ok(game(id).ended_at);
});

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
process.exit(process.exitCode || 0);