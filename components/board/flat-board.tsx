"use client";
import type { Color, PieceSymbol, Square } from "chess.js";
import { useRef, useState } from "react";

const FILES = "abcdefgh";
const SQUARES = [8, 7, 6, 5, 4, 3, 2, 1].flatMap((r) => [...FILES].map((f) => `${f}${r}` as Square));
const NAMES: Record<PieceSymbol, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

function read(fen: string) {
  const men = new Map<Square, { type: PieceSymbol; color: Color }>();
  let i = 0;
  for (const ch of fen.split(" ")[0]) {
    if (ch === "/") continue;
    if (/\d/.test(ch)) { i += Number(ch); continue; }
    men.set(SQUARES[i++], { type: ch.toLowerCase() as PieceSymbol, color: ch === ch.toLowerCase() ? "b" : "w" });
  }
  return men;
}

/** The board as 64 buttons. With 3D it is there for keyboards and screen readers only, and the marble
 *  board shows the focus. Without 3D (`seen`) it is the board everyone plays on. */
export function FlatBoard({ fen, from, targets, last, seen, onChoose, onPoint }: {
  fen: string; from: Square | null; targets: Square[]; last: [Square, Square] | null; seen: boolean;
  onChoose: (sq: Square) => void; onPoint: (sq: Square | null) => void;
}) {
  const [cursor, setCursor] = useState<Square>("e2");
  const grid = useRef<HTMLDivElement>(null);
  const men = read(fen);

  function walk(e: React.KeyboardEvent) {
    const d = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!d) return;
    e.preventDefault();
    const next = `${FILES[FILES.indexOf(cursor[0]) + d[0]] ?? ""}${Number(cursor[1]) + d[1]}` as Square;
    if (!SQUARES.includes(next)) return;
    setCursor(next);
    grid.current?.querySelector<HTMLButtonElement>(`[data-sq=${next}]`)?.focus({ preventScroll: true });
  }

  return (
    <div ref={grid} role="group" aria-label="Chessboard. Arrow keys move between squares, Enter chooses." onKeyDown={walk} className={seen ? "flat-board" : "flat-board only-keys"}>
      {SQUARES.map((sq) => {
        const p = men.get(sq), can = targets.includes(sq), dark = (FILES.indexOf(sq[0]) + Number(sq[1])) % 2 === 1;
        return (
          <button
            key={sq} type="button" data-sq={sq} tabIndex={sq === cursor ? 0 : -1} aria-pressed={sq === from}
            data-dark={dark || undefined} data-last={last?.includes(sq) || undefined} data-can={can ? (p ? "take" : "go") : undefined}
            aria-label={`${sq}, ${p ? `${p.color === "w" ? "white" : "black"} ${NAMES[p.type]}` : "empty"}${can ? ", you can move here" : ""}`}
            onClick={() => { setCursor(sq); onChoose(sq); }}
            onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) onPoint(sq); }}
            onBlur={() => onPoint(null)}
          >
            {seen && p && <Piece {...p} />}
          </button>
        );
      })}
    </div>
  );
}

const SHAPES: Record<PieceSymbol, React.ReactNode> = {
  p: <path d="M10 34h20c0-6-5-8-6-14h2v-3h-3a6 6 0 1 0-6 0h-3v3h2c-1 6-6 8-6 14z" />,
  r: <><path d="M9 34h22v-4l-3-3V16l3-3V6h-5v3h-4V6h-4v3h-4V6H9v7l3 3v11l-3 3z" /><path data-detail="" d="M12 16h16M12 27h16" /></>,
  n: <><path d="M10 34h21c1-13-1-24-13-27l-2-3-2 4c-3 2-5 6-7 11l3 4c4-1 5-3 8-3 0 5-8 7-8 14z" /><circle data-detail="" cx="16.5" cy="13" r="1" /></>,
  b: <><path d="M9 34h22v-3c-4-1-6-2-6-4 5-6 3-13-4-18a2.6 2.6 0 1 0-2 0c-7 5-9 12-4 18 0 2-2 3-6 4z" /><path data-detail="" d="M20 14v8M16.500 18h7M15 27h10" /></>,
  q: <><path d="M10 34h20l-1-7 5-16-7 8-1-12-6 11-6-11-1 12-7-8 5 16z" /><path data-detail="" d="M11 27h18" /><circle cx="6" cy="10" r="2" /><circle cx="14" cy="6" r="2" /><circle cx="26" cy="6" r="2" /><circle cx="34" cy="10" r="2" /></>,
  k: <><path d="M10 34h20l-1-6c7-5 7-14-1-14-4 0-7 2-8 5-1-3-4-5-8-5-8 0-8 9-1 14z" /><path d="M20 15V4M16 8h8" strokeWidth="2.4" /><path data-detail="" d="M11 28h18" /></>,
};
function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  return (
    <svg viewBox="0 0 40 38" aria-hidden data-side={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">{SHAPES[type]}</svg>
  );
}
