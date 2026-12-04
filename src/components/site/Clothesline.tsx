"use client";

import { type MotionValue, animate, motion, useMotionValue, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { useLenis } from "lenis/react";
import Image from "next/image";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ORB_GO, type OrbGo, SECTIONS } from "@/lib/sections";

/*
 * The end of the home page: prints from every section hung on one line that
 * runs away from you, real 3D (a shared perspective, cards turned a little
 * towards you, a sagging wire, wooden pegs, a paper edge). Scrolling feeds
 * the line past you; it loops, so there is always a print in front. Clicking
 * a print takes it off the line: the rest scatter to both ends, it comes
 * forward flat and large, and the details sit beside it. "Open" hands it to
 * the orb, which flies it into the corner and opens the page.
 *
 * Everything moves with transforms only; the wire is drawn once per print.
 */

type Print = { sec: number; src: string; pos?: string; caption: string; note: string };

const PRINTS: Print[] = [
  { sec: 1, src: "/cases/wf-chain-dark.webp", pos: "30% 30%", caption: "Evidence chain", note: "WebForensics: a one-sentence verdict, then every step back to the entry point." },
  { sec: 2, src: "/cases/siem-1-timechart.webp", caption: "SSH brute force", note: "Failed SSH logins per minute in Splunk, from a run against my own box." },
  { sec: 3, src: "/cases/reg-3-eval.webp", caption: "One hidden header", note: "X-Activate-Eval quietly turns a profile bio into Python." },
  { sec: 4, src: "/profile/dhio-formal.webp", pos: "50% 25%", caption: "On record", note: "Organisations, roles and what I actually did in each." },
  { sec: 1, src: "/cases/wf-inspect-dark.webp", caption: "Attack timeline", note: "One lane per actor, with the root cause marked on the chart." },
  { sec: 5, src: "/certs/google-cybersecurity.webp", caption: "Google Cybersecurity", note: "Professional certificate, with the PDF attached." },
  { sec: 2, src: "/cases/siem-2-timeline.webp", caption: "Encoded PowerShell", note: "Sysmon events stitched together by one ProcessGuid." },
  { sec: 3, src: "/cases/reg-4-blocked.webp", caption: "The filter", note: "The obvious payload trips the regex and the keyword blacklist." },
  { sec: 6, src: "/cases/wf-chain-light.webp", pos: "60% 40%", caption: "Skills with receipts", note: "Every skill links to the work that proves it." },
  { sec: 1, src: "/cases/wf-root-dark.webp", caption: "Root cause", note: "The vulnerable PHP line, next to its prepared-statement fix." },
  { sec: 2, src: "/cases/siem-3-timeline.webp", caption: "HFS RCE to persistence", note: "A whole intrusion chain on one timeline." },
  { sec: 5, src: "/certs/bncc-java.webp", caption: "BNCC Java", note: "Course certificate from BNCC." },
  { sec: 3, src: "/cases/reg-5-flag.webp", caption: "The flag", note: "chr() rebuilds the filename, and the flag prints in the terminal." },
  { sec: 7, src: "/profile/dhio-locked.webp", pos: "50% 30%", caption: "Say hello", note: "WhatsApp or email, whichever is easier for you." },
];
const N = PRINTS.length;
const BEHIND = 3; // prints kept before the front one, off the bottom-left edge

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
  const cw = Math.round(small ? w * 0.84 : w * 0.52);
  const ch = Math.round(cw * 0.77);
  const persp = Math.round(small ? w * 1.15 : w * 0.53);
  const po: [number, number] = small ? [w * 0.8, h * 0.34] : [w * 0.74, h * 0.24];
  // Where the focused print lands, and how big it looks there.
  const fz = 0; // on the screen plane, so it rasterises sharp
  const view = small ? { cx: w / 2, cy: h * 0.4, vw: w - 32 } : { cx: w * 0.67, cy: h * 0.52, vw: w * 0.46 };
  const k = (persp - fz) / persp;
  const pcx = po[0] + (view.cx - po[0]) * k;
  const pcy = po[1] + (view.cy - po[1]) * k;
  return {
    small,
    w,
    h,
    cw,
    ch,
    persp,
    po,
    t0: small ? [-w * 0.14, h * 0.6, -12] : [-w * 0.052, h * 0.886, -15],
    step: small ? [w * 0.24, -w * 0.15, -12] : [w * 0.14, -w * 0.0862, -15],
    ry: -24,
    rz: 3,
    sc: 0.98,
    peg: Math.round(cw * 0.07),
    focus: { x: pcx - cw / 2, y: pcy - ch / 2, z: fz, s: (view.vw / cw) * k },
  };
}

