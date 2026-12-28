"use client";
import { type MotionValue, motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

function Word({ children, at, progress }: { children: string; at: [number, number]; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, at, [0.16, 1]);
  return <motion.span style={{ opacity }} className="motion-reduce:opacity-100!">{children} </motion.span>;
}

/** The words fill in as you scroll past them. */
export function Statement({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.5"] });
  const words = text.split(" ");
  return (
    <section className="shell py-28 lg:py-48">
      <p ref={ref} className="max-w-[23ch] text-[clamp(2.1rem,5.2vw,4.75rem)] leading-[1.04] font-semibold tracking-[-0.04em]">
        {words.map((w, i) => (
          <Word key={i} progress={scrollYProgress} at={[i / words.length, Math.min(1, (i + 3) / words.length)]}>{w}</Word>
        ))}
      </p>
    </section>
  );
}
