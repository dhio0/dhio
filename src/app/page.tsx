import { HomeScreen } from "@/components/site/HomeScreen";
import { getProfile } from "@/lib/repo";

export default async function Home() {
  return <HomeScreen profile={await getProfile()} />;
}
