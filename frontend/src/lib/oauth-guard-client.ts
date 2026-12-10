import type { Session } from "@supabase/supabase-js";
import {
  normalizeOAuthSignupUnlock,
  OAUTH_SIGNUP_BLOCKED_MESSAGE,
  shouldRejectMintedOAuthUser,
} from "@/lib/oauth-signup-policy";
import { readOAuthSignupUnlock } from "@/lib/signup-access";

// Cold signups stay on sign-in. Middleware restores migration only when
// the browser has already entered the migration flow.
export const OAUTH_SIGNUP_BLOCKED_HREF = "/sign-in?error=oauth_signup_blocked";

export type OAuthGuardClientResult = {
  blocked: boolean;
  error?: string;
  failed?: boolean;
};

export async function postOAuthGuard(
  accessToken: string,
  unlock: unknown
): Promise<OAuthGuardClientResult> {
  const response = await fetch("/api/auth/oauth-guard", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ unlock }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    blocked?: unknown;
    error?: unknown;
  };

  const blocked =
    data?.blocked === true || (response.status === 403 && !response.ok);

  return {
    blocked,
    error:
      typeof data?.error === "string"
        ? data.error
        : blocked
          ? OAUTH_SIGNUP_BLOCKED_MESSAGE
          : undefined,
  };
}

/**
 * Same reject used on `/auth/callback` and on `/` after detectSessionInUrl.
 * Local policy fail-closes so ProfileInitializer cannot mint a ghost profile
 * when the guard request fails.
 */
export async function guardOAuthSession(
  session: Session,
  unlockOverride?: unknown
): Promise<OAuthGuardClientResult> {
  const unlock =
    normalizeOAuthSignupUnlock(unlockOverride) ?? readOAuthSignupUnlock();

  const local = shouldRejectMintedOAuthUser({
    provider: session.user.app_metadata?.provider,
    unlock,
    createdAt: session.user.created_at,
    hasNonOAuthIdentity: (session.user.identities ?? []).some(
      (identity) => identity.provider === "email" || identity.provider === "phone"
    ),
    hasPaidAccess: false,
  });

  // `local` uses `hasPaidAccess: false` (the strictest possible policy). If it
  // already allows this session (email/password user, existing account >15 min
  // old, or valid unlock), the server guard cannot reject — skip the network hop.
  if (!local.reject) {
    return { blocked: false };
  }

  try {
    const remote = await postOAuthGuard(session.access_token, unlock);

    if (remote.blocked) {
      return remote;
    }

    // Server kept the user (paid/trialing/migration). Honor that.
    return { blocked: false };
  } catch (error) {
    console.error("OAuth guard failed:", error);

    if (local.reject) {
      return {
        blocked: true,
        failed: true,
        error: local.error ?? OAUTH_SIGNUP_BLOCKED_MESSAGE,
      };
    }

    return { blocked: false, failed: true };
  }
}
