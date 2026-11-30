"use client";

import { useEffect, useState } from "react";
import type { IconType } from "react-icons";
import {
  SiSquare,
  SiOracle,
  SiYelp,
  SiAdp,
  SiGusto,
  SiPaychex,
  SiWheniwork,
  SiDoordash,
  SiUbereats,
  SiGrubhub,
  SiQuickbooks,
} from "react-icons/si";
import type { Company } from "@/lib/company-catalog";

// Real brand glyphs bundled with react-icons (Simple Icons subset) — render
// offline, no network. Keyed by catalog id; only brands that actually exist
// in the package are listed (importing a missing one would break the build).
const SI_ICONS: Record<string, IconType> = {
  square: SiSquare,
  "oracle-simphony": SiOracle,
  "yelp-guest-manager": SiYelp,
  adp: SiAdp,
  gusto: SiGusto,
  paychex: SiPaychex,
  wheniwork: SiWheniwork,
  doordash: SiDoordash,
  ubereats: SiUbereats,
  grubhub: SiGrubhub,
  quickbooks: SiQuickbooks,
};

type Source = "local" | "si" | "monogram";

function initials(name: string): string {
  const cleaned = name.replace(/\(.*?\)/g, " ").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);

  if (words.length === 0) return "?";

  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();

  return (words[0][0] + words[1][0]).toUpperCase();
}

/**
 * Renders a company's brand mark with a fully-offline fallback chain:
 *   local PNG (/public/logos) -> bundled Simple Icons glyph -> branded chip.
 * No runtime network dependency, so a mark always renders.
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
  const Glyph: IconType | undefined = SI_ICONS[company.id];
  const hasGlyph = Glyph != null;
  const first: Source = company.logo ? "local" : hasGlyph ? "si" : "monogram";
  const [source, setSource] = useState<Source>(first);

  // Reset when the company changes (component is reused across list rows).
  useEffect(() => setSource(first), [first]);

  const box = { width: size, height: size } as const;
  const brand = `#${company.brandColor}`;

  // Branded gradient chip — the intentional look for brands without an open
  // logo asset (regional distributors, niche payroll/scheduling tools).
  if (source === "monogram") {
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-[0.6rem] font-bold text-white shadow-sm ${className}`}
        style={{
          ...box,
          background: `linear-gradient(135deg, ${brand} 0%, ${brand}cc 55%, ${brand}99 100%)`,
          fontSize: size * 0.34,
          letterSpacing: "0.01em",
        }}
        aria-hidden="true"
      >
        {initials(company.name)}
      </span>
    );
  }

  if (source === "si" && Glyph) {
    return (
      <span
        className={`flex shrink-0 items-center justify-center rounded-[0.6rem] bg-white ${className}`}
        style={box}
      >
        <Glyph size={size * 0.62} color={brand} aria-hidden="true" />
      </span>
    );
  }

  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-[0.6rem] bg-white ${className}`}
      style={box}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/logos/${company.logo}`}
        alt={`${company.name} logo`}
        onError={() => setSource(hasGlyph ? "si" : "monogram")}
        style={{ maxWidth: "78%", maxHeight: "78%", objectFit: "contain" }}
        loading="lazy"
      />
    </span>
  );
}
