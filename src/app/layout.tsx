import type { Metadata, Viewport } from "next";
import { Archivo, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Providers } from "@/components/Providers";
import { Ambient } from "@/components/site/Ambient";
import { SiteShell } from "@/components/site/SiteShell";
import { listCertifications, listProjects } from "@/lib/repo";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  axes: ["wdth"],
  display: "swap",
});
const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-sans",
  display: "swap",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Dhio Padda · Security-minded software engineer",
  description:
    "Computer Science student at BINUS University building web security tools, forensics software and CTF challenges.",
  openGraph: {
    title: "Dhio Padda",
    description: "Web security tools, forensics software and CTF challenges.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#f2f0ea" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Short descriptions for the section ring, counted from the content.
  const [entries, certs] = await Promise.all([listProjects(), listCertifications()]);
  const count = (c: string) => entries.filter((e) => e.category === c);
  const projects = count("project");
  const labs = count("lab");
  const meta: Record<string, string> = {
    about: "who I am · home",
    projects: `${projects.length} ${projects.length === 1 ? "tool" : "tools"} I built`,
    lab: labs.map((l) => l.title).join(" · ") || "home lab",
    ctf: "challenges I wrote",
    record: "CSC · BINUS",
    credentials: `${certs.length} certificates`,
    toolkit: "skills + receipts",
    contact: "WA · email",
  };

  return (
    <html lang="en" suppressHydrationWarning className={`${archivo.variable} ${plexSans.variable} ${plexMono.variable}`}>
      <body>
        <Ambient />
        <Providers>
          <SiteShell meta={meta}>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}
