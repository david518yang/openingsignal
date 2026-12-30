import type { Variants } from "framer-motion";

/**
 * Lets a product card fill itself in, one part after another, the first time it
 * scrolls into view. Spread `buildIn` on the card and give each part
 * `variants={buildInPart}`. The pattern is Motion Primitives' in-view group.
 */
const group: Variants = {
  hidden: {},
  shown: { transition: { delayChildren: 0.15, staggerChildren: 0.14 } },
};

export const buildIn = {
  initial: "hidden",
  variants: group,
  viewport: { amount: 0.4, once: true },
  whileInView: "shown",
};

export const buildInPart: Variants = {
  hidden: { opacity: 0, y: 12 },
  shown: { opacity: 1, transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] }, y: 0 },
};
