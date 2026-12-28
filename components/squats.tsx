"use client";
import { useEffect, useRef, useState } from "react";
import data from "@/lib/squats.json";

/* A real set from the MM-Fit recordings, and what IMU-RepNet counted. From model/stream_vectors.json in
   github.com/caphefalumi/imu-repnet: 34 pieces of half a second, with the count shown after each. */
const N = data.lead.length;
const line = (v: number[]) => `M${v.map((y, x) => `${x} ${y}`).join("L")}`;
const LEAD = line(data.lead), REST = data.rest.map(line);
const REPS = data.counts.flatMap((n, i) => (n !== (data.counts[i - 1] ?? 0) ? [{ n, at: (i + 1) / data.counts.length }] : []));
const TOTAL = data.counts.at(-1)!;
const countAt = (p: number) => (p <= 0 ? 0 : data.counts[Math.min(data.counts.length, Math.floor(p * data.counts.length + 1e-6)) - 1] ?? 0);

function Traces({ played }: { played?: boolean }) {
  return (
    <svg viewBox={`0 0 ${N - 1} 1000`} preserveAspectRatio="none" aria-hidden="true" className={played ? "played" : undefined}>
      {REST.map((d, i) => <path key={i} d={d} />)}
      <path d={LEAD} className="lead-line" />
    </svg>
  );
}

/** Scrolling plays the set. Without script or motion the finished set is simply there. */
export function Squats() {
  const box = useRef<HTMLElement>(null);
  const [count, setCount] = useState(TOTAL);

  useEffect(() => {
    const el = box.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.scroll = "";
    let raf = 0, near = false;
    const read = () => {
      raf = 0;
      const { top, height } = el.getBoundingClientRect(), way = height - innerHeight;
      const p = Math.min(1, Math.max(0, (-top / way - 0.04) / 0.8));
      el.style.setProperty("--p", p.toFixed(4));
      setCount(countAt(p));
    };
    const move = () => { if (near) raf ||= requestAnimationFrame(read); };
    const sight = new IntersectionObserver(([e]) => { near = e.isIntersecting; read(); }, { rootMargin: "50% 0px" });
    sight.observe(el);
    addEventListener("scroll", move, { passive: true });
    addEventListener("resize", move);
    return () => { cancelAnimationFrame(raf); sight.disconnect(); removeEventListener("scroll", move); removeEventListener("resize", move); };
  }, []);

  return (
    <section ref={box} className="squats" aria-labelledby="squats">
      <div className="stage">
        <div className="wrap head">
          <div>
            <h2 id="squats" className="title">Ten squats, as a watch feels them</h2>
            <p className="lead">This is a real set: 17 seconds of movement from someone’s wrist. My network reads it half a second at a time and counts along.</p>
          </div>
          <p className="tally"><b>{count}</b> <span>{count === 1 ? "rep" : "reps"}</span></p>
          <p className="sr-only">The network counted {TOTAL} of {TOTAL} squats.</p>
        </div>
        <div className="trace" aria-hidden="true">
          <Traces />
          <Traces played />
          <i className="needle" />
          <ol>{REPS.map((r) => <li key={r.n} style={{ left: `${r.at * 100}%` }} data-done={count >= r.n || undefined}>{r.n}</li>)}</ol>
        </div>
        <p className="wrap note">Red line: up-and-down acceleration. Recording: <a href="https://mmfit.github.io/">MM-Fit</a> by Strömbäck, Huang and Radu.</p>
      </div>
    </section>
  );
}
