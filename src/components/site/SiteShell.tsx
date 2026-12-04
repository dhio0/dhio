"use client";

import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import { useLenis } from "lenis/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { SECTIONS, sectionFor } from "@/lib/sections";
import { Orb } from "./Orb";

/**
 * Persistent frame around every page: the navigation orb, a Home button and
 * breadcrumb beside it, and a scroll progress line. On the home page the orb
 * waits in the middle of the hero and docks in the corner once you scroll on.
 * The admin area gets none of this.
 */
export function SiteShell({ meta, children }: { meta: Record<string, string>; children: React.ReactNode }) {
  const pathname = usePathname();
  const lenis = useLenis();
  const home = pathname === "/";
  const admin = pathname.startsWith("/admin");
  const [menuOpen, setMenuOpen] = useState(false);
  const [past, setPast] = useState(false);

  // Home: has the reader scrolled past the hero?
  useEffect(() => {
    if (!home) return setPast(false);
    const check = () => setPast(window.scrollY > window.innerHeight * 0.15);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, [home]);

  // The menu pauses scrolling and the background while it is open.
  useEffect(() => {
    if (admin) return;
    // Scoped to the background so the rest of the page is not restyled.
    document.querySelector(".ambient")?.classList.toggle("calm", menuOpen);
    if (menuOpen) lenis?.stop();
    else lenis?.start();
  }, [menuOpen, admin, lenis]);

  // Every page starts at the top (unless the link points at an anchor).
  useEffect(() => {
    if (window.location.hash) return;
    lenis?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
  }, [pathname, lenis]);

  const onOpenChange = useCallback((v: boolean) => setMenuOpen(v), []);
  const toTop = useCallback(() => lenis?.scrollTo(0, { duration: 1.4 }), [lenis]);

  if (admin) return <>{children}</>;

  const docked = !home || past;
  const section = home ? (past ? SECTIONS[0] : null) : sectionFor(pathname);

  return (
    <>
      <Orb meta={meta} docked={docked} onOpenChange={onOpenChange} onHome={toTop} />

      {/* Home button + breadcrumb, beside the docked orb */}
      <AnimatePresence>
        {docked && (
          <motion.div
            key="crumbs"
            className="fixed top-[29px] left-[86px] z-[80] flex items-center gap-2"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.35 }}
          >
            <HomeButton home={home} onTop={toTop} />
            {section && (
              <nav
                aria-label="Breadcrumb"
                className="glass hidden items-center gap-2 rounded-full px-3 py-[7px] font-mono text-[0.66rem] tracking-[0.06em] uppercase sm:flex"
              >
                <span className="text-accent">{section.n}</span>
                <span className="h-3 w-px bg-ink/15" />
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={section.id}
                    className="text-ink"
                    initial={{ y: 10, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -10, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    {section.title}
                  </motion.span>
                </AnimatePresence>
              </nav>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <Progress hidden={!docked} />

      {children}
    </>
  );
}

/** Glass pill that takes you back to the home screen. The fill sweeps in on hover. */
function HomeButton({ home, onTop }: { home: boolean; onTop: () => void }) {
  const inner = (
    <>
      <span aria-hidden className="absolute inset-0 origin-left scale-x-0 rounded-full bg-ink transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100" />
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="relative h-3.5 w-3.5 transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-translate-y-px group-hover:rotate-[-8deg]"
      >
        <path d="M2.5 7.2 8 2.6l5.5 4.6V13a.6.6 0 0 1-.6.6H9.7V9.8H6.3v3.8H3.1a.6.6 0 0 1-.6-.6Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
      <span className="relative">Home</span>
    </>
  );
  const cls =
    "glass group relative flex items-center gap-1.5 overflow-hidden rounded-full px-3 py-[7px] font-mono text-[0.66rem] tracking-[0.06em] text-ink uppercase transition-colors duration-300 hover:text-paper";
  return home ? (
    <button type="button" onClick={onTop} className={cls}>
      {inner}
    </button>
  ) : (
    <Link href="/" className={cls}>
      {inner}
    </Link>
  );
}

function Progress({ hidden }: { hidden: boolean }) {
  const { scrollYProgress } = useScroll();
  const x = useSpring(scrollYProgress, { stiffness: 160, damping: 30, mass: 0.3 });
  return (
    <motion.div
      aria-hidden
      style={{ scaleX: x, opacity: hidden ? 0 : 1 }}
      className="fixed top-0 left-0 z-[85] h-[2px] w-full origin-left bg-gradient-to-r from-accent to-accent-2"
    />
  );
}
