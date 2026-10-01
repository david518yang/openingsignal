export type ZipLimitTier = "basic" | "pro" | "max" | "trial" | "team" | "admin";

type NormalizedTier = ZipLimitTier | "free" | null;

export const ZIP_LIMITS: Record<ZipLimitTier, number> = {
  basic: 30,
  pro: 30,
  max: Infinity,
  trial: 10,
  team: Infinity,
  admin: Infinity,
};

const EMAIL_ZIP_LIMIT_OVERRIDES: Record<string, number> = {
  "hairbyshafi@gmail.com": 50,
  "david518yang@gmail.com": Infinity,
  "martelnationhd2@gmail.com": Infinity,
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
    normalized === "admin" ||
    normalized === "free"
  ) {
    return normalized;
  }
  return null;
}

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
  if (isTrialingStatus(opts.subscriptionStatus)) return "trial";
  if (opts.hasTeam) return "team";

  const normalized = normalizeTier(opts.tier);
  if (normalized === "max") return "max";
  if (normalized === "pro") return "pro";
  if (normalized === "trial") return "trial";
  if (normalized === "team") return "team";
  if (normalized === "admin") return "admin";

  return "basic";
}

export function hasUnlimitedZipcodes(value: unknown): boolean {
  return value === true;
}

export function resolveZipLimit(opts: {
  tier: unknown;
  hasTeam?: boolean;
  subscriptionStatus?: unknown;
  email?: unknown;
  unlimitedZipcodes?: unknown;
}): number {
  if (hasUnlimitedZipcodes(opts.unlimitedZipcodes)) return Infinity;

  const override = resolveZipLimitOverride(opts.email);
  if (override !== null) return override;
  return ZIP_LIMITS[resolveZipLimitTier(opts)];
}
