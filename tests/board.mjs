// The rules of the board games: node tests/board.mjs
import assert from 'node:assert/strict';
import { RULES, C5, DOTS, EDGES, boxEdges, edgeAt, FADE_LIMIT } from '../src/games/board/rules.js';
let passed = 0;
function test(name, fn) { try { fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { console.error(`  ✗ ${name}\n    ${e.message}`); process.exitCode = 1; } }
const { ttt, c5, dots } = RULES;
const rnd = (n) => Math.floor(Math.random() * n);

test('tic-tac-toe: wins, draws, and nothing after the end', () => {
  let v = ttt.replay([0, 3, 1, 4, 2]); assert.deepEqual([v.over, v.winner, v.line], [true, 0, [0, 1, 2]]); assert.ok(!ttt.legal(v, 5));
  v = ttt.replay([0, 3, 1, 4, 8, 5], 1); assert.equal(v.winner, 0, 'second player wins when the other started');
  v = ttt.replay([0, 1, 2, 4, 3, 5, 7, 6, 8]); assert.deepEqual([v.over, v.winner], [true, null]);
  v = ttt.replay([4]); assert.ok(!ttt.legal(v, 4)); assert.ok(!ttt.legal(v, 9)); assert.ok(!ttt.legal(v, -1)); assert.ok(!ttt.legal(v, '1')); assert.equal(v.turn, 1);
});
test('tic-tac-toe, fading: the fourth mark rubs out the oldest, warned a turn ahead', () => {
  let v = ttt.replay([0, 1, 4, 3, 5, 8], 0, 'fade'); assert.equal(v.fading, 0); assert.ok(!v.over);
  v = ttt.replay([0, 1, 4, 3, 5, 8, 7], 0, 'fade'); assert.equal(v.rubbed, 0); assert.equal(v.cells[0], null); assert.ok(ttt.legal(v, 0)); assert.equal(v.fading, 1);
  // a line that needs the mark being rubbed out is not a line
  v = ttt.replay([0, 3, 1, 5, 4, 8, 2], 0, 'fade'); assert.equal(v.winner, null);
  for (let g = 0; g < 300; g++) { const m = []; let w = ttt.replay(m, 0, 'fade'); while (!w.over) { const c = rnd(9); if (ttt.legal(w, c)) { m.push(c); w = ttt.replay(m, 0, 'fade'); } } assert.ok(m.length <= FADE_LIMIT); assert.ok(w.cells.filter((x) => x === 0).length <= 3); }
});
test('connect 5: discs stack, and five win in all four directions', () => {
  let v = c5.replay([0, 0]); assert.equal(v.cells[7 * 8], 0); assert.equal(v.cells[6 * 8], 1);
  assert.equal(c5.replay([0, 0, 1, 1, 2, 2, 3, 3]).winner, null, 'four is not enough');
  v = c5.replay([0, 0, 1, 1, 2, 2, 3, 3, 4]); assert.equal(v.winner, 0); assert.equal(v.line.length, 5);
  assert.equal(c5.replay([0, 1, 0, 1, 0, 1, 0, 1, 0]).winner, 0);
  assert.equal(c5.replay([0, 1, 1, 2, 2, 3, 2, 3, 3, 4, 3, 4, 4, 4, 6, 4, 4].slice(0, 15)).winner, null);
  v = c5.replay([0, 1, 0, 0, 0, 0, 1, 1, 1, 2, 2, 7, 2, 3, 3]); assert.ok(!v.over || v.line.length >= 5);
  const full = c5.replay([0, 0, 0, 0, 0, 0, 0, 0]); assert.ok(!c5.legal(full, 0)); assert.ok(c5.legal(full, 1)); assert.ok(!c5.legal(full, 8));
});
test('connect 5: 400 random games agree with a slow second opinion', () => {
  const slow = (cells) => { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { const p = cells[r * 8 + c]; if (p === null) continue; let ok = true; for (let k = 1; k < 5; k++) { const y = r + dr * k, x = c + dc * k; if (y > 7 || x > 7 || x < 0 || cells[y * 8 + x] !== p) ok = false; } if (ok) return p; } return null; };
  const dirs = new Set(); let draws = 0;
  for (let g = 0; g < 400; g++) { const m = []; let v = c5.replay(m, g % 2); while (!v.over) { const c = rnd(8); if (!c5.legal(v, c)) continue; m.push(c); v = c5.replay(m, g % 2); assert.equal(v.winner, slow(v.cells)); } if (v.line?.length === 5) dirs.add(v.line[1] - v.line[0]); else if (!v.line) draws++; }
  assert.deepEqual([...dirs].sort((a, b) => a - b), [1, 7, 8, 9], 'every direction came up');
});
test('dots and boxes: closing a box scores and gives another go', () => {
  const [t, b, l, r] = boxEdges(0);
  let v = dots.replay([t, b, l]); assert.equal(v.turn, 1); assert.deepEqual(v.score, [0, 0]);
  v = dots.replay([t, b, l, r]); assert.deepEqual([v.cells[0], v.turn, v.score, v.closed], [1, 1, [0, 1], [0]]); assert.ok(!dots.legal(v, r));
  // one line that closes two boxes at once
  const two = [...new Set([...boxEdges(0), ...boxEdges(1)])].filter((e) => e !== r);
  v = dots.replay([...two, r]); assert.equal(v.closed.length, 2); assert.equal(v.score[0] + v.score[1], 2);
});
test('dots and boxes: 300 random games fill the board and never tie', () => {
  for (let g = 0; g < 300; g++) { const m = Array.from({ length: EDGES }, (_, i) => i).sort(() => Math.random() - 0.5); for (let i = 0; i < m.length; i++) if (g < 5) assert.ok(!dots.replay(m.slice(0, i)).over || i === m.length); const v = dots.replay(m, g % 2); assert.ok(v.over); assert.equal(v.score[0] + v.score[1], DOTS.cols * DOTS.rows); assert.equal(v.winner, v.score[0] > v.score[1] ? 0 : 1); }
  const seen = new Set(Array.from({ length: EDGES }, (_, e) => JSON.stringify(edgeAt(e)))); assert.equal(seen.size, EDGES);
});
console.log(`${passed} passed`);
