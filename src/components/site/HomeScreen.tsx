import type { Profile } from "@/lib/types";
import { MaskLines, Reveal } from "../motion";
import { SubjectPhoto } from "../SubjectPhoto";

/**
 * The hero: exactly one viewport. Name, headline and toolbox on the left,
 * photo and key facts on the right, and an empty column in the middle where
 * the navigation orb waits (bottom-centre on phones). Sizes follow the
 * viewport height so everything fits on short screens too. About follows below.
 */
export function HomeScreen({ profile }: { profile: Profile }) {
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
    <section className="relative flex h-svh flex-col overflow-hidden pt-[78px] pb-[188px] lg:pb-[6vh]">
      <div className="shell flex min-h-0 flex-1 flex-col">
        <Reveal y={0} className="flex items-center justify-between gap-4 border-b border-line pb-2.5">
          <span className="label">Case file · DP-2026</span>
          <span className="label hidden lg:inline">{profile.focus.join(" · ")}</span>
        </Reveal>

        <div className="grid min-h-0 flex-1 content-start gap-x-8 gap-y-[2.2vh] pt-[2.5vh] lg:grid-cols-[minmax(0,1fr)_220px_auto] lg:content-stretch lg:items-center">
          {/* Left: who */}
          <div className="min-w-0">
            <h1 className="font-display text-[min(18vw,10vh)] leading-[0.82] font-extrabold tracking-[-0.055em] [font-stretch:88%] lg:text-[min(9.6vw,19vh)]">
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
              <p className="mt-[2.2vh] max-w-xl text-[clamp(0.8rem,1.95vh,1rem)] leading-snug font-medium tracking-[-0.01em] text-balance lg:mt-[3.5vh] lg:text-[clamp(0.95rem,min(1.2vw,2.3vh),1.3rem)]">
                {profile.headline}
              </p>
            </Reveal>
            <Reveal delay={0.6} y={8} className="mt-[3.5vh] hidden flex-wrap items-center gap-1.5 lg:flex">
              <span className="label mr-2">Toolbox</span>
              {profile.tools.map((t) => (
                <span key={t} className="rounded-full border border-white/80 bg-white/45 px-2.5 py-0.5 font-mono text-[0.7rem] text-ink-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.9)]">
                  {t}
                </span>
              ))}
            </Reveal>
          </div>

          {/* Middle: reserved for the orb */}
          <div aria-hidden className="hidden lg:block" />

          {/* Right: photo + facts (side by side on phones) */}
          <div className="flex min-w-0 items-end gap-4 lg:w-[min(27vh,290px)] lg:flex-col lg:items-stretch lg:gap-[2vh]">
            <div className="w-[min(30vw,14vh)] shrink-0 lg:w-full">
              <SubjectPhoto name={profile.fullName} delay={0.3} />
            </div>
            <Reveal delay={0.7} y={8} className="glass-flat min-w-0 flex-1 rounded-xl px-3 py-1">
              <dl className="grid grid-cols-[4.2rem_1fr] text-[0.78rem] lg:text-[0.84rem]">
                {facts.map(([k, v]) => (
                  <div key={k} className="col-span-2 grid grid-cols-subgrid border-b border-ink/10 py-[0.9vh] last:border-b-0">
                    <dt className="label pt-0.5">{k}</dt>
                    <dd className="text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
        </div>
      </div>

      {/* scroll cue (desktop; on phones the orb sits here) */}
      <div className="fade-in-late absolute bottom-[2.2vh] left-1/2 hidden -translate-x-1/2 lg:block">
        <a href="#about" className="group flex items-center gap-3 font-mono text-[0.62rem] tracking-[0.14em] text-ink-3 uppercase transition-colors hover:text-ink">
          <span className="relative block h-7 w-[18px] rounded-full border border-ink/25">
            <span className="scroll-cue absolute top-1.5 left-1/2 h-1.5 w-[3px] rounded-full bg-accent" />
          </span>
          Scroll · about me
        </a>
      </div>
    </section>
  );
}
