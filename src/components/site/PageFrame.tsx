import Link from "next/link";
import { SECTIONS, type SectionId } from "@/lib/sections";
import { Footer } from "../Footer";

/**
 * Wrapper for every scrollable page: the page itself, then a large link to
 * the next section (so a reader can keep going without the menu), then the footer.
 */
export function PageFrame({
  current,
  children,
  dark = false,
  nextLink = true,
}: {
  current: SectionId;
  children: React.ReactNode;
  dark?: boolean;
  /** The home page ends on its own Explore line instead. */
  nextLink?: boolean;
}) {
  const i = SECTIONS.findIndex((s) => s.id === current);
  const next = SECTIONS[i + 1];

  return (
    <main className="min-h-svh">
      {children}
      {nextLink && (
        <nav aria-label="Next section" className={dark ? "bg-ink text-paper" : ""}>
          <div className="shell">
            <Link
              href={next ? next.path : "/"}
              className={`group flex items-end justify-between gap-6 border-t py-12 md:py-16 ${dark ? "border-paper/15" : "border-line"}`}
            >
              <span>
                <span className={`label block ${dark ? "text-paper/50" : ""}`}>{next ? `Next · ${next.n}` : "Back to the start"}</span>
                <span className="font-display mt-2 block text-[clamp(2.4rem,7vw,5.5rem)] leading-none font-extrabold tracking-[-0.045em] transition-colors group-hover:text-accent">
                  {next ? next.title : "Home"}
                  <span className="text-accent">.</span>
                </span>
              </span>
              <span aria-hidden className="pb-3 text-3xl transition-transform duration-300 group-hover:translate-x-2 group-hover:text-accent md:text-5xl">
                →
              </span>
            </Link>
          </div>
        </nav>
      )}
      <Footer />
    </main>
  );
}
