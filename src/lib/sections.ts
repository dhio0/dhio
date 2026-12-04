/**
 * The site's pages in menu order. About lives on the home page.
 * `img` is the photo each page is shown with in the menu, the corner deck and
 * the clothesline on the home page; `pos` is its object-position.
 */
export const SECTIONS = [
  { id: "about", path: "/", n: "01", label: "About", title: "About", img: "/profile/dhio-mirror.webp", pos: "50% 22%" },
  { id: "projects", path: "/projects", n: "02", label: "Projects", title: "Projects", img: "/cases/wf-chain-dark.webp", pos: "30% 30%" },
  { id: "lab", path: "/lab", n: "03", label: "Lab", title: "Lab", img: "/cases/siem-1-timechart.webp", pos: "40% 50%" },
  { id: "ctf", path: "/ctf", n: "04", label: "CTF", title: "CTF", img: "/cases/reg-3-eval.webp", pos: "50% 40%" },
  { id: "record", path: "/record", n: "05", label: "Record", title: "Record", img: "/profile/dhio-formal.webp", pos: "50% 25%" },
  { id: "credentials", path: "/credentials", n: "06", label: "Certs", title: "Credentials", img: "/certs/google-cybersecurity.webp", pos: "50% 40%" },
  { id: "toolkit", path: "/toolkit", n: "07", label: "Toolkit", title: "Toolkit", img: "/cases/wf-root-dark.webp", pos: "60% 50%" },
  { id: "contact", path: "/contact", n: "08", label: "Contact", title: "Contact", img: "/profile/dhio-locked.webp", pos: "50% 30%" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

export function sectionFor(pathname: string) {
  return SECTIONS.find((s) => pathname === s.path || (s.path !== "/" && pathname.startsWith(`${s.path}/`))) ?? null;
}

/** Ask the orb to fly a picked card into the corner and open its page. */
export type OrbGo = { i: number; rect: { x: number; y: number; w: number; h: number } };
export const ORB_GO = "orb:go";
