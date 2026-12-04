/** The site's pages in menu order. About lives on the home page. */
export const SECTIONS = [
  { id: "about", path: "/", n: "01", label: "About", title: "About" },
  { id: "projects", path: "/projects", n: "02", label: "Projects", title: "Projects" },
  { id: "lab", path: "/lab", n: "03", label: "Lab", title: "Lab" },
  { id: "ctf", path: "/ctf", n: "04", label: "CTF", title: "CTF" },
  { id: "record", path: "/record", n: "05", label: "Record", title: "Record" },
  { id: "credentials", path: "/credentials", n: "06", label: "Certs", title: "Credentials" },
  { id: "toolkit", path: "/toolkit", n: "07", label: "Toolkit", title: "Toolkit" },
  { id: "contact", path: "/contact", n: "08", label: "Contact", title: "Contact" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

export function sectionFor(pathname: string) {
  return SECTIONS.find((s) => pathname === s.path || (s.path !== "/" && pathname.startsWith(`${s.path}/`))) ?? null;
}
