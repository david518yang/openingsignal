import { MIGRATION_SIGNUP_UTM_SOURCE } from "@/lib/signup-access";
import { hasDirectCurrentPlanAccess } from "@/lib/plan-access";

/**
 * Discrete Toast Tab account-transfer allowlist.
 *
 * Server-only: do not import this module from client components, or the
 * emails will ship in the browser bundle.
 */
export const TOAST_TRANSFER_EMAILS = [
  "ann.keenan@toasttab.com",
  "jake.valeri@toasttab.com",
  "ryan.cicchiello@toasttab.com",
  "keith.trigg@toasttab.com",
  "bradley.cline@toasttab.com",
  "carly.jimenez@toasttab.com",
] as const;

const TOAST_TRANSFER_EMAIL_SET = new Set<string>(TOAST_TRANSFER_EMAILS);

export const MIGRATE_CLAIM_NOT_FOUND = "We couldn't find a matching account.";

export type ToastTransferSourceProfile = {
  user_id: string;
  email?: string | null;
  tier?: string | null;
  subscription_status?: string | null;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  subscription_cancel_at?: string | null;
  billing_cycle?: string | null;
  zipcodes?: unknown;
  unlimited_zipcodes?: boolean | null;
};

export function normalizeTransferEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.includes("@") ? email : null;
}

export function matchToastTransferEmail(value: unknown): string | null {
  const email = normalizeTransferEmail(value);
  if (!email || !TOAST_TRANSFER_EMAIL_SET.has(email)) return null;
  return email;
}

export function escapeIlikeExact(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

export function pickToastTransferSourceProfile<
  T extends {
    user_id: string;
    stripe_customer_id?: string | null;
    stripe_subscription_id?: string | null;
  },
>(rows: T[], newUserId: string): T | null {
  const others = rows.filter((row) => row.user_id !== newUserId);
  const pool = others.length > 0 ? others : rows;
  if (pool.length === 0) return null;

  const withStripe = pool.find((row) => {
    const customer =
      typeof row.stripe_customer_id === "string" &&
      row.stripe_customer_id.trim();
    const subscription =
      typeof row.stripe_subscription_id === "string" &&
      row.stripe_subscription_id.trim();
    return Boolean(customer || subscription);
  });

  return withStripe ?? pool[0] ?? null;
}

export function buildToastTransferProfileUpdates(
  source: ToastTransferSourceProfile,
  nowIso: string
): Record<string, unknown> {
  const updates: Record<string, unknown> = {
    tier: source.tier ?? null,
    subscription_status: source.subscription_status ?? null,
    stripe_customer_id: source.stripe_customer_id ?? null,
    stripe_subscription_id: source.stripe_subscription_id ?? null,
    subscription_cancel_at: source.subscription_cancel_at ?? null,
    map_access_granted_at: nowIso,
    utm_source: MIGRATION_SIGNUP_UTM_SOURCE,
    utm_medium: "email",
    utm_campaign: "account_transfer",
  };

  if (typeof source.billing_cycle === "string" && source.billing_cycle.trim()) {
    updates.billing_cycle = source.billing_cycle;
  }

  if (Array.isArray(source.zipcodes) && source.zipcodes.length > 0) {
    updates.zipcodes = source.zipcodes;
  }

  if (source.unlimited_zipcodes === true) {
    updates.unlimited_zipcodes = true;
  }

  return updates;
}

export function toastTransferGrantsPaidAccess(
  updates: Record<string, unknown>
): boolean {
  return hasDirectCurrentPlanAccess({
    tier: typeof updates.tier === "string" ? updates.tier : null,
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
