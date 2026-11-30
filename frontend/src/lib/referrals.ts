export const REFERRAL_STATUSES = [
  "sent",
  "opened",
  "account_created",
  "free_trial",
  "active_subscription",
] as const;

export type ReferralStatus = (typeof REFERRAL_STATUSES)[number];

const STATUS_RANK: Record<string, number> = {
  pending: 0, // legacy
  sent: 0,
  opened: 1,
  account_created: 2,
  completed: 3, // legacy ≈ free_trial
  free_trial: 3,
  rewarded: 4, // legacy ≈ active_subscription
  active_subscription: 4,
};

export function normalizeReferralStatus(value: unknown): ReferralStatus | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();

  switch (normalized) {
    case "pending":
      return "sent";
    case "completed":
      return "free_trial";
    case "rewarded":
      return "active_subscription";
    case "sent":
    case "opened":
    case "account_created":
    case "free_trial":
    case "active_subscription":
      return normalized;
    default:
      return null;
  }
}

export function referralStatusRank(status: unknown): number {
  if (typeof status !== "string") return -1;

  return STATUS_RANK[status.trim().toLowerCase()] ?? -1;
}

export function canAdvanceReferralStatus(
  current: unknown,
  next: ReferralStatus
): boolean {
  return referralStatusRank(next) > referralStatusRank(current);
}

/** Statuses that can still be claimed by a signup/checkout with the token. */
export function isClaimableReferralStatus(status: unknown): boolean {
  const normalized = normalizeReferralStatus(status);

  return (
    normalized === "sent" ||
    normalized === "opened" ||
    normalized === "account_created"
  );
}

export function isReferralToken(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{16}$/.test(value);
}

export function referrerDisplayName(input: {
  fullName?: string | null;
  email?: string | null;
}): string {
  const fullName = input.fullName?.trim();

  if (fullName) {
    const first = fullName.split(/\s+/)[0];

    return first || fullName;
  }

  const email = input.email?.trim().toLowerCase() ?? "";
  const local = email.split("@")[0] || "";

  if (!local) return "A colleague";

  const cleaned = local.replace(/[._-]+/g, " ").trim();

  if (!cleaned) return "A colleague";

  return cleaned
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export const REFERRAL_STATUS_LABELS: Record<ReferralStatus, string> = {
  sent: "Sent",
  opened: "Opened",
  account_created: "Account created",
  free_trial: "Free trial",
  active_subscription: "Active subscription",
};
