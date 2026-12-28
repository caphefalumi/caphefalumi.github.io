"use client";
import type { Square } from "chess.js";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { FlatBoard } from "./flat-board";
import { type Snapshot, Table, OPENING } from "./table";

const FIRST: Snapshot = {
  phase: "still", live: false, flat: false, paused: false, thinking: false, status: "", thought: "",
  fen: OPENING, from: null, targets: [], last: null, canUndo: false,
};
const none = () => () => {};
const first = () => FIRST;

export function Hero() {
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const panel = useRef<HTMLHeadingElement>(null), start = useRef<HTMLButtonElement>(null);
  const [table, setTable] = useState<Table | null>(null);
  const s = useSyncExternalStore(table?.subscribe ?? none, table?.snapshot ?? first, first);
  const playing = s.phase === "play";

  useEffect(() => {
    const el = box.current!, t = new Table(canvas.current!, el);
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    // The picture is already there. The live board comes once the page has settled.
    const begin = () => { if (!save) void t.load().then((ok) => { if (ok) void t.show(); }); };
    const idle = "requestIdleCallback" in window ? requestIdleCallback(begin, { timeout: 2500 }) : (setTimeout(begin, 600) as unknown as number);
    const size = new ResizeObserver(() => void t.resize()), sight = new IntersectionObserver(([e]) => t.watch(e.isIntersecting), { rootMargin: "200px" });
    size.observe(el);
    sight.observe(el);
    document.addEventListener("visibilitychange", t.catchUp);
    const ready = setTimeout(() => setTable(t), 0);
    return () => {
      clearTimeout(ready);
      if ("cancelIdleCallback" in window) cancelIdleCallback(idle); else clearTimeout(idle);
      size.disconnect();
      sight.disconnect();
      document.removeEventListener("visibilitychange", t.catchUp);
      t.close();
      setTable(null);
    };
  }, []);

  useEffect(() => {
    if (!playing || !table) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { void table.leave(); start.current?.focus({ preventScroll: true }); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [playing, table]);

  const sit = () => {
    box.current?.scrollIntoView({ block: "start" });
    void table?.sit();
    requestAnimationFrame(() => panel.current?.focus({ preventScroll: true }));
  };
  const leave = () => { void table?.leave(); requestAnimationFrame(() => start.current?.focus({ preventScroll: true })); };

  return (
    <header ref={box} id="top" className="hero" data-playing={playing || undefined}>
      <picture className="hero-still">
        <source media="(max-aspect-ratio: 19/20) and (min-aspect-ratio: 1/2)" srcSet="/board/day-mid.webp" width={1180} height={1698} />
        <source media="(max-aspect-ratio: 19/20)" srcSet="/board/day-tall.webp" width={1080} height={2160} />
        <img src="/board/day-wide.webp" srcSet="/board/day-wide.webp 1440w, /board/day-wide-2x.webp 2560w" sizes="max(100vw, 160svh)" width={1440} height={900} fetchPriority="high" alt="A marble chessboard in window light, set to Paul Morphy’s Opera Game of 1858" />
      </picture>
      <canvas
        ref={canvas} aria-hidden="true" className="hero-live" data-on={s.live || undefined}
        onClick={(e) => { const sq = table?.pick(e.clientX, e.clientY); if (sq) void table?.choose(sq); }}
        onPointerMove={(e) => { if (playing && e.pointerType === "mouse") e.currentTarget.style.cursor = table?.useful(table.pick(e.clientX, e.clientY)) ? "pointer" : ""; }}
      />

      <nav aria-label="Main" className="hero-nav">
        <a href="#top" className="name"><span>Dang Duy </span>Toan</a>
        <a href="#work">Work</a>
        <a href="#experience">Experience</a>
        <a href="#contact">Contact</a>
      </nav>

      <div className="hero-words" inert={playing}>
        <h1>I’m Toan, a&nbsp;software <span>developer <span className="turn">in</span></span> Ho&nbsp;Chi&nbsp;Minh&nbsp;City</h1>
        <p>This is <a href="https://github.com/caphefalumi/Chess">the chess engine</a> I wrote in my first semester, playing itself from Morphy’s Opera Game (1858). Take over and it plays you.</p>
      </div>
      <div className="hero-actions" inert={playing}>
        <button ref={start} type="button" className="button" onClick={sit}>Play white</button>
        <a href="#work" className="button quiet">See my work</a>
      </div>
      {s.phase === "show" && s.live && (
        <button type="button" className="hero-pause" aria-label={s.paused ? "Let the engine play on" : "Pause the game"} onClick={() => table?.pause(!s.paused)}>
          <svg viewBox="0 0 16 16" aria-hidden="true">{s.paused ? <path d="M3.500 1.500v13l11-6.500z" /> : <path d="M2.500 1.500h4v13h-4zM9.500 1.500h4v13h-4z" />}</svg>
        </button>
      )}

      <section className="hero-panel" aria-label="Chess game" inert={!playing}>
        <div role="status">
          <h2 ref={panel} tabIndex={-1}>{s.status || "\u00a0"}</h2>
          <p>{s.thought || "\u00a0"}</p>
        </div>
        <div className="row">
          <button type="button" className="button" onClick={leave}>Leave game</button>
          <button type="button" className="button quiet" disabled={!s.canUndo} onClick={() => table?.undo()}>Take back</button>
          <button type="button" className="button quiet" disabled={!s.canUndo} onClick={() => void table?.again()}>Start over</button>
        </div>
      </section>

      {playing && (
        <FlatBoard
          fen={s.fen} from={s.from} targets={s.targets} last={s.last} seen={s.flat}
          onChoose={(sq: Square) => void table?.choose(sq)} onPoint={(sq) => table?.point(sq)}
        />
      )}
    </header>
  );
}
