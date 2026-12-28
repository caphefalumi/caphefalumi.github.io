import type { Color, PieceSymbol } from "chess.js";

const SHAPES: Record<PieceSymbol, React.ReactNode> = {
  p: <path d="M10 34h20c0-6-5-8-6-14h2v-3h-3a6 6 0 1 0-6 0h-3v3h2c-1 6-6 8-6 14z" />,
  r: <><path d="M9 34h22v-4l-3-3V16l3-3V6h-5v3h-4V6h-4v3h-4V6H9v7l3 3v11l-3 3z" /><path data-detail="" d="M12 16h16M12 27h16" /></>,
  n: <><path d="M10 34h21c1-13-1-24-13-27l-2-3-2 4c-3 2-5 6-7 11l3 4c4-1 5-3 8-3 0 5-8 7-8 14z" /><circle data-detail="" cx="16.5" cy="13" r="1" /></>,
  b: <><path d="M9 34h22v-3c-4-1-6-2-6-4 5-6 3-13-4-18a2.6 2.6 0 1 0-2 0c-7 5-9 12-4 18 0 2-2 3-6 4z" /><path data-detail="" d="M20 14v8M16.500 18h7M15 27h10" /></>,
  q: <><path d="M10 34h20l-1-7 5-16-7 8-1-12-6 11-6-11-1 12-7-8 5 16z" /><path data-detail="" d="M11 27h18" /><circle cx="6" cy="10" r="2" /><circle cx="14" cy="6" r="2" /><circle cx="26" cy="6" r="2" /><circle cx="34" cy="10" r="2" /></>,
  k: <><path d="M10 34h20l-1-6c7-5 7-14-1-14-4 0-7 2-8 5-1-3-4-5-8-5-8 0-8 9-1 14z" /><path d="M20 15V4M16 8h8" strokeWidth="2.4" /><path data-detail="" d="M11 28h18" /></>,
};

export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  return (
    <svg viewBox="0 0 40 38" aria-hidden className={`relative h-[82%] w-[82%] ${color === "b" ? "[&_[data-detail]]:stroke-[#d9bf9b]" : ""}`} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"
      fill={color === "w" ? "#fbf4e8" : "#241710"} stroke="#241710">
      {SHAPES[type]}
    </svg>
  );
}
