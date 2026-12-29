import { normalizePlanValue } from "@/lib/plan-access";
import { METRO_PLAN_LIMITS, parsePlanTier, type PlanTier } from "@/lib/plan-limits";

export type ZipLimitTier = Exclude<PlanTier, "free">;

// Local, Regional and National have no ZIP count cap: they are capped by
// metros instead (metro-limits.ts, METRO_PLAN_LIMITS).
export const ZIP_LIMITS: Record<ZipLimitTier, number> = {
  basic: 30,
  pro: 30,
  max: 100,
  trial: 10,
  team: Infinity,
  admin: Infinity,
  local: Infinity,
  regional: Infinity,
  national: Infinity,
};

/**
 * What a tier's cap is counted against.
 *
 * - "lifetime": every unique ZIP the account has ever held
 *   (profiles.total_zips ∪ profiles.zipcodes). This is the original
 *   Pro/Basic/trial policy from the Aug 14 filter-panel redesign (5d4d74c):
 *   removing a ZIP never refunds the allowance.
 * - "current": only the ZIPs held right now. Max reps can swap territories
 *   at any time; the cap limits how many they hold at once (Matt, 2026-09-30:
 *   "switch their zips anytime ... just you cant insert more than [the cap]
 *   at the same time").
 */
export type ZipLimitBasis = "lifetime" | "current";

export const ZIP_LIMIT_BASIS: Record<ZipLimitTier, ZipLimitBasis> = {
  basic: "lifetime",
  pro: "lifetime",
  max: "current",
  trial: "lifetime",
  team: "current",
  admin: "current",
  local: METRO_PLAN_LIMITS.local.basis,
  regional: METRO_PLAN_LIMITS.regional.basis,
  national: METRO_PLAN_LIMITS.national.basis,
};

const EMAIL_ZIP_LIMIT_OVERRIDES: Record<string, number> = {
  "hairbyshafi@gmail.com": 50,
  "david518yang@gmail.com": Infinity,
  "martelnationhd2@gmail.com": Infinity,
};

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();

  return normalized.length > 0 ? normalized : null;
}

export function resolveZipLimitOverride(email: unknown): number | null {
  const normalized = normalizeEmail(email);

  if (!normalized) return null;

  return EMAIL_ZIP_LIMIT_OVERRIDES[normalized] ?? null;
}

export function isTrialingStatus(value: unknown): boolean {
  return typeof value === "string" && value.trim().toLowerCase() === "trialing";
}

export function resolveZipLimitTier(opts: {
  tier: unknown;
  hasTeam?: boolean;
  subscriptionStatus?: unknown;
}): ZipLimitTier {
  const normalized = parsePlanTier(normalizePlanValue(opts.tier));

  // A Local or Regional plan keeps its metro cap in a team. Only a current
  // Enterprise team lifts it, and only the server can check that
  // (plan-lead-scope.ts).
  if (normalized === "local" || normalized === "regional") return normalized;

  if (opts.hasTeam) return "team";

  // The purchased plan decides the cap. Stripe marks a paid plan that is in
  // its trial period as subscription_status = "trialing" while profiles.tier
  // already holds the plan (e.g. tier=max) — such a user gets that plan's
  // cap. Only accounts without a paid plan fall back to the trial cap.
  if (normalized && normalized !== "free") return normalized;

  if (isTrialingStatus(opts.subscriptionStatus)) return "trial";

  return "basic";
}

export function hasUnlimitedZipcodes(value: unknown): boolean {
  return value === true;
}

/** Profile fields that decide whether an account covers every ZIP. */
export interface AllZipAccessProfile {
  tier?: string | null;
  unlimited_zipcodes?: boolean | null;
}

/**
 * True when the account covers every ZIP: support set
 * profiles.unlimited_zipcodes, or the plan is National. National is decided
 * by profiles.tier alone (never by writing unlimited_zipcodes), so it ends by
 * itself when the plan changes.
 *
 * Max is the exception: its cap always holds. Checkout set unlimited_zipcodes
 * on older Max accounts, so on Max the flag does not lift the cap.
 */
export function hasAllZipAccess(profile: AllZipAccessProfile | null | undefined): boolean {
  if (!profile) return false;

  const tier = parsePlanTier(profile.tier);

  if (tier === "max") return false;

  return profile.unlimited_zipcodes === true || tier === "national";
}

export function resolveZipLimit(opts: {
  tier: unknown;
  hasTeam?: boolean;
  subscriptionStatus?: unknown;
  email?: unknown;
  unlimitedZipcodes?: unknown;
}): number {
  const allZips = hasAllZipAccess({
    tier: normalizePlanValue(opts.tier),
    unlimited_zipcodes: hasUnlimitedZipcodes(opts.unlimitedZipcodes),
  });

  if (allZips) return Infinity;

  const override = resolveZipLimitOverride(opts.email);

  if (override !== null) return override;

  return ZIP_LIMITS[resolveZipLimitTier(opts)];
}

export function resolveZipLimitPolicy(opts: {
  tier: unknown;
  hasTeam?: boolean;
  subscriptionStatus?: unknown;
  email?: unknown;
  unlimitedZipcodes?: unknown;
}): { limit: number; basis: ZipLimitBasis; tier: ZipLimitTier } {
  const tier = resolveZipLimitTier(opts);

  return { limit: resolveZipLimit(opts), basis: ZIP_LIMIT_BASIS[tier], tier };
}

export interface ZipCapCheck {
  allowed: boolean;
  /** Union of prior lifetime ZIPs, currently held ZIPs and the request. */
  totalZips: string[];
  /** How many ZIPs count against the cap before / after this change. */
  countedBefore: number;
  countedAfter: number;
}

/**
 * Decide whether replacing `currentZips` with `requestedZips` is within the
 * cap. A change is only refused when it GROWS the counted set past the
 * limit, so an account that is already over its cap (e.g. ZIPs set by an
 * admin) can still remove or re-order ZIPs.
 */
export function checkZipCap(opts: {
  limit: number;
  basis: ZipLimitBasis;
  currentZips: readonly string[];
  priorTotalZips: readonly string[];
  requestedZips: readonly string[];
}): ZipCapCheck {
  const before = new Set<string>([...opts.priorTotalZips, ...opts.currentZips]);
  const after = new Set<string>(before);

  for (const zip of opts.requestedZips) after.add(zip);
  const totalZips = Array.from(after);

  const countedBefore =
    opts.basis === "current" ? new Set(opts.currentZips).size : before.size;

  const countedAfter =
    opts.basis === "current" ? new Set(opts.requestedZips).size : after.size;

  const allowed =
    !Number.isFinite(opts.limit) ||
    countedAfter <= opts.limit ||
    countedAfter <= countedBefore;

  return { allowed, totalZips, countedBefore, countedAfter };
}
