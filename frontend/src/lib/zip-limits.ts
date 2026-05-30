export type ZipLimitTier = "basic" | "pro" | "max" | "trial" | "team";

type NormalizedTier = ZipLimitTier | "free" | null;

export const ZIP_LIMITS: Record<ZipLimitTier, number> = {
  basic: 30,
  pro: 30,
  max: 100,
  trial: 10,
  team: Infinity,
};

function normalizeTier(value: unknown): NormalizedTier {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (
    normalized === "basic" ||
    normalized === "pro" ||
    normalized === "max" ||
    normalized === "trial" ||
    normalized === "team" ||
    normalized === "free"
  ) {
    return normalized;
  }
  return null;
}

export function isTrialingStatus(value: unknown): boolean {
  return typeof value === "string" && value.trim().toLowerCase() === "trialing";
}

export function resolveZipLimitTier(opts: {
  tier: unknown;
  hasTeam?: boolean;
  subscriptionStatus?: unknown;
}): ZipLimitTier {
  if (isTrialingStatus(opts.subscriptionStatus)) return "trial";
  if (opts.hasTeam) return "team";

  const normalized = normalizeTier(opts.tier);
  if (normalized === "max") return "max";
  if (normalized === "pro") return "pro";
  if (normalized === "trial") return "trial";
  if (normalized === "team") return "team";

  return "basic";
}

export function resolveZipLimit(opts: {
  tier: unknown;
  hasTeam?: boolean;
  subscriptionStatus?: unknown;
}): number {
  return ZIP_LIMITS[resolveZipLimitTier(opts)];
}
