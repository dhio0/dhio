"use client";

import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { SECTIONS, sectionFor } from "@/lib/sections";
import { ease } from "../motion";

/*
 * The site's only menu. One fixed orb that flies between three places:
 *   home    → large, in the middle of the hero (bottom-centre on phones)
 *   corner  → small, top-left, once you scroll on or open another page
 *   open    → centre of the screen, with the site laid out as a node map around it
 * Flights follow a curved path with a little anticipation and a jelly landing.
 * Picking a node pulls it into the orb, a dark iris swells out of the core,
 * the page changes underneath, and the iris shrinks back into the docked orb.
 *
 * Performance: the menu is plain HTML animated with CSS transforms (no SVG
 * repaints, no backdrop blur), and nothing runs per frame while idle.
 */

const CORNER = 56; // px, orb size in the corner
const CORE = 0.8; // core diameter as a share of the orb
const FLIGHT = [0.6, -0.28, 0.25, 1.08] as const; // pull back, launch, settle
const IRIS = [0.76, 0, 0.24, 1] as const;

type Vp = { w: number; h: number };
type State = "home" | "corner" | "open";
type Transit = { i: number; phase: "cover" | "reveal" };

function sizes(vp: Vp) {
  const mobile = vp.w < 1024;
  const short = vp.h < 700;
  const base = mobile ? (short ? 112 : 132) : 176;
  const openD = Math.min(150, vp.w * 0.26, vp.h * 0.24);
  return { mobile, short, base, openD };
}

function place(state: State, vp: Vp) {
  const { mobile, short, base, openD } = sizes(vp);
  if (state === "open") return { x: vp.w / 2, y: vp.h / 2, s: openD / base };
  if (state === "home") return { x: vp.w / 2, y: mobile ? vp.h - base / 2 - (short ? 14 : 28) : vp.h / 2 + 8, s: 1 };
  return { x: 20 + CORNER / 2, y: 20 + CORNER / 2, s: CORNER / base };
}

