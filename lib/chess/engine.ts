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

function evaluate(game: Chess, side: Color) {
  let score = 0;
  game.board().forEach((row, r) => row.forEach((p, f) => {
    if (!p) return;
    const i = r * 8 + f;
    const s = VALUE[p.type] + TABLE[p.type][p.color === "w" ? i : 63 - i];
    score += p.color === side ? s : -s;
  }));
  return score;
}

/** Picks a move. `spread` (in hundredths of a pawn) lets it choose among moves almost as good as the
 *  best one, so two games it plays against itself are not the same. `random` is there for tests. */
export function bestMove(game: Chess, spread = 0, random = Math.random) {
  const side = game.turn();
  let looked = 0;
  const search = (depth: number, max: boolean, alpha: number, beta: number): number => {
    if (game.isCheckmate()) return max ? -MATE - depth : MATE + depth;
    if (game.isDraw()) return 0;
    if (depth === 0) return evaluate(game, side);
    let top = max ? -Infinity : Infinity;
    for (const m of game.moves()) {
      looked++;
      game.move(m);
      const score = search(depth - 1, !max, alpha, beta);
      game.undo();
      top = max ? Math.max(top, score) : Math.min(top, score);
      if (max) alpha = Math.max(alpha, top); else beta = Math.min(beta, top);
      if (alpha >= beta) break;
    }
    return top;
  };

  // The first level is unrolled, so every move keeps its own score.
  const scored: { move: string; score: number }[] = [];
  let best = -Infinity;
  for (const move of game.moves()) {
    looked++;
    game.move(move);
    // Moves that cannot come within `spread` of the best are cut short.
    const score = search(DEPTH - 1, false, best - spread - 1, Infinity);
    game.undo();
    scored.push({ move, score });
    best = Math.max(best, score);
  }
  if (!scored.length) return { move: null, score: 0, looked };
  const pool = spread ? scored.filter((m) => m.score >= best - spread) : [scored.find((m) => m.score === best)!];
  const pick = pool[Math.floor(random() * pool.length)];
  return { move: pick.move as string | null, score: pick.score, looked };
}
