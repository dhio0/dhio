"use client";

import { AnimatePresence, animate, motion, useAnimationFrame, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { SECTIONS, sectionFor } from "@/lib/sections";
import { ease } from "../motion";

/*
 * The site's only menu. One fixed glass orb that flies between three places:
 *   home    → large, in the middle of the hero (bottom-centre on phones)
 *   corner  → small, top-left, once you scroll on or open another page
 *   open    → centre of the screen, with the section ring blooming around it
 * Flights follow a curved path with a little anticipation and a jelly landing.
 * Picking a section zooms through the orb: a dark iris swells out of its core,
 * the page changes underneath, and the iris shrinks back into the docked orb.
 */

const R0 = 92;
const R1 = 270;
const GAP = 0.018;
const CORNER = 56; // px, orb size in the corner
const CORE = 0.72; // core diameter as a share of the orb
const FLIGHT = [0.6, -0.28, 0.25, 1.08] as const; // pull back, launch, settle
const IRIS = [0.76, 0, 0.24, 1] as const;
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%/<>";

type Vp = { w: number; h: number };
type State = "home" | "corner" | "open";
type Transit = { i: number; phase: "cover" | "reveal" };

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

function sizes(vp: Vp) {
  const mobile = vp.w < 1024;
  const short = vp.h < 700;
  const base = mobile ? (short ? 112 : 132) : 176;
  const ring = Math.min(620, vp.w * 0.94, vp.h * 0.94);
  return { mobile, short, base, ring };
}

function place(state: State, vp: Vp) {
  const { mobile, short, base, ring } = sizes(vp);
  if (state === "open") return { x: vp.w / 2, y: vp.h / 2, s: (ring * 0.27) / base };
  if (state === "home") return { x: vp.w / 2, y: mobile ? vp.h - base / 2 - (short ? 14 : 28) : vp.h / 2 + 8, s: 1 };
  return { x: 20 + CORNER / 2, y: 20 + CORNER / 2, s: CORNER / base };
}

/** Letters shuffle, then settle left to right. Writes straight to the DOM. */
function scramble(el: HTMLElement | null, text: string) {
  if (!el) return () => {};
  let frame = 0;
  const id = window.setInterval(() => {
    frame++;
    el.textContent = text
      .split("")
      .map((c, i) => (frame > 3 + i * 2.2 ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0]))
      .join("");
    if (frame > 3 + text.length * 2.2) window.clearInterval(id);
  }, 34);
  return () => {
    window.clearInterval(id);
    el.textContent = text;
  };
}

