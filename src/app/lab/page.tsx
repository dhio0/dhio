import type { Metadata } from "next";
import { LabSection } from "@/components/LabSection";
import { PageFrame } from "@/components/site/PageFrame";
import { listProjects } from "@/lib/repo";

export const metadata: Metadata = { title: "Lab · Dhio Padda" };

export default async function LabPage() {
  const labs = (await listProjects()).filter((p) => p.category === "lab");
  return (
    <PageFrame current="lab">
      <LabSection labs={labs} index="03" />
    </PageFrame>
  );
}
