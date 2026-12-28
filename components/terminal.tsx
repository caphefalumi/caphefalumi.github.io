"use client";
import { useEffect, useRef, useState } from "react";
import sessions from "@/lib/canvas-cli.json";

/* What the published tool printed for a made-up student, captured from canvaslms-cli 1.13.0. */
const SESSIONS = sessions as { command: string; lines: [string, string][][] }[];
const INSTALL = "npm i -g canvaslms-cli";

export function Terminal() {
  const box = useRef<HTMLDivElement>(null), screen = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState({ n: 0, step: Infinity }); // the finished screen, until it plays
  const [copied, setCopied] = useState(false);
  const { command, lines } = SESSIONS[run.n];
  const typed = Math.min(command.length, run.step), printed = Math.max(0, run.step - command.length - 6);
  const over = printed >= lines.length;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sight = new IntersectionObserver(([e]) => { if (e.isIntersecting) { sight.disconnect(); setRun({ n: 0, step: 0 }); } }, { threshold: 0.55 });
    sight.observe(box.current!);
    return () => sight.disconnect();
  }, []);
  useEffect(() => {
    if (over) return;
    const id = setTimeout(() => setRun((r) => ({ ...r, step: r.step + 1 })), run.step < command.length ? 34 : 42);
    return () => clearTimeout(id);
  }, [run.step, over, command.length]);

  const start = (n: number) => {
    screen.current?.scrollTo(0, 0);
    setRun({ n, step: matchMedia("(prefers-reduced-motion: reduce)").matches ? Infinity : 0 });
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(INSTALL); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { /* the command is on the button */ }
  };

  return (
    <div ref={box} className="terminal">
      <div className="keys" role="group" aria-label="Commands to run">
        {SESSIONS.map((s, i) => <button key={s.command} type="button" aria-pressed={i === run.n} onClick={() => start(i)}>{s.command}</button>)}
      </div>
      <div ref={screen} className="screen" tabIndex={0} role="region" aria-label={`Output of ${command}`}>
        <pre><span className="g">$</span> {command.slice(0, typed)}{typed < command.length && <i className="caret" />}{"\n\n"}{lines.map((l, i) => (
          <span key={i} className={i < printed ? undefined : "wait"}>{l.map(([c, t], j) => (c ? <span key={j} className={c}>{t}</span> : t))}{"\n"}</span>
        ))}</pre>
      </div>
      <button type="button" className="install" onClick={copy}><code>{INSTALL}</code> <span aria-live="polite">{copied ? "Copied" : "Copy"}</span></button>
    </div>
  );
}
