import { cache } from "react";
import { listCertifications, listProjects } from "./repo";

/** One-line descriptions of each section, counted from the content. */
export const getSectionMeta = cache(async (): Promise<Record<string, string>> => {
  const [entries, certs] = await Promise.all([listProjects(), listCertifications()]);
  const count = (c: string) => entries.filter((e) => e.category === c);
  const projects = count("project");
  const labs = count("lab");
  return {
    about: "who I am · home",
    projects: `${projects.length} ${projects.length === 1 ? "tool" : "tools"} I built`,
    lab: labs.map((l) => l.title).join(" · ") || "home lab",
    ctf: "challenges I wrote",
    record: "CSC · BINUS",
    credentials: `${certs.length} certificates`,
    toolkit: "skills + receipts",
    contact: "WA · email",
  };
});
