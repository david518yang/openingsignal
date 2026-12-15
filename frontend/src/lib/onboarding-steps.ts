import type { MetroPlanTier } from "@/lib/plan-limits";

/** National covers every ZIP, so its survey has no territory step. */
export function skipsTerritoryStep(plan: MetroPlanTier | null): boolean {
  return plan === "national";
}

/** Survey steps for a plan: the full list minus territory for National. */
export function surveyStepsFor<T extends { id: string }>(
  steps: readonly T[],
  plan: MetroPlanTier | null,
): T[] {
  return skipsTerritoryStep(plan) ? steps.filter((step) => step.id !== "territory") : [...steps];
}

/** Territory step heading: one metro for Local, sales areas for Regional, ZIPs otherwise. */
export function territoryTitle(plan: MetroPlanTier | null, zipTitle: string): string {
  if (plan === "local") return "Search for your metro";

  if (plan === "regional") return "Enter your sales areas";

  return zipTitle;
}