export function Orb({
  meta,
  docked,
  onOpenChange,
  onHome,
}: {
  meta: Record<string, string>;
  docked: boolean;
  onOpenChange: (open: boolean) => void;
  onHome: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const reduce = useReducedMotion();
  const [vp, setVp] = useState<Vp | null>(null);
  const [open, setOpenState] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [orbHover, setOrbHover] = useState(false);
  const [transit, setTransit] = useState<Transit | null>(null);

  // Orb centre and scale, driven by hand so the path can curve.
  const cx = useMotionValue(-400);
  const cy = useMotionValue(-400);
  const sc = useMotionValue(0);
  const baseRef = useRef(176);
  const ox = useTransform(cx, (v) => v - baseRef.current / 2);
  const oy = useTransform(cy, (v) => v - baseRef.current / 2);
  const skin = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const wordRef = useRef<HTMLSpanElement>(null);

  // Magnetic pull towards the cursor, on top of the flight.
  const mx = useSpring(0, { stiffness: 180, damping: 14, mass: 0.6 });
  const my = useSpring(0, { stiffness: 180, damping: 14, mass: 0.6 });

  // The zoom-through iris.
  const irisD = useRef(2400);
  const irisK = useMotionValue(0);
  const irisO = useMotionValue(1);
  const ix = useTransform(cx, (v) => v - irisD.current / 2);
  const iy = useTransform(cy, (v) => v - irisD.current / 2);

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

  const state: State = transit?.phase === "cover" || open ? "open" : docked ? "corner" : "home";
  if (vp) baseRef.current = sizes(vp).base;

  // ---- Flight: a quadratic curve between where the orb is and where it should be.
  const last = useRef<{ state: State; w: number; h: number } | null>(null);
  useEffect(() => {
    if (!vp) return;
    const to = place(state, vp);
    const prev = last.current;
    last.current = { state, ...vp };

    const setSkin = (a: number, st: number) => {
      if (skin.current) skin.current.style.transform = st ? `rotate(${a}rad) scale(${1 + st}, ${1 - st * 0.55}) rotate(${-a}rad)` : "";
    };

    // First paint: pop in where it belongs.
    if (!prev) {
      cx.set(to.x);
      cy.set(to.y);
      const c = animate(sc, to.s, reduce ? { duration: 0 } : { type: "spring", stiffness: 150, damping: 15, delay: 0.55 });
      return () => c.stop();
    }
    // Resize, or reduced motion: jump.
    if (reduce || prev.state === state) {
      cx.set(to.x);
      cy.set(to.y);
      sc.set(to.s);
      return;
    }

    const from = { x: cx.get(), y: cy.get(), s: sc.get() };
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    const bend = dist < 8 ? 0 : 0.32;
    const ctl = { x: (from.x + to.x) / 2 + dy * bend, y: (from.y + to.y) / 2 - dx * bend };
    let px = from.x;
    let py = from.y;
    let pt = performance.now();
    let a = 0;
    let st = 0;

    const flight = animate(0, 1, {
      duration: dist < 8 ? 0.55 : 0.95,
      ease: dist < 8 ? ease : FLIGHT,
      onUpdate: (k) => {
        const u = 1 - k;
        const x = u * u * from.x + 2 * u * k * ctl.x + k * k * to.x;
        const y = u * u * from.y + 2 * u * k * ctl.y + k * k * to.y;
        cx.set(x);
        cy.set(y);
        sc.set(from.s + (to.s - from.s) * k);
        // Stretch along the direction of travel, more the faster it goes.
        const now = performance.now();
        const dt = Math.max(now - pt, 1);
        const vx = (x - px) / dt;
        const vy = (y - py) / dt;
        const speed = Math.hypot(vx, vy);
        if (speed > 0.05) a = Math.atan2(vy, vx);
        st = Math.min(speed * 0.06, 0.22);
        setSkin(a, st);
        px = x;
        py = y;
        pt = now;
      },
    });
    let jelly: ReturnType<typeof animate> | undefined;
    flight.then(() => {
      // Land with a wobble: the stretch springs back through zero.
      jelly = animate(st, 0, { type: "spring", stiffness: 420, damping: 9, velocity: -4, onUpdate: (v) => setSkin(a, v), onComplete: () => setSkin(0, 0) });
    });
    return () => {
      flight.stop();
      jelly?.stop();
    };
  }, [state, vp, reduce, cx, cy, sc]);

  // ---- Dashed ring: drifts slowly at home, spins up on hover, clicks 45° in the corner.
  const rot = useRef({ angle: 0, speed: 0.012, rest: 0 });
  useAnimationFrame((_, delta) => {
    const r = rot.current;
    const el = ringRef.current;
    if (!el || reduce) return;
    if (state === "home") {
      r.speed += ((orbHover ? 0.16 : 0.012) - r.speed) * 0.05;
      r.angle += r.speed * delta;
      r.rest = Math.round(r.angle / 45) * 45;
    } else {
      const target = r.rest + (state === "corner" && orbHover ? 45 : 0);
      if (Math.abs(target - r.angle) < 0.05) return;
      r.angle += (target - r.angle) * 0.12;
    }
    el.style.transform = `rotate(${r.angle}deg)`;
  });

  // ---- Magnet: the orb leans towards a nearby cursor.
  useEffect(() => {
    if (!vp || state === "open" || reduce || matchMedia("(hover: none)").matches) {
      mx.set(0);
      my.set(0);
      return;
    }
    const radius = state === "home" ? baseRef.current * 0.95 : CORNER * 1.1;
    const pull = state === "home" ? 0.22 : 0.3;
    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - cx.get();
      const dy = e.clientY - cy.get();
      const near = Math.hypot(dx, dy) < radius;
      mx.set(near ? dx * pull : 0);
      my.set(near ? dy * pull : 0);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [vp, state, reduce, cx, cy, mx, my]);

  // ---- ACCESS scrambles when the cursor arrives.
  useEffect(() => {
    if (state !== "home" || !orbHover || reduce) return;
    return scramble(wordRef.current, "ACCESS");
  }, [state, orbHover, reduce]);

  // ---- Zoom-through transition.
  useEffect(() => {
    if (!vp || transit?.phase !== "cover") return;
    const { base } = sizes(vp);
    irisD.current = Math.hypot(vp.w, vp.h) + 60;
    irisK.set((CORE * base * place("open", vp).s) / irisD.current);
    irisO.set(1);
    const path = SECTIONS[transit.i].path;
    const c = animate(irisK, 1, { duration: 0.75, ease: IRIS, delay: 0.12 });
    c.then(() => router.push(path));
    return () => c.stop();
  }, [transit, vp, irisK, irisO, router]);

  // The new page has rendered under the iris: shrink it back into the orb.
  const transitRef = useRef(transit);
  transitRef.current = transit;
  useEffect(() => {
    const t = transitRef.current;
    if (!t || t.phase !== "cover") return;
    const id = window.setTimeout(() => setTransit({ ...t, phase: "reveal" }), 260);
    return () => window.clearTimeout(id);
  }, [pathname]);

  useEffect(() => {
    if (!vp || transit?.phase !== "reveal") return;
    const { base } = sizes(vp);
    const end = (CORE * base * place(docked ? "corner" : "home", vp).s) / irisD.current;
    const k = animate(irisK, end, { duration: 0.95, ease: FLIGHT });
    const o = animate(irisO, 0, { duration: 0.3, delay: 0.7 });
    o.then(() => setTransit(null));
    return () => {
      k.stop();
      o.stop();
    };
  }, [transit, vp, docked, irisK, irisO]);

  if (!vp) return null;

  const { base, ring } = sizes(vp);
  const n = SECTIONS.length;
  const step = (Math.PI * 2) / n;
  const start = -Math.PI / 2 - step / 2;
  const current = SECTIONS.findIndex((s) => s.id === sectionFor(pathname)?.id);
  const active = hover !== null ? SECTIONS[hover] : null;
  const going = transit ? SECTIONS[transit.i] : null;

  function pick(i: number) {
    const s = SECTIONS[i];
    if (i === current) {
      if (s.path === "/") onHome();
      setOpen(false);
      return;
    }
    if (reduce) {
      router.push(s.path);
      return;
    }
    setTransit({ i, phase: "cover" });
    setOpen(false);
  }

  const view = going && transit?.phase === "cover" ? "going" : state;

  return (
    <>
      {/* Ring overlay */}
      <AnimatePresence custom={!!transit}>
        {open && (
          <motion.div
            key="menu"
            className="fixed inset-0 z-[90]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.35, delay: transit ? 0.15 : 0 } }}
            transition={{ duration: 0.3 }}
            role="menu"
            aria-label="Go to a section"
          >
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setOpen(false)}
              className="absolute inset-0 cursor-default bg-paper/55 backdrop-blur-[12px] backdrop-saturate-150"
            />
            <motion.div
              className="absolute"
              style={{ left: vp.w / 2 - ring / 2, top: vp.h / 2 - ring / 2, width: ring, height: ring }}
              custom={!!transit}
              variants={{
                hidden: { scale: 0.25, rotate: -40, opacity: 0 },
                shown: { scale: 1, rotate: 0, opacity: 1, transition: { type: "spring", stiffness: 140, damping: 18, mass: 0.9 } },
                gone: (zoom: boolean) =>
                  zoom
                    ? { scale: 2.4, rotate: 12, opacity: 0, transition: { duration: 0.55, ease: [0.7, 0, 0.84, 0] } }
                    : { scale: 0.5, rotate: 25, opacity: 0, transition: { duration: 0.3, ease } },
              }}
              initial="hidden"
              animate="shown"
              exit="gone"
            >
              <svg viewBox="-300 -300 600 600" className="h-full w-full overflow-visible">
                <defs>
                  <linearGradient id="seg-on" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="var(--accent)" />
                    <stop offset="1" stopColor="var(--accent-2)" />
                  </linearGradient>
                </defs>
                <circle r={R1 + 14} fill="none" className="stroke-accent/30" strokeDasharray="2 8" />
                {SECTIONS.map((s, i) => {
                  const a0 = start + i * step + GAP / 2;
                  const a1 = start + (i + 1) * step - GAP / 2;
                  const mid = (a0 + a1) / 2;
                  const [lx, ly] = polar((R0 + R1) / 2 + 6, mid);
                  const [px, py] = polar(14, mid);
                  const [ix0, iy0] = polar(-46, mid);
                  const on = hover === i || transit?.i === i;
                  const here = current === i;
                  return (
                    <motion.g
                      key={s.id}
                      role="menuitem"
                      tabIndex={0}
                      aria-label={`${s.title}: ${meta[s.id] ?? ""}`}
                      className="cursor-pointer outline-none"
                      initial={{ opacity: 0, x: ix0, y: iy0 }}
                      animate={{ opacity: 1, x: on ? px : 0, y: on ? py : 0 }}
                      transition={
                        hover === null && !transit
                          ? { type: "spring", stiffness: 200, damping: 20, delay: 0.06 + i * 0.035 }
                          : { type: "spring", stiffness: 380, damping: 22 }
                      }
                      onMouseEnter={() => setHover(i)}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover(i)}
                      onBlur={() => setHover(null)}
                      onClick={() => pick(i)}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(i))}
                    >
                      <path
                        d={sector(R0, R1, a0, a1)}
                        fill={on ? "url(#seg-on)" : undefined}
                        className={`${on ? "" : here ? "fill-accent-soft/90" : "fill-white/70"} stroke-white`}
                        strokeWidth="1.5"
                      />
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
                      transition={{ duration: 0.5, ease, delay: 0.18 + i * 0.035 }}
                    />
                  );
                })}
              </svg>
            </motion.div>
            <p className="absolute inset-x-0 bottom-6 text-center font-mono text-[0.68rem] tracking-[0.08em] text-ink-3 uppercase">
              Esc or click outside to close
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Iris: swells out of the orb's core, then shrinks back into it */}
      {transit && (
        <motion.div
          aria-hidden
          className="pointer-events-none fixed top-0 left-0 z-[93] rounded-full"
          style={{
            width: irisD.current,
            height: irisD.current,
            x: ix,
            y: iy,
            scale: irisK,
            opacity: irisO,
            willChange: "transform",
            background: "radial-gradient(circle, #1f2d7a 0%, #171a2c 22%, #15140f 48%)",
          }}
        />
      )}

      {/* The orb */}
      <motion.button
        type="button"
        onClick={() => !transit && setOpen(!open)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setOrbHover(true)}
        onPointerLeave={() => setOrbHover(false)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={open ? "Close menu" : "Open the section menu"}
        className="orb-btn group fixed top-0 left-0 z-[95] rounded-full outline-none"
        style={{ width: base, height: base, x: ox, y: oy, scale: sc, willChange: "transform" }}
      >
        <span ref={skin} className="absolute inset-0 block">
          <motion.span className="absolute inset-0 block" style={{ x: mx, y: my }} animate={{ scale: orbHover ? (state === "corner" ? 1.14 : 1.06) : 1 }} transition={{ type: "spring", stiffness: 300, damping: 15 }}>
            {/* soft glow, only opacity changes */}
            <span aria-hidden className={`orb-glow absolute -inset-[22%] rounded-full transition-opacity duration-500 ${orbHover || state === "open" ? "opacity-100" : "opacity-0"}`} />

            {/* dashed ring + ticks */}
            <span ref={ringRef} aria-hidden className="absolute inset-0 block will-change-transform">
              <svg viewBox="-100 -100 200 200" className="h-full w-full overflow-visible">
                <circle r="97" fill="none" className="stroke-accent" strokeWidth={state === "corner" ? 4 : 1.2} strokeDasharray={state === "corner" ? "0" : "3 9"} />
                {SECTIONS.map((_, i) => {
                  const a = start + i * step;
                  const [x0, y0] = polar(state === "corner" ? 84 : 82, a);
                  const [x1, y1] = polar(97, a);
                  return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} className="stroke-accent" strokeWidth={state === "corner" ? 6 : 1.6} strokeLinecap="round" />;
                })}
              </svg>
            </span>

            {/* hover: a bright arc draws itself around the rim */}
            <svg aria-hidden viewBox="-100 -100 200 200" className="pointer-events-none absolute inset-0 h-full w-full -rotate-90 overflow-visible">
              <motion.circle
                r="90"
                fill="none"
                stroke="var(--accent-2)"
                strokeWidth={state === "corner" ? 5 : 2}
                strokeLinecap="round"
                initial={false}
                animate={{ pathLength: orbHover && state !== "open" ? 1 : 0, opacity: orbHover && state !== "open" ? 1 : 0 }}
                transition={{ duration: orbHover ? 0.7 : 0.3, ease }}
              />
            </svg>

            {state === "home" && <span aria-hidden className="pulse-dot pulse-soft absolute inset-[14%] rounded-full" />}

            {/* glass rim */}
            <span aria-hidden className="glass absolute inset-[8%] rounded-full" />

            {/* core */}
            <span className="orb-core absolute inset-[14%] grid place-items-center overflow-hidden text-paper">
              <AnimatePresence mode="popLayout" initial={false}>
                {view === "home" && (
                  <motion.span key="home" className="relative text-center" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.2 }}>
                    <span className="block font-mono text-[0.46rem] tracking-[0.12em] uppercase opacity-60 lg:text-[0.55rem]">case file</span>
                    <span className="font-display mt-1 block text-[1.05rem] leading-none font-extrabold tracking-[-0.02em] lg:text-[1.35rem]">
                      <span ref={wordRef}>ACCESS</span>
                      <span className="caret text-accent-2">_</span>
                    </span>
                    <span className="relative mt-1.5 block h-[1.2em] overflow-hidden font-mono text-[0.46rem] tracking-[0.12em] uppercase lg:text-[0.55rem]">
                      <span className={`block transition-transform duration-300 ${orbHover ? "-translate-y-full" : ""}`}>
                        <span className="block opacity-60">click to enter</span>
                        <span className="block text-accent-2">[ open menu ]</span>
                      </span>
                    </span>
                  </motion.span>
                )}
                {view === "corner" && (
                  <motion.span key="corner" className="relative grid h-full w-full place-items-center" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ duration: 0.2 }}>
                    <span className={`font-display col-start-1 row-start-1 text-[2.6rem] leading-none font-extrabold tracking-[-0.04em] transition-all duration-300 lg:text-[3.3rem] ${orbHover ? "-translate-y-8 opacity-0" : ""}`}>
                      DP
                    </span>
                    <span className={`col-start-1 row-start-1 grid grid-cols-2 gap-[10px] transition-all duration-300 ${orbHover ? "" : "translate-y-8 scale-50 opacity-0"}`}>
                      {[0, 1, 2, 3].map((d) => (
                        <span key={d} className={`h-[14px] w-[14px] rounded-full ${d === 3 ? "bg-accent-2" : "bg-paper"}`} />
                      ))}
                    </span>
                  </motion.span>
                )}
                {view === "open" && (
                  <motion.span key="open" className="relative px-2 text-center" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.2 }}>
                    {active ? (
                      <>
                        <span className="font-display block text-[1.2rem] leading-none font-extrabold">Go to</span>
                        <span className="mt-1 block font-mono text-[0.62rem] tracking-[0.08em] text-accent-2 uppercase">{active.label} ↵</span>
                      </>
                    ) : (
                      <>
                        <span className="block text-[1.6rem] leading-none">×</span>
                        <span className="mt-1 block font-mono text-[0.55rem] tracking-[0.1em] uppercase opacity-70">pick one</span>
                      </>
                    )}
                  </motion.span>
                )}
                {view === "going" && going && (
                  <motion.span key="going" className="relative px-2 text-center" initial={{ opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease }}>
                    <span className="block font-mono text-[0.6rem] tracking-[0.12em] text-accent-2 uppercase">{going.n} / opening</span>
                    <span className="font-display mt-1 block text-[1.25rem] leading-none font-extrabold tracking-[-0.02em]">{going.label}</span>
                    <span className="mx-auto mt-2 block h-[2px] w-12 overflow-hidden rounded-full bg-paper/15">
                      <motion.span className="block h-full origin-left bg-accent-2" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.85, ease: IRIS }} />
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          </motion.span>
        </span>
      </motion.button>
    </>
  );
}
