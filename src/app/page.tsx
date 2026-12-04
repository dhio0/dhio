import { ProfileSection } from "@/components/ProfileSection";
import { HomeScreen } from "@/components/site/HomeScreen";
import { PageFrame } from "@/components/site/PageFrame";
import { getPillars, getProfile } from "@/lib/repo";

export default async function Home() {
  const [profile, pillars] = await Promise.all([getProfile(), getPillars()]);
  return (
    <PageFrame current="about">
      <HomeScreen profile={profile} />
      <ProfileSection profile={profile} pillars={pillars} />
    </PageFrame>
  );
}
