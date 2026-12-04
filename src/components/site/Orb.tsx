"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { SECTIONS } from "@/lib/sections";
import { ease } from "../motion";

/*
 * The site's only navigation. One fixed button that moves with transforms:
 *   home   → large, in the middle of the screen (bottom-centre on phones)
 *   page   → small, top-left corner, next to the breadcrumb
 *   open   → centre of the screen, with the section ring around it
 * Picking a segment navigates; the page change sends the orb to the corner.
 */

const R0 = 92;
const R1 = 270;
const GAP = 0.018;
const CORNER = 56; // px, orb size in the corner

type Vp = { w: number; h: number };

function polar(r: number, a: number): [number, number] {
  return [r * Math.cos(a), r * Math.sin(a)];
}

function sector(r0: number, r1: number, a0: number, a1: number) {
  const [x0, y0] = polar(r1, a0);
  const [x1, y1] = polar(r1, a1);
  const [x2, y2] = polar(r0, a1);
  const [x3, y3] = polar(r0, a0);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${x0} ${y0}A${r1} ${r1} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${large} 0 ${x3} ${y3}Z`;
}

export function Orb({ meta, onOpenChange }: { meta: Record<string, string>; onOpenChange: (open: boolean) => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const reduce = useReducedMotion();
  const home = pathname === "/";
  const [vp, setVp] = useState<Vp | null>(null);
  const [open, setOpenState] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  const setOpen = useCallback(
    (v: boolean) => {
      setOpenState(v);
      setHover(null);
      onOpenChange(v);
    },
    [onOpenChange],
  );

  useEffect(() => {
    const measure = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Close on navigation and on Esc.
  useEffect(() => setOpen(false), [pathname, setOpen]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  // Prefetch every page so a pick feels instant.
  useEffect(() => {
    SECTIONS.forEach((s) => router.prefetch(s.path));
  }, [router]);

  if (!vp) return null;

  const mobile = vp.w < 1024;
  const short = vp.h < 700;
  const base = mobile ? (short ? 112 : 132) : 176;
  const ring = Math.min(620, vp.w * 0.94, vp.h * 0.94);
  let cx: number, cy: number, scale: number;
  if (open) {
    cx = vp.w / 2;
    cy = vp.h / 2;
    scale = (ring * 0.27) / base;
  } else if (home) {
    cx = vp.w / 2;
    cy = mobile ? vp.h - base / 2 - (short ? 14 : 28) : vp.h / 2 + 8;
    scale = 1;
  } else {
    cx = 20 + CORNER / 2;
    cy = 20 + CORNER / 2;
    scale = CORNER / base;
  }
  const state = open ? "open" : home ? "home" : "corner";

  const n = SECTIONS.length;
  const step = (Math.PI * 2) / n;
  const start = -Math.PI / 2 - step / 2;
  const current = SECTIONS.findIndex((s) => pathname.startsWith(s.path));
  const active = hover !== null ? SECTIONS[hover] : null;

  function pick(i: number) {
    const s = SECTIONS[i];
    if (pathname.startsWith(s.path)) setOpen(false);
    else router.push(s.path);
  }

  return (
    <>
      {/* Ring overlay */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[90]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            role="menu"
            aria-label="Go to a section"
          >
            <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 cursor-default bg-paper/90" />
            <motion.div
              className="absolute"
              style={{ left: vp.w / 2 - ring / 2, top: vp.h / 2 - ring / 2, width: ring, height: ring }}
              initial={{ scale: 0.3, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0.4, rotate: 10, opacity: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 24 }}
            >
              <svg viewBox="-300 -300 600 600" className="h-full w-full overflow-visible">
                <circle r={R1 + 14} fill="none" className="stroke-line" strokeDasharray="2 8" />
                {SECTIONS.map((s, i) => {
                  const a0 = start + i * step + GAP / 2;
                  const a1 = start + (i + 1) * step - GAP / 2;
                  const mid = (a0 + a1) / 2;
                  const [lx, ly] = polar((R0 + R1) / 2 + 6, mid);
                  const [px, py] = polar(12, mid);
                  const on = hover === i;
                  const here = current === i;
                  return (
                    <motion.g
                      key={s.id}
                      role="menuitem"
                      tabIndex={0}
                      aria-label={`${s.title}: ${meta[s.id] ?? ""}`}
                      className="cursor-pointer outline-none"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1, x: on ? px : 0, y: on ? py : 0 }}
                      transition={{ duration: 0.3, ease, delay: hover === null ? 0.04 + i * 0.03 : 0 }}
                      onMouseEnter={() => setHover(i)}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover(i)}
                      onBlur={() => setHover(null)}
                      onClick={() => pick(i)}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(i))}
                    >
                      <path d={sector(R0, R1, a0, a1)} className={`${on ? "fill-accent" : here ? "fill-accent-soft" : "fill-paper-2"} stroke-ink/10`} strokeWidth="1" />
                      <text x={lx} y={ly - 10} textAnchor="middle" className={`font-mono text-[10px] tracking-[0.1em] ${on ? "fill-white/80" : "fill-accent"}`}>
                        {s.n}
                      </text>
                      <text x={lx} y={ly + 10} textAnchor="middle" className={`font-display text-[21px] font-extrabold tracking-[-0.02em] ${on ? "fill-white" : "fill-ink"}`}>
                        {s.label}
                      </text>
                      <text x={lx} y={ly + 28} textAnchor="middle" className={`font-mono text-[10px] tracking-[0.06em] uppercase ${on ? "fill-white/85" : "fill-ink-3"}`}>
                        {here ? "you are here" : meta[s.id] ?? ""}
                      </text>
                    </motion.g>
                  );
                })}
                {SECTIONS.map((_, i) => {
                  const a = start + i * step;
                  const [x0, y0] = polar(R0 - 4, a);
                  const [x1, y1] = polar(R1 + 26, a);
                  return (
                    <motion.line
                      key={`d${i}`}
                      x1={x0}
                      y1={y0}
                      x2={x1}
                      y2={y1}
                      className="pointer-events-none stroke-accent"
                      strokeWidth="2"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.45, ease, delay: 0.1 + i * 0.03 }}
                    />
                  );
                })}
              </svg>
            </motion.div>
            <p className="absolute inset-x-0 bottom-6 text-center font-mono text-[0.68rem] tracking-[0.08em] text-ink-3 uppercase">
              {home ? "Esc or click outside to close" : "Esc to close · DP / home is top-left"}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The orb */}
      <motion.button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={open ? "Close menu" : "Open the section menu"}
        className="group fixed top-0 left-0 z-[95] rounded-full outline-none"
        style={{ width: base, height: base, willChange: "transform" }}
        initial={{ x: cx - base / 2, y: cy - base / 2, scale: 0, opacity: 0 }}
        animate={{ x: cx - base / 2, y: cy - base / 2, scale, opacity: 1 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 110, damping: 19, mass: 0.9 }}
      >
        {/* rotating dashed ring: an HTML wrapper rotates, so it stays on the compositor */}
        <motion.span
          aria-hidden
          className="absolute inset-0"
          animate={reduce || state !== "home" ? { rotate: 0 } : { rotate: 360 }}
          transition={state === "home" && !reduce ? { duration: 30, repeat: Infinity, ease: "linear" } : { duration: 0.6 }}
        >
          <svg viewBox="-100 -100 200 200" className="h-full w-full">
            <circle r="96" fill="none" className="stroke-accent" strokeWidth={state === "corner" ? 4 : 1.2} strokeDasharray={state === "corner" ? "0" : "3 9"} />
            {SECTIONS.map((_, i) => {
              const a = start + i * step;
              const [x0, y0] = polar(80, a);
              const [x1, y1] = polar(96, a);
              return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} className="stroke-accent" strokeWidth={state === "corner" ? 5 : 1.5} />;
            })}
          </svg>
        </motion.span>
        {state === "home" && <span aria-hidden className="pulse-dot pulse-soft absolute inset-[13%] rounded-full" />}

        <span className="absolute inset-[12%] grid place-items-center rounded-full bg-ink text-paper shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)] transition-colors group-hover:bg-accent">
          <AnimatePresence mode="wait" initial={false}>
            {state === "home" && (
              <motion.span key="home" className="text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                <span className="block font-mono text-[0.46rem] tracking-[0.12em] uppercase opacity-60 lg:text-[0.55rem]">case file</span>
                <span className="font-display mt-1 block text-[1.05rem] leading-none font-extrabold tracking-[-0.02em] lg:text-[1.35rem]">
                  ACCESS<span className="caret text-accent">_</span>
                </span>
                <span className="mt-1.5 block font-mono text-[0.46rem] tracking-[0.12em] uppercase opacity-60 lg:text-[0.55rem]">click to enter</span>
              </motion.span>
            )}
            {state === "corner" && (
              <motion.span
                key="corner"
                className="font-display text-[2.6rem] leading-none font-extrabold tracking-[-0.04em] lg:text-[3.3rem]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                DP
              </motion.span>
            )}
            {state === "open" && (
              <motion.span key="open" className="px-2 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                {active ? (
                  <>
                    <span className="font-display block text-[1.2rem] leading-none font-extrabold">Go to</span>
                    <span className="mt-1 block font-mono text-[0.62rem] tracking-[0.08em] text-accent uppercase">{active.label} ↵</span>
                  </>
                ) : (
                  <>
                    <span className="block text-[1.6rem] leading-none">×</span>
                    <span className="mt-1 block font-mono text-[0.55rem] tracking-[0.1em] uppercase opacity-70">pick one</span>
                  </>
                )}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      </motion.button>
    </>
  );
}