/** Where each node sits: on an ellipse around the open orb, starting at the top. */
function layout(vp: Vp) {
  const small = vp.w < 640;
  const cw = small ? 108 : 176;
  const ch = small ? 48 : 70;
  const rx = Math.min(vp.w / 2 - cw / 2 - 12, 340);
  const ry = Math.min(vp.h / 2 - ch / 2 - 48, 280);
  const r0 = sizes(vp).openD / 2 + 10;
  return {
    small,
    cw,
    ch,
    nodes: SECTIONS.map((_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / SECTIONS.length;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const x = rx * cos;
      const y = ry * sin;
      const dist = Math.hypot(x, y);
      // stop the connector at the edge of the card
      const ux = x / dist;
      const uy = y / dist;
      const edge = Math.min(Math.abs(ux) > 1e-6 ? cw / 2 / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-6 ? ch / 2 / Math.abs(uy) : Infinity);
      return { x, y, angle: Math.atan2(y, x), r0, len: Math.max(dist - edge - 8 - r0, 0), ux, uy };
    }),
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
  const [transit, setTransit] = useState<Transit | null>(null);
  const [warm, setWarm] = useState(false);

  // Orb centre and scale, driven by hand so the path can curve.
  const cx = useMotionValue(-400);
  const cy = useMotionValue(-400);
  const sc = useMotionValue(0);
  const baseRef = useRef(176);
  const ox = useTransform(cx, (v) => v - baseRef.current / 2);
  const oy = useTransform(cy, (v) => v - baseRef.current / 2);
  const skin = useRef<HTMLSpanElement>(null);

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
    let t = 0;
    const measure = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    const onResize = () => {
      window.clearTimeout(t);
      t = window.setTimeout(measure, 120);
    };
    measure();
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // Close on navigation and on Esc.
  useEffect(() => setOpen(false), [pathname, setOpen]);
  useEffect(() => {
    if (!open || transit) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, transit, setOpen]);

  // Prefetch every page so a pick feels instant.
  useEffect(() => {
    SECTIONS.forEach((s) => router.prefetch(s.path));
  }, [router]);

  // Draw the menu once, invisibly, while the page is idle, so the browser has
  // its fonts and layers ready and the first real open is as quick as the rest.
  useEffect(() => {
    let off = 0;
    const on = () => {
      setWarm(true);
      off = window.setTimeout(() => setWarm(false), 700);
    };
    const idle = window.requestIdleCallback ? window.requestIdleCallback(on, { timeout: 4000 }) : window.setTimeout(on, 2500);
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      window.clearTimeout(idle);
      window.clearTimeout(off);
    };
  }, []);

  const state: State = transit?.phase === "cover" || open ? "open" : docked ? "corner" : "home";
  if (vp) baseRef.current = sizes(vp).base;

  // ---- Flight: a quadratic curve between where the orb is and where it should be.
  const last = useRef<State | null>(null);
  useEffect(() => {
    if (!vp) return;
    const to = place(state, vp);
    const prev = last.current;
    last.current = state;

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
    if (reduce || prev === state) {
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
      duration: dist < 8 ? 0.5 : 0.95,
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

  // ---- Zoom-through transition.
  useEffect(() => {
    if (!vp || transit?.phase !== "cover") return;
    const { base } = sizes(vp);
    irisD.current = Math.hypot(vp.w, vp.h) + 60;
    irisK.set((CORE * base * place("open", vp).s) / irisD.current);
    irisO.set(1);
    const path = SECTIONS[transit.i].path;
    const c = animate(irisK, 1, { duration: 0.7, ease: IRIS, delay: 0.3 });
    c.then(() => router.push(path));
    return () => c.stop();
  }, [transit, vp, irisK, irisO, router]);

  // The new page has rendered under the iris: shrink it back into the orb.
  const transitRef = useRef(transit);
  transitRef.current = transit;
  useEffect(() => {
    const t = transitRef.current;
    if (!t || t.phase !== "cover") return;
    const id = window.setTimeout(() => setTransit({ ...t, phase: "reveal" }), 220);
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

  const { base } = sizes(vp);
  const map = layout(vp);
  const current = SECTIONS.findIndex((s) => s.id === sectionFor(pathname)?.id);
  const active = hover !== null ? SECTIONS[hover] : null;
  const going = transit ? SECTIONS[transit.i] : null;
  const leaving = transit?.phase === "cover";

  function pick(i: number) {
    if (transit) return;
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
    setHover(null);
    setTransit({ i, phase: "cover" });
  }

  const view = going && leaving ? "going" : state;

  return (
    <>
      {/* Node map overlay */}
      <AnimatePresence>
        {(open || warm) && (
          <motion.div
            key="menu"
            className={`fixed inset-0 z-[90] ${leaving ? "menu-leaving" : ""} ${open ? "" : "pointer-events-none"}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: open ? 1 : 0.01 }}
            exit={{ opacity: 0 }}
            transition={{ duration: open ? 0.25 : 0 }}
            role={open ? "menu" : undefined}
            aria-hidden={!open}
            aria-label="Go to a section"
          >
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => !transit && setOpen(false)}
              className="absolute inset-0 cursor-default bg-paper/[0.96]"
            />
            {/* connectors */}
            {map.nodes.map((n, i) => (
              <span
                key={`l${i}`}
                aria-hidden
                className={`link ${hover === i || transit?.i === i ? "is-on" : ""}`}
                style={{ width: n.len, transform: `rotate(${n.angle}rad) translateX(${n.r0}px)`, ["--i" as string]: i, ["--len" as string]: `${n.len}px` }}
              >
                <span className="link-line" />
                <span className="link-packet" />
              </span>
            ))}
            {/* nodes */}
            {SECTIONS.map((s, i) => {
              const n = map.nodes[i];
              const here = current === i;
              const picked = transit?.i === i;
              return (
                <div
                  key={s.id}
                  role="menuitem"
                  tabIndex={open ? 0 : -1}
                  aria-label={`${s.title}: ${meta[s.id] ?? ""}`}
                  className={`node absolute cursor-pointer outline-none ${picked ? "is-picked" : leaving ? "is-dropped" : ""}`}
                  style={{
                    left: vp.w / 2 + n.x - map.cw / 2,
                    top: vp.h / 2 + n.y - map.ch / 2,
                    width: map.cw,
                    height: map.ch,
                    ["--i" as string]: i,
                    ["--fx" as string]: `${-n.x}px`,
                    ["--fy" as string]: `${-n.y}px`,
                    ["--ox" as string]: `${n.ux * 8}px`,
                    ["--oy" as string]: `${n.uy * 8}px`,
                  }}
                  onMouseEnter={() => !transit && setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => !transit && setHover(i)}
                  onBlur={() => setHover(null)}
                  onClick={() => pick(i)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(i))}
                >
                  <div
                    className={`node-card relative flex h-full flex-col justify-center overflow-visible rounded-lg border bg-white px-3 shadow-[0_2px_0_rgba(21,20,15,0.06)] ${
                      here ? "border-dashed border-accent/60" : "border-line"
                    } ${map.small ? "" : "pl-4"}`}
                  >
                    <span aria-hidden className="node-bar absolute top-2 bottom-2 left-0 w-[3px] rounded-r bg-accent" />
                    <span aria-hidden className="node-corner tl" />
                    <span aria-hidden className="node-corner br" />
                    <span className="flex items-center justify-between font-mono text-[0.58rem] tracking-[0.1em] text-accent uppercase">
                      <span>
                        {s.n}
                        {!map.small && <span className="text-ink-3"> · {s.path === "/" ? "/home" : s.path}</span>}
                      </span>
                      <span className="node-go text-ink">→</span>
                    </span>
                    <span className={`font-display leading-tight font-extrabold tracking-[-0.02em] text-ink ${map.small ? "text-[0.95rem]" : "text-[1.15rem]"}`}>{s.label}</span>
                    {!map.small && (
                      <span className="truncate font-mono text-[0.58rem] tracking-[0.06em] text-ink-3 uppercase">{here ? "● you are here" : meta[s.id] ?? ""}</span>
                    )}
                  </div>
                </div>
              );
            })}
            <p className="pointer-events-none absolute inset-x-0 bottom-5 text-center font-mono text-[0.66rem] tracking-[0.08em] text-ink-3 uppercase">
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
            background: "radial-gradient(circle, #5a2a12 0%, #2a1b12 22%, #15140f 48%)",
          }}
        />
      )}

      {/* The orb */}
      <motion.button
        type="button"
        onClick={() => !transit && setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={open ? "Close menu" : "Open the section menu"}
        className={`orb-btn fixed top-0 left-0 z-[95] rounded-full outline-none is-${state}`}
        style={{ width: base, height: base, x: ox, y: oy, scale: sc, willChange: "transform" }}
      >
        <span ref={skin} className="absolute inset-0 block">
          <span className="orb-face absolute inset-0 block">
            <span aria-hidden className="orb-ring2" />
            <span aria-hidden className="orb-ring" />
            <span aria-hidden className="orb-orbit">
              <span className="orb-dot" />
            </span>

            <span className="orb-core absolute inset-[10%] grid place-items-center overflow-hidden text-paper">
              <AnimatePresence mode="popLayout" initial={false}>
                {view === "home" && (
                  <motion.span key="home" className="text-center" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.2 }}>
                    <span className="font-display block text-[1.1rem] leading-none font-extrabold tracking-[0.02em] lg:text-[1.4rem]">ACCESS</span>
                    <span className="orb-bar mx-auto mt-2 block h-[2px] w-10 rounded-full bg-accent lg:w-12" />
                    <span className="mt-2 block font-mono text-[0.46rem] tracking-[0.16em] uppercase opacity-55 lg:text-[0.55rem]">open menu</span>
                  </motion.span>
                )}
                {view === "corner" && (
                  <motion.span key="corner" className="grid h-full w-full place-items-center" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ duration: 0.2 }}>
                    <span className="font-display col-start-1 row-start-1 text-[2.8rem] leading-none font-extrabold tracking-[-0.04em] transition-[transform,opacity] duration-300 lg:text-[3.4rem] [.orb-btn:hover_&]:-translate-y-8 [.orb-btn:hover_&]:opacity-0">
                      DP
                    </span>
                    <span className="col-start-1 row-start-1 grid translate-y-8 scale-50 grid-cols-2 gap-[10px] opacity-0 transition-[transform,opacity] duration-300 [.orb-btn:hover_&]:translate-y-0 [.orb-btn:hover_&]:scale-100 [.orb-btn:hover_&]:opacity-100">
                      {[0, 1, 2, 3].map((d) => (
                        <span key={d} className={`h-[14px] w-[14px] rounded-full ${d === 3 ? "bg-accent" : "bg-paper"}`} />
                      ))}
                    </span>
                  </motion.span>
                )}
                {view === "open" && (
                  <motion.span key="open" className="px-2 text-center" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.2 }}>
                    {active ? (
                      <>
                        <span className="block font-mono text-[0.5rem] tracking-[0.12em] uppercase opacity-60">go to</span>
                        <span className="font-display mt-1 block text-[1.05rem] leading-none font-extrabold">{active.label}</span>
                      </>
                    ) : (
                      <>
                        <span className="block text-[1.5rem] leading-none">×</span>
                        <span className="mt-1 block font-mono text-[0.5rem] tracking-[0.12em] uppercase opacity-60">close</span>
                      </>
                    )}
                  </motion.span>
                )}
                {view === "going" && going && (
                  <motion.span key="going" className="px-2 text-center" initial={{ opacity: 0, scale: 1.3 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease }}>
                    <span className="block font-mono text-[0.5rem] tracking-[0.12em] text-accent-2 uppercase">{going.n} / opening</span>
                    <span className="font-display mt-1 block text-[1.05rem] leading-none font-extrabold tracking-[-0.02em]">{going.label}</span>
                    <span className="mx-auto mt-2 block h-[2px] w-10 overflow-hidden rounded-full bg-paper/15">
                      <motion.span className="block h-full origin-left bg-accent" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.9, ease: IRIS }} />
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          </span>
        </span>
      </motion.button>
    </>
  );
}
