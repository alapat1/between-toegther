// The rules of the three board games, as pure functions. A round is stored as
// nothing but its list of moves; everything else (whose turn it is, what is on
// the board, who won) is replayed from that list, so two phones can never hold
// different versions of the same board.
//
// Every game: { replay(moves, first, mode) -> view, legal(view, move) }
// view: { cells, turn: 0|1, over, winner: 0|1|null, line, last, score }

const EMPTY = null;

// ---------- tic-tac-toe ----------
export const TTT_LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const FADE_KEEP = 3;    // 'fade' mode: marks each player keeps
export const FADE_LIMIT = 60;  // so a careful pair can't circle for ever

const ttt = {
  replay(moves, first = 0, mode = 'classic') {
    const cells = Array(9).fill(EMPTY); const mine = [[], []];
    let turn = first; let winner = null; let line = null; let rubbed = null;
    for (const m of moves) {
      rubbed = null;
      cells[m] = turn; mine[turn].push(m);
      if (mode === 'fade' && mine[turn].length > FADE_KEEP) { rubbed = mine[turn].shift(); cells[rubbed] = EMPTY; }
      line = TTT_LINES.find((l) => l.every((i) => cells[i] === turn)) || null;
      if (line) { winner = turn; break; }
      turn = 1 - turn;
    }
    const over = winner !== null || (mode === 'fade' ? moves.length >= FADE_LIMIT : moves.length === 9);
    // the mark that disappears with this player's next move
    const fading = mode === 'fade' && !over && mine[turn].length === FADE_KEEP ? mine[turn][0] : null;
    return { cells, turn, over, winner, line, rubbed, fading, last: moves[moves.length - 1] ?? null, score: null };
  },
  legal: (v, m) => !v.over && Number.isInteger(m) && m >= 0 && m < 9 && v.cells[m] === EMPTY
};

// ---------- connect 5 ----------
export const C5 = { cols: 8, rows: 8, need: 5 };
const c5 = {
  replay(moves, first = 0) {
    const { cols, rows, need } = C5;
    const cells = Array(cols * rows).fill(EMPTY); const height = Array(cols).fill(0); // row 0 is the top
    let turn = first; let winner = null; let line = null; let last = null;
    for (const c of moves) {
      const r = rows - 1 - height[c]++;
      last = r * cols + c; cells[last] = turn;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const run = [last];
        for (const s of [1, -1]) for (let k = 1; ; k++) {
          const y = r + dr * k * s; const x = c + dc * k * s;
          if (y < 0 || y >= rows || x < 0 || x >= cols || cells[y * cols + x] !== turn) break;
          run.push(y * cols + x);
        }
        if (run.length >= need) line = [...new Set([...(line || []), ...run])];
      }
      if (line) { winner = turn; line.sort((a, b) => a - b); break; }
      turn = 1 - turn;
    }
    return { cells, height, turn, over: winner !== null || moves.length === cols * rows, winner, line, last, score: null };
  },
  legal: (v, c) => !v.over && Number.isInteger(c) && c >= 0 && c < C5.cols && v.height[c] < C5.rows
};

// ---------- dots and boxes ----------
// Edges are numbered: horizontals first (row by row), then verticals.
export const DOTS = { cols: 5, rows: 5 }; // boxes; an odd total, so no ties
const H = DOTS.cols * (DOTS.rows + 1);
export const EDGES = H + (DOTS.cols + 1) * DOTS.rows;
/** The four edges around box i: top, bottom, left, right. */
export function boxEdges(i) {
  const r = Math.floor(i / DOTS.cols); const c = i % DOTS.cols;
  const v = H + r * (DOTS.cols + 1) + c;
  return [r * DOTS.cols + c, (r + 1) * DOTS.cols + c, v, v + 1];
}
/** Where an edge runs, in box units: { x, y, across } from its top or left dot. */
export function edgeAt(e) {
  if (e < H) return { x: e % DOTS.cols, y: Math.floor(e / DOTS.cols), across: true };
  const n = e - H;
  return { x: n % (DOTS.cols + 1), y: Math.floor(n / (DOTS.cols + 1)), across: false };
}
const AROUND = Array.from({ length: DOTS.cols * DOTS.rows }, (_, i) => boxEdges(i));
const dots = {
  replay(moves, first = 0) {
    const edges = Array(EDGES).fill(EMPTY); const cells = Array(AROUND.length).fill(EMPTY); const score = [0, 0];
    let turn = first; let closed = []; let streak = 0;
    for (const e of moves) {
      edges[e] = turn;
      closed = AROUND.flatMap((q, i) => (cells[i] === EMPTY && q.includes(e) && q.every((x) => edges[x] !== EMPTY) ? [i] : []));
      closed.forEach((i) => { cells[i] = turn; score[turn]++; });
      if (closed.length) streak += closed.length; else { streak = 0; turn = 1 - turn; } // closing a box earns another go
    }
    const over = score[0] + score[1] === cells.length;
    return { cells, edges, turn, over, winner: over ? (score[0] > score[1] ? 0 : 1) : null, line: null, closed, streak, last: moves[moves.length - 1] ?? null, score };
  },
  legal: (v, e) => !v.over && Number.isInteger(e) && e >= 0 && e < EDGES && v.edges[e] === EMPTY
};

export const RULES = { ttt, c5, dots };
export const isBoard = (type) => type in RULES;
