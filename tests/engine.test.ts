// lib/chess/engine.ts uses the insides of chess.js to be quick. It has to answer exactly like the plain engine.
import { describe, expect, test } from "bun:test";
import { Chess } from "chess.js";
import { bestMove } from "../lib/chess/engine";
import { bestMove as referee } from "./reference-engine";
import { OPENING } from "../components/board/table";

/** A repeatable stand-in for Math.random. */
const dice = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

describe("the quick engine", () => {
  // Endings, checks, promotions, castling, en passant, stalemates and the fifty-move rule.
  const tricky = [
    OPENING, "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1",
    "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
    "rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3", "7k/5Q2/8/8/8/8/8/K7 w - - 0 1", "k7/8/1Q6/8/8/8/8/K7 b - - 0 1",
    "8/8/8/8/8/2k5/2p5/2K5 b - - 98 80", "8/8/4k3/8/8/3BK3/8/8 w - - 0 1", "4k3/8/8/8/8/8/4q3/4K3 w - - 0 1", "R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1",
  ];
  test("answers exactly like the plain one in tricky positions", () => {
    for (const fen of tricky) for (const spread of [0, 30]) expect(bestMove(new Chess(fen), spread, dice(5)), fen).toEqual(referee(new Chess(fen), spread, dice(5)));
  }, 60_000);
  test("answers exactly like the plain one through two games", () => {
    for (let seed = 1; seed <= 2; seed++) {
      const game = new Chess(), random = dice(seed * 101);
      for (let i = 0; i < 40 && !game.isGameOver(); i++) {
        const quick = bestMove(game, 40, dice(seed + i));
        expect(quick, game.fen()).toEqual(referee(game, 40, dice(seed + i)));
        game.move(i % 3 === 2 ? game.moves()[Math.floor(random() * game.moves().length)] : quick.move!);
      }
    }
  }, 60_000);
});
