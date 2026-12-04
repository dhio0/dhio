"use client";

import { useEffect, useRef } from "react";

/**
 * Background: three slow drifting light blobs, a fine dot grid, an occasional
 * light sweep, and a soft glow that trails the cursor. Everything moves with
 * transforms only, so it stays on the compositor and costs almost nothing.
 */
export function Ambient() {
  const glow = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = glow.current;
    if (!el || matchMedia("(hover: none)").matches) return;
    let x = innerWidth / 2;
    let y = innerHeight / 2;
    let tx = x;
    let ty = y;
    let raf = 0;
    let running = false;

    const tick = () => {
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.5) raf = requestAnimationFrame(tick);
      else running = false;
    };
    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!running) {
        running = true;
        raf = requestAnimationFrame(tick);
      }
    };
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div aria-hidden className="ambient">
      <div className="blob b1" />
      <div className="blob b2" />
      <div className="blob b3" />
      <div className="dots" />
      <div className="sweep" />
      <div ref={glow} className="cursor-glow" />
    </div>
  );
}
