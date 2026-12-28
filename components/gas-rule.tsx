"use client";
import { useEffect, useRef, useState } from "react";

const LIMIT = 100, TOP = 200;

/** One rule from the smart home, with the sensor in the visitor's hand. */
export function GasRule() {
  const [gas, setGas] = useState(31); // what the dashboard in the demo reads
  const on = gas > LIMIT, blades = useRef<SVGGElement>(null), spin = useRef({ angle: 20, speed: 0 });

  // A fan takes a moment to get going, and another to stop.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, last = performance.now();
    const turn = (now: number) => {
      const s = spin.current, dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      s.speed += ((on ? 620 : 0) - s.speed) * (1 - Math.exp(-dt * (on ? 1.6 : 1.1)));
      s.angle = (s.angle + s.speed * dt) % 360;
      blades.current?.setAttribute("transform", `rotate(${s.angle.toFixed(2)})`);
      if (on || s.speed > 2) raf = requestAnimationFrame(turn);
    };
    raf = requestAnimationFrame(turn);
    return () => cancelAnimationFrame(raf);
  }, [on]);

  return (
    <div className="rule-demo" data-on={on || undefined}>
      <h2 className="title big">When gas goes above 100, turn on the fan.</h2>
      <svg className="fan" viewBox="-50 -50 100 100" aria-hidden="true">
        <g ref={blades} transform="rotate(20)">{[0, 120, 240].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 0C5 -13 29 -19 25 -41C22 -51 -11 -50 -15 -33C-18 -20 -5 -11 0 0Z" />)}</g>
        <circle r="8" />
      </svg>
      <div className="dial">
        <label htmlFor="gas">Gas in the room <output htmlFor="gas">{gas} ppm</output></label>
        <input id="gas" type="range" min={0} max={TOP} value={gas} onChange={(e) => setGas(Number(e.target.value))} style={{ "--at": `${(gas / TOP) * 100}%` } as React.CSSProperties} />
        <p role="status">{on ? "The fan is on" : "The fan is off"}</p>
      </div>
    </div>
  );
}
