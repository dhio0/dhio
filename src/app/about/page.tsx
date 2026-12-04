import { permanentRedirect } from "next/navigation";

// About now sits on the home page, under the hero.
export default function AboutPage() {
  permanentRedirect("/#about");
}
