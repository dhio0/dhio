import { ProfileSection } from "@/components/ProfileSection";
import { Clothesline } from "@/components/site/Clothesline";
import { HomeScreen } from "@/components/site/HomeScreen";
import { PageFrame } from "@/components/site/PageFrame";
import { getPillars, getProfile, listCertifications, listProjects } from "@/lib/repo";
import { getSectionMeta } from "@/lib/sectionMeta";

export default async function Home() {
  const [profile, pillars, meta, entries, certs] = await Promise.all([getProfile(), getPillars(), getSectionMeta(), listProjects(), listCertifications()]);
  const count = (c: string) => entries.filter((e) => e.category === c).length;
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
  const tools = count("project");
  const labs = count("lab");
  const ctf = count("ctf");
  const stats = [
    { n: tools, label: plural(tools, "Security tool built", "Security tools built"), href: "/projects" },
    { n: labs, label: plural(labs, "Home SIEM lab", "Home labs"), href: "/lab" },
    { n: ctf, label: plural(ctf, "CTF challenge written", "CTF challenges written"), href: "/ctf" },
    { n: certs.length, label: plural(certs.length, "Certificate on file", "Certificates on file"), href: "/credentials" },
  ];
  return (
    <PageFrame current="about" nextLink={false}>
      <HomeScreen profile={profile} stats={stats} />
      <ProfileSection profile={profile} pillars={pillars} />
      <Clothesline meta={meta} />
    </PageFrame>
  );
}
