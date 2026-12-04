"use client";

import { type MotionValue, animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import Image from "next/image";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ORB_GO, type OrbGo, SECTIONS } from "@/lib/sections";

/*
 * The end of the home page: one print per section, hung on a line that runs
 * away from you, real 3D (a shared perspective, prints turned a little
 * towards you, a sagging wire, wooden pegs, a paper edge). Grab the line and
 * drag it up or down (sideways on phones) to pull the prints past you; it
 * keeps a little momentum and settles on a print. Clicking a print takes it
 * off the line: the rest scatter to both ends, it comes forward flat and
 * large, and the details sit beside it. "Open" hands it to the orb, which
 * flies it into the corner and opens the page.
 *
 * Everything moves with transforms only, and nothing runs while it is still.
 */

const NOTES: Record<string, string> = {
  about: "Who I am, what I work on, and the three things I keep coming back to.",
  projects: "Security tools I designed and shipped, with the reasoning behind each one.",
  lab: "My home SIEM lab: I run the attack, then catch it in Splunk and write it up.",
  ctf: "Challenges I wrote for others to break, and how the intended path works.",
  record: "Organisations, roles, and what I actually did in each of them.",
  credentials: "Certificates on file, each with the original attached.",
  toolkit: "The tools I use, each linked to the work that proves it.",
  contact: "WhatsApp or email, whichever is easier for you.",
};
const N = SECTIONS.length;

type V3 = [number, number, number];
type Geo = {
  small: boolean;
  w: number;
  h: number;
  cw: number;
  ch: number;
  persp: number;
  po: [number, number];
  t0: V3;
  step: V3;
  ry: number;
  rz: number;
  sc: number;
  peg: number;
  focus: { x: number; y: number; z: number; s: number };
};

function geometry(w: number, h: number): Geo {
  const small = w < 768;
  const cw = Math.round(small ? w * 0.84 : Math.min(w * 0.44, h * 0.82));
  const ch = Math.round(cw * 0.77);
  const persp = Math.round(small ? w * 1.15 : w * 0.53);
  const po: [number, number] = small ? [w * 0.8, h * 0.3] : [w * 0.74, h * 0.2];
  // Where a print lands when taken off the line: on the screen plane, so it stays sharp.
  const view = small ? { cx: w / 2, cy: h * 0.4, vw: w - 32 } : { cx: w * 0.67, cy: h * 0.52, vw: Math.min(w * 0.46, h) };
  return {
    small,
    w,
    h,
    cw,
    ch,
    persp,
    po,
    t0: small ? [-w * 0.06, h * 0.5, -12] : [w * 0.12, h * 0.66, -15],
    step: small ? [w * 0.24, -w * 0.15, -12] : [w * 0.14, -h * 0.138, -15],
    ry: -24,
    rz: 3,
    sc: 0.98,
    peg: Math.round(cw * 0.07),
    focus: { x: view.cx - cw / 2, y: view.cy - ch / 2, z: 0, s: view.vw / cw },
  };
}

// CSS rotations, for carrying the line's step into a print's own frame.
const rad = (d: number) => (d * Math.PI) / 180;
function rotY(v: V3, d: number): V3 {
  const c = Math.cos(rad(d));
  const s = Math.sin(rad(d));
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}
function rotZ(v: V3, d: number): V3 {
  const c = Math.cos(rad(d));
  const s = Math.sin(rad(d));
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
}

/** The wire from one peg to the next, as a few straight pieces with a little sag, in the print's own frame. */
function wire(g: Geo) {
  const local = rotZ(rotY(g.step, -g.ry), -g.rz).map((v) => v / g.sc) as V3;
  const len = Math.hypot(...local);
  const sag = len * 0.06;
  const pts: V3[] = [0, 1 / 3, 2 / 3, 1].map((t) => [g.peg + local[0] * t, local[1] * t + sag * 4 * t * (1 - t), local[2] * t]);
  return pts.slice(0, -1).map((a, i) => {
    const b = pts[i + 1];
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d);
    return {
      width: l + 0.6,
      transform: `translate3d(${a[0].toFixed(2)}px, ${a[1].toFixed(2)}px, ${a[2].toFixed(2)}px) rotateY(${Math.atan2(-d[2], d[0]).toFixed(4)}rad) rotateZ(${Math.asin(d[1] / l).toFixed(4)}rad)`,
    };
  });
}

