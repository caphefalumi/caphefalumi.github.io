/* Runs the chess table in the opening. It has three phases:
   "still" (only the picture), "show" (the engine plays itself) and "play" (the visitor has White).
   React reads it through subscribe() and snapshot(). The 3D scene is loaded after the page. */
import { Chess, type Move, type Square } from "chess.js";
import type { Answer, Question } from "@/lib/chess/worker";
import type { BoardScene, Step } from "./scene";

/** Paul Morphy vs. Duke Karl & Count Isouard (Paris, 1858) after 12... Rd8, White to move. The still shows it too. */
export const OPENING = "3rkb1r/p2nqppp/5n2/1B2p1B1/4P3/1Q6/PPP2PPP/2KR3R w k - 3 13";
const LONGEST_SHOW = 90; // half-moves, then a new game
/** How long a move takes, in milliseconds. The show is calm. A visitor should never have to wait for it. */
const TIME = { show: 720, visitor: 380, reply: 520 };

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
  private behind = false; // the game went on while nobody was looking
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

  private engine() {
    if (this.worker) return this.worker;
    const worker = this.worker = new Worker(new URL("../../lib/chess/worker.ts", import.meta.url), { type: "module" });
    // One that could not load is of no use. The next question starts another.
    worker.addEventListener("error", () => { worker.terminate(); if (this.worker === worker) this.worker = null; });
    return worker;
  }
  /** The engine's move in the present position. Null if the engine could not be loaded. */
  private ask(spread = 0): Promise<Answer | null> {
    const question: Question = { id: ++this.asked, fen: this.game.fen(), spread }, worker = this.engine();
    return new Promise((answer) => {
      const hear = ({ data }: MessageEvent<Answer>) => { if (data.id === question.id) { done(); answer(data); } };
      const fail = () => { done(); answer(null); };
      const done = () => { worker.removeEventListener("message", hear); worker.removeEventListener("error", fail); };
      worker.addEventListener("message", hear);
      worker.addEventListener("error", fail);
      worker.postMessage(question);
    });
  }

  private async animate(move: Move, time: number) { await this.scene?.play(steps(move), this.calm ? 0 : time); }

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
      if (this.state.paused) { await wait(300); continue; }
      if (this.game.isGameOver() || this.game.moveNumber() * 2 > LONGEST_SHOW) {
        await wait(2400);
        if (!on()) return;
        this.game.load(OPENING);
        this.set({ last: null });
        this.mark();
        if (this.away()) this.behind = true; else void this.scene?.setUp(OPENING, this.calm ? 0 : 1200);
        await wait(1800);
        continue;
      }
      const found = await this.ask(30);
      if (!on() || !found?.move) return;
      const played = this.game.move(found.move);
      this.set({ last: [played.from, played.to], thought: `${played.color === "w" ? "White" : "Black"} played ${played.san}` });
      // Out of sight only the game goes on. Nothing is drawn, and nothing waits for a picture.
      if (this.away()) this.behind = true; else void this.animate(played, TIME.show);
      await wait(TIME.show + 1700);
    }
  }
  /** Stops and starts the self-play. */
  pause(paused: boolean) { this.set({ paused }); }
  /** Whether the opening is on screen, or about to be. */
  watch(seen: boolean) { this.seen = seen; this.catchUp(); }
  private away() { return !this.seen || document.hidden; }
  /** Shows the position the game has reached meanwhile. */
  catchUp = () => {
    if (!this.behind || this.away() || this.state.phase !== "show") return;
    this.behind = false;
    this.scene?.setUp(this.game.fen());
  };

  // ---- the visitor plays ----------------------------------------------------------------------

  async sit() {
    const turn = ++this.turn;
    this.engine(); // ready before the first move
    this.behind = false;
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
    if (this.game.isGameOver()) { this.game.load(OPENING); this.scene?.setUp(OPENING, this.calm ? 0 : 1100); }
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
    this.back("Take another look.");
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
    const mine = this.game.move({ from, to: square, promotion: "q" }), over = this.game.isGameOver();
    this.set({ from: null, targets: [], last: [mine.from, mine.to], fen: this.game.fen(), canUndo: true, thinking: true, status: over ? "" : "Thinking" });
    this.mark();
    const answer = over ? null : this.ask(); // it thinks while the piece is still in the air
    await this.animate(mine, TIME.visitor);
    if (!on()) return;
    if (over) return this.settle("");
    const [found] = await Promise.all([answer, wait(this.calm ? 0 : this.scene ? 120 : 260)]);
    if (!on()) return;
    if (!found?.move) {
      this.game.undo();
      return this.back("The engine didn’t load. Check your connection, then move again.");
    }
    const { score, looked } = found, reply = this.game.move(found.move), pawns = Math.abs(score) / 100;
    const landed = this.animate(reply, TIME.reply);
    if (this.game.isGameOver()) { // the last move is seen before it is called
      this.set({ last: [reply.from, reply.to], fen: this.game.fen() });
      this.mark();
      await landed;
      if (!on()) return;
    }
    const view = pawns > 9000 ? (score > 0 ? "It sees a checkmate." : "It knows it’s lost.") : pawns < 0.5 ? "It thinks the game is even." : `It thinks it’s ${score > 0 ? "ahead" : "behind"} by ${pawns.toFixed(1)} pawns.`;
    // The visitor can go on at once, even while the reply is landing.
    this.settle(`It played ${reply.san} after trying ${looked.toLocaleString("en")} moves. ${view}`);
  }

  /** Puts the pieces back to where they were before. */
  private back(thought: string) {
    this.scene?.setUp(this.game.fen(), this.calm ? 0 : TIME.visitor);
    this.settle(thought);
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
