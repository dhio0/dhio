import type { Metadata } from "next";
import { Contact } from "@/components/Contact";
import { PageFrame } from "@/components/site/PageFrame";
import { getProfile } from "@/lib/repo";

export const metadata: Metadata = { title: "Contact · Dhio Padda" };

export default async function ContactPage() {
  return (
    <PageFrame current="contact" dark>
      <Contact profile={await getProfile()} />
    </PageFrame>
  );
}
