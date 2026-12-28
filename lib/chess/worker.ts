/// <reference lib="webworker" />
// The engine thinks here, so the page never stutters while it does.
import { Chess } from "chess.js";
import { bestMove } from "./engine";

export type Question = { id: number; fen: string; spread: number };
export type Answer = { id: number } & ReturnType<typeof bestMove>;

self.onmessage = ({ data }: MessageEvent<Question>) => {
  const answer: Answer = { id: data.id, ...bestMove(new Chess(data.fen), data.spread) };
  self.postMessage(answer);
};
