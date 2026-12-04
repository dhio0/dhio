import type { Metadata } from "next";
import { CtfSection } from "@/components/CtfSection";
import { PageFrame } from "@/components/site/PageFrame";
import { listProjects } from "@/lib/repo";

export const metadata: Metadata = { title: "CTF · Dhio Padda" };

export default async function CtfPage() {
  const entries = (await listProjects()).filter((p) => p.category === "ctf");
  return (
    <PageFrame current="ctf">
      <CtfSection entries={entries} index="04" />
    </PageFrame>
  );
}
