import type { Metadata, Viewport } from "next";
import { Archivo, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import Script from "next/script";
import { Providers } from "@/components/Providers";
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

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f0ea" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0f0d" },
  ],
};

// Before first paint: set the theme (no light/dark flash) and lock the home screen.
const bootScript = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark')}catch(e){}if(location.pathname==='/')document.documentElement.classList.add('no-scroll')})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Short descriptions for the section ring, counted from the content.
  const [entries, certs] = await Promise.all([listProjects(), listCertifications()]);
  const count = (c: string) => entries.filter((e) => e.category === c);
  const projects = count("project");
  const labs = count("lab");
  const meta: Record<string, string> = {
    about: "who I am",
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
        <Script id="boot" strategy="beforeInteractive">
          {bootScript}
        </Script>
        <Providers>
          <SiteShell meta={meta}>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}