// CSS rotations, for carrying the line's step into a card's own frame.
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

/** The wire from one peg to the next, as a few straight pieces with a little sag, in the card's own frame. */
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

export function Clothesline({ meta }: { meta: Record<string, string> }) {
  const ref = useRef<HTMLElement>(null);
  const lenis = useLenis();
  const [geo, setGeo] = useState<Geo | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [front, setFront] = useState(0);
  const [inView, setInView] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  const [gone, setGone] = useState(false);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const focusRef = useRef<{ i: number; u: number } | null>(null);
  const down = useRef<{ i: number; x: number; y: number } | null>(null);
  const spread = useMotionValue(0);

  useEffect(() => {
    let t = 0;
    const measure = () => setGeo(geometry(window.innerWidth, window.innerHeight));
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

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "0px 0px -10% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Scrolling through the section feeds the whole line past you once.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const pos = useTransform(scrollYProgress, (v) => v * N);
  useMotionValueEvent(pos, "change", (p) => {
    const f = ((Math.round(p) % N) + N) % N;
    setFront((x) => (x === f ? x : f));
  });

  const close = useCallback(() => {
    if (!focusRef.current) return;
    animate(spread, 0, { duration: 0.8, ease: [0.65, 0, 0.2, 1] }).then(() => {
      focusRef.current = null;
      setFocus(null);
      lenis?.start();
    });
    setFocus(-1);
  }, [spread, lenis]);

  // While a print is off the line the page holds still; Esc hangs it back.
  useEffect(() => {
    if (focus === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !gone && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus, gone, close]);

  const open = useCallback(() => {
    const f = focusRef.current;
    if (!f || gone) return;
    const el = cards.current[f.i];
    if (!el) return;
    const r = el.getBoundingClientRect();
    setGone(true);
    window.dispatchEvent(new CustomEvent<OrbGo>(ORB_GO, { detail: { i: PRINTS[f.i].sec, rect: { x: r.left, y: r.top, w: r.width, h: r.height } } }));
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
      const p = pos.get();
      let u = (((i - p) % N) + N) % N;
      if (u >= N - BEHIND) u -= N;
      focusRef.current = { i, u };
      lenis?.stop();
      setHover(null);
      setFocus(i);
      animate(spread, 1, { duration: 0.95, ease: [0.65, 0, 0.2, 1] });
    },
    [gone, pos, lenis, spread, open, close],
  );

  const onHover = useCallback((i: number, v: boolean) => !focusRef.current && setHover(v ? i : null), []);
  const setCard = useCallback((i: number, el: HTMLDivElement | null) => {
    cards.current[i] = el;
  }, []);
  const wires = useMemo(() => (geo ? wire(geo) : []), [geo]);

  const shown = focus !== null && focus >= 0 ? focus : (hover ?? front);
  const p = PRINTS[shown];
  const sec = SECTIONS[p.sec];
  const out = focus !== null && focus >= 0;

  return (
    <section ref={ref} id="explore" aria-label="Explore the sections" className={`fl relative ${inView ? "in" : ""} ${out ? "is-out" : ""}`} style={{ height: `${N * 34 + 100}vh` }}>
      <div className="sticky top-0 h-svh overflow-hidden">
        {geo && (
          <div
            className="fl-stage absolute inset-0 z-10"
            style={{ perspective: geo.persp, perspectiveOrigin: `${geo.po[0]}px ${geo.po[1]}px` }}
            onPointerDown={(e) => {
              const card = (e.target as HTMLElement).closest<HTMLElement>("[data-print]");
              down.current = { i: card ? Number(card.dataset.print) : -1, x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              // A click is a press and release in about the same place; the card
              // under the pointer may change in between as prints lift and swing.
              const d = down.current;
              down.current = null;
              if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
              if (d.i >= 0) pick(d.i);
              else if (focusRef.current && !gone) close();
            }}
          >
            {PRINTS.map((print, i) => (
              <Card
                key={print.src}
                i={i}
                print={print}
                geo={geo}
                pos={pos}
                spread={spread}
                focusRef={focusRef}
                wires={wires}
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

        {/* Counter */}
        <div className="glass absolute top-7 right-5 z-20 rounded-full px-3.5 py-1.5 font-mono text-[0.7rem] tracking-[0.06em] tabular-nums md:right-8">
          {String(shown + 1).padStart(2, "0")} — {N}
        </div>

        {/* Title and the words for the print in front (or under the pointer, or taken off) */}
        <div
          className={`fl-info pointer-events-none absolute z-20 ${geo?.small ? "inset-x-5 top-[13vh] bottom-[7vh] flex flex-col" : "top-[17vh] left-[max(1.5rem,calc((100vw-80rem)/2+2.5rem))] w-[min(30vw,25rem)]"}`}
        >
          <h2 className="font-display text-[min(19vw,17vh)] leading-[0.82] font-extrabold tracking-[-0.015em] uppercase [font-stretch:62%] md:text-[min(10.5vw,21vh)]">Explore</h2>
          <span className="mt-6 block h-px w-12 bg-ink/15" />
          <div className={geo?.small ? "mt-auto" : ""}>
          <div key={shown} className={`fl-words ${geo?.small && !out ? "hidden" : ""}`}>
            <p className="mt-4 text-[clamp(1.3rem,2vw,1.75rem)] leading-tight font-medium tracking-[-0.02em] text-ink">{p.caption}</p>
            <p className="mt-2 font-mono text-[0.66rem] tracking-[0.12em] text-ink-3 uppercase">
              <span className="text-accent">{sec.n}</span> · {sec.title} · {meta[sec.id] ?? ""}
            </p>
            <p className="mt-3 max-w-[22rem] text-[0.88rem] leading-relaxed text-ink-2">{p.note}</p>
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
                Open {sec.title}
                <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
              </button>
            </div>
          )}
          </div>
          {!out && !geo?.small && <p className="fl-hint mt-8 font-mono text-[0.62rem] tracking-[0.12em] text-ink-3 uppercase">Scroll to feed the line · click a print</p>}
        </div>
      </div>
    </section>
  );
}

const Card = memo(function Card({
  i,
  print,
  geo,
  pos,
  spread,
  focusRef,
  wires,
  hover,
  focused,
  hidden,
  setCard,
  onHover,
  onPick,
}: {
  i: number;
  print: Print;
  geo: Geo;
  pos: MotionValue<number>;
  spread: MotionValue<number>;
  focusRef: React.RefObject<{ i: number; u: number } | null>;
  wires: { width: number; transform: string }[];
  hover: boolean;
  focused: boolean;
  hidden: boolean;
  setCard: (i: number, el: HTMLDivElement | null) => void;
  onHover: (i: number, v: boolean) => void;
  onPick: (i: number) => void;
}) {
  const transform = useTransform([pos, spread], ([p, s]: number[]) => {
    let u = (((i - p) % N) + N) % N;
    if (u >= N - BEHIND) u -= N;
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
  const sec = SECTIONS[print.sec];

  return (
    <motion.div
      ref={(el) => setCard(i, el)}
      role="link"
      tabIndex={0}
      data-print={i}
      aria-label={`${sec.title}: ${print.caption}`}
      className={`fl-card absolute top-0 left-0 cursor-pointer outline-none ${hover ? "is-hover" : ""} ${focused ? "is-focus" : ""} ${hidden ? "is-gone" : ""}`}
      style={{ width: geo.cw, height: geo.ch, transform, ["--peg" as string]: `${geo.peg}px` }}
      onMouseEnter={() => onHover(i, true)}
      onMouseLeave={() => onHover(i, false)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPick(i))}
    >
      {wires.map((w, k) => (
        <span key={k} aria-hidden className="fl-wire" style={w} />
      ))}
      <div className="fl-lift">
        <div className="fl-sheet">
          <Image src={print.src} alt="" fill sizes={`${Math.round(geo.cw * 0.9)}px`} className="object-cover" style={{ objectPosition: print.pos ?? "50% 40%" }} />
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
