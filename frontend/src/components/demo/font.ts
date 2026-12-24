import localFont from "next/font/local";

/** Figtree, for the booking modal only. The rest of the site stays on Inter. */
export const demoFont = localFont({
  src: "../../app/fonts/figtree-latin-var.woff2",
  weight: "400 600",
  display: "swap",
  preload: false,
});
