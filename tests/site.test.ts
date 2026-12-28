import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { bestMove } from "../lib/chess/engine";
import sessions from "../lib/canvas-cli.json";
import squats from "../lib/squats.json";
import { OPENING } from "../components/board/table";

/** A repeatable stand-in for Math.random. */
const dice = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

describe("the chess engine", () => {
  test("takes a back-rank mate", () => expect(bestMove(new Chess("r5k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1")).move).toBe("Ra1#"));
  test("takes a free queen", () => expect(bestMove(new Chess("3qk3/8/8/3Q4/8/8/8/4K3 b - - 0 1")).move).toBe("Qxd5"));
  test("plays the same reply every time when it may not choose", () => expect(new Set([1, 2, 3].map(() => bestMove(new Chess(OPENING)).move)).size).toBe(1));
  test("has nothing to say when the game is over", () => expect(bestMove(new Chess("R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1")).move).toBeNull());
  test("only picks moves within the spread it was given", () => {
    const best = bestMove(new Chess(OPENING)).score;
    for (let seed = 1; seed <= 12; seed++) expect(bestMove(new Chess(OPENING), 30, dice(seed)).score).toBeGreaterThanOrEqual(best - 30);
  }, 30_000);
  test("leaves the game as it found it and always answers with a legal move", () => {
    for (let seed = 1; seed <= 4; seed++) {
      const game = new Chess(), random = dice(seed);
      for (let i = 0; i < 40 && !game.isGameOver(); i++) {
        const moves = game.moves();
        if (game.turn() === "w") { game.move(moves[Math.floor(random() * moves.length)]); continue; }
        const before = game.fen(), { move } = bestMove(game, 30, random);
        expect(game.fen()).toBe(before);
        expect(moves).toContain(move!);
        game.move(move!);
      }
    }
  }, 60_000);
});

describe("the opening position", () => {
  test("is Morphy’s Opera Game (1858) after 12... Rd8", () => {
    const game = new Chess();
    for (const m of "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8".split(" ")) game.move(m);
    expect(game.fen()).toBe(OPENING);
  });
});

describe("the squats", () => {
  test("are ten, counted one at a time", () => {
    expect(squats.counts).toHaveLength(34);
    expect(squats.counts.at(-1)).toBe(10);
    squats.counts.forEach((n, i) => expect(n - (squats.counts[i - 1] ?? 0)).toBeOneOf([0, 1]));
  });
  test("have six channels of the same length", () => {
    expect(squats.rest).toHaveLength(5);
    for (const c of squats.rest) expect(c).toHaveLength(squats.lead.length);
  });
});

test("the terminal has something to print for every command", () => {
  for (const s of sessions) { expect(s.command).toStartWith("canvas "); expect(s.lines.length).toBeGreaterThan(10); }
});

test("every picture on the page exists", () => {
  const code = ["app/page.tsx", "app/layout.tsx", "components/board/hero.tsx", "components/board/table.ts", "components/closing.tsx"].map((f) => readFileSync(f, "utf8")).join("\n");
  const files = [...code.matchAll(/"(\/[\w/-]+\.(?:webp|jpg|glb))/g)].map((m) => m[1]);
  for (const name of ["history", "rest", "coach", "noodles"]) files.push(`/vooc/${name}.webp`);
  expect(files.length).toBeGreaterThan(8);
  for (const f of files) expect(existsSync(`public${f}`), f).toBe(true);
});
