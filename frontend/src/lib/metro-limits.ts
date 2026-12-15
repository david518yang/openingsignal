import { metrosForZips } from "@/lib/metros";
import { METRO_PLAN_LIMITS, type MetroPlanTier } from "@/lib/plan-limits";

export type MetroCapCode = "METRO_LIMIT_REACHED" | "ZIP_OUTSIDE_METROS";

export interface MetroCapCheck {
  allowed: boolean;
  code: MetroCapCode | null;
  metroLimit: number;
  /** Metros counted against the cap before and after the change. */
  metrosBefore: string[];
  metrosAfter: string[];
  /** Requested ZIPs that are new to the account and outside every metro. */
  outsideZips: string[];
}

/**
 * Decide whether a Local / Regional / National account may hold
 * `requestedZips`. Local and Regional count every metro the account ever held
 * (total_zips ∪ zipcodes ∪ request); National has no cap. As with checkZipCap,
 * a change is only refused when it GROWS the metro count past the cap, so an
 * account already over it can still remove ZIPs.
 *
 * `capLifted` is true when support set profiles.unlimited_zipcodes.
 */
export function checkMetroCap(opts: {
  tier: MetroPlanTier;
  currentZips: readonly string[];
  priorTotalZips: readonly string[];
  requestedZips: readonly string[];
  capLifted?: boolean;
}): MetroCapCheck {
  const { metros: metroLimit, basis } = METRO_PLAN_LIMITS[opts.tier];

  const unlimited = opts.capLifted === true || !Number.isFinite(metroLimit);

  const held = new Set<string>([...opts.priorTotalZips, ...opts.currentZips]);
  const afterZips = new Set<string>(basis === "lifetime" ? held : []);

  for (const zip of opts.requestedZips) afterZips.add(zip);

  const before = metrosForZips(basis === "lifetime" ? held : opts.currentZips).metroIds;

  if (unlimited) {
    return {
      allowed: true,
      code: null,
      metroLimit,
      metrosBefore: before,
      metrosAfter: metrosForZips(afterZips).metroIds,
      outsideZips: [],
    };
  }

  const after = metrosForZips(afterZips);
  const outsideZips = after.unknownZips.filter((zip) => !held.has(zip));

  if (outsideZips.length > 0) {
    return {
      allowed: false,
      code: "ZIP_OUTSIDE_METROS",
      metroLimit,
      metrosBefore: before,
      metrosAfter: after.metroIds,
      outsideZips,
    };
  }

  const allowed =
    after.metroIds.length <= metroLimit || after.metroIds.length <= before.length;

  return {
    allowed,
    code: allowed ? null : "METRO_LIMIT_REACHED",
    metroLimit,
    metrosBefore: before,
    metrosAfter: after.metroIds,
    outsideZips: [],
  };
}

/** The message a route returns with a failed MetroCapCheck. */
export function metroCapMessage(check: MetroCapCheck): string {
  if (check.code === "ZIP_OUTSIDE_METROS") {
    const sample = check.outsideZips.slice(0, 5).join(", ");

    return `These ZIP codes are outside our coverage metros: ${sample}${check.outsideZips.length > 5 ? ", ..." : ""}.`;
  }

  const plural = check.metroLimit === 1 ? "metro" : "metros";

  return `Your plan covers ${check.metroLimit} ${plural}. These ZIP codes would make ${check.metrosAfter.length}.`;
}
