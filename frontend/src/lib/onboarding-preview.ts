import { normalizePlanValue } from "@/lib/plan-access";
import { isMetroPlanTier, type MetroPlanTier } from "@/lib/plan-limits";

/**
 * Admins can replay the onboarding survey at any time as a dry run: no
 * redirects, a plan switcher, and nothing saved on submit.
 */
export function isOnboardingPreviewer(tier: unknown): boolean {
  return normalizePlanValue(tier) === "admin";
}

/** Territory flows an admin can preview. "zips" is the typed-ZIP flow. */
export const PREVIEW_PLAN_OPTIONS = [
  { value: "local", label: "Local" },
  { value: "regional", label: "Regional" },
  { value: "national", label: "National" },
  { value: "zips", label: "Typed ZIPs" },
] as const;

export type PreviewPlanValue = (typeof PREVIEW_PLAN_OPTIONS)[number]["value"];

/** The metro plan a preview choice shows, or null for the typed-ZIP flow. */
export function previewMetroPlan(value: PreviewPlanValue): MetroPlanTier | null {
  return isMetroPlanTier(value) ? value : null;
}

/** One-line summary of what a real submit would have saved. */
export function previewSubmitSummary(input: {
  plan: MetroPlanTier | null;
  metroCount: number;
  zipCount: number;
}): string {
  if (input.plan === "national") return "National: every ZIP, no territory saved.";

  if (input.plan) {
    const metros = input.metroCount === 1 ? "1 metro" : `${input.metroCount} metros`;

    return `${metros}, ${input.zipCount} ZIPs. Nothing was saved.`;
  }

  return `${input.zipCount} typed ZIPs. Nothing was saved.`;
}
