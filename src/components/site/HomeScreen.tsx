"use client";

import { motion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Profile } from "@/lib/types";
import { MaskLines, Reveal, ease } from "../motion";
import { SubjectPhoto } from "../SubjectPhoto";
import { LogStream } from "./LogStream";

export type HeroStat = { n: number; label: string; href: string };

/**
 * The hero, laid out like a case file: my name huge across the top with the
 * photo beside it, then the headline and toolbox on the left and the file's
 * details on the right, under the photo. Access logs drift up behind it, the
 * name "decrypts" when it loads and again when you point at it, and a strip
 * of counts at the bottom opens each section. About and Explore follow.
 */
export function HomeScreen({ profile, stats }: { profile: Profile; stats: HeroStat[] }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const nameY = useTransform(scrollYProgress, [0, 1], ["0%", "22%"]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  const [first, last] = profile.name.split(" ");
  const meta: [string, React.ReactNode][] = [
    [
      "Subject",
      <span key="n" className="font-display font-bold tracking-[-0.01em]">
        {profile.fullName}
      </span>,
    ],
    ["Program", `${profile.program}, ${profile.university}`],
    ["Since", `${profile.since} · semester 5`],
    ["Focus", profile.focus.join(" · ")],
    ["Based in", profile.location],
    [
      "Status",
      <span key="s" className="inline-flex items-center gap-2">
        <span className="pulse-dot inline-block h-2 w-2 rounded-full bg-accent" />
        {profile.status}
      </span>,
    ],
  ];

  return (
    <section ref={ref} className="relative overflow-hidden pt-[96px] pb-10 lg:pt-[84px]">
      <motion.div style={{ opacity: fade }} className="absolute inset-0">
        <LogStream />
      </motion.div>

      <div className="shell relative">
        <Reveal y={0} className="flex items-center justify-between gap-4 border-b border-line pb-2.5">
          <span className="label">Case file · DP-2026</span>
          <span className="label hidden items-center gap-2 md:flex">
            <span className="pulse-dot inline-block h-1.5 w-1.5 rounded-full bg-accent" />
            Live · access.log
          </span>
        </Reveal>

        {/* Name, and the photo beside it */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-10">
          <motion.h1
            style={{ y: nameY }}
            className="name-hit font-display text-[clamp(4.2rem,19vw,17rem)] leading-[0.82] font-extrabold tracking-[-0.055em] [font-stretch:88%] lg:col-span-9 lg:text-[clamp(7.5rem,14.5vw,15rem)]"
          >
            <MaskLines
              onLoad
              delay={0.15}
              lines={[
                <Scramble key="f" text={first} delay={350} />,
                <span key="l">
                  <Scramble text={last} delay={450} />
                  <span className="text-accent">.</span>
                </span>,
              ]}
            />
          </motion.h1>
          <div className="flex items-end gap-5 lg:col-span-3 lg:mt-3 lg:block">
            <div className="w-[min(44vw,15rem)] shrink-0 lg:w-full">
              <SubjectPhoto name={profile.fullName} />
            </div>
            <p className="max-w-[12rem] pb-6 text-[0.85rem] leading-snug text-ink-2 lg:hidden">
              Cybersecurity · {profile.program}, {profile.university}.
            </p>
          </div>
        </div>

        {/* Headline + toolbox, and the file's details under the photo */}
        <div className="mt-10 grid gap-10 md:mt-12 md:grid-cols-12">
          <Reveal delay={0.5} y={16} className="md:col-span-6">
            <p className="text-[1.2rem] leading-snug font-medium tracking-[-0.01em] text-balance md:text-[1.45rem]">{profile.headline}</p>
            <div className="mt-6 flex flex-wrap items-center gap-1.5">
              <span className="label mr-2">Toolbox</span>
              {profile.tools.map((t) => (
                <span key={t} className="rounded-full border border-white/80 bg-white/55 px-2.5 py-0.5 font-mono text-[0.72rem] text-ink-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]">
                  {t}
                </span>
              ))}
            </div>
          </Reveal>

          <motion.dl
            className="glass-flat grid grid-cols-[6.5rem_1fr] rounded-xl bg-white/85 px-4 py-1 text-[0.92rem] md:col-span-6 md:col-start-7 lg:col-span-5 lg:col-start-8"
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.06, delayChildren: 0.7 } } }}
          >
            {meta.map(([k, v]) => (
              <motion.div
                key={k}
                className="col-span-2 grid grid-cols-subgrid border-b border-ink/10 py-2.5 last:border-b-0"
                variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0, transition: { duration: 0.5, ease } } }}
              >
                <dt className="label pt-0.5">{k}</dt>
                <dd className="text-ink">{v}</dd>
              </motion.div>
            ))}
          </motion.dl>
        </div>

        {/* Counts that open their section */}
        <Reveal delay={0.9} y={10} className="mt-12 grid grid-cols-2 border-t border-line lg:grid-cols-4">
          {stats.map((s, i) => (
            <Link
              key={s.label}
              href={s.href}
              className={`group flex items-end justify-between gap-3 border-line py-4 pr-3 ${i % 2 === 1 ? "border-l pl-3 lg:pl-5" : "lg:pl-5"} ${i === 0 ? "lg:pl-0" : "lg:border-l"} ${i > 1 ? "border-t lg:border-t-0" : ""}`}
            >
              <span>
                <span className="font-display block text-[clamp(1.8rem,3.2vw,2.6rem)] leading-none font-extrabold tracking-[-0.04em] tabular-nums transition-colors group-hover:text-accent">
                  {String(s.n).padStart(2, "0")}
                </span>
                <span className="label mt-1 block">{s.label}</span>
              </span>
              <span aria-hidden className="pb-1 text-ink-3 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-accent">
                →
              </span>
            </Link>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&@*/<>";

/**
 * Text that "decrypts": letters flicker through random glyphs and settle left
 * to right, once when it loads and again whenever the name is pointed at.
 * Writes straight to the DOM, and only while it is running.
 */
function Scramble({ text, delay = 0 }: { text: string; delay?: number }) {
  const el = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = el.current;
    if (!node || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let start = 0;
    const DUR = 520;
    const tick = (now: number) => {
      if (!start) start = now;
      const k = (now - start) / DUR;
      let out = "";
      for (let i = 0; i < text.length; i++) {
        out += k * text.length > i + 0.6 ? text[i] : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
      node.textContent = out;
      if (k < 1.15) raf = requestAnimationFrame(tick);
      else node.textContent = text;
    };
    const run = () => {
      cancelAnimationFrame(raf);
      start = 0;
      raf = requestAnimationFrame(tick);
    };
    const first = window.setTimeout(run, delay);
    const h1 = node.closest(".name-hit");
    const onEnter = () => run();
    h1?.addEventListener("pointerenter", onEnter);
    return () => {
      window.clearTimeout(first);
      cancelAnimationFrame(raf);
      h1?.removeEventListener("pointerenter", onEnter);
    };
  }, [text, delay]);

  return (
    <span ref={el} aria-label={text}>
      {text}
    </span>
  );
}
