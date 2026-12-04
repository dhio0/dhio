import type { Metadata } from "next";
import { Credentials } from "@/components/Credentials";
import { SectionHead } from "@/components/SectionHead";
import { PageFrame } from "@/components/site/PageFrame";
import { listCertifications } from "@/lib/repo";

export const metadata: Metadata = { title: "Credentials · Dhio Padda" };

export default async function CredentialsPage() {
  const certifications = await listCertifications();
  return (
    <PageFrame current="credentials">
      <section id="credentials" className="shell scroll-mt-20 py-24 md:py-36">
        <SectionHead index="06" label="Credentials" title={["Verified", "and filed."]} />
        <Credentials items={certifications} />
      </section>
    </PageFrame>
  );
}
