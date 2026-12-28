"use client";
import { useEffect, useState } from "react";
import { email } from "@/lib/content";

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" });

export function Closing() {
  const [copied, setCopied] = useState(false), [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => setTime(clock.format(new Date()));
    const first = setTimeout(tick, 0), id = setInterval(tick, 15_000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(email); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { /* the address is right above */ }
  };
  return (
    <footer id="contact" className="closing">
      <picture>
        <source media="(max-aspect-ratio: 19/20)" srcSet="/board/dusk-tall.webp" width={1080} height={2000} />
        <img src="/board/dusk-wide.webp" width={2400} height={1440} loading="lazy" decoding="async" alt="The same board at dusk, seen from Black’s side. White has moved one pawn." />
      </picture>
      <div className="wrap">
        <h2>Your move</h2>
        <p className="address"><a href={`mailto:${email}`}>{email}</a></p>
        <div className="row">
          <button type="button" className="button light" onClick={copy}><span aria-live="polite">{copied ? "Address copied" : "Copy address"}</span></button>
          <a className="link" href="https://github.com/caphefalumi">GitHub</a>
          <a className="link" href="https://linkedin.com/in/caphefalumi">LinkedIn</a>
        </div>
      </div>
      <p className="wrap small">
        <span>Ho Chi Minh City{time && `, ${time} now`}</span>
        <span>Chess set by <a href="https://polyhaven.com/a/chess_set">Riley Queen, Poly Haven</a>. Chess rules by <a href="https://github.com/jhlywa/chess.js">chess.js</a>.</span>
      </p>
    </footer>
  );
}
