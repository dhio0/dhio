"use client";

import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ORB_GO, type OrbGo, SECTIONS, sectionFor } from "@/lib/sections";
import { ease } from "../motion";

/*
 * The site's menu. One fixed orb that lives in the top-left corner, with a
 * small deck of photos fanned out behind it that slowly deals through the
 * sections. Clicking it flies the orb (on a curved path) to the middle of the
 * screen, where the site opens around it as a ring cut into eight photo
 * wedges. Picking a wedge pulls it into the orb, a dark iris swells out of the
 * core, the page changes underneath, and the iris shrinks back into the
 * docked orb. Cards on the home page's clothesline use the same iris: the
 * card flies into the corner orb first.
 *
 * Performance: wedges are plain HTML clipped once and animated with CSS
 * transforms and opacity; nothing runs per frame while idle.
 */

const CORNER = 56; // px, orb size in the corner
const CORE = 0.8; // core diameter as a share of the orb
const FLIGHT = [0.6, -0.28, 0.25, 1.08] as const; // pull back, launch, settle
const IRIS = [0.76, 0, 0.24, 1] as const;

type Vp = { w: number; h: number };
type State = "corner" | "open";
type Rect = OrbGo["rect"];
type Transit = { i: number; phase: "cover" | "reveal"; card?: Rect };

function sizes(vp: Vp) {
  const base = vp.w < 1024 ? 132 : 176;
  const openD = Math.min(150, vp.w * 0.26, vp.h * 0.24);
  return { base, openD };
}

function place(state: State, vp: Vp) {
  const { base, openD } = sizes(vp);
  if (state === "open") return { x: vp.w / 2, y: vp.h / 2, s: openD / base };
  return { x: 20 + CORNER / 2, y: 20 + CORNER / 2, s: CORNER / base };
}

/** The ring: eight annular wedges around the open orb, the first at the top. */
function ring(vp: Vp) {
  const small = vp.w < 640;
  const R = Math.round(Math.min(vp.w * 0.47, vp.h * 0.43, 330));
  const r = Math.round(sizes(vp).openD / 2 + (small ? 10 : 14));
  const gap = small ? 3 : 4; // half the gap between wedges, px
  const step = (Math.PI * 2) / SECTIONS.length;
  const pt = (rad: number, a: number) => [R + rad * Math.cos(a), R + rad * Math.sin(a)] as const;
  const f = (v: number) => v.toFixed(1);
  return {
    small,
    R,
    r,
    wedges: SECTIONS.map((_, i) => {
      const a = -Math.PI / 2 + i * step;
      const [x0, y0] = pt(R, a - step / 2 + gap / R);
      const [x1, y1] = pt(R, a + step / 2 - gap / R);
      const [x2, y2] = pt(r, a + step / 2 - gap / r);
      const [x3, y3] = pt(r, a - step / 2 + gap / r);
      const [xm, ym] = pt(R, a);
      const xs = [x0, x1, x2, x3, xm];
      const ys = [y0, y1, y2, y3, ym];
      const left = Math.min(...xs);
      const top = Math.min(...ys);
      const [lx, ly] = pt(r + (R - r) * 0.56, a);
      return {
        d: `M${f(x0)} ${f(y0)}A${R} ${R} 0 0 1 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${r} ${r} 0 0 0 ${f(x3)} ${f(y3)}Z`,
        box: { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top },
        lx,
        ly,
        ux: Math.cos(a),
        uy: Math.sin(a),
      };
    }),
  };
}

