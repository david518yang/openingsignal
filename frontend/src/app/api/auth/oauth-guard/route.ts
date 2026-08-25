import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import {
  decideOAuthUserCreation,
  OAUTH_SIGNUP_BLOCKED_MESSAGE,
} from "@/lib/oauth-signup-policy";
import { profileHasExistingPaidAccess } from "@/lib/checkout-eligibility";

export const runtime = "nodejs";

const NEW_USER_WINDOW_MS = 15 * 60 * 1000;

function isRecentlyCreated(createdAt: string | undefined): boolean {
  if (!createdAt) return false;
  const created = Date.parse(createdAt);
  return Number.isFinite(created) && Date.now() - created < NEW_USER_WINDOW_MS;
}

/**
 * Defense in depth if the auth.users trigger is not yet applied:
 * a first-time Google/OAuth session is not an existing account — delete it.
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

  const provider =
    typeof user.app_metadata?.provider === "string"
      ? user.app_metadata.provider
      : "";
  const decision = decideOAuthUserCreation(provider);

  if (decision.allowed || !isRecentlyCreated(user.created_at)) {
    return NextResponse.json({ blocked: false });
  }

  const identities = user.identities ?? [];
  const hasNonOAuthIdentity = identities.some(
    (identity) => identity.provider === "email" || identity.provider === "phone"
  );
  if (hasNonOAuthIdentity) {
    return NextResponse.json({ blocked: false });
  }

  try {
    const admin = createServiceRoleClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("tier, subscription_status, subscription_cancel_at, stripe_subscription_id")
      .eq("user_id", user.id)
      .maybeSingle();

    // Never delete an existing paid/trialing subscriber (e.g. Square Max trial).
    if (
      profileHasExistingPaidAccess(profile) ||
      (typeof profile?.stripe_subscription_id === "string" &&
        profile.stripe_subscription_id.trim())
    ) {
      return NextResponse.json({ blocked: false });
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      console.error("OAuth guard failed to delete minted user:", deleteError);
    }
  } catch (error) {
    console.error("OAuth guard delete failed:", error);
  }

  return NextResponse.json(
    {
      blocked: true,
      error: OAUTH_SIGNUP_BLOCKED_MESSAGE,
    },
    { status: 403 }
  );
}
