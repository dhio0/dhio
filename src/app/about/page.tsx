import type { Metadata } from "next";
import { ProfileSection } from "@/components/ProfileSection";
import { PageFrame } from "@/components/site/PageFrame";
import { getPillars, getProfile } from "@/lib/repo";

export const metadata: Metadata = { title: "About · Dhio Padda" };

export default async function AboutPage() {
  const [profile, pillars] = await Promise.all([getProfile(), getPillars()]);
  return (
    <PageFrame current="about">
      <ProfileSection profile={profile} pillars={pillars} />
    </PageFrame>
  );
}
