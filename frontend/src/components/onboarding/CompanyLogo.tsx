"use client";

import { useEffect, useState } from "react";
import type { Company } from "@/lib/company-catalog";

type Source = "local" | "simpleicons" | "monogram";

function initials(name: string): string {
  const cleaned = name.replace(/\(.*?\)/g, " ").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/**
 * Renders a company's brand mark with a graceful fallback chain:
 *   local PNG -> Simple Icons CDN -> brand-colored monogram.
 * Any image load failure advances to the next source, so a missing asset or
 * wrong Simple Icons slug never shows a broken image.
 */
export default function CompanyLogo({
  company,
  size = 40,
  className = "",
}: {
  company: Company;
  size?: number;
  className?: string;
}) {
  const first: Source = company.logo
    ? "local"
    : company.icon
      ? "simpleicons"
      : "monogram";
  const [source, setSource] = useState<Source>(first);

  // Reset when the company changes (component is reused across list rows).
  useEffect(() => setSource(first), [first]);

  const advance = () => {
    setSource((s) => {
      if (s === "local" && company.icon) return "simpleicons";
      return "monogram";
    });
  };

  const box = {
    width: size,
    height: size,
  } as const;

  if (source === "monogram") {
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-[0.6rem] font-bold text-white ${className}`}
        style={{ ...box, backgroundColor: `#${company.brandColor}`, fontSize: size * 0.36 }}
        aria-hidden="true"
      >
        {initials(company.name)}
      </span>
    );
  }

  const src =
    source === "local"
      ? `/logos/${company.logo}`
      : `https://cdn.simpleicons.org/${company.icon}/${company.brandColor}`;

  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-[0.6rem] bg-white ${className}`}
      style={box}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={`${company.name} logo`}
        onError={advance}
        style={{ maxWidth: "78%", maxHeight: "78%", objectFit: "contain" }}
        loading="lazy"
      />
    </span>
  );
}
