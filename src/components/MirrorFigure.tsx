"use client";

import { motion } from "motion/react";
import Image from "next/image";
import { ease } from "./motion";

/**
 * Background figure for the Record page: the mirror photo, cut out, slides in
 * from the right once when it comes into view, then stays put (no per-scroll
 * work). Desktop only, so it never sits behind text on phones.
 */
export function MirrorFigure() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-[30%] lg:block">
      <motion.div
        className="sticky top-[16vh] ml-auto h-[76vh] w-full"
        initial={{ x: "60%", opacity: 0 }}
        whileInView={{ x: "0%", opacity: 1 }}
        viewport={{ once: true, margin: "-10% 0px" }}
        transition={{ duration: 1.2, ease }}
      >
        <div className="mirror-figure relative h-full w-full">
          <Image src="/profile/dhio-mirror.webp" alt="" fill sizes="30vw" className="object-contain object-bottom grayscale contrast-[1.15]" />
        </div>
        <span className="absolute top-0 right-0 font-mono text-[0.62rem] tracking-[0.08em] text-ink-3 uppercase [writing-mode:vertical-rl]">
          Fig. 02 · off duty
        </span>
      </motion.div>
    </div>
  );
}
