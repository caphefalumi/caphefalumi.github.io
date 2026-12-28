/* Runs the chess table in the opening. It has three phases:
   "still" (only the picture), "show" (the engine plays itself) and "play" (the visitor has White).
   React reads it through subscribe() and snapshot(). The 3D scene is loaded after the page. */
import { Chess, type Move, type Square } from "chess.js";
import type { Answer, Question } from "@/lib/chess/worker";
import type { BoardScene, Step } from "./scene";

/** Reached by the engine playing itself: 24 half-moves in, White to move. The still shows it too. */
export const OPENING = "r1bq3r/1pp1kpb1/1n1p1npp/1B6/p2NPBP1/2N5/PPP1QP1P/2R2RK1 w - - 2 13";
const LONGEST_SHOW = 90; // half-moves, then a new game

export interface Snapshot {
  phase: "still" | "show" | "play";
  /** The live board covers the picture. */
  live: boolean;
  /** No 3D on this device: the visitor plays on a flat board. */
  flat: boolean;
  paused: boolean;
  thinking: boolean;
  status: string;
  thought: string;
  fen: string;
  from: Square | null;
  targets: Square[];
  last: [Square, Square] | null;
  canUndo: boolean;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const steps = (m: Move): Step[] => {
  const list: Step[] = [{ from: m.from, to: m.to, promotion: m.promotion, captured: m.isEnPassant() ? (`${m.to[0]}${m.from[1]}` as Square) : m.captured ? m.to : undefined }];
  const rank = m.from[1];
  if (m.isKingsideCastle()) list.push({ from: `h${rank}` as Square, to: `f${rank}` as Square });
  if (m.isQueensideCastle()) list.push({ from: `a${rank}` as Square, to: `d${rank}` as Square });
  return list;
};

export class Table {
  private game = new Chess(OPENING);
  private scene: BoardScene | null = null;
  private loading: Promise<boolean> | null = null;
  private worker: Worker | null = null;
  private asked = 0;
  private turn = 0; // raised to stop whatever is going on
  private seen = true;
  private focus: Square | null = null;
  private listeners = new Set<() => void>();
  private state: Snapshot = {
    phase: "still", live: false, flat: false, paused: false, thinking: false, status: "", thought: "",
    fen: OPENING, from: null, targets: [], last: null, canUndo: false,
  };
  private calm = false;
  private closed = false;

  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  snapshot = () => this.state;
  private set(change: Partial<Snapshot>) {
    if (this.closed) return;
    this.state = { ...this.state, ...change };
    for (const f of this.listeners) f();
  }

