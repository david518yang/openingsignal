import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { profileHasExistingPaidAccess } from "@/lib/checkout-eligibility";
import {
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

async function loadPaidAccess(
  admin: SupabaseClient,
  userId: string
): Promise<boolean> {
  const { data: profile } = await admin
    .from("profiles")
    .select(
      "tier, subscription_status, subscription_cancel_at, stripe_subscription_id"
    )
    .eq("user_id", userId)
    .maybeSingle();

  return (
    profileHasExistingPaidAccess(profile) ||
    (typeof profile?.stripe_subscription_id === "string" &&
      Boolean(profile.stripe_subscription_id.trim()))
  );
}

/**
 * Delete the orphan profile + signup notify row left when a first-time
 * OAuth user is rejected. Best-effort: missing tables must not throw.
 */
export async function cleanupRejectedOAuthOrphans(
  admin: SupabaseClient,
  userId: string
): Promise<void> {
  const { error: notifyError } = await admin
    .from("signup_notification_state")
    .delete()
    .eq("user_id", userId);
  if (notifyError) {
    console.error(
      "OAuth guard failed to delete signup_notification_state:",
      notifyError
    );
  }

  const { error: profileError } = await admin
    .from("profiles")
    .delete()
    .eq("user_id", userId);
  if (profileError) {
    console.error("OAuth guard failed to delete orphan profile:", profileError);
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
  const hasPaidAccess = await loadPaidAccess(options.admin, options.user.id);
  const decision = shouldRejectMintedOAuthUser({
    provider: options.user.app_metadata?.provider,
    unlock: options.unlock,
    createdAt: options.user.created_at,
    hasNonOAuthIdentity: hasNonOAuthIdentity(options.user),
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
