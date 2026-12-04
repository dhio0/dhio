import type { Project } from "@/lib/types";
import { DrawLine, MaskLines, Reveal } from "./motion";
import { SectionHead } from "./SectionHead";
import { SiemShowcase } from "./SiemShowcase";

/**
 * Home-lab practice. Not presented as a product: each lab leads with its
 * console, then says why it exists, how it is set up and what it proves.
 */
export function LabSection({ labs, index }: { labs: Project[]; index: string }) {
  if (!labs.length) return null;
  return (
    <section id="lab" className="shell scroll-mt-20 py-24 md:py-36">
      <SectionHead
        index={index}
        label="Lab"
        title={["Practice,", "on purpose."]}
        intro="Not a product. A home lab where I attack my own machines, then practise catching it the way a SOC analyst would, and write down what each run did and did not prove."
      />
      {labs.map((lab, i) => (
        <LabEntry key={lab.slug} lab={lab} n={i + 1} />
      ))}
    </section>
  );
}

function LabEntry({ lab, n }: { lab: Project; n: number }) {
  return (
    <article id={`lab-${lab.slug}`} className="scroll-mt-20 pt-4 first:pt-0 [&+&]:pt-24">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Reveal y={12}>
            <span className="font-mono text-[0.75rem] text-accent">LAB {String(n).padStart(2, "0")} · {lab.kind}</span>
          </Reveal>
          <h3 className="font-display mt-2 text-[clamp(2rem,4.5vw,3.5rem)] leading-none font-extrabold tracking-[-0.04em]">
            <MaskLines lines={[lab.title]} />
          </h3>
          <Reveal delay={0.1}>
            <p className="mt-3 max-w-xl text-[1.05rem] text-ink-2">{lab.tagline}</p>
          </Reveal>
        </div>
        <Reveal delay={0.15} className="flex flex-wrap gap-2">
          {lab.links.map((l) => (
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

      {lab.showcase === "siem" && <SiemShowcase />}

      <DrawLine className="mt-16" />
      <div className="grid gap-10 pt-10 md:grid-cols-3 md:gap-8">
        <Reveal>
          <p className="label mb-3">Why</p>
          <p className="leading-relaxed text-ink-2">{lab.problem}</p>
        </Reveal>
        <Reveal delay={0.08}>
          <p className="label mb-3">Setup</p>
          <p className="leading-relaxed text-ink-2">{lab.approach}</p>
        </Reveal>
        <Reveal delay={0.16}>
          <p className="label mb-3">What it proves</p>
          <ul className="grid gap-2.5">
            {lab.evidence.map((e) => (
              <li key={e} className="grid grid-cols-[1rem_1fr] gap-2 text-[0.94rem] leading-snug">
                <span aria-hidden className="mt-[0.45em] h-1.5 w-1.5 rounded-full bg-accent" />
                {e}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
      <Reveal className="mt-10 flex flex-wrap items-center gap-1.5">
        <span className="label mr-2">Tools</span>
        {lab.stack.map((s) => (
          <span key={s} className="border border-line px-2 py-1 font-mono text-[0.72rem] text-ink-2">
            {s}
          </span>
        ))}
      </Reveal>
    </article>
  );
}
