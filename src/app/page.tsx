import { ProfileSection } from "@/components/ProfileSection";
import { Clothesline } from "@/components/site/Clothesline";
import { HomeScreen } from "@/components/site/HomeScreen";
import { PageFrame } from "@/components/site/PageFrame";
import { getPillars, getProfile } from "@/lib/repo";
import { getSectionMeta } from "@/lib/sectionMeta";

export default async function Home() {
  const [profile, pillars, meta] = await Promise.all([getProfile(), getPillars(), getSectionMeta()]);
  return (
    <PageFrame current="about">
      <HomeScreen profile={profile} />
      <ProfileSection profile={profile} pillars={pillars} />
      <Clothesline meta={meta} />
    </PageFrame>
  );
}