  constructor(private canvas: HTMLCanvasElement, private box: HTMLElement) {
    this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // ---- loading --------------------------------------------------------------------------------

  /** Fetches and builds the 3D board once. False when this device cannot show it. */
  load() {
    return (this.loading ??= (async () => {
      try {
        if (!document.createElement("canvas").getContext("webgl2")) return false;
        const { BoardScene } = await import("./scene");
        const scene = await BoardScene.create(this.canvas, "/board/chess.glb");
        if (this.closed) { scene.dispose(); return false; }
        this.scene = scene;
        scene.onLost = () => { this.scene = null; this.turn++; this.set({ live: false, flat: true, paused: true }); };
        this.fit();
        scene.setUp(this.game.fen());
        await scene.open(await this.view());
        this.set({ live: true });
        return true;
      } catch (e) {
        console.warn("The 3D board could not start.", e);
        return false;
      }
    })());
  }

  /** The same tests as in the stylesheet, so the live board lands exactly on the picture. */
  private async view() {
    const { VIEWS } = await import("./scene"), upright = matchMedia("(max-aspect-ratio: 19/20)").matches;
    if (this.state.phase !== "play" || !this.scene) return !upright ? VIEWS.wide : matchMedia("(min-aspect-ratio: 1/2)").matches ? VIEWS.mid : VIEWS.tall;
    return upright ? this.scene.seat([0.015, 0.24, 0.985, 0.84], 60) : this.scene.seat([0.36, 0.08, 0.985, 0.985], 49);
  }
  private fit() {
    return this.scene?.resize(this.box.clientWidth, this.box.clientHeight, Math.min(devicePixelRatio, 2));
  }
  resize = async () => { if (this.fit()) this.scene?.look(await this.view()); };

  // ---- the engine -----------------------------------------------------------------------------

  private ask(spread = 0): Promise<Answer> {
    const question: Question = { id: ++this.asked, fen: this.game.fen(), spread };
    this.worker ??= new Worker(new URL("../../lib/chess/worker.ts", import.meta.url), { type: "module" });
    const worker = this.worker;
    return new Promise((yes, no) => {
      const hear = ({ data }: MessageEvent<Answer>) => { if (data.id === question.id) { done(); yes(data); } };
      const fail = (e: ErrorEvent) => { done(); no(e); };
      const done = () => { worker.removeEventListener("message", hear); worker.removeEventListener("error", fail); };
      worker.addEventListener("message", hear);
      worker.addEventListener("error", fail);
      worker.postMessage(question);
    });
  }

  private async animate(move: Move) {
    this.mark();
    await this.scene?.play(steps(move), this.calm ? 0 : 720);
  }

  // ---- the engine plays itself ----------------------------------------------------------------

  async show() {
    if (!this.scene || this.state.phase === "play") return;
    const turn = ++this.turn, on = () => turn === this.turn;
    // With reduced motion the picture stays still, and playing is still offered.
    this.set({ phase: this.calm ? "still" : "show", from: null, targets: [], thinking: false, fen: this.game.fen() });
    this.mark();
    if (this.calm) return;
    await wait(1500);
    while (on()) {
      if (this.state.paused || !this.seen || document.hidden) { await wait(300); continue; }
      if (this.game.isGameOver() || this.game.moveNumber() * 2 > LONGEST_SHOW) {
        await wait(2400);
        if (!on()) return;
        this.game.reset();
        this.set({ last: null });
        this.mark();
        await this.scene?.reset();
        await wait(700);
        continue;
      }
      const { move } = await this.ask(30);
      if (!on() || !move) return;
      const played = this.game.move(move);
      this.set({ last: [played.from, played.to], thought: `${played.color === "w" ? "White" : "Black"} played ${played.san}` });
      await this.animate(played);
      await wait(1700);
    }
  }
  /** Stops and starts the self-play. */
  pause(paused: boolean) { this.set({ paused }); }
  /** Whether the opening is on screen. */
  watch(seen: boolean) { this.seen = seen; }

  // ---- the visitor plays ----------------------------------------------------------------------

  async sit() {
    const turn = ++this.turn;
    this.game = new Chess();
    this.set({ phase: "play", thinking: true, status: "Setting up", thought: "", fen: this.game.fen(), from: null, targets: [], last: null, canUndo: false });
    if (!(await this.load())) this.set({ flat: true });
    if (turn !== this.turn) return;
    this.mark();
    const time = this.calm ? 0 : 1500;
    if (this.scene) await Promise.all([this.scene.reset(time * 0.75), this.scene.look(await this.view(), time)]);
    if (turn === this.turn) this.set({ thinking: false, status: "Your move", thought: "You have White. Pick a piece, then a square." });
  }

  async leave() {
    const turn = ++this.turn;
    if (this.game.isGameOver()) { this.game.reset(); this.scene?.reset(this.calm ? 0 : 1100); }
    this.focus = null;
    this.set({ phase: this.scene ? "show" : "still", paused: false, thinking: false, from: null, targets: [], last: null, thought: "" });
    this.mark();
    await this.scene?.look(await this.view(), this.calm ? 0 : 1400);
    if (turn === this.turn) this.show();
  }

  async again() {
    const turn = ++this.turn;
    this.game.reset();
    this.set({ thinking: true, status: "New game", thought: "", from: null, targets: [], last: null, canUndo: false, fen: this.game.fen() });
    this.mark();
    await this.scene?.reset(this.calm ? 0 : 1000);
    if (turn === this.turn) this.set({ thinking: false, status: "Your move", thought: "You have White. Pick a piece, then a square." });
  }

  undo() {
    this.turn++;
    this.game.undo();
    if (this.game.turn() === "b") this.game.undo();
    this.scene?.setUp(this.game.fen());
    this.settle("Take another look.");
  }

  /** A square was chosen: pick a piece up, put it down, or let go. */
  async choose(square: Square) {
    const { phase, thinking, from, targets } = this.state;
    if (phase !== "play" || thinking || this.game.isGameOver()) return;
    if (!from || !targets.includes(square)) {
      const own = this.game.get(square)?.color === "w" && square !== from;
      this.set({ from: own ? square : null, targets: own ? this.game.moves({ square, verbose: true }).map((m) => m.to) : [] });
      this.mark();
      return;
    }
    const turn = this.turn, on = () => turn === this.turn;
    const mine = this.game.move({ from, to: square, promotion: "q" });
    this.set({ from: null, targets: [], last: [mine.from, mine.to], fen: this.game.fen(), canUndo: true, thinking: true, status: this.game.isGameOver() ? "" : "Thinking" });
    await this.animate(mine);
    if (!on()) return;
    if (this.game.isGameOver()) return this.settle("");
    const [{ move, score, looked }] = await Promise.all([this.ask(), wait(this.calm ? 0 : 260)]);
    if (!on() || !move) return;
    const reply = this.game.move(move), pawns = Math.abs(score) / 100;
    this.set({ last: [reply.from, reply.to], fen: this.game.fen() });
    await this.animate(reply);
    if (!on()) return;
    const view = pawns > 9000 ? (score > 0 ? "It sees a checkmate." : "It knows it’s lost.") : pawns < 0.5 ? "It thinks the game is even." : `It thinks it’s ${score > 0 ? "ahead" : "behind"} by ${pawns.toFixed(1)} pawns.`;
    this.settle(`It played ${reply.san} after trying ${looked.toLocaleString("en")} moves. ${view}`);
  }

  private settle(thought: string) {
    const g = this.game;
    const status = g.isCheckmate() ? (g.turn() === "b" ? "Checkmate. You won." : "Checkmate. It got you.") : g.isDraw() ? "A draw" : g.inCheck() ? "You’re in check" : "Your move";
    const moves = g.history({ verbose: true }), last = moves.at(-1);
    this.set({ thinking: false, status, thought, from: null, targets: [], last: last ? [last.from, last.to] : null, fen: g.fen(), canUndo: moves.length > 0 });
    this.mark();
  }

  /** Keyboard focus on a square. */
  point(square: Square | null) { this.focus = square; this.mark(); }

  private mark() {
    const { from, targets, last, phase } = this.state;
    const king = phase === "play" && this.game.inCheck() ? this.game.board().flat().find((p) => p?.type === "k" && p.color === this.game.turn())?.square : null;
    this.scene?.setMarks({
      selected: from, last: phase === "play" ? last : null, focus: phase === "play" ? this.focus : null, check: king,
      targets: targets.map((square) => ({ square, capture: !!this.game.get(square) })),
    });
  }
  pick(x: number, y: number) { return this.scene?.pick(x, y) ?? null; }
  /** Whether a click on this square would do something. */
  useful(square: Square | null) {
    const { phase, thinking, targets } = this.state;
    return !!square && phase === "play" && !thinking && !this.game.isGameOver() && (targets.includes(square) || this.game.get(square)?.color === "w");
  }

  close() {
    this.closed = true;
    this.turn++;
    this.worker?.terminate();
    this.scene?.dispose();
    this.scene = null;
  }
}
