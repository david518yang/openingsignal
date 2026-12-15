import type { PlanTier } from "@/lib/plan-limits";

/**
 * Admin "view as" setting: an admin can see the app as a Local, Regional,
 * National or Enterprise customer. It changes only what this browser shows
 * (usePaidStatus); the server still treats the account as admin.
 */
export const VIEW_AS_OPTIONS = [
  { value: "admin", label: "Admin" },
  { value: "local", label: "Local" },
  { value: "regional", label: "Regional" },
  { value: "national", label: "National" },
  // Enterprise is the "team" plan key (see PricingCard).
  { value: "team", label: "Enterprise" },
] as const satisfies ReadonlyArray<{ value: PlanTier; label: string }>;

export type ViewAsTier = (typeof VIEW_AS_OPTIONS)[number]["value"];

export const VIEW_AS_STORAGE_KEY = "openingsignal:view-as-tier";

/** Fired on window when this tab changes the setting. */
export const VIEW_AS_CHANGE_EVENT = "openingsignal:view-as-tier-change";

export function parseViewAsTier(value: string | null | undefined): ViewAsTier | null {
  const normalized = value?.trim().toLowerCase() ?? "";

  return VIEW_AS_OPTIONS.find((option) => option.value === normalized)?.value ?? null;
}

/**
 * The tier the app shows. Only an admin account can view as another tier;
 * every other account always sees its own tier.
 */
export function applyViewAsTier(realTier: PlanTier | null, viewAs: ViewAsTier | null): PlanTier | null {
  if (realTier !== "admin") return realTier;

  return viewAs ?? "admin";
}

export function readViewAsTier(): ViewAsTier | null {
  if (typeof window === "undefined") return null;

  try {
    return parseViewAsTier(window.localStorage.getItem(VIEW_AS_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeViewAsTier(value: ViewAsTier): void {
  try {
    if (value === "admin") window.localStorage.removeItem(VIEW_AS_STORAGE_KEY);
    else window.localStorage.setItem(VIEW_AS_STORAGE_KEY, value);
  } catch {
    // Storage blocked: the choice lasts until reload.
  }

  window.dispatchEvent(new CustomEvent(VIEW_AS_CHANGE_EVENT, { detail: value }));
}
