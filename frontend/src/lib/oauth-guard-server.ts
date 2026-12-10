import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { profileHasExistingPaidAccess } from "@/lib/checkout-eligibility";
import {
  OAUTH_REJECT_CLEANUP_TABLES,
  OAUTH_SIGNUP_BLOCKED_MESSAGE,
  shouldRejectMintedOAuthUser,
} from "@/lib/oauth-signup-policy";

export type OAuthGuardResult = {
  blocked: boolean;
  error?: string;
};

function hasNonOAuthIdentity(user: User): boolean {
  return (user.identities ?? []).some(
    (identity) => identity.provider === "email" || identity.provider === "phone"
  );
}

async function loadSignupAccess(
  admin: SupabaseClient,
  userId: string
): Promise<{ hasPaidAccess: boolean; isMigration: boolean }> {
  const { data: profile } = await admin
    .from("profiles")
    .select(
      "tier, subscription_status, subscription_cancel_at, stripe_subscription_id, utm_source"
    )
    .eq("user_id", userId)
    .maybeSingle();

  return {
    hasPaidAccess: profileHasExistingPaidAccess(profile) ||
    (typeof profile?.stripe_subscription_id === "string" &&
      Boolean(profile.stripe_subscription_id.trim())),
    isMigration: profile?.utm_source === "migration",
  };
}

/**
 * Delete the orphan profile + signup notify row left when a first-time
 * OAuth user is rejected. Best-effort: missing tables must not throw.
 */
export async function cleanupRejectedOAuthOrphans(
  admin: SupabaseClient,
  userId: string
): Promise<void> {
  for (const table of OAUTH_REJECT_CLEANUP_TABLES) {
    const { error } = await admin.from(table).delete().eq("user_id", userId);

    if (error) {
      console.error(`OAuth guard failed to delete ${table}:`, error);
    }
  }
}

/**
 * Defense in depth after Postgres reject: delete a brand-new OAuth-only
 * user and its free/inactive ghost profile + signup notify row.
 */
export async function rejectMintedOAuthUser(options: {
  user: User;
  unlock?: unknown;
  admin: SupabaseClient;
}): Promise<OAuthGuardResult> {
  const nonOAuthIdentity = hasNonOAuthIdentity(options.user);

  // Short-circuit in memory before touching `profiles`: if the user isn't a
  // brand-new OAuth-only signup without an unlock, no profile check can turn
  // an allow into a reject.
  const preliminary = shouldRejectMintedOAuthUser({
    provider: options.user.app_metadata?.provider,
    unlock: options.unlock,
    createdAt: options.user.created_at,
    hasNonOAuthIdentity: nonOAuthIdentity,
    hasPaidAccess: false,
  });

  if (!preliminary.reject) {
    return { blocked: false };
  }

  const { hasPaidAccess, isMigration } = await loadSignupAccess(options.admin, options.user.id);

  const decision = shouldRejectMintedOAuthUser({
    provider: options.user.app_metadata?.provider,
    // An initialized migration login must survive a later tab without cookies.
    // This preserves signup only; transfer still verifies the old email.
    unlock: isMigration ? "migration" : options.unlock,
    createdAt: options.user.created_at,
    hasNonOAuthIdentity: nonOAuthIdentity,
    hasPaidAccess,
  });

  if (!decision.reject) {
    return { blocked: false };
  }

  await cleanupRejectedOAuthOrphans(options.admin, options.user.id);

  const { error: deleteError } = await options.admin.auth.admin.deleteUser(
    options.user.id
  );

  if (deleteError) {
    console.error("OAuth guard failed to delete minted user:", deleteError);
  }

  return {
    blocked: true,
    error: decision.error ?? OAUTH_SIGNUP_BLOCKED_MESSAGE,
  };
}
