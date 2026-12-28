"use client";
import { MotionConfig, motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const nameY = useTransform(scrollYProgress, [0, 1], ["0%", "70%"]);
  const manY = useTransform(scrollYProgress, [0, 1], ["0%", "12%"]);

  return (
    <MotionConfig reducedMotion="user">
      <header ref={ref} className="relative h-svh max-h-[1000px] min-h-[600px] overflow-hidden bg-studio text-bone">
        <div className="absolute inset-0 bg-[radial-gradient(58%_62%_at_50%_52%,#80868a_0%,#474b4e_38%,#212325_72%,#141517_100%)]" />

        <nav aria-label="Main" className="absolute inset-x-0 top-0 z-20 flex justify-between px-5 py-4 text-[0.9375rem] sm:px-8 sm:py-6">
          <a href="https://github.com/caphefalumi" className="py-2.5 hover:underline max-[380px]:hidden">caphefalumi</a>
          <div className="flex gap-6 sm:gap-8">
            <a href="#work" className="py-2.5 hover:underline">Work</a>
            <a href="#about" className="py-2.5 hover:underline">Experience</a>
            <a href="#contact" className="py-2.5 hover:underline">Contact</a>
          </div>
        </nav>

        <motion.h1 style={{ y: nameY }} className="absolute inset-x-0 top-[11%] text-center font-semibold sm:top-[11%]">
          <span className="rise block pr-[0.045em] text-[23.5vw] leading-[0.86] tracking-[-0.045em] whitespace-nowrap sm:text-[14.9vw] sm:leading-none">
            Dang Duy <br className="sm:hidden" />Toan
          </span>
        </motion.h1>

        <motion.div style={{ y: manY }} className="absolute inset-x-0 bottom-0 flex h-[68%] justify-center sm:h-[73%]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/toan.webp" width={699} height={856} fetchPriority="high" alt="Toan, in glasses and a dark green polo shirt, arms crossed" className="appear h-full w-auto max-w-none" />
        </motion.div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-studio via-studio/55 to-transparent sm:h-1/3 sm:via-studio/30" />
        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col gap-3 px-5 pb-7 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:pb-9">
          <p className="max-w-[24ch] text-2xl leading-[1.15] font-medium tracking-[-0.025em] text-balance lg:text-[1.75rem]">Software developer in Ho Chi Minh City</p>
          <p className="max-w-[30ch] text-[0.9375rem] leading-normal text-balance text-bone/85 sm:text-right">Joining Endava as a junior developer in January 2027</p>
        </div>
      </header>
    </MotionConfig>
  );
}
