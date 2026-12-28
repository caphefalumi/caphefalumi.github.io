"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { RepCounter } from "@/lib/rep-counter";

const SPAN = 7000; // ms of movement shown on the watch
const lift = (t: number, from: number, len: number, top: number) =>
  t < from || t > from + len ? 0 : (top * (1 - Math.cos(((t - from) / len) * 2 * Math.PI))) / 2;
// Three clean reps and a half one, then it is the visitor's turn.
const intro = (t: number) => lift(t, 400, 1400, 1) + lift(t, 1950, 1400, 0.96) + lift(t, 3500, 1450, 1) + lift(t, 5150, 1300, 0.56);
const INTRO_END = 6700;

export function VoocTile() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const live = useRef({ counter: new RepCounter(), y: 0, up: false, mode: "wait" as "wait" | "intro" | "you" });
  const [screen, setScreen] = useState({ text: "0", unsure: false, you: false });
  const [held, setHeld] = useState(false);

  useEffect(() => {
    const el = canvas.current!, ctx = el.getContext("2d")!, s = live.current;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let trail: { t: number; y: number }[] = [], last = 0, began = 0, raf = 0, seen = "";

    const frame = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      if (s.mode === "intro") {
        began ||= now;
        s.y = intro(now - began);
        if (now - began > INTRO_END) s.mode = "you";
      } else s.y += ((s.up ? 1 : 0) - s.y) * (1 - Math.exp(-dt / 170));
      s.counter.push(s.y, now);
      trail.push({ t: now, y: s.y });
      trail = trail.filter((p) => now - p.t < SPAN);

      const key = s.counter.text + s.mode;
      if (key !== seen) { seen = key; setScreen({ text: s.counter.text, unsure: s.counter.unsure, you: s.mode === "you" }); }

      const w = el.clientWidth, h = el.clientHeight, dpr = Math.min(devicePixelRatio, 2);
      if (el.width !== Math.round(w * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "#ff5d73"; ctx.lineWidth = 2.5; ctx.lineJoin = ctx.lineCap = "round";
      ctx.beginPath();
      for (const p of trail) ctx.lineTo(w - 4 - ((now - p.t) / SPAN) * w, h - 4 - p.y * (h - 8));
      ctx.stroke();
      raf = requestAnimationFrame(frame);
    };
    const watch = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (!e.isIntersecting) return;
      if (s.mode === "wait") s.mode = calm ? "you" : "intro";
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }, { threshold: 0.35 });
    watch.observe(box.current!);
    return () => { watch.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  const first = useRef(true);
  const press = useCallback((up: boolean) => {
    const s = live.current;
    if (up && first.current) { first.current = false; s.counter = new RepCounter(); s.mode = "you"; s.y = 0; }
    s.up = up;
    setHeld(up);
  }, []);

  return (
    <div ref={box} className="grid items-center gap-10 bg-vooc px-6 pt-10 pb-12 text-white sm:px-12 lg:h-[620px] lg:grid-cols-[1.15fr_1fr] lg:gap-6 lg:py-0 lg:pl-16">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/vooc-phones.webp" width={848} height={696} loading="lazy" alt="Three VoocHealth phone screens: workout history, today’s summary and meals" className="mx-auto w-full max-w-[560px]" />

      <div className="flex flex-col items-center gap-14 max-lg:pt-12">
        <div className="relative w-[min(300px,74vw)]">
          <div aria-hidden className="absolute -top-12 -bottom-8 left-[17%] right-[17%] rounded-[2.25rem] bg-[#3c1019]" />
          <div className="relative flex aspect-[1/1.08] flex-col items-center rounded-[4.2rem] bg-black px-7 pt-8 pb-7 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.7),inset_0_0_0_3px_#3b3b3e]">
            <p className="font-semibold">Chest press</p>
            <p role="status" className="mt-2 flex flex-1 flex-col items-center justify-center">
              <span className="text-[5.75rem] leading-[0.85] font-semibold tracking-[-0.05em] tabular-nums">{screen.text}</span>
              <span className={`mt-3 text-[0.9375rem] ${screen.unsure ? "text-[#ff8b9b]" : "text-white/65"}`}>
                {screen.unsure ? "Was that a whole rep?" : screen.you && screen.text === "0" ? "Your turn" : screen.text === "1" ? "rep" : "reps"}
              </span>
            </p>
            <canvas ref={canvas} aria-hidden className="h-12 w-full" />
          </div>
        </div>
        <div className="relative flex flex-col items-center gap-3">
          <button
            type="button"
            className={`btn min-h-12 touch-none px-7 select-none ${held ? "bg-white/85" : "bg-white"} text-[#5d1522]`}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press(true); }}
            onPointerUp={() => press(false)}
            onPointerCancel={() => press(false)}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); press(true); } }}
            onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") press(false); }}
            onBlur={() => press(false)}
          >
            {held ? "Release to lower" : "Hold to lift"}
          </button>
          <p className="max-w-[34ch] text-center text-[0.9375rem] text-white/85">Let go early and it won’t pretend to be sure. This demo is a small script, not the network itself.</p>
        </div>
      </div>
    </div>
  );
}
