import { Cases } from "@/components/Cases";
import { Contact } from "@/components/Contact";
import { Credentials } from "@/components/Credentials";
import { CtfSection } from "@/components/CtfSection";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { LabSection } from "@/components/LabSection";
import { MirrorFigure } from "@/components/MirrorFigure";
import { ProfileSection } from "@/components/ProfileSection";
import { RecordTimeline } from "@/components/Record";
import { SectionHead } from "@/components/SectionHead";
import { Toolkit } from "@/components/Toolkit";
import {
  getPillars,
  getProfile,
  listCertifications,
  listExperience,
  listProjects,
  listSkills,
} from "@/lib/repo";

export default async function Home() {
  const [profile, pillars, entries, experience, certifications, skills] = await Promise.all([
    getProfile(),
    getPillars(),
    listProjects(),
    listExperience(),
    listCertifications(),
    listSkills(),
  ]);

  // Things I built, home-lab practice and CTF challenges each get their own section.
  const projects = entries.filter((e) => e.category === "project");
  const labs = entries.filter((e) => e.category === "lab");
  const ctf = entries.filter((e) => e.category === "ctf");

  // Segments of the "What I do" ring on the first screen.
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const menu = [
    { id: "profile", label: "About", meta: "who I am" },
    projects.length && { id: "projects", label: "Projects", meta: plural(projects.length, "tool I built", "tools I built") },
    labs.length && { id: "lab", label: "Lab", meta: labs.map((l) => l.title).join(" · ") },
    ctf.length && { id: "ctf", label: "CTF", meta: "challenges I wrote" },
    { id: "record", label: "Record", meta: "CSC · BINUS" },
    { id: "credentials", label: "Certs", meta: plural(certifications.length, "certificate", "certificates") },
    { id: "toolkit", label: "Toolkit", meta: "skills + receipts" },
    { id: "contact", label: "Contact", meta: profile.email ? "WA · email" : "WA · LinkedIn" },
  ].filter((m): m is { id: string; label: string; meta: string } => Boolean(m));

  return (
    <>
      <Header />
      <main>
        <Hero profile={profile} menu={menu} />
        <ProfileSection profile={profile} pillars={pillars} />
        <Cases projects={projects} />
        <LabSection labs={labs} index="03" />
        <CtfSection entries={ctf} index="04" />

        <section id="record" className="shell scroll-mt-20 py-24 md:py-36">
          <SectionHead
            index="05"
            label="Record"
            title={["Where I've", "been working."]}
            intro="Most of my hands-on time goes into the BINUS Cyber Security Community, where I build and review CTF challenges."
          />
          <div className="relative">
            <MirrorFigure />
            <RecordTimeline experience={experience} />
          </div>
        </section>

        <section id="credentials" className="shell scroll-mt-20 py-24 md:py-36">
          <SectionHead index="06" label="Credentials" title={["Verified", "and filed."]} />
          <Credentials items={certifications} />
        </section>

        <section id="toolkit" className="shell scroll-mt-20 py-24 md:py-36">
          <SectionHead
            index="07"
            label="Toolkit"
            title={["Tools, with", "receipts."]}
            intro="Only skills I can point to. Each one lists where it was used: a project, my lab, a CTF challenge, a certificate or the CSC. Hover one to light up everything from the same place."
          />
          <Toolkit groups={skills} />
        </section>

        <Contact profile={profile} />
      </main>
      <Footer />
    </>
  );
}
