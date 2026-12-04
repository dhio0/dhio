import type { Project } from "@/lib/types";
import { DrawLine, MaskLines, Reveal } from "./motion";
import { SectionHead } from "./SectionHead";
import { RegistryShowcase } from "./Showcases";

/**
 * Challenges written for other players. Laid out around the challenges
 * themselves (a small scoreboard) rather than as a product case file.
 */

// The challenges behind the "registry" entry, from the ctf-challenge-authoring repo.
const REGISTRY_SET = [
  {
    name: "Registry",
    difficulty: "Medium",
    flaw: "Python eval() behind a hidden header; keyword and regex blacklist bypassed with chr()",
    context: "CSC CTF Contest 2026",
    live: true,
  },
  {
    name: "Furab",
    difficulty: "Medium",
    flaw: "Unrestricted file upload; hidden header plus an Apache .htaccess filter bypass",
    context: "Author trial",
    live: false,
  },
];

export function CtfSection({ entries, index }: { entries: Project[]; index: string }) {
  if (!entries.length) return null;
  return (
    <section id="ctf" className="shell scroll-mt-20 py-24 md:py-36">
      <SectionHead
        index={index}
        label="CTF"
        title={["Built to be", "broken."]}
        intro="I don't only solve challenges, I write them for other players. A good one has exactly one way in, and I have to prove there is no other."
      />
      {entries.map((c) => (
        <CtfEntry key={c.slug} entry={c} />
      ))}
    </section>
  );
}

function CtfEntry({ entry }: { entry: Project }) {
  const set = entry.showcase === "registry" ? REGISTRY_SET : null;
  return (
    <article id={`ctf-${entry.slug}`} className="scroll-mt-20 [&+&]:pt-24">
      {entry.showcase === "registry" && (
        <>
          <Reveal y={12}>
            <p className="font-mono text-[0.75rem] text-accent">Walkthrough · Registry, solved again from its source</p>
          </Reveal>
          <RegistryShowcase />
        </>
      )}

      <div className={`grid gap-12 md:grid-cols-12 md:gap-10 ${entry.showcase ? "mt-16 md:mt-24" : ""}`}>
        <div className="md:col-span-5">
          <h3 className="font-display text-[clamp(1.8rem,3.5vw,2.75rem)] leading-none font-extrabold tracking-[-0.04em]">
            <MaskLines lines={[entry.title]} />
          </h3>
          <Reveal delay={0.08}>
            <p className="mt-3 text-[1.02rem] text-ink-2">{entry.tagline}</p>
          </Reveal>

          {set && (
            <Reveal delay={0.12} className="mt-8">
              <div className="overflow-hidden rounded-lg border border-ink">
                <div className="flex items-center justify-between bg-ink px-4 py-2 font-mono text-[0.68rem] tracking-[0.08em] text-paper uppercase">
                  <span>Authored challenges</span>
                  <span>{set.length}</span>
                </div>
                <ul className="divide-y divide-line">
                  {set.map((c) => (
                    <li key={c.name} className="grid gap-1 px-4 py-3.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-[1.05rem] font-semibold">{c.name}</span>
                        <span className="flex gap-1.5 font-mono text-[0.62rem] uppercase">
                          <span className="border border-line px-1.5 py-px text-ink-2">Web · {c.difficulty}</span>
                          <span className={`px-1.5 py-px ${c.live ? "bg-accent text-white" : "border border-line text-ink-3"}`}>{c.context}</span>
                        </span>
                      </div>
                      <p className="text-[0.88rem] leading-snug text-ink-2">{c.flaw}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          )}

          <Reveal delay={0.16} className="mt-6 flex flex-wrap gap-2">
            {entry.links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noreferrer"
                className="hx group inline-flex h-9 items-center gap-2 border border-ink px-3.5 font-mono text-[0.75rem] tracking-[0.05em] uppercase hover:bg-ink hover:text-paper"
              >
                {l.label}
                <span aria-hidden className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  ↗
                </span>
              </a>
            ))}
          </Reveal>
        </div>

        <div className="md:col-span-7">
          <Reveal>
            <p className="label mb-3">How it is built</p>
            <p className="leading-relaxed text-ink-2">{entry.approach}</p>
          </Reveal>
          <Reveal delay={0.08} className="mt-10">
            <p className="label mb-3">Design checks</p>
            <ol className="border-t border-line">
              {entry.evidence.map((e, i) => (
                <li key={e} className="grid grid-cols-[2.5rem_1fr] border-b border-line py-3">
                  <span className="font-mono text-[0.72rem] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-[0.95rem] leading-snug">{e}</span>
                </li>
              ))}
            </ol>
          </Reveal>
          <DrawLine className="mt-10" />
          <Reveal className="mt-6 flex flex-wrap items-center gap-1.5">
            <span className="label mr-2">Built with</span>
            {entry.stack.map((s) => (
              <span key={s} className="border border-line px-2 py-1 font-mono text-[0.72rem] text-ink-2">
                {s}
              </span>
            ))}
          </Reveal>
        </div>
      </div>
    </article>
  );
}
