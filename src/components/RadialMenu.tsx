"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLenis } from "lenis/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ease } from "./motion";

/*
 * "What I do" launcher for visitors who will not scroll. Clicking the button
 * pops a ring of sections out of it, split by accent lines; picking a segment
 * glides straight to that section. Esc, the backdrop or the centre closes it.
 */

export type RadialItem = { id: string; label: string; meta: string };

const R0 = 92; // inner radius (viewBox units)
const R1 = 270; // outer radius
const GAP = 0.018; // radians between segments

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

export function RadialMenu({ items }: { items: RadialItem[] }) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [center, setCenter] = useState<{ x: number; y: number } | null>(null);
  const [mounted, setMounted] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const lenis = useLenis();
  const reduce = useReducedMotion();

  useEffect(() => setMounted(true), []);

  const close = useCallback(() => {
    setOpen(false);
    setHover(null);
    lenis?.start();
  }, [lenis]);

  function toggle() {
    if (open) return close();
    const r = btn.current?.getBoundingClientRect();
    if (r) setCenter({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    lenis?.stop();
    setOpen(true);
  }

  function go(id: string) {
    close();
    const target = document.getElementById(id);
    if (!target) return;
    // Let the ring fold away first, then glide.
    setTimeout(() => {
      // Sections carry scroll-margin-top for the fixed header; Lenis applies it itself.
      if (lenis) lenis.scrollTo(target, { duration: reduce ? 0 : 1.6 });
      else target.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }, 220);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onResize = () => close();
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open, close]);

  const n = items.length;
  const step = (Math.PI * 2) / n;
  const start = -Math.PI / 2 - step / 2; // first segment centred at the top
  const active = hover !== null ? items[hover] : null;

  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="menu"
        className="hx group relative grid h-36 w-36 place-items-center rounded-full sm:h-40 sm:w-40 xl:h-44 xl:w-44"
      >
        {/* rotating dashed ring + soft pulse */}
        <svg viewBox="-100 -100 200 200" className="absolute inset-0 h-full w-full" aria-hidden>
          <motion.g animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 28, repeat: Infinity, ease: "linear" }}>
            <circle r="96" fill="none" className="stroke-accent" strokeWidth="1.2" strokeDasharray="3 9" />
          </motion.g>
          {Array.from({ length: n }, (_, i) => {
            const a = start + i * step;
            const [x0, y0] = polar(80, a);
            const [x1, y1] = polar(96, a);
            return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} className="stroke-accent" strokeWidth="1.5" />;
          })}
        </svg>
        <span className="pulse-dot absolute inset-[13%] rounded-full" aria-hidden />
        <span className="relative grid h-[76%] w-[76%] place-items-center rounded-full bg-ink text-paper shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)] transition-colors group-hover:bg-accent">
          <span className="text-center">
            <span className="font-display block text-[1.15rem] leading-none font-extrabold tracking-[-0.02em] sm:text-[1.3rem]">
              What I do
            </span>
            <span className="mt-1.5 block font-mono text-[0.56rem] tracking-[0.1em] uppercase opacity-70">{n} sections</span>
          </span>
        </span>
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && center && (
              <motion.div
                className="fixed inset-0 z-[90]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                role="menu"
                aria-label="Jump to a section"
              >
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={close}
                  className="absolute inset-0 cursor-default bg-paper/70 backdrop-blur-[6px]"
                />

                <motion.div
                  className="absolute"
                  style={{
                    left: center.x,
                    top: center.y,
                    width: "min(620px, 94vw, 94vh)",
                    aspectRatio: "1",
                    translate: "-50% -50%",
                  }}
                  initial={{ scale: 0.25, rotate: -25 }}
                  animate={{ scale: 1, rotate: 0 }}
                  exit={{ scale: 0.3, rotate: 15, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 210, damping: 22 }}
                >
                  <svg viewBox="-300 -300 600 600" className="h-full w-full overflow-visible">
                    <motion.circle
                      r={R1 + 14}
                      fill="none"
                      className="stroke-line"
                      strokeDasharray="2 8"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.2 }}
                    />
                    {items.map((it, i) => {
                      const a0 = start + i * step + GAP / 2;
                      const a1 = start + (i + 1) * step - GAP / 2;
                      const mid = (a0 + a1) / 2;
                      const [lx, ly] = polar((R0 + R1) / 2 + 6, mid);
                      const [px, py] = polar(12, mid);
                      const on = hover === i;
                      return (
                        <motion.g
                          key={it.id}
                          role="menuitem"
                          tabIndex={0}
                          aria-label={`${it.label}: ${it.meta}`}
                          className="cursor-pointer outline-none"
                          style={{ transformBox: "view-box", transformOrigin: "50% 50%" }}
                          initial={{ opacity: 0, scale: 0.55 }}
                          animate={{ opacity: 1, scale: 1, x: on ? px : 0, y: on ? py : 0 }}
                          exit={{ opacity: 0, scale: 0.6 }}
                          transition={{ duration: 0.45, ease, delay: open && hover === null ? 0.05 + i * 0.045 : 0 }}
                          onMouseEnter={() => setHover(i)}
                          onMouseLeave={() => setHover(null)}
                          onFocus={() => setHover(i)}
                          onBlur={() => setHover(null)}
                          onClick={() => go(it.id)}
                          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), go(it.id))}
                        >
                          <path
                            d={sector(R0, R1, a0, a1)}
                            className={`transition-colors duration-200 ${on ? "fill-accent" : "fill-paper-2"} stroke-ink/10`}
                            strokeWidth="1"
                          />
                          <text
                            x={lx}
                            y={ly - 4}
                            textAnchor="middle"
                            className={`font-display text-[21px] font-extrabold tracking-[-0.02em] transition-colors ${on ? "fill-white" : "fill-ink"}`}
                          >
                            {it.label}
                          </text>
                          <text
                            x={lx}
                            y={ly + 16}
                            textAnchor="middle"
                            className={`font-mono text-[10.5px] tracking-[0.06em] uppercase transition-colors ${on ? "fill-white/85" : "fill-ink-3"}`}
                          >
                            {it.meta}
                          </text>
                        </motion.g>
                      );
                    })}
                    {/* accent dividers, drawn outward from the centre */}
                    {items.map((_, i) => {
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
                          transition={{ duration: 0.5, ease, delay: 0.12 + i * 0.04 }}
                        />
                      );
                    })}
                  </svg>

                  {/* centre: shows the hovered section, closes on click */}
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Close menu"
                    className="absolute top-1/2 left-1/2 grid aspect-square w-[27%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ink text-paper shadow-xl"
                  >
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={active?.id ?? "idle"}
                        className="px-2 text-center"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.15 }}
                      >
                        {active ? (
                          <>
                            <span className="font-display block text-[clamp(0.8rem,2.4vw,1.1rem)] leading-none font-extrabold">Go to</span>
                            <span className="mt-1 block font-mono text-[clamp(0.5rem,1.4vw,0.62rem)] tracking-[0.08em] text-accent uppercase">
                              {active.label} ↵
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="block text-[clamp(1rem,3vw,1.4rem)] leading-none">×</span>
                            <span className="mt-1 block font-mono text-[clamp(0.45rem,1.3vw,0.58rem)] tracking-[0.1em] uppercase opacity-70">
                              pick one
                            </span>
                          </>
                        )}
                      </motion.span>
                    </AnimatePresence>
                  </button>
                </motion.div>

                <motion.p
                  className="absolute inset-x-0 bottom-6 text-center font-mono text-[0.68rem] tracking-[0.08em] text-ink-3 uppercase"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.4 }}
                >
                  Esc or click outside to close
                </motion.p>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
