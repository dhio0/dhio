"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import type { Profile } from "@/lib/types";
import { LogStream } from "./LogStream";
import { RadialMenu, type RadialItem } from "./RadialMenu";
import { SubjectPhoto } from "./SubjectPhoto";
import { MaskLines, ease } from "./motion";

/**
 * First screen, sized to the viewport so nothing important needs a scroll:
 * name and headline on the left, the "What I do" launcher in the middle,
 * the photo and a few facts on the right.
 */
export function Hero({ profile, menu }: { profile: Profile; menu: RadialItem[] }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const nameY = useTransform(scrollYProgress, [0, 1], ["0%", "22%"]);
  const fade = useTransform(scrollYProgress, [0, 0.6], [1, 0]);

  const [first, last] = profile.name.split(" ");
  const facts: [string, React.ReactNode][] = [
    [
      "Status",
      <span key="s" className="inline-flex items-center gap-2">
        <span className="pulse-dot inline-block h-2 w-2 rounded-full bg-accent" />
        {profile.status}
      </span>,
    ],
    ["Program", `${profile.program}, ${profile.university} · sem 5`],
    ["Based in", profile.location],
  ];

  return (
    <section id="top" ref={ref} className="relative flex min-h-svh flex-col overflow-hidden pt-20 pb-5 md:pt-24">
      <motion.div style={{ opacity: fade }} className="absolute inset-0">
        <LogStream />
      </motion.div>

      <div className="shell relative flex flex-1 flex-col">
        <motion.div
          className="flex items-center justify-between gap-4 border-b border-line pb-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.1 }}
        >
          <span className="label">Case file · DP-2026</span>
          <span className="label hidden sm:inline">{profile.focus.join(" · ")}</span>
        </motion.div>

        <div className="grid flex-1 content-center gap-x-10 gap-y-8 py-6 lg:grid-cols-[minmax(0,1.35fr)_auto_minmax(0,0.8fr)] lg:grid-rows-[1fr_auto] lg:gap-y-6 lg:py-5">
          {/* Name + headline */}
          <div className="lg:col-start-1 lg:row-start-1 lg:self-center">
            <motion.h1
              style={{ y: nameY }}
              className="font-display text-[min(19vw,17vh)] leading-[0.82] font-extrabold tracking-[-0.055em] [font-stretch:88%] lg:text-[min(10.5vw,22vh)]"
            >
              <MaskLines
                onLoad
                delay={0.15}
                lines={[
                  first,
                  <>
                    {last}
                    <span className="text-accent">.</span>
                  </>,
                ]}
              />
            </motion.h1>
            {/* outer element fades on scroll, inner one animates in: kept apart so they never fight over opacity */}
            <motion.div style={{ opacity: fade }}>
              <motion.p
                className="mt-6 max-w-xl text-[1.02rem] leading-snug font-medium tracking-[-0.01em] text-balance lg:mt-8 lg:text-[clamp(1rem,1.3vw,1.3rem)]"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.9, ease, delay: 0.55 }}
              >
                {profile.headline}
              </motion.p>
            </motion.div>
          </div>

          {/* Launcher */}
          <motion.div
            className="flex flex-col items-center gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, ease, delay: 0.9 }}
          >
            <RadialMenu items={menu} />
            <p className="max-w-[13rem] text-center font-mono text-[0.66rem] leading-snug tracking-[0.06em] text-ink-3 uppercase">
              Short on time? Jump straight to any section.
            </p>
          </motion.div>

          {/* Photo + facts; side by side on phones, stacked in the right column on desktop */}
          <div className="flex items-end gap-5 lg:contents">
            <div className="lg:col-start-3 lg:row-start-1 lg:w-[min(100%,32vh)] lg:self-center lg:justify-self-end">
              <SubjectPhoto name={profile.fullName} />
            </div>
            <motion.div
              style={{ opacity: fade }}
              className="min-w-0 flex-1 lg:col-start-3 lg:row-start-2 lg:w-[min(100%,32vh)] lg:justify-self-end"
            >
              <motion.dl
                className="grid grid-cols-[4.6rem_1fr] border-t border-line text-[0.82rem] lg:text-[0.86rem]"
                initial="hidden"
                animate="show"
                variants={{ show: { transition: { staggerChildren: 0.06, delayChildren: 0.8 } } }}
              >
                {facts.map(([k, v]) => (
                  <motion.div
                    key={k}
                    className="col-span-2 grid grid-cols-subgrid border-b border-line py-2"
                    variants={{ hidden: { opacity: 0, x: -8 }, show: { opacity: 1, x: 0, transition: { duration: 0.5, ease } } }}
                  >
                    <dt className="label pt-0.5">{k}</dt>
                    <dd className="text-ink">{v}</dd>
                  </motion.div>
                ))}
              </motion.dl>
            </motion.div>
          </div>

          {/* Toolbox */}
          <motion.div style={{ opacity: fade }} className="lg:col-start-1 lg:row-start-2 lg:self-end">
            <motion.div
              className="flex flex-wrap items-center gap-1.5"
              initial="hidden"
              animate="show"
              variants={{ show: { transition: { staggerChildren: 0.04, delayChildren: 0.85 } } }}
            >
              <span className="label mr-2">Toolbox</span>
              {profile.tools.map((t) => (
                <motion.span
                  key={t}
                  className="border border-line bg-paper/60 px-2 py-0.5 font-mono text-[0.72rem] text-ink-2"
                  variants={{ hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease } } }}
                >
                  {t}
                </motion.span>
              ))}
            </motion.div>
          </motion.div>
        </div>

        <a href="#profile" className="hx flex w-fit items-center gap-3 self-center text-ink-3 hover:text-ink lg:self-start">
          <span className="relative block h-7 w-px overflow-hidden bg-line">
            <motion.span
              className="absolute inset-x-0 top-0 h-3 bg-accent"
              animate={{ y: ["-100%", "250%"] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            />
          </span>
          <span className="label">or scroll to read the whole file</span>
        </a>
      </div>
    </section>
  );
}
