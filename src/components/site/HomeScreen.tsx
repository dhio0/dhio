import Link from "next/link";
import type { Profile } from "@/lib/types";
import { MaskLines, Reveal } from "../motion";
import { SubjectPhoto } from "../SubjectPhoto";

export type HeroStat = { n: number; label: string; href: string };

/**
 * The hero: exactly one viewport on desktop. Name, headline and toolbox on
 * the left; the photo (with my full name under it), key facts and focus
 * areas on the right; a strip of counts along the bottom that each open
 * their section. Sizes follow the viewport height so short screens fit too.
 * About and the Explore line follow below.
 */
export function HomeScreen({ profile, stats }: { profile: Profile; stats: HeroStat[] }) {
  const [first, last] = profile.name.split(" ");
  const facts: [string, React.ReactNode][] = [
    [
      "Status",
      <span key="s" className="inline-flex items-center gap-2">
        <span className="pulse-dot inline-block h-2 w-2 rounded-full bg-accent" />
        {profile.status}
      </span>,
    ],
    ["Program", `${profile.program} · ${profile.university} · sem 5`],
    ["Based in", profile.location],
  ];

  return (
    <section className="relative flex min-h-svh flex-col pt-[96px] pb-[4vh] lg:h-svh lg:min-h-0 lg:overflow-hidden lg:pt-[78px]">
      <div className="shell flex min-h-0 flex-1 flex-col">
        <Reveal y={0} className="flex items-center justify-between gap-4 border-b border-line pb-2.5">
          <span className="label">Case file · DP-2026</span>
          <span className="label hidden lg:inline">{profile.location} · GMT+7</span>
        </Reveal>

        <div className="grid min-h-0 flex-1 content-start gap-x-[4vw] gap-y-[3vh] pt-[3vh] lg:grid-cols-[minmax(0,1fr)_auto] lg:content-center lg:items-center lg:pt-[2vh]">
          {/* Left: who */}
          <div className="min-w-0">
            <h1 className="font-display text-[min(18vw,10vh)] leading-[0.82] font-extrabold tracking-[-0.055em] [font-stretch:88%] lg:text-[min(11vw,21vh)]">
              <MaskLines
                onLoad
                delay={0.1}
                lines={[
                  first,
                  <span key="last">
                    {last}
                    <span className="text-accent">.</span>
                  </span>,
                ]}
              />
            </h1>
            <Reveal delay={0.45} y={12}>
              <p className="mt-[2.2vh] max-w-xl text-[clamp(0.85rem,1.95vh,1rem)] leading-snug font-medium tracking-[-0.01em] text-balance lg:mt-[3.5vh] lg:max-w-2xl lg:text-[clamp(1rem,min(1.25vw,2.4vh),1.35rem)]">
                {profile.headline}
              </p>
            </Reveal>
            <Reveal delay={0.6} y={8} className="mt-[3vh] hidden flex-wrap items-center gap-1.5 lg:flex">
              <span className="label mr-2">Toolbox</span>
              {profile.tools.map((t) => (
                <span key={t} className="rounded-full border border-white/80 bg-white/45 px-2.5 py-0.5 font-mono text-[0.7rem] text-ink-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]">
                  {t}
                </span>
              ))}
            </Reveal>
          </div>

          {/* Right: photo with my full name, then facts and focus */}
          <div className="flex min-w-0 items-start gap-4 lg:items-end lg:gap-[1.6vw]">
            <div className="w-[min(34vw,17vh)] shrink-0 lg:w-[min(19vw,36vh)]">
              <SubjectPhoto name={profile.fullName} delay={0.3} />
              <Reveal delay={0.85} y={6}>
                <p className="mt-2 border-t border-ink/15 pt-2 lg:mt-3 lg:pt-2.5">
                  <span className="label block text-[0.55rem] lg:text-[0.62rem]">Full name</span>
                  <span className="font-display mt-0.5 block text-[0.85rem] leading-tight font-bold tracking-[-0.01em] lg:text-[clamp(0.95rem,1.15vw,1.25rem)]">{profile.fullName}</span>
                </p>
              </Reveal>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-[1.6vh] lg:w-[min(22vw,320px)] lg:flex-none">
              <Reveal delay={0.7} y={8} className="glass-flat rounded-xl px-3 py-1">
                <dl className="grid grid-cols-[4.2rem_1fr] text-[0.78rem] lg:text-[0.84rem]">
                  {facts.map(([k, v]) => (
                    <div key={k} className="col-span-2 grid grid-cols-subgrid border-b border-ink/10 py-[0.9vh] last:border-b-0">
                      <dt className="label pt-0.5">{k}</dt>
                      <dd className="text-ink">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Reveal>
              <Reveal delay={0.8} y={8} className="glass-flat hidden rounded-xl px-3 py-2.5 lg:block">
                <span className="label">Focus</span>
                <ol className="mt-1.5 space-y-1">
                  {profile.focus.map((f, i) => (
                    <li key={f} className="flex items-baseline gap-2.5 text-[0.86rem] text-ink">
                      <span className="font-mono text-[0.68rem] text-accent">0{i + 1}</span>
                      {f}
                    </li>
                  ))}
                </ol>
              </Reveal>
            </div>
          </div>
        </div>

        {/* Counts that open their section */}
        <Reveal delay={0.95} y={10} className="mt-[3vh] grid grid-cols-2 border-t border-line lg:grid-cols-4">
          {stats.map((s, i) => (
            <Link
              key={s.label}
              href={s.href}
              className={`group flex items-end justify-between gap-3 border-line py-[1.6vh] pr-3 ${i % 2 === 1 ? "pl-3 lg:pl-5" : "lg:pl-5"} ${i > 0 ? "lg:border-l" : "lg:pl-0"} ${i % 2 === 1 ? "border-l" : ""} ${i > 1 ? "border-t lg:border-t-0" : ""}`}
            >
              <span>
                <span className="font-display block text-[clamp(1.6rem,4.6vh,2.6rem)] leading-none font-extrabold tracking-[-0.04em] tabular-nums transition-colors group-hover:text-accent">
                  {String(s.n).padStart(2, "0")}
                </span>
                <span className="label mt-1 block">{s.label}</span>
              </span>
              <span aria-hidden className="pb-1 text-ink-3 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-accent">
                →
              </span>
            </Link>
          ))}
        </Reveal>
      </div>

    </section>
  );
}
