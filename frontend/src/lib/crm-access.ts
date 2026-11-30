import { normalizePlanValue } from "./plan-access";

type CrmProfile = { tier?: unknown; team_id?: unknown } | null | undefined;

/**
 * Whether to ask the CRM backend for status at all. Admins, Team plan owners
 * and teammates (who keep their own tier) qualify; the backend's
 * CRM_ADMIN_USER_IDS allowlist still decides `featureEnabled`.
 */
export function isCrmCandidate(profile: CrmProfile): boolean {
  const tier = normalizePlanValue(profile?.tier);

  if (tier === "admin" || tier === "team") return true;

  return typeof profile?.team_id === "string" && profile.team_id.trim() !== "";
}
