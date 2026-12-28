"use client";
import { useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";

const COMMAND = "canvas grades cloud";
// From the screenshot in the Canvas-CLI README.
const ROWS = [
  ["Assignment 1a", "5.0/5"],
  ["Assignment 2", "12.5/15"],
  ["Assignment 3", "17.5/20"],
  ["Week 9: AWS Lambda lab", "0.4/0.5"],
  ["MCQ 1", "56.0/60"],
  ["MCQ 2", "48.9/60"],
];
const TOTAL = COMMAND.length + 6 + ROWS.length * 2;

export function TerminalTile() {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const [n, setN] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!seen) return;
    const step = matchMedia("(prefers-reduced-motion: reduce)").matches ? TOTAL : 1;
    const id = setInterval(() => setN((t) => { if (t >= TOTAL) clearInterval(id); return Math.min(TOTAL, t + step); }), 65);
    return () => clearInterval(id);
  }, [seen]);

  const typed = COMMAND.slice(0, n);
  const out = n - COMMAND.length - 4;
  const show = (on: boolean) => (on ? "" : "invisible");

  return (
    <div ref={ref} className="flex h-full flex-col bg-[#282c34] p-5 font-mono text-[clamp(0.75rem,1.5vw,0.9375rem)] leading-[1.85] text-[#dfe3ea] sm:p-9">
      <p><span className="text-[#98c379]">$ </span>{typed}{n < COMMAND.length && <span className="caret">▌</span>}</p>
      <div className={`mt-3 ${show(out > 0)}`}>
        <p className="text-[#56b6c2]">Cloud Computing Architecture</p>
        <p>Final score <span className="text-[#98c379]">88.29%</span>, High Distinction</p>
      </div>
      <table className="mt-4 w-full border-collapse">
        <thead className={show(out > 1)}>
          <tr className="text-left text-[#56b6c2]"><th className="border-b border-white/20 py-1 font-normal">Assignment</th><th className="border-b border-white/20 py-1 text-right font-normal">Score</th></tr>
        </thead>
        <tbody>
          {ROWS.map(([name, score], i) => (
            <tr key={name} className={`${show(out > 2 + i * 2)} ${i > 3 ? "max-sm:hidden" : ""}`}><td>{name}</td><td className="text-right text-[#98c379]">{score}</td></tr>
          ))}
        </tbody>
      </table>
      <button
        type="button"
        className="btn mt-6 self-start lg:mt-auto bg-white/10 font-mono hover:bg-white/15"
        onClick={async () => {
          try { await navigator.clipboard.writeText("npm i -g canvaslms-cli"); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked: the command is on the button */ }
        }}
      >
        <span aria-live="polite">{copied ? "Copied" : "npm i -g canvaslms-cli"}</span>
      </button>
    </div>
  );
}