/** Past either end the line gives, but less and less. */
const rubber = (p: number) => (p < 0 ? -Math.sqrt(-p) * 0.35 : p > N - 1 ? N - 1 + Math.sqrt(p - (N - 1)) * 0.35 : p);

export function Clothesline({ meta }: { meta: Record<string, string> }) {
  const ref = useRef<HTMLElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [touch, setTouch] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [front, setFront] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);
  const [gone, setGone] = useState(false);
  const [dragging, setDragging] = useState(false);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const focusRef = useRef<{ i: number; u: number } | null>(null);
  const spread = useMotionValue(0);
  const pos = useMotionValue(0); // which print is at the front, fractional while moving
  const glide = useRef<ReturnType<typeof animate> | null>(null);
  const drag = useRef<{ i: number; x: number; y: number; raw: number; moved: boolean; samples: { t: number; p: number }[] } | null>(null);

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

  useMotionValueEvent(pos, "change", (p) => {
    const f = Math.min(N - 1, Math.max(0, Math.round(p)));
    setFront((x) => (x === f ? x : f));
  });

  const settle = useCallback(
    (velocity = 0) => {
      glide.current?.stop();
      glide.current = animate(pos, 0, {
        type: "inertia",
        velocity,
        power: 0.25,
        timeConstant: 260,
        restDelta: 0.001,
        modifyTarget: (t) => Math.min(N - 1, Math.max(0, Math.round(t))),
      });
    },
    [pos],
  );

  const goTo = useCallback(
    (t: number) => {
      glide.current?.stop();
      glide.current = animate(pos, Math.min(N - 1, Math.max(0, t)), { type: "spring", stiffness: 170, damping: 26 });
    },
    [pos],
  );

  const close = useCallback(() => {
    if (!focusRef.current) return;
    animate(spread, 0, { duration: 0.8, ease: [0.65, 0, 0.2, 1] }).then(() => {
      focusRef.current = null;
      setFocus(null);
    });
    setFocus(-1);
  }, [spread]);

  // Esc hangs a print back.
  useEffect(() => {
    if (focus === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !gone && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus, gone, close]);

  const open = useCallback(() => {
    const f = focusRef.current;
    if (!f || gone) return;
    // About is this page: hang the print back and go to the top.
    if (f.i === 0) {
      close();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const el = cards.current[f.i];
    if (!el) return;
    const r = el.getBoundingClientRect();
    setGone(true);
    window.dispatchEvent(new CustomEvent<OrbGo>(ORB_GO, { detail: { i: f.i, rect: { x: r.left, y: r.top, w: r.width, h: r.height } } }));
    // Should nothing navigate, put everything back.
    window.setTimeout(() => {
      setGone(false);
      close();
    }, 4000);
  }, [gone, close]);

  const pick = useCallback(
    (i: number) => {
      if (gone) return;
      if (focusRef.current) return focusRef.current.i === i ? open() : close();
      glide.current?.stop();
      focusRef.current = { i, u: i - pos.get() };
      setHover(null);
      setFocus(i);
      animate(spread, 1, { duration: 0.95, ease: [0.65, 0, 0.2, 1] });
    },
    [gone, pos, spread, open, close],
  );

  const onHover = useCallback((i: number, v: boolean) => !focusRef.current && !drag.current?.moved && setHover(v ? i : null), []);
  const setCard = useCallback((i: number, el: HTMLDivElement | null) => {
    cards.current[i] = el;
  }, []);
  const wires = useMemo(() => (geo ? wire(geo) : []), [geo]);

  // ---- Dragging the line. Down (or left) pulls the prints towards you.
  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    const card = (e.target as HTMLElement).closest<HTMLElement>("[data-print]");
    glide.current?.stop();
    drag.current = { i: card ? Number(card.dataset.print) : -1, x: e.clientX, y: e.clientY, raw: pos.get(), moved: false, samples: [{ t: performance.now(), p: pos.get() }] };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || !geo || focusRef.current) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      d.moved = true;
      setDragging(true);
      setHover(null);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    const unit = Math.hypot(geo.step[0], geo.step[1]); // one print, on screen
    const along = e.pointerType === "touch" ? -dx : dy - dx * 0.6;
    const p = rubber(d.raw + along / unit);
    pos.set(p);
    const now = performance.now();
    d.samples.push({ t: now, p });
    while (d.samples.length > 2 && now - d.samples[0].t > 100) d.samples.shift();
  }
  function onPointerUp(e: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) {
      setDragging(false);
      const a = d.samples[0];
      const b = d.samples[d.samples.length - 1];
      const v = b.t > a.t ? ((b.p - a.p) / (b.t - a.t)) * 1000 : 0;
      settle(Math.max(-12, Math.min(12, v)));
      return;
    }
    // A click: press and release in about the same place.
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
    if (d.i >= 0) pick(d.i);
    else if (focusRef.current && !gone) close();
  }

  const shown = focus !== null && focus >= 0 ? focus : (hover ?? front);
  const sec = SECTIONS[shown];
  const out = focus !== null && focus >= 0;

  return (
    <section ref={ref} id="explore" aria-label="Explore the sections" className={`fl relative h-svh overflow-hidden ${out ? "is-out" : ""}`}>
      {geo && (
        <div
          className={`fl-stage absolute inset-0 z-10 select-none ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
          style={{ perspective: geo.persp, perspectiveOrigin: `${geo.po[0]}px ${geo.po[1]}px`, touchAction: touch ? "pan-y" : "none" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            if (drag.current?.moved) settle(0);
            drag.current = null;
            setDragging(false);
          }}
          onKeyDown={(e) => {
            if (focusRef.current) return;
            if (e.key === "ArrowDown" || e.key === "ArrowRight") (e.preventDefault(), goTo(Math.round(pos.get()) + 1));
            if (e.key === "ArrowUp" || e.key === "ArrowLeft") (e.preventDefault(), goTo(Math.round(pos.get()) - 1));
          }}
        >
          {SECTIONS.map((s, i) => (
            <Card
              key={s.id}
              i={i}
              geo={geo}
              pos={pos}
              spread={spread}
              focusRef={focusRef}
              wires={wires}
              last={i === N - 1}
              hover={hover === i}
              focused={focus === i}
              hidden={gone && focus === i}
              setCard={setCard}
              onHover={onHover}
              onPick={pick}
            />
          ))}
        </div>
      )}

      {/* the line fades out where the page continues */}
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-[16vh] bg-gradient-to-b from-transparent to-paper" />

      {/* Counter */}
      <div className="glass absolute top-7 right-5 z-20 rounded-full px-3.5 py-1.5 font-mono text-[0.7rem] tracking-[0.06em] tabular-nums md:right-8">
        {sec.n} — {String(N).padStart(2, "0")}
      </div>

      {/* Title and the words for the print in front (or under the pointer, or taken off) */}
      <div
        className={`fl-info pointer-events-none absolute z-20 ${geo?.small ? "inset-x-5 top-[13vh] bottom-[7vh] flex flex-col" : "top-[15vh] left-[max(1.5rem,calc((100vw-80rem)/2+2.5rem))] w-[min(30vw,25rem)]"}`}
      >
        <h2 className="font-display text-[min(19vw,17vh)] leading-[0.82] font-extrabold tracking-[-0.015em] uppercase [font-stretch:62%] md:text-[min(10.5vw,21vh)]">Explore</h2>
        <span className="mt-6 block h-px w-12 bg-ink/15" />
        <div className={geo?.small ? "mt-auto" : ""}>
          <div key={shown} className={`fl-words ${geo?.small && !out ? "hidden" : ""}`}>
            <p className="mt-4 text-[clamp(1.3rem,2vw,1.75rem)] leading-tight font-medium tracking-[-0.02em] text-ink">{sec.title}</p>
            <p className="mt-2 font-mono text-[0.66rem] tracking-[0.12em] text-ink-3 uppercase">
              <span className="text-accent">{sec.n}</span> · {sec.path === "/" ? "/home" : sec.path} · {meta[sec.id] ?? ""}
            </p>
            <p className="mt-3 max-w-[22rem] text-[0.88rem] leading-relaxed text-ink-2">{NOTES[sec.id]}</p>
          </div>
          {out && (
            <div className={`fl-actions pointer-events-auto mt-6 flex items-center gap-3 ${gone ? "opacity-0" : ""}`}>
              <button type="button" onClick={close} className="px-1 py-2 font-mono text-[0.7rem] tracking-[0.08em] text-ink uppercase underline-offset-4 hover:underline">
                Close
              </button>
              <button
                type="button"
                onClick={open}
                className="group flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 font-mono text-[0.68rem] tracking-[0.1em] text-paper uppercase transition-colors hover:bg-accent"
              >
                {sec.id === "about" ? "Back to top" : `Open ${sec.title}`}
                <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
              </button>
            </div>
          )}
        </div>
        {!out && (
          <p className={`fl-hint font-mono text-[0.62rem] tracking-[0.12em] text-ink-3 uppercase ${geo?.small ? "mt-3" : "mt-8"}`}>
            {touch ? "Swipe sideways · tap a print" : "Drag the line up or down · click a print"}
          </p>
        )}
      </div>
    </section>
  );
}

const Card = memo(function Card({
  i,
  geo,
  pos,
  spread,
  focusRef,
  wires,
  last,
  hover,
  focused,
  hidden,
  setCard,
  onHover,
  onPick,
}: {
  i: number;
  geo: Geo;
  pos: MotionValue<number>;
  spread: MotionValue<number>;
  focusRef: React.RefObject<{ i: number; u: number } | null>;
  wires: { width: number; transform: string }[];
  last: boolean;
  hover: boolean;
  focused: boolean;
  hidden: boolean;
  setCard: (i: number, el: HTMLDivElement | null) => void;
  onHover: (i: number, v: boolean) => void;
  onPick: (i: number) => void;
}) {
  const transform = useTransform([pos, spread], ([p, s]: number[]) => {
    let u = i - p;
    const f = focusRef.current;
    let k = 0;
    if (f) {
      if (f.i === i) {
        u = f.u;
        k = s;
      } else {
        u += s * (u < f.u ? -7 : 9); // the others scatter to both ends of the line
      }
    }
    const x = geo.t0[0] + u * geo.step[0];
    const y = geo.t0[1] + u * geo.step[1];
    const z = geo.t0[2] + u * geo.step[2];
    if (!k) return `translate3d(${x}px, ${y}px, ${z}px) rotateY(${geo.ry}deg) rotateZ(${geo.rz}deg) scale(${geo.sc})`;
    const F = geo.focus;
    const lift = Math.sin(Math.PI * k) * 90; // a little towards you on the way
    return `translate3d(${x + (F.x - x) * k}px, ${y + (F.y - y) * k}px, ${z + (F.z - z) * k + lift}px) rotateY(${geo.ry * (1 - k)}deg) rotateZ(${geo.rz * (1 - k)}deg) scale(${geo.sc + (F.s - geo.sc) * k})`;
  });
  const s = SECTIONS[i];

  return (
    <motion.div
      ref={(el) => setCard(i, el)}
      role="link"
      tabIndex={0}
      data-print={i}
      aria-label={`${s.title}: open`}
      className={`fl-card absolute top-0 left-0 outline-none ${hover ? "is-hover" : ""} ${focused ? "is-focus" : ""} ${hidden ? "is-gone" : ""}`}
      style={{ width: geo.cw, height: geo.ch, transform, ["--peg" as string]: `${geo.peg}px` }}
      onMouseEnter={() => onHover(i, true)}
      onMouseLeave={() => onHover(i, false)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPick(i))}
    >
      {/* the wire runs on to the next peg; past the last print it trails off */}
      {wires.map((w, k) => (
        <span key={k} aria-hidden className={`fl-wire ${last ? "is-tail" : ""}`} style={w} />
      ))}
      <div className="fl-lift">
        <div className="fl-sheet">
          <Image src={s.img} alt="" fill draggable={false} sizes={`${Math.round(geo.cw * 1.1)}px`} className="object-cover" style={{ objectPosition: s.pos }} />
          <span aria-hidden className="fl-edge-t" />
          <span aria-hidden className="fl-edge-r" />
        </div>
        <span aria-hidden className="fl-peg">
          <i className="fl-jaw" />
          <i className="fl-jaw" />
          <i className="fl-coil" />
        </span>
      </div>
    </motion.div>
  );
});
