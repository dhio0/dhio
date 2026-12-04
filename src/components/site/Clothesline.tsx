"use client";

import { type MotionValue, motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ORB_GO, type OrbGo, SECTIONS } from "@/lib/sections";

/*
 * The end of the home page: every other section printed as a photo and
 * pegged to a line that runs back into the distance. Scrolling pulls the line
 * towards you; hovering a print swings it round to face you (on phones the
 * print at the front does that by itself). Clicking one hands it to the orb,
 * which flies it into the corner and opens the page.
 *
 * Each print is its own 3D layer (transform and opacity only), so the browser
 * only recomposites while the line moves.
 */

const ITEMS = SECTIONS.slice(1);
const N = ITEMS.length;
const ANGLE = 52; // degrees the line turns away from the viewer
const COS = Math.cos((ANGLE * Math.PI) / 180);
const SIN = Math.sin((ANGLE * Math.PI) / 180);

type Geo = { small: boolean; cw: number; ch: number; step: number; ox: number; oy: number };

function geometry(w: number, h: number): Geo {
  const small = w < 768;
  const cw = Math.round(small ? Math.min(w * 0.62, 250) : Math.min(Math.max(w * 0.3, 340), 480));
  const ch = Math.round(cw * 0.74);
  return {
    small,
    cw,
    ch,
    step: Math.round(cw * (small ? 0.62 : 0.6)),
    ox: Math.round(small ? w * 0.12 : w * 0.36),
    oy: Math.round(small ? h * 0.47 : h * 0.34),
  };
}

