"use client";

import { motion, useScroll, useSpring } from "motion/react";
import { useLenis } from "lenis/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { sectionFor } from "@/lib/sections";
import { Orb } from "./Orb";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Persistent frame around every page: the navigation orb, a breadcrumb next
 * to it, the theme toggle and a scroll progress line. Home is locked to one
 * screen; every other page scrolls. The admin area gets none of this.
 */
export function SiteShell({ meta, children }: { meta: Record<string, string>; children: React.ReactNode }) {
  const pathname = usePathname();
  const lenis = useLenis();
  const home = pathname === "/";
  const admin = pathname.startsWith("/admin");
  const section = sectionFor(pathname);
  const [menuOpen, setMenuOpen] = useState(false);

  // Home cannot scroll; pages can. The menu pauses scrolling while open.
  useEffect(() => {
    if (admin) return;
    const lock = home || menuOpen;
    document.documentElement.classList.toggle("no-scroll", home);
    if (lock) lenis?.stop();
    else lenis?.start();
  }, [home, menuOpen, admin, lenis]);

  // Every page starts at the top.
  useEffect(() => {
    lenis?.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
  }, [pathname, lenis]);

  const onOpenChange = useCallback((v: boolean) => setMenuOpen(v), []);

  if (admin) return <>{children}</>;

  return (
    <>
      <Orb meta={meta} onOpenChange={onOpenChange} />

      {/* breadcrumb beside the corner orb: one persistent element, only its text changes */}
      <motion.nav
        aria-label="Breadcrumb"
        aria-hidden={home || !section}
        className="fixed top-[30px] left-[88px] z-[80] flex items-center gap-2 rounded-full border border-line bg-paper/95 px-3 py-1.5 font-mono text-[0.68rem] tracking-[0.06em] uppercase"
        initial={false}
        animate={home || !section ? { opacity: 0, x: -12, pointerEvents: "none" } : { opacity: 1, x: 0, pointerEvents: "auto" }}
        transition={{ duration: 0.35, delay: home ? 0 : 0.3 }}
      >
        <Link href="/" className="hx text-ink-2 hover:text-ink" tabIndex={home ? -1 : 0}>
          Dhio Padda
        </Link>
        <span className="text-ink-3">/</span>
        <span className="text-accent">{section?.n ?? "00"}</span>
        <span className="text-ink">{section?.title ?? "Home"}</span>
      </motion.nav>

      <div className="fixed top-[30px] right-4 z-[80] sm:right-6">
        <ThemeToggle />
      </div>

      <Progress hidden={home} />

      {children}
    </>
  );
}

function Progress({ hidden }: { hidden: boolean }) {
  const { scrollYProgress } = useScroll();
  const x = useSpring(scrollYProgress, { stiffness: 160, damping: 30, mass: 0.3 });
  return (
    <motion.div
      aria-hidden
      style={{ scaleX: x, opacity: hidden ? 0 : 1 }}
      className="fixed top-0 left-0 z-[85] h-[2px] w-full origin-left bg-accent"
    />
  );
}
