"use client";
import { Chess, type Square } from "chess.js";
import { useEffect, useRef, useState } from "react";
import { bestMove } from "@/lib/engine";
import { Piece } from "./pieces";

const FILES = "abcdefgh";
const SQUARES = [8, 7, 6, 5, 4, 3, 2, 1].flatMap((r) => [...FILES].map((f) => `${f}${r}` as Square));
const NAMES = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

function replay(moves: string[]) {
  const game = new Chess();
  for (const m of moves) game.move(m);
  return game;
}

export function ChessTile() {
  const [moves, setMoves] = useState<string[]>([]);
  const [from, setFrom] = useState<Square | null>(null);
  const [cursor, setCursor] = useState<Square>("e2");
  const [thought, setThought] = useState("");
  const board = useRef<HTMLDivElement>(null);

  const game = replay(moves);
  const thinking = game.turn() === "b" && !game.isGameOver();
  const targets = from ? game.moves({ square: from, verbose: true }).map((m) => m.to as Square) : [];
  const last = game.history({ verbose: true }).at(-1);

  useEffect(() => {
    if (!thinking) return;
    const id = setTimeout(() => {
      const { move, score, looked } = bestMove(replay(moves));
      if (!move) return;
      const pawns = Math.abs(score) / 100;
      const view = pawns > 9000 ? (score > 0 ? "It sees a checkmate." : "It knows it’s lost.")
        : pawns < 0.5 ? "It thinks the game is even."
        : `It thinks it’s ${score > 0 ? "ahead" : "behind"} by ${pawns.toFixed(1)} pawns.`;
      setThought(`${move}, after trying ${looked.toLocaleString("en")} moves. ${view}`);
      setMoves([...moves, move]);
    }, 420);
    return () => clearTimeout(id);
  }, [thinking, moves]);

  const status = game.isCheckmate() ? (game.turn() === "b" ? "Checkmate. You beat it." : "Checkmate. It got you.")
    : game.isDraw() ? "A draw." : thinking ? "Thinking" : game.inCheck() ? "You’re in check" : "Your move";

  function choose(sq: Square) {
    setCursor(sq);
    if (thinking || game.isGameOver()) return;
    if (from && targets.includes(sq)) {
      const { san } = game.move({ from, to: sq, promotion: "q" });
      setMoves([...moves, san]);
      setFrom(null);
      return;
    }
    const p = game.get(sq);
    setFrom(p?.color === "w" && sq !== from ? sq : null);
  }
  function walk(e: React.KeyboardEvent) {
    const d = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!d) return;
    e.preventDefault();
    const next = `${FILES[FILES.indexOf(cursor[0]) + d[0]] ?? ""}${Number(cursor[1]) + d[1]}` as Square;
    if (!SQUARES.includes(next)) return;
    setCursor(next);
    board.current?.querySelector<HTMLButtonElement>(`[data-sq=${next}]`)?.focus();
  }

  return (
    <div className="grid items-center gap-8 bg-walnut p-4 text-[#f6ead9] sm:p-10 lg:grid-cols-[1fr_minmax(0,600px)] lg:gap-14 lg:p-14">
      <div className="order-2 px-2 pb-3 sm:px-0 lg:order-none lg:pb-0">
        <p role="status" className="text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">{status}</p>
        <p className="mt-4 min-h-[3.2em] max-w-[36ch] leading-relaxed text-[#f6ead9]/85">{thought || "You play white. Pick a piece, then a square."}</p>
        <div className="mt-6 flex gap-3">
          <button type="button" className="btn bg-[#f6ead9] text-walnut" onClick={() => { setMoves([]); setFrom(null); setThought(""); }}>New game</button>
          <button type="button" className="btn bg-white/10 hover:bg-white/15" disabled={!moves.length}
            onClick={() => { setMoves(moves.slice(0, thinking ? -1 : -2)); setFrom(null); setThought(""); }}>Take back</button>
        </div>
      </div>

      <div ref={board} role="group" aria-label="Chessboard" onKeyDown={walk} className="grid aspect-square w-full grid-cols-8 overflow-hidden rounded-lg shadow-2xl shadow-black/50">
        {SQUARES.map((sq) => {
          const p = game.get(sq), can = targets.includes(sq);
          const dark = (FILES.indexOf(sq[0]) + Number(sq[1])) % 2 === 1;
          const moved = last && (last.from === sq || last.to === sq);
          return (
            <button key={sq} type="button" data-sq={sq} tabIndex={sq === cursor ? 0 : -1} aria-pressed={sq === from} onClick={() => choose(sq)}
              aria-label={`${sq}, ${p ? `${p.color === "w" ? "white" : "black"} ${NAMES[p.type]}` : "empty"}${can ? ", you can move here" : ""}`}
              className={`relative grid aspect-square cursor-pointer place-items-center rounded-none focus-visible:z-10 focus-visible:-outline-offset-4 focus-visible:outline-white ${
                sq === from ? "bg-[#e9b44c]" : moved ? (dark ? "bg-[#a5803a]" : "bg-[#dcb870]") : dark ? "bg-[#6e4e36]" : "bg-[#cfb28b]"}`}>
              {p && <Piece type={p.type} color={p.color} />}
              {can && <span aria-hidden className={`absolute rounded-full ${p ? "inset-[5%] border-[5px] border-[#e9b44c]" : "h-[26%] w-[26%] bg-[#e9b44c]"}`} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