export function Clothesline({ meta }: { meta: Record<string, string> }) {
  const ref = useRef<HTMLElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [front, setFront] = useState(0);
  const [touch, setTouch] = useState(false);
  const [inView, setInView] = useState(false);
  const [flying, setFlying] = useState<number | null>(null);

  useEffect(() => {
    let t = 0;
    const measure = () => setGeo(geometry(window.innerWidth, window.innerHeight));
    const onResize = () => {
      window.clearTimeout(t);
      t = window.setTimeout(measure, 120);
    };
    measure();
    setTouch(matchMedia("(hover: none)").matches);
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "0px 0px -15% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Scroll moves the line: from the first print at the front to the last.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const step = geo?.step ?? 200;
  const shift = useTransform(scrollYProgress, [0, 1], [step * 0.35, -(N - 1.4) * step]);
  useMotionValueEvent(shift, "change", (s) => {
    const f = Math.min(N - 1, Math.max(0, Math.round(-s / step + 0.35)));
    setFront((p) => (p === f ? p : f));
  });

  function go(i: number, el: HTMLElement) {
    if (flying !== null) return;
    const r = el.getBoundingClientRect();
    setFlying(i);
    setHover(null);
    window.dispatchEvent(new CustomEvent<OrbGo>(ORB_GO, { detail: { i: i + 1, rect: { x: r.left, y: r.top, w: r.width, h: r.height } } }));
    // If nothing navigates (reduced motion handled elsewhere), put the print back.
    window.setTimeout(() => setFlying(null), 4000);
  }

  const on = (i: number) => flying === null && (touch ? front === i : hover === i);

  return (
    <section ref={ref} id="explore" aria-label="Explore the sections" className={`clothes relative h-[300vh] ${inView ? "in" : ""}`}>
      <div className="sticky top-0 h-svh overflow-hidden">
        {/* Title, behind the line */}
        <div className="shell pointer-events-none relative z-0 flex h-full flex-col pt-[14vh] md:pt-[18vh]">
          <span className="label">Index · {String(N).padStart(2, "0")} rooms on the line</span>
          <h2 className="font-display mt-3 text-[min(21vw,24vh)] leading-[0.8] font-extrabold tracking-[-0.06em] [font-stretch:80%] md:text-[min(14vw,30vh)]">
            Explore<span className="text-accent">.</span>
          </h2>
          <div className="mt-auto mb-[6vh] flex flex-wrap items-end gap-x-10 gap-y-3">
            <div className="flex items-end gap-6 font-mono text-[0.66rem] tracking-[0.1em] text-ink-3 uppercase">
              <span>
                <span className="text-[1.6rem] leading-none tracking-[-0.02em] text-ink tabular-nums">{ITEMS[hover ?? front].n}</span> / {String(N + 1).padStart(2, "0")}
              </span>
              <span className="pb-1 text-ink">{ITEMS[hover ?? front].title}</span>
            </div>
            <p className="max-w-[19rem] pb-0.5 text-[0.85rem] leading-snug text-ink-2 md:max-w-[24rem]">
              {touch ? "Scroll to move the line. Tap a print to walk in." : "Scroll to move the line. Point at a print to look closer, click to walk in."}
            </p>
          </div>
        </div>

        {geo && (
          <div aria-hidden={false} className="clothes-stage absolute inset-0 z-10" style={{ perspectiveOrigin: geo.small ? "75% 10%" : "88% 2%" }}>
            {/* the string */}
            <span
              aria-hidden
              className="clothes-string"
              style={{ left: geo.ox, top: geo.oy, width: (N + 4) * geo.step, transform: `rotateY(${ANGLE}deg) translateX(${-3 * geo.step}px)` }}
            />
            {ITEMS.map((s, i) => (
              <Print
                key={s.id}
                i={i}
                s={s}
                geo={geo}
                shift={shift}
                meta={meta[s.id] ?? ""}
                on={on(i)}
                hidden={flying === i}
                onHover={(v) => !touch && flying === null && setHover(v ? i : null)}
                onGo={(el) => go(i, el)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Print({
  i,
  s,
  geo,
  shift,
  meta,
  on,
  hidden,
  onHover,
  onGo,
}: {
  i: number;
  s: (typeof ITEMS)[number];
  geo: Geo;
  shift: MotionValue<number>;
  meta: string;
  on: boolean;
  hidden: boolean;
  onHover: (v: boolean) => void;
  onGo: (el: HTMLElement) => void;
}) {
  const u = useTransform(shift, (v) => i * geo.step + v);
  const x = useTransform(u, (v) => v * COS);
  const z = useTransform(u, (v) => -v * SIN);
  // Prints that pass the front of the line fade out before they get too close.
  const opacity = useTransform(u, (v) => Math.min(1, Math.max(0, (v + geo.step * 1.2) / (geo.step * 0.7))));
  const face = useRef<HTMLAnchorElement>(null);

  return (
    <motion.div
      className="clothes-slot pointer-events-none absolute"
      style={{ left: geo.ox, top: geo.oy, width: geo.cw, height: geo.ch, x, z, zIndex: on ? 40 : 10 + N - i }}
    >
      {/* opacity lives here, not on the slot: opacity on the slot would flatten the 3D swing */}
      <motion.a
        ref={face}
        href={s.path}
        className={`print pointer-events-auto block h-full w-full outline-none ${on ? "is-on" : ""} ${hidden ? "is-gone" : ""}`}
        style={{ opacity, ["--a" as string]: `${ANGLE}deg`, ["--d" as string]: `${i * 70}ms`, ["--lift" as string]: `${Math.round(geo.ch * -0.1)}px` }}
        onMouseEnter={() => onHover(true)}
        onMouseLeave={() => onHover(false)}
        onFocus={() => onHover(true)}
        onBlur={() => onHover(false)}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          if (face.current) onGo(face.current);
        }}
        aria-label={`${s.title}: ${meta}`}
      >
        <span className="swing block h-full w-full">
          <span aria-hidden className="peg" />
          <span className="print-paper flex h-full w-full flex-col">
            <span className="relative min-h-0 flex-1 overflow-hidden bg-ink">
              <Image src={s.img} alt="" fill sizes={`${geo.cw}px`} className="print-img object-cover" style={{ objectPosition: s.pos }} />
              <span className="print-shine" />
            </span>
            <span className="flex items-baseline justify-between gap-2 px-1 pt-1.5">
              <span className={`font-display leading-none font-extrabold tracking-[-0.02em] text-ink ${geo.small ? "text-[0.95rem]" : "text-[1.2rem]"}`}>
                <span className="mr-1.5 font-mono text-[0.6rem] font-normal tracking-[0.08em] text-accent">{s.n}</span>
                {s.title}
              </span>
              <span className="print-go font-mono text-[0.58rem] tracking-[0.1em] text-ink-3 uppercase">open →</span>
            </span>
            {!geo.small && <span className="truncate px-1 pt-1 font-mono text-[0.56rem] tracking-[0.08em] text-ink-3 uppercase">{meta}</span>}
          </span>
        </span>
      </motion.a>
    </motion.div>
  );
}
