export interface OnboardingProfileSnapshot {
  tier?: string | null;
  team_id?: string | null;
  industry?: unknown;
  zipcodes?: unknown;
}

const ACCESS_TIERS = new Set(["basic", "pro", "trial", "team"]);

export function hasPaidAccess(
  profile: OnboardingProfileSnapshot | null | undefined
): boolean {
  if (!profile) return false;
  if (profile.team_id) return true;
  return typeof profile.tier === "string" && ACCESS_TIERS.has(profile.tier);
}

export function hasCompletedSurvey(industry: unknown): boolean {
  if (Array.isArray(industry)) {
    return industry.some((entry) => {
      if (typeof entry === "string") return entry.trim().length > 0;
      return Boolean(entry);
    });
  }
  if (typeof industry === "string") return industry.trim().length > 0;
  if (industry && typeof industry === "object") {
    return Object.keys(industry as Record<string, unknown>).length > 0;
  }
  return Boolean(industry);
}

export function hasZipcodes(zipcodes: unknown): boolean {
  if (!Array.isArray(zipcodes)) return false;
  return zipcodes.some((entry) => {
    if (typeof entry === "string") return entry.trim().length > 0;
    return Boolean(entry);
  });
}

export function getPostAuthRedirect(
  profile: OnboardingProfileSnapshot | null | undefined
): "/pricing" | "/onboarding/territory" | "/restaurantmap" {
  if (!hasPaidAccess(profile)) return "/pricing";
  if (!hasCompletedSurvey(profile?.industry) || !hasZipcodes(profile?.zipcodes)) {
    return "/onboarding/territory";
  }
  return "/restaurantmap";
}
