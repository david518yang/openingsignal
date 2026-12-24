import localFont from "next/font/local";

/** Red Hat Display, for the booking modal only. The rest of the site stays on Inter. */
export const demoFont = localFont({
  src: "../../app/fonts/red-hat-display-latin-var.woff2",
  weight: "400 700",
  display: "swap",
  preload: false,
});
