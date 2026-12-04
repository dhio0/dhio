"use client";

import { type MotionValue, motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { useLenis } from "lenis/react";
import Image from "next/image";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { ORB_GO, type OrbGo, SECTIONS } from "@/lib/sections";

/*
 * The end of the home page: a deck of prints (screenshots and photos from
 * every section) pegged close together on a line that runs back into the
 * distance. Scrolling slides the whole deck along the line. Clicking a print
 * swings it off the line, flat and large, with its details beside it; from
 * there "Open" hands it to the orb, which flies it into the corner and opens
 * the page.
 *
 * Each print is its own 3D layer animated with transform and opacity only.
 */

type Print = { sec: number; src: string; pos?: string; caption: string; note: string };

const PRINTS: Print[] = [
  { sec: 1, src: "/cases/wf-chain-dark.webp", pos: "30% 30%", caption: "Evidence chain", note: "WebForensics: one-sentence verdict, then every step back to the entry point." },
  { sec: 1, src: "/cases/wf-inspect-dark.webp", caption: "Attack timeline", note: "One lane per actor, with the root cause marked on the chart." },
  { sec: 1, src: "/cases/wf-root-dark.webp", caption: "Root cause", note: "The vulnerable PHP line, next to its prepared-statement fix." },
  { sec: 2, src: "/cases/siem-1-timechart.webp", caption: "SSH brute force", note: "Failed SSH logins per minute in Splunk, from a run against my own box." },
  { sec: 2, src: "/cases/siem-2-timeline.webp", caption: "Encoded PowerShell", note: "Sysmon events stitched together by one ProcessGuid." },
  { sec: 2, src: "/cases/siem-3-timeline.webp", caption: "HFS RCE to persistence", note: "The whole intrusion chain on one timeline." },
  { sec: 3, src: "/cases/reg-2-echo.webp", caption: "Echo", note: "Without the header, the bio is only echoed back." },
  { sec: 3, src: "/cases/reg-3-eval.webp", caption: "One hidden header", note: "X-Activate-Eval turns the bio field into Python." },
  { sec: 3, src: "/cases/reg-4-blocked.webp", caption: "Filter", note: "The obvious payload trips the regex and the keyword blacklist." },
  { sec: 3, src: "/cases/reg-5-flag.webp", caption: "Flag", note: "chr() rebuilds the filename, and the flag prints in the terminal." },
  { sec: 4, src: "/profile/dhio-formal.webp", pos: "50% 25%", caption: "On record", note: "Organisations, roles and what I did in each." },
  { sec: 5, src: "/certs/google-cybersecurity.webp", caption: "Google Cybersecurity", note: "Professional certificate, with the PDF attached." },
  { sec: 5, src: "/certs/bncc-java.webp", caption: "BNCC Java", note: "Course certificate from BNCC." },
  { sec: 6, src: "/cases/wf-chain-light.webp", pos: "60% 40%", caption: "Skills with receipts", note: "Every skill links to the work that proves it." },
  { sec: 7, src: "/profile/dhio-locked.webp", pos: "50% 30%", caption: "Say hello", note: "WhatsApp or email, whichever is easier." },
];
const N = PRINTS.length;

type Geo = { small: boolean; w: number; h: number; cw: number; ch: number; step: number; ox: number; oy: number; angle: number };
type Focus = { i: number; x: number; y: number; z: number; s: number };

function geometry(w: number, h: number): Geo {
  const small = w < 768;
  const cw = Math.round(small ? Math.min(w * 0.8, 330) : Math.min(Math.max(w * 0.38, 400), 600));
  return {
    small,
    w,
    h,
    cw,
    ch: Math.round(cw * 0.66),
    step: Math.round(cw * 0.28),
    ox: Math.round(small ? w * 0.12 : w * 0.34),
    oy: Math.round(small ? h * 0.42 : h * 0.34),
    angle: 62,
  };
}

/** Where a focused print lands: flat and large, right of the details (above them on phones). */
function target(g: Geo) {
  if (g.small) return { x: 16, y: Math.round(g.h * 0.27), w: g.w - 32 };
  const tw = Math.round(Math.min(g.w * 0.5, g.h * 0.95));
  const th = tw * 0.66;
  return { x: Math.round(g.w * 0.95 - tw), y: Math.round((g.h - th) / 2 + 12), w: tw };
}

export function Clothesline({ meta }: { meta: Record<string, string> }) {
  const ref = useRef<HTMLElement>(null);
  const lenis = useLenis();
  const [geo, setGeo] = useState<Geo | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [front, setFront] = useState(0);
  const [inView, setInView] = useState(false);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [gone, setGone] = useState(false);
  const faces = useRef<(HTMLAnchorElement | null)[]>([]);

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
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "0px 0px -15% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Scroll slides the deck along the line, front print first.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const step = geo?.step ?? 100;
  const shift = useTransform(scrollYProgress, [0, 1], [step * 0.6, -(N - 1.6) * step]);
  useMotionValueEvent(shift, "change", (s) => {
    const f = Math.min(N - 1, Math.max(0, Math.round(-s / step)));
    setFront((p) => (p === f ? p : f));
  });

  const close = useCallback(() => {
    setFocus(null);
    lenis?.start();
  }, [lenis]);

  // While a print is out the page holds still; Esc puts it back.
  useEffect(() => {
    if (!focus) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !gone && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus, gone, close]);

  function pick(i: number) {
    if (!geo || gone) return;
    if (focus?.i === i) return open();
    if (focus) return close();
    const rad = (geo.angle * Math.PI) / 180;
    const u = i * geo.step + shift.get();
    const t = target(geo);
    lenis?.stop();
    setHover(null);
    setFocus({ i, x: t.x - (geo.ox + u * Math.cos(rad)), y: t.y - geo.oy, z: u * Math.sin(rad), s: t.w / geo.cw });
  }

  function open() {
    if (!focus || gone) return;
    const el = faces.current[focus.i];
    if (!el) return;
    const r = el.getBoundingClientRect();
    setGone(true);
    window.dispatchEvent(new CustomEvent<OrbGo>(ORB_GO, { detail: { i: PRINTS[focus.i].sec, rect: { x: r.left, y: r.top, w: r.width, h: r.height } } }));
    // Should nothing navigate, put everything back.
    window.setTimeout(() => {
      setGone(false);
      close();
    }, 4000);
  }

  // Stable handlers, so the prints only re-render when their own props change.
  const live = useRef({ pick, focus });
  live.current = { pick, focus };
  const onHover = useCallback((i: number, v: boolean) => !live.current.focus && setHover(v ? i : null), []);
  const onPick = useCallback((i: number) => live.current.pick(i), []);
  const setFace = useCallback((i: number, el: HTMLAnchorElement | null) => {
    faces.current[i] = el;
  }, []);

  const shown = focus?.i ?? hover ?? front;
  const p = PRINTS[shown];
  const sec = SECTIONS[p.sec];

  return (
    <section ref={ref} id="explore" aria-label="Explore the sections" className={`clothes relative h-[340vh] ${inView ? "in" : ""} ${focus ? "is-focus" : ""}`}>
      <div className="sticky top-0 h-svh overflow-hidden">
        {/* Title, behind the line */}
        <div className="shell pointer-events-none relative z-0 flex h-full flex-col pt-[13vh] md:pt-[16vh]">
          <span className="label">
            Index · {N} prints from {SECTIONS.length - 1} rooms
          </span>
          <h2 className="font-display mt-3 text-[min(21vw,24vh)] leading-[0.8] font-extrabold tracking-[-0.06em] [font-stretch:80%] md:text-[min(13vw,28vh)]">
            Explore<span className="text-accent">.</span>
          </h2>
          <div className="clothes-hud mt-auto mb-[6vh] flex flex-wrap items-end gap-x-10 gap-y-3">
            <div className="flex items-end gap-5 font-mono text-[0.66rem] tracking-[0.1em] text-ink-3 uppercase">
              <span>
                <span className="text-[1.6rem] leading-none tracking-[-0.02em] text-ink tabular-nums">{String(shown + 1).padStart(2, "0")}</span> / {N}
              </span>
              <span className="pb-1">
                <span className="text-accent">{sec.n}</span> <span className="text-ink">{sec.title}</span> · {p.caption}
              </span>
            </div>
            <p className="max-w-[20rem] pb-0.5 text-[0.85rem] leading-snug text-ink-2">Scroll to slide the line. Click a print to take it off.</p>
          </div>
        </div>

        {/* Details of the print that is out */}
        {focus && geo && (
          <div
            key={focus.i}
            className={`clothes-panel absolute z-30 ${geo.small ? "inset-x-4 bottom-[6vh]" : "top-[50vh] left-[max(1.25rem,calc((100vw-80rem)/2+2.5rem))] w-[min(30vw,24rem)]"} ${gone ? "is-gone" : ""}`}
          >
            <span className="label">
              <span className="text-accent">{sec.n}</span> · {sec.title} · {meta[sec.id] ?? ""}
            </span>
            <h3 className="font-display mt-2 text-[clamp(1.6rem,3vw,2.6rem)] leading-[0.95] font-extrabold tracking-[-0.035em]">{p.caption}</h3>
            <p className="mt-3 text-[0.92rem] leading-snug text-ink-2">{p.note}</p>
            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={open}
                className="group flex items-center gap-2 rounded-full bg-ink px-4 py-2 font-mono text-[0.68rem] tracking-[0.1em] text-paper uppercase transition-colors hover:bg-accent"
              >
                Open {sec.title}
                <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
              </button>
              <button
                type="button"
                onClick={close}
                className="rounded-full border border-ink/20 px-4 py-2 font-mono text-[0.68rem] tracking-[0.1em] text-ink uppercase transition-colors hover:border-ink"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {geo && (
          <div className="clothes-stage absolute inset-0 z-10" style={{ perspective: geo.small ? 900 : 1500, perspectiveOrigin: geo.small ? "85% 0%" : "92% -4%" }}>
            {focus && <button type="button" aria-label="Put the print back" tabIndex={-1} className="absolute inset-0 z-[1] cursor-default" onClick={() => !gone && close()} />}
            {/* the string */}
            <span
              aria-hidden
              className="clothes-string"
              style={{ left: geo.ox, top: geo.oy, width: (N + 8) * geo.step, transform: `rotateY(${geo.angle}deg) translateX(${-6 * geo.step}px)` }}
            />
            {PRINTS.map((print, i) => (
              <Peg
                key={print.src}
                i={i}
                print={print}
                geo={geo}
                shift={shift}
                hover={hover === i && !focus}
                focus={focus?.i === i ? focus : null}
                hidden={gone && focus?.i === i}
                setFace={setFace}
                onHover={onHover}
                onPick={onPick}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

const Peg = memo(function Peg({
  i,
  print,
  geo,
  shift,
  hover,
  focus,
  hidden,
  setFace,
  onHover,
  onPick,
}: {
  i: number;
  print: Print;
  geo: Geo;
  shift: MotionValue<number>;
  hover: boolean;
  focus: Focus | null;
  hidden: boolean;
  setFace: (i: number, el: HTMLAnchorElement | null) => void;
  onHover: (i: number, v: boolean) => void;
  onPick: (i: number) => void;
}) {
  const rad = (geo.angle * Math.PI) / 180;
  const u = useTransform(shift, (v) => i * geo.step + v);
  const x = useTransform(u, (v) => v * Math.cos(rad));
  const z = useTransform(u, (v) => -v * Math.sin(rad));
  // Prints that slide past the front fade out before they get too close.
  const opacity = useTransform(u, (v) => Math.min(1, Math.max(0, (v + geo.step * 1.1) / (geo.step * 0.45))));
  const sec = SECTIONS[print.sec];

  return (
    <motion.div
      className="clothes-slot pointer-events-none absolute"
      style={{ left: geo.ox, top: geo.oy, width: geo.cw, height: geo.ch, x, z, zIndex: focus ? 60 : hover ? 40 : 10 + N - i }}
    >
      {/* opacity lives here, not on the slot: opacity on the slot would flatten the 3D swing */}
      <motion.a
        ref={(el) => setFace(i, el)}
        href={sec.path}
        className={`print pointer-events-auto block h-full w-full outline-none ${hover ? "is-on" : ""} ${focus ? "is-focus" : ""} ${hidden ? "is-gone" : ""}`}
        style={{
          opacity: focus ? 1 : opacity,
          ["--a" as string]: `${geo.angle}deg`,
          ["--d" as string]: `${i * 45}ms`,
          ...(focus && {
            ["--fx" as string]: `${focus.x}px`,
            ["--fy" as string]: `${focus.y}px`,
            ["--fz" as string]: `${focus.z}px`,
            ["--fs" as string]: focus.s,
          }),
        }}
        onMouseEnter={() => onHover(i, true)}
        onMouseLeave={() => onHover(i, false)}
        onFocus={() => onHover(i, true)}
        onBlur={() => onHover(i, false)}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          onPick(i);
        }}
        aria-label={`${sec.title}: ${print.caption}`}
      >
        <span className="swing block h-full w-full">
          <span aria-hidden className="peg" />
          <span className="print-paper block h-full w-full">
            <span className="relative block h-full w-full overflow-hidden bg-ink">
              <Image src={print.src} alt="" fill sizes={`${Math.round(geo.cw * 1.3)}px`} className="object-cover" style={{ objectPosition: print.pos ?? "50% 40%" }} />
              <span className="print-shine" />
            </span>
          </span>
        </span>
      </motion.a>
    </motion.div>
  );
});
