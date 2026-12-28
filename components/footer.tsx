"use client";
import { useEffect, useState } from "react";
import { email } from "@/lib/content";

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" });

export function Footer() {
  const [time, setTime] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const tick = () => setTime(clock.format(new Date()));
    const start = setTimeout(tick, 0), id = setInterval(tick, 10_000);
    return () => { clearTimeout(start); clearInterval(id); };
  }, []);

  return (
    <footer id="contact" className="bg-studio pt-24 pb-9 text-bone lg:pt-40">
      <div className="shell">
        <h2 className="text-2xl font-medium tracking-[-0.025em] sm:text-3xl">Have a project, a question, or a chess opening to try on me?</h2>
        <a href={`mailto:${email}`} className="mt-6 block text-[clamp(1.35rem,6.9vw,5.9rem)] leading-tight font-semibold tracking-[-0.05em] underline decoration-bone/25 decoration-1 underline-offset-[0.14em] transition-colors hover:decoration-bone">{email}</a>
        <div className="mt-24 flex flex-wrap items-center gap-x-8 gap-y-3 lg:mt-40">
          <button type="button" className="btn bg-bone text-studio" onClick={async () => {
            try { await navigator.clipboard.writeText(email); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the address is on screen */ }
          }}><span aria-live="polite">{copied ? "Email copied" : "Copy email"}</span></button>
          <a className="link py-2.5" href="https://github.com/caphefalumi">GitHub</a>
          <a className="link py-2.5" href="https://linkedin.com/in/caphefalumi">LinkedIn</a>
          <p className="text-bone/75 sm:ml-auto">Ho Chi Minh City{time && `, ${time}`}</p>
        </div>
      </div>
    </footer>
  );
}
