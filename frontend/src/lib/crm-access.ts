import { normalizePlanValue } from "./plan-access";

/** CRM chrome is reserved for existing profile admins (David and Matt). */
export function isCrmAdminTier(tier: unknown): boolean {
  return normalizePlanValue(tier) === "admin";
}
