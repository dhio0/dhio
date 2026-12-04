import type { Metadata } from "next";
import { Cases } from "@/components/Cases";
import { PageFrame } from "@/components/site/PageFrame";
import { listProjects } from "@/lib/repo";

export const metadata: Metadata = { title: "Projects · Dhio Padda" };

export default async function ProjectsPage() {
  const projects = (await listProjects()).filter((p) => p.category === "project");
  return (
    <PageFrame current="projects">
      <Cases projects={projects} />
    </PageFrame>
  );
}
