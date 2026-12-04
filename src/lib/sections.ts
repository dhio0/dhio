/**
 * The site's pages in menu order. About lives on the home page.
 * `img` is the poster each page is shown with in the menu, the corner deck and
 * the Explore line on the home page (public/prints); `pos` is its object-position.
 */
export const SECTIONS = [
  { id: "about", path: "/", n: "01", label: "About", title: "About", img: "/prints/about.webp", pos: "50% 50%" },
  { id: "projects", path: "/projects", n: "02", label: "Projects", title: "Projects", img: "/prints/projects.webp", pos: "50% 50%" },
  { id: "lab", path: "/lab", n: "03", label: "Lab", title: "Lab", img: "/prints/lab.webp", pos: "50% 50%" },
  { id: "ctf", path: "/ctf", n: "04", label: "CTF", title: "CTF", img: "/prints/ctf.webp", pos: "50% 50%" },
  { id: "record", path: "/record", n: "05", label: "Record", title: "Record", img: "/prints/record.webp", pos: "50% 50%" },
  { id: "credentials", path: "/credentials", n: "06", label: "Certs", title: "Credentials", img: "/prints/credentials.webp", pos: "50% 50%" },
  { id: "toolkit", path: "/toolkit", n: "07", label: "Toolkit", title: "Toolkit", img: "/prints/toolkit.webp", pos: "50% 50%" },
  { id: "contact", path: "/contact", n: "08", label: "Contact", title: "Contact", img: "/prints/contact.webp", pos: "50% 50%" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

export function sectionFor(pathname: string) {
  return SECTIONS.find((s) => pathname === s.path || (s.path !== "/" && pathname.startsWith(`${s.path}/`))) ?? null;
}

/** Ask the orb to fly a picked card into the corner and open its page. */
export type OrbGo = { i: number; rect: { x: number; y: number; w: number; h: number } };
export const ORB_GO = "orb:go";