export function Orb({ meta, onOpenChange }: { meta: Record<string, string>; onOpenChange: (open: boolean) => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const reduce = useReducedMotion();
  const [vp, setVp] = useState<Vp | null>(null);
  const [open, setOpenState] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [transit, setTransit] = useState<Transit | null>(null);
  const [warm, setWarm] = useState(false);
  const [landed, setLanded] = useState(false);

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

  const transitRef = useRef(transit);
  transitRef.current = transit;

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

  // Draw the menu once, invisibly, while the page is idle, so its photos are
  // decoded and its layers ready before the first real open.
  useEffect(() => {
    let off = 0;
    const on = () => {
      setWarm(true);
      off = window.setTimeout(() => setWarm(false), 900);
    };
    const idle = window.requestIdleCallback ? window.requestIdleCallback(on, { timeout: 4000 }) : window.setTimeout(on, 2500);
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      window.clearTimeout(idle);
      window.clearTimeout(off);
    };
  }, []);

  // A card elsewhere on the page asks to be opened.
  useEffect(() => {
    const on = (e: Event) => {
      const { i, rect } = (e as CustomEvent<OrbGo>).detail;
      if (transitRef.current) return;
      if (reduce) return router.push(SECTIONS[i].path);
      setTransit({ i, phase: "cover", card: rect });
    };
    window.addEventListener(ORB_GO, on);
    return () => window.removeEventListener(ORB_GO, on);
  }, [reduce, router]);

  const state: State = open || (transit?.phase === "cover" && !transit.card) ? "open" : "corner";
  if (vp) baseRef.current = sizes(vp).base;

  // ---- Flight: a quadratic curve between where the orb is and where it should be.
  const last = useRef<State | null>(null);
  useEffect(() => {
    if (!vp) return;
    const to = place(state, vp);
    const prev = last.current;
    last.current = state;
    setLanded(false);

    const setSkin = (a: number, st: number) => {
      if (skin.current) skin.current.style.transform = st ? `rotate(${a}rad) scale(${1 + st}, ${1 - st * 0.55}) rotate(${-a}rad)` : "";
    };

    // First paint: pop in where it belongs.
    if (!prev) {
      cx.set(to.x);
      cy.set(to.y);
      const c = animate(sc, to.s, reduce ? { duration: 0 } : { type: "spring", stiffness: 150, damping: 15, delay: 0.55 });
      c.then(() => setLanded(true));
      return () => c.stop();
    }
    // Resize, or reduced motion: jump.
    if (reduce || prev === state) {
      cx.set(to.x);
      cy.set(to.y);
      sc.set(to.s);
      setLanded(true);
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
      setLanded(true);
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
    const o = place(transit.card ? "corner" : "open", vp);
    const far = Math.max(Math.hypot(o.x, o.y), Math.hypot(vp.w - o.x, o.y), Math.hypot(o.x, vp.h - o.y), Math.hypot(vp.w - o.x, vp.h - o.y));
    irisD.current = Math.ceil(far * 2 + 40);
    irisK.set((CORE * sizes(vp).base * o.s) / irisD.current);
    irisO.set(1);
    const path = SECTIONS[transit.i].path;
    const c = animate(irisK, 1, transit.card ? { duration: 0.75, ease: IRIS, delay: 0.7 } : { duration: 0.7, ease: IRIS, delay: 0.3 });
    c.then(() => router.push(path));
    return () => c.stop();
  }, [transit, vp, irisK, irisO, router]);

  // The new page has rendered under the iris: shrink it back into the orb.
  useEffect(() => {
    const t = transitRef.current;
    if (!t || t.phase !== "cover") return;
    const id = window.setTimeout(() => setTransit({ i: t.i, phase: "reveal" }), 220);
    return () => window.clearTimeout(id);
  }, [pathname]);

  useEffect(() => {
    if (!vp || transit?.phase !== "reveal") return;
    const end = (CORE * sizes(vp).base * place("corner", vp).s) / irisD.current;
    const k = animate(irisK, end, { duration: 0.95, ease: FLIGHT });
    const o = animate(irisO, 0, { duration: 0.3, delay: 0.7 });
    o.then(() => setTransit(null));
    return () => {
      k.stop();
      o.stop();
    };
  }, [transit, vp, irisK, irisO]);

  if (!vp) return null;

  const { base } = sizes(vp);
  const wheel = ring(vp);
  const current = SECTIONS.findIndex((s) => s.id === sectionFor(pathname)?.id);
  const active = hover !== null ? SECTIONS[hover] : null;
  const going = transit ? SECTIONS[transit.i] : null;
  const leaving = transit?.phase === "cover" && !transit.card;
  const corner = place("corner", vp);

  function pick(i: number) {
    if (transit) return;
    const s = SECTIONS[i];
    if (i === current) {
      setOpen(false);
      if (s.path === "/") window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (reduce) {
      router.push(s.path);
      return;
    }
    setHover(null);
    setTransit({ i, phase: "cover" });
  }

  // When the flying card lands, the orb gulps it.
  const gulp = () => {
    const s = sc.get();
    animate(sc, [s, s * 1.2, s], { duration: 0.5, ease: [0.34, 1.56, 0.64, 1] });
  };

  const view = going && leaving ? "going" : state;
  const cxp = vp.w / 2;
  const cyp = vp.h / 2;

  return (
    <>
      {/* The ring menu */}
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
              tabIndex={-1}
              onClick={() => !transit && setOpen(false)}
              className="absolute inset-0 cursor-default bg-paper/[0.96]"
            />
            {/* a slow dial around the ring */}
            <span
              aria-hidden
              className="ring-dial"
              style={{ left: cxp - wheel.R - 16, top: cyp - wheel.R - 16, width: wheel.R * 2 + 32, height: wheel.R * 2 + 32 }}
            />
            {SECTIONS.map((s, i) => {
              const w = wheel.wedges[i];
              const here = current === i;
              const picked = transit?.i === i && leaving;
              return (
                <div
                  key={s.id}
                  className={`wedge pointer-events-none absolute ${picked ? "is-picked" : leaving ? "is-dropped" : ""}`}
                  style={{ left: cxp - wheel.R, top: cyp - wheel.R, width: wheel.R * 2, height: wheel.R * 2, ["--i" as string]: i }}
                >
                  <div
                    role="menuitem"
                    tabIndex={open ? 0 : -1}
                    aria-label={`${s.title}: ${meta[s.id] ?? ""}`}
                    className={`wedge-face pointer-events-auto absolute inset-0 cursor-pointer outline-none ${here ? "is-here" : ""}`}
                    style={{ clipPath: `path('${w.d}')`, ["--ux" as string]: w.ux, ["--uy" as string]: w.uy }}
                    onMouseEnter={() => !transit && setHover(i)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => !transit && setHover(i)}
                    onBlur={() => setHover(null)}
                    onClick={() => pick(i)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick(i))}
                  >
                    <span className="absolute bg-ink" style={w.box}>
                      <Image src={s.img} alt="" fill sizes={`${Math.ceil(Math.max(w.box.width, w.box.height))}px`} className="wedge-img object-cover" style={{ objectPosition: s.pos }} />
                    </span>
                    <span aria-hidden className="wedge-shade absolute inset-0" />
                    <span aria-hidden className="wedge-tint absolute inset-0" />
                    <span
                      className="absolute -translate-x-1/2 -translate-y-1/2 text-center whitespace-nowrap text-paper"
                      style={{ left: w.lx, top: w.ly }}
                    >
                      <span className="block font-mono text-[0.58rem] tracking-[0.14em] text-accent-2">{here ? "● here" : s.n}</span>
                      <span className={`font-display block leading-none font-extrabold tracking-[-0.02em] ${wheel.small ? "mt-0.5 text-[0.9rem]" : "mt-1 text-[1.3rem]"}`}>{s.label}</span>
                      {!wheel.small && <span className="wedge-meta mt-1.5 block max-w-[9rem] truncate font-mono text-[0.55rem] tracking-[0.08em] uppercase">{meta[s.id] ?? ""}</span>}
                    </span>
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

      {/* A card from the page, flying into the corner orb */}
      {transit?.phase === "cover" && transit.card && (
        <Flyer key={transit.i} rect={transit.card} to={corner} section={SECTIONS[transit.i]} onLand={gulp} />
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

      {/* Photo deck fanned out behind the docked orb (a sibling, so orb hover can fan it wider) */}
      <Deck show={state === "corner" && landed && !transit} x={corner.x} y={corner.y} />
    </>
  );
}

/**
 * Five small prints around the top-right of the docked orb. Every few seconds
 * the deck deals: each print slides one slot along the arc, the last one
 * drops away, and a new one comes out from behind the orb.
 */
function Deck({ show, x, y }: { show: boolean; x: number; y: number }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!show) return;
    const id = window.setInterval(() => !document.hidden && setTick((t) => t + 1), 2800);
    return () => window.clearInterval(id);
  }, [show]);

  return (
    <div aria-hidden className={`deck ${show ? "is-on" : ""}`} style={{ left: x, top: y }}>
      {[0, 1, 2, 3, 4].map((c) => {
        const slot = (c + tick) % 5;
        const s = SECTIONS[(((tick - slot) % SECTIONS.length) + SECTIONS.length) % SECTIONS.length];
        return (
          <span key={c} className="deck-card" data-slot={slot}>
            <Image src={s.img} alt="" fill sizes="64px" className="object-cover" style={{ objectPosition: s.pos }} />
          </span>
        );
      })}
    </div>
  );
}

/** A copy of a picked card that flies along a curve into the corner orb and rounds off as it lands. */
function Flyer({ rect, to, section, onLand }: { rect: Rect; to: { x: number; y: number }; section: (typeof SECTIONS)[number]; onLand: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  const land = useRef(onLand);
  land.current = onLand;

  const tx = to.x;
  const ty = to.y;
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const to = { x: tx, y: ty };
    const from = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const ctl = { x: (from.x + to.x) / 2 - dy * 0.28, y: (from.y + to.y) / 2 + dx * 0.28 };
    const set = (k: number) => {
      const u = 1 - k;
      const x = u * u * from.x + 2 * u * k * ctl.x + k * k * to.x;
      const y = u * u * from.y + 2 * u * k * ctl.y + k * k * to.y;
      const q = Math.min(1, k * 1.25); // the size settles a little before the position
      const w = rect.w + (CORNER - rect.w) * q;
      const h = rect.h + (CORNER - rect.h) * q;
      node.style.width = `${w}px`;
      node.style.height = `${h}px`;
      node.style.borderRadius = `${6 + (CORNER / 2 - 6) * q}px`;
      node.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2}px, 0)`;
    };
    set(0);
    const fly = animate(0, 1, { duration: 0.62, ease: [0.55, 0, 0.2, 1], onUpdate: set });
    let fade: ReturnType<typeof animate> | undefined;
    fly.then(() => {
      land.current();
      fade = animate(node, { opacity: 0 }, { duration: 0.18 });
    });
    return () => {
      fly.stop();
      fade?.stop();
    };
  }, [rect, tx, ty]);

  return (
    <div ref={el} aria-hidden className="pointer-events-none fixed top-0 left-0 z-[96] overflow-hidden bg-ink shadow-[0_18px_40px_-16px_rgb(21_20_15/0.6)]" style={{ willChange: "transform" }}>
      <Image src={section.img} alt="" fill sizes="420px" className="object-cover" style={{ objectPosition: section.pos }} />
    </div>
  );
}
