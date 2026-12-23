import { metrosForZip, metrosForZips, zipsForMetros } from "@/lib/metros";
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
  /** What profiles.total_zips must hold after an allowed change. */
  totalZips: string[];
}

/**
 * The metros a capped plan covers. Normally every metro the account ever held.
 * An account that holds more (from an older plan) gets the `metroLimit` metros
 * with the most ZIPs saved now; ties go to METROS order.
 */
export function planMetroIds(
  metroLimit: number,
  currentZips: readonly string[],
  priorTotalZips: readonly string[]
): string[] {
  const held = metrosForZips([...priorTotalZips, ...currentZips]).metroIds;

  if (held.length <= metroLimit) return held;

  const current = metrosForZips(currentZips).metroIds;

  if (current.length <= metroLimit) return current;

  const counts = new Map<string, number>();

  for (const zip of Array.from(new Set(currentZips))) {
    for (const id of metrosForZip(zip)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const top = [...current]
    .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
    .slice(0, metroLimit);

  return current.filter((id) => top.includes(id));
}

/**
 * Decide whether a Local / Regional / National account may hold
 * `requestedZips`. Local and Regional count every metro the account ever held
 * (total_zips ∪ zipcodes ∪ request); National has no cap.
 *
 * An account over the cap (from an older plan) never gets a new metro. It may
 * choose once: a request that fits the cap becomes the plan, and `totalZips`
 * forgets the other metros. A request that is still over the cap may not change
 * which metros the plan covers. Without this, the account could move its plan
 * from metro to metro through its old ZIPs.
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
  const union = Array.from(new Set<string>([...Array.from(held), ...opts.requestedZips]));

  const before = metrosForZips(basis === "lifetime" ? held : opts.currentZips).metroIds;
  const after = metrosForZips(basis === "lifetime" ? union : opts.requestedZips);

  const result = { metroLimit, metrosBefore: before, metrosAfter: after.metroIds, totalZips: union };

  if (unlimited) return { ...result, allowed: true, code: null, outsideZips: [] };

  const outsideZips = after.unknownZips.filter((zip) => !held.has(zip));

  if (outsideZips.length > 0) {
    return { ...result, allowed: false, code: "ZIP_OUTSIDE_METROS", outsideZips };
  }

  if (after.metroIds.length <= metroLimit) {
    return { ...result, allowed: true, code: null, outsideZips: [] };
  }

  if (before.length > metroLimit && after.metroIds.length <= before.length) {
    const requested = metrosForZips(opts.requestedZips).metroIds;

    if (requested.length > 0 && requested.length <= metroLimit) {
      const chosen = new Set([...zipsForMetros(requested), ...opts.requestedZips]);

      return {
        ...result,
        allowed: true,
        code: null,
        outsideZips: [],
        totalZips: union.filter((zip) => chosen.has(zip)),
      };
    }

    const now = planMetroIds(metroLimit, opts.currentZips, opts.priorTotalZips);
    const next = planMetroIds(metroLimit, opts.requestedZips, union);

    if (next.every((id) => now.includes(id))) {
      return { ...result, allowed: true, code: null, outsideZips: [] };
    }
  }

  return { ...result, allowed: false, code: "METRO_LIMIT_REACHED", outsideZips: [] };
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
