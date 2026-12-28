import { expect, test } from "bun:test";
import { Chess } from "chess.js";
import { bestMove } from "../lib/engine";
import { RepCounter } from "../lib/rep-counter";

function count(...reps: [secs: number, top: number, times?: number][]) {
  const c = new RepCounter();
  let t = 0;
  for (const [secs, top, times = 1] of reps) for (let n = 0; n < times; n++) {
    const s = t, len = secs * 1000;
    for (; t < s + len; t += 16) c.push((top * (1 - Math.cos(((t - s) / len) * 2 * Math.PI))) / 2, t);
    c.push(0, t);
    t += 200;
  }
  return c.text;
}

test("clean reps are counted", () => expect(count([1.5, 1, 15])).toBe("15"));
test("a half rep gives a range", () => expect(count([1.5, 1, 3], [1.5, 0.56])).toBe("3–4"));
test("a very slow rep gives a range", () => expect(count([1.5, 1, 3], [9, 1])).toBe("3–4"));
test("a twitch is ignored", () => expect(count([1, 0.25, 5])).toBe("0"));

test("engine takes a back-rank mate", () => expect(bestMove(new Chess("r5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1")).move).toBe("Ra1#"));
test("engine takes a free queen", () => expect(bestMove(new Chess("3qk3/8/8/3Q4/8/8/8/4K3 b - - 0 1")).move).toBe("Qxd5"));
test("engine always answers with a legal move", () => {
  for (let g = 1; g <= 6; g++) {
    const game = new Chess();
    let seed = g;
    for (let i = 0; i < 60 && !game.isGameOver(); i++) {
      const moves = game.moves();
      if (game.turn() === "w") { seed = (seed * 48271) % 2147483647; game.move(moves[seed % moves.length]); }
      else { const before = game.fen(), { move } = bestMove(game); expect(game.fen()).toBe(before); expect(moves).toContain(move!); game.move(move!); }
    }
  }
}, 60_000);
