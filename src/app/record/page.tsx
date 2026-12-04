import type { Metadata } from "next";
import { MirrorFigure } from "@/components/MirrorFigure";
import { RecordTimeline } from "@/components/Record";
import { SectionHead } from "@/components/SectionHead";
import { PageFrame } from "@/components/site/PageFrame";
import { listExperience } from "@/lib/repo";

export const metadata: Metadata = { title: "Record · Dhio Padda" };

export default async function RecordPage() {
  const experience = await listExperience();
  return (
    <PageFrame current="record">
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
    </PageFrame>
  );
}
