import type { Metadata } from "next";
import { SectionHead } from "@/components/SectionHead";
import { PageFrame } from "@/components/site/PageFrame";
import { Toolkit } from "@/components/Toolkit";
import { listSkills } from "@/lib/repo";

export const metadata: Metadata = { title: "Toolkit · Dhio Padda" };

export default async function ToolkitPage() {
  const skills = await listSkills();
  return (
    <PageFrame current="toolkit">
      <section id="toolkit" className="shell scroll-mt-20 py-24 md:py-36">
        <SectionHead
          index="07"
          label="Toolkit"
          title={["Tools, with", "receipts."]}
          intro="Only skills I can point to. Each one lists where it was used: a project, my lab, a CTF challenge, a certificate or the CSC. Hover one to light up everything from the same place."
        />
        <Toolkit groups={skills} />
      </section>
    </PageFrame>
  );
}
