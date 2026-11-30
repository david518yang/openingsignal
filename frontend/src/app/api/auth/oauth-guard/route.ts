import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { rejectMintedOAuthUser } from "@/lib/oauth-guard-server";
import {
  normalizeOAuthSignupUnlock,
  OAUTH_SIGNUP_BLOCKED_MESSAGE,
  OAUTH_SIGNUP_UNLOCK_COOKIE,
  shouldRejectMintedOAuthUser,
} from "@/lib/oauth-signup-policy";

export const runtime = "nodejs";

/**
 * POST /api/auth/oauth-guard
 *
 * Called from AuthCallbackClient on /auth/callback after Google returns.
 * /sign-in Google (login-form.tsx) does not grant an unlock; first-timers
 * without a demo/migration cookie are rejected here. Live abrawer: this
 * route deleted auth.users but left profiles + signup_notification_state —
 * cleanup of both is required so the mint cannot stick.
 *
 * Also called from root ProfileInitializer / init-profile so `/?code=`
 * landings cannot bypass the guard.
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");

  if (!authHeader) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = authHeader.replace("Bearer ", "");
  const supabase = createServerClient(token);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token);

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));

  const unlock =
    normalizeOAuthSignupUnlock(
      body && typeof body === "object"
        ? (body as { unlock?: unknown }).unlock
        : null
    ) ??
    normalizeOAuthSignupUnlock(
      req.cookies.get(OAUTH_SIGNUP_UNLOCK_COOKIE)?.value
    );

  const localReject = shouldRejectMintedOAuthUser({
    provider: user.app_metadata?.provider,
    unlock,
    createdAt: user.created_at,
    hasNonOAuthIdentity: (user.identities ?? []).some(
      (identity) => identity.provider === "email" || identity.provider === "phone"
    ),
    hasPaidAccess: false,
  });

  try {
    const admin = createServiceRoleClient();
    const result = await rejectMintedOAuthUser({ user, unlock, admin });

    if (!result.blocked) {
      return NextResponse.json({ blocked: false });
    }

    return NextResponse.json(
      {
        blocked: true,
        error: result.error ?? OAUTH_SIGNUP_BLOCKED_MESSAGE,
      },
      { status: 403 }
    );
  } catch (error) {
    console.error("OAuth guard delete failed:", error);

    // Existing Google sign-in must not fail if service role is missing.
    if (!localReject.reject) {
      return NextResponse.json({ blocked: false });
    }

    return NextResponse.json(
      {
        blocked: true,
        error: OAUTH_SIGNUP_BLOCKED_MESSAGE,
      },
      { status: 403 }
    );
  }
}
