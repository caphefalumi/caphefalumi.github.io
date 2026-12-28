/* My 2024 Ruby engine (github.com/caphefalumi/Chess, chess_engine.rb and eval_table.rb) in TypeScript:
   same piece values, position tables, depth and alpha-beta pruning.
   Different here: chess.js supplies the legal moves, the score is always seen from the engine's
   side, and a checkmate beats everything else. */
import type { Chess, Color, PieceSymbol } from "chess.js";

const VALUE: Record<PieceSymbol, number> = { k: 20000, q: 900, r: 500, b: 350, n: 320, p: 100 };
const TABLE: Record<PieceSymbol, number[]> = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
};
const DEPTH = 2;
const MATE = 1e6;

/* The quick parts of chess.js 1.4.0. Its public functions look for legal moves again at every step,
   which made one reply about thirty times slower. package.json pins the version, and the tests compare
   every answer with an engine that only uses the public ones. */
interface Step { from: number; to: number; piece: PieceSymbol }
interface Inner {
  _board: ({ type: PieceSymbol; color: Color } | undefined)[]; // 16 wide: a8 is 0, h1 is 119
  _turn: Color;
  _halfMoves: number;
  _hash: bigint;
  _moves(only?: { legal?: boolean; square?: string }): Step[];
  _makeMove(m: Step): void;
  _undoMove(): unknown;
  _isKingAttacked(side: Color): boolean;
  _getPositionCount(hash: bigint): number;
  _moveToSan(m: Step, all: Step[]): string;
}
const NAMES = Array.from({ length: 128 }, (_, i) => `${"abcdefgh"[i & 15]}${8 - (i >> 4)}`);

function evaluate(board: Inner["_board"], side: Color) {
  let score = 0;
  for (let i = 0; i < 120; i++) {
    if (i & 0x88) { i += 7; continue; }
    const p = board[i];
    if (!p) continue;
    const at = (i >> 4) * 8 + (i & 7), s = VALUE[p.type] + TABLE[p.type][p.color === "w" ? at : 63 - at];
    score += p.color === side ? s : -s;
  }
  return score;
}

/** Whether the side to move has no legal move. Stops at the first one it finds. */
function stuck(g: Inner) {
  const us = g._turn;
  for (let i = 0; i < 120; i++) {
    if (i & 0x88) { i += 7; continue; }
    if (g._board[i]?.color !== us) continue;
    for (const m of g._moves({ legal: false, square: NAMES[i] })) {
      g._makeMove(m);
      const fine = !g._isKingAttacked(us);
      g._undoMove();
      if (fine) return false;
    }
  }
  return true;
}

/** Picks a move. `spread` (in hundredths of a pawn) lets it choose among moves almost as good as the
 *  best one, so two games it plays against itself are not the same. `random` is there for tests. */
export function bestMove(game: Chess, spread = 0, random = Math.random) {
  const g = game as unknown as Inner, side = g._turn;
  let looked = 0;
  // Fifty quiet moves, a third repetition (this visit would be one more), or too little left to win.
  const drawn = () => g._halfMoves >= 100 || g._getPositionCount(g._hash) >= 2 || game.isInsufficientMaterial();
  const search = (depth: number, max: boolean, alpha: number, beta: number): number => {
    const moves = depth ? g._moves() : null;
    if (moves ? !moves.length : stuck(g)) return !g._isKingAttacked(g._turn) ? 0 : max ? -MATE - depth : MATE + depth;
    if (drawn()) return 0;
    if (!moves) return evaluate(g._board, side);
    let top = max ? -Infinity : Infinity;
    for (const m of moves) {
      looked++;
      g._makeMove(m);
      const score = search(depth - 1, !max, alpha, beta);
      g._undoMove();
      top = max ? Math.max(top, score) : Math.min(top, score);
      if (max) alpha = Math.max(alpha, top); else beta = Math.min(beta, top);
      if (alpha >= beta) break;
    }
    return top;
  };

  // The first level is unrolled, so every move keeps its own score.
  const all = g._moves(), scored: { move: Step; score: number }[] = [];
  let best = -Infinity;
  for (const move of all) {
    looked++;
    g._makeMove(move);
    // Moves that cannot come within `spread` of the best are cut short.
    const score = search(DEPTH - 1, false, best - spread - 1, Infinity);
    g._undoMove();
    scored.push({ move, score });
    best = Math.max(best, score);
  }
  if (!scored.length) return { move: null, score: 0, looked };
  const pool = spread ? scored.filter((m) => m.score >= best - spread) : [scored.find((m) => m.score === best)!];
  const pick = pool[Math.floor(random() * pool.length)];
  return { move: g._moveToSan(pick.move, all) as string | null, score: pick.score, looked };
}
