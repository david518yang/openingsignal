import {
  hasCurrentPlanAccess,
  hasActiveSubscriptionStatus,
} from "@/lib/plan-access";
import { MIGRATION_SIGNUP_UTM_SOURCE } from "@/lib/signup-access";

/**
 * Server-only allowlist for /migrate subscription transfer.
 * Do not import this module from client components.
 */
const TOAST_MIGRATION_SOURCE_EMAILS = new Set([
  "ann.keenan@toasttab.com",
  "jake.valeri@toasttab.com",
  "ryan.cicchiello@toasttab.com",
  "keith.trigg@toasttab.com",
  "bradley.cline@toasttab.com",
  "carly.jimenez@toasttab.com",
]);

export const TOAST_MIGRATION_TRANSFER_ERROR =
  "We couldn't find a matching account to transfer.";

export const TOAST_MIGRATION_PROFILE_SELECT = [
  "user_id",
  "email",
  "tier",
  "team_id",
  "subscription_status",
  "subscription_cancel_at",
  "stripe_customer_id",
  "stripe_subscription_id",
  "billing_cycle",
  "trial_end_at",
  "zipcodes",
  "unlimited_zipcodes",
  "map_access_granted_at",
  "utm_source",
].join(", ");

export type ToastMigrationProfile = {
  user_id?: string | null;
  email?: string | null;
  tier?: string | null;
  team_id?: string | null;
  subscription_status?: string | null;
  subscription_cancel_at?: string | null;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  billing_cycle?: string | null;
  trial_end_at?: string | null;
  zipcodes?: unknown;
  unlimited_zipcodes?: boolean | null;
  map_access_granted_at?: string | null;
  utm_source?: string | null;
};

export function normalizeToastMigrationEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isToastMigrationSourceEmail(value: unknown): boolean {
  const email = normalizeToastMigrationEmail(value);
  return email.length > 0 && TOAST_MIGRATION_SOURCE_EMAILS.has(email);
}

export function escapeIlikeExact(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

function trimmedId(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function pickToastMigrationSourceProfile<T extends ToastMigrationProfile>(
  profiles: T[],
  newUserId: string
): T | null {
  const others = profiles.filter((row) => trimmedId(row.user_id) !== newUserId);
  const pool = others.length > 0 ? others : profiles;
  if (pool.length === 0) return null;

  const score = (profile: T) => {
    let value = 0;
    if (trimmedId(profile.stripe_customer_id)) value += 4;
    if (trimmedId(profile.stripe_subscription_id)) value += 2;
    if (hasActiveSubscriptionStatus(profile.subscription_status)) value += 1;
    if (trimmedId(profile.team_id)) value += 1;
    return value;
  };

  return [...pool].sort((a, b) => score(b) - score(a))[0] ?? null;
}

export function buildToastMigrationProfileUpdates(
  source: ToastMigrationProfile,
  nowIso: string
): Record<string, unknown> {
  return {
    tier: source.tier ?? null,
    team_id: source.team_id ?? null,
    subscription_status: source.subscription_status ?? null,
    subscription_cancel_at: source.subscription_cancel_at ?? null,
    stripe_customer_id: source.stripe_customer_id ?? null,
    stripe_subscription_id: source.stripe_subscription_id ?? null,
    billing_cycle: source.billing_cycle ?? null,
    trial_end_at: source.trial_end_at ?? null,
    zipcodes: source.zipcodes ?? null,
    unlimited_zipcodes: source.unlimited_zipcodes === true,
    map_access_granted_at: nowIso,
    utm_source: MIGRATION_SIGNUP_UTM_SOURCE,
    utm_medium: "email",
    utm_campaign: "account_transfer",
  };
}

export function toastTransferGrantsMapAccess(
  updates: Record<string, unknown>
): boolean {
  if (typeof updates.map_access_granted_at !== "string") return false;
  return hasCurrentPlanAccess({
    tier: typeof updates.tier === "string" ? updates.tier : null,
    team_id: typeof updates.team_id === "string" ? updates.team_id : null,
    subscription_status:
      typeof updates.subscription_status === "string"
        ? updates.subscription_status
        : null,
    subscription_cancel_at:
      typeof updates.subscription_cancel_at === "string"
        ? updates.subscription_cancel_at
        : null,
  });
}

export function buildToastMigrationSourceRelease(
  copied: Record<string, unknown>
): Record<string, unknown> {
  const release: Record<string, unknown> = {
    subscription_status: "inactive",
  };

  if (copied.stripe_customer_id || copied.stripe_subscription_id) {
    release.stripe_customer_id = null;
    release.stripe_subscription_id = null;
  }

  return release;
}

export function toastTransferAlreadyApplied(
  current: ToastMigrationProfile | null | undefined,
  source: ToastMigrationProfile
): boolean {
  if (!current) return false;

  const currentUserId = trimmedId(current.user_id);
  const sourceUserId = trimmedId(source.user_id);
  if (currentUserId && sourceUserId && currentUserId === sourceUserId) {
    return true;
  }

  const currentCustomer = trimmedId(current.stripe_customer_id);
  const sourceCustomer = trimmedId(source.stripe_customer_id);

  if (currentCustomer && sourceCustomer && currentCustomer === sourceCustomer) {
    return true;
  }

  // Source Stripe ids are cleared after a successful copy; the new profile keeps them.
  if (
    currentCustomer &&
    !sourceCustomer &&
    !hasActiveSubscriptionStatus(source.subscription_status)
  ) {
    return true;
  }

  return false;
}
