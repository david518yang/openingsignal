import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createServerClient,
  createServiceRoleClient,
} from "@/lib/supabase-server";
import {
  applyDemoCompletedToProfile,
  stampDemoCompletedOnProfile,
  stampDemoSignupAttributionIfEmpty,
} from "@/lib/checkout-eligibility-server";
import { rejectMintedOAuthUser } from "@/lib/oauth-guard-server";
import {
  normalizeOAuthSignupUnlock,
  OAUTH_SIGNUP_BLOCKED_MESSAGE,
  OAUTH_SIGNUP_UNLOCK_COOKIE,
  shouldRejectMintedOAuthUser,
} from "@/lib/oauth-signup-policy";
import {
  DEMO_SIGNUP_UTM_CAMPAIGN,
  DEMO_SIGNUP_UTM_MEDIUM,
  DEMO_SIGNUP_UTM_SOURCE,
  MIGRATION_SIGNUP_UTM_SOURCE,
  type SignUpUnlockReason,
} from "@/lib/signup-access";
import { serverFailure } from "@/lib/server-failure";

function normalizeSignupUnlock(value: unknown): SignUpUnlockReason | null {
  if (typeof value !== "string") return null;
  const unlock = value.trim().toLowerCase();

  if (
    unlock === "demo" ||
    unlock === "migration" ||
    unlock === "team" ||
    unlock === "referral"
  ) {
    return unlock;
  }

  return null;
}

async function applySignupUnlockToProfile(options: {
  profileClient: SupabaseClient;
  userId: string;
  email: string | null;
  signupUnlock: SignUpUnlockReason | null;
  alreadyDemoCompleted?: boolean;
  existingUtmSource?: string | null;
}) {
  if (options.signupUnlock === "demo") {
    const tasks: Promise<unknown>[] = [];

    if (!options.alreadyDemoCompleted) {
      tasks.push(
        stampDemoCompletedOnProfile({
          serviceClient: options.profileClient,
          userId: options.userId,
        })
      );
    }

    if (!options.existingUtmSource) {
      tasks.push(
        stampDemoSignupAttributionIfEmpty({
          serviceClient: options.profileClient,
          userId: options.userId,
        })
      );
    }

    if (tasks.length > 0) await Promise.all(tasks);

    return;
  }

  if (options.signupUnlock === "migration") {
    if (options.existingUtmSource === MIGRATION_SIGNUP_UTM_SOURCE) return;

    const { error } = await options.profileClient
      .from("profiles")
      .update({
        utm_source: MIGRATION_SIGNUP_UTM_SOURCE,
        utm_medium: "email",
        utm_campaign: "account_transfer",
      })
      .eq("user_id", options.userId);

    if (error) {
      console.warn("Profile init could not stamp migration source:", error);
    }

    return;
  }

  // Already marked demo_completed on profile — skip redundant demo_completions
  // read and two unconditional UPDATE writes on every page load.
  if (options.alreadyDemoCompleted) return;

  await applyDemoCompletedToProfile({
    serviceClient: options.profileClient,
    userId: options.userId,
    email: options.email,
  });
}

function isMissingProfileValue(value: unknown) {
  return typeof value !== "string" || value.trim().length === 0;
}

function hasActiveProfileStatus(value: unknown) {
  if (typeof value !== "string") return false;

  return ["active", "trialing", "past_due"].includes(value.trim().toLowerCase());
}

export async function POST(req: NextRequest) {
  try {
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

    const body = await req.json();
    const userId = body?.user_id as string | undefined;
    const email = body?.email as string | undefined;

    const signupUnlock = normalizeSignupUnlock(body?.signup_unlock) ??
      normalizeOAuthSignupUnlock(req.cookies.get(OAUTH_SIGNUP_UNLOCK_COOKIE)?.value);

    const oauthUnlock =
      normalizeOAuthSignupUnlock(signupUnlock) ??
      normalizeOAuthSignupUnlock(
        req.cookies.get(OAUTH_SIGNUP_UNLOCK_COOKIE)?.value
      );

    if (!userId) {
      return NextResponse.json(
        { error: "user_id is required" },
        { status: 400 }
      );
    }

    if (userId !== user.id) {
      return NextResponse.json(
        { error: "Can only initialize your own profile" },
        { status: 403 }
      );
    }

    let profileClient = supabase;

    try {
      profileClient = createServiceRoleClient();
    } catch (serviceRoleError) {
      console.warn(
        "Profile init falling back to user-scoped Supabase client:",
        serviceRoleError
      );
    }

    // Root `/?code=` landings call this via ProfileInitializer and never
    // hit /auth/callback. Refuse to mint a free profile for blocked OAuth.
    const oauthIdentities = user.identities ?? [];

    const localOAuthReject = shouldRejectMintedOAuthUser({
      provider: user.app_metadata?.provider,
      unlock: oauthUnlock,
      createdAt: user.created_at,
      hasNonOAuthIdentity: oauthIdentities.some(
        (identity) =>
          identity.provider === "email" || identity.provider === "phone"
      ),
      hasPaidAccess: false,
    });

    try {
      if (profileClient !== supabase) {
        const guard = await rejectMintedOAuthUser({
          user,
          unlock: oauthUnlock,
          admin: profileClient,
        });

        if (guard.blocked) {
          return NextResponse.json(
            {
              error: guard.error ?? OAUTH_SIGNUP_BLOCKED_MESSAGE,
              blocked: true,
            },
            { status: 403 }
          );
        }
      } else if (localOAuthReject.reject) {
        return NextResponse.json(
          {
            error: localOAuthReject.error ?? OAUTH_SIGNUP_BLOCKED_MESSAGE,
            blocked: true,
          },
          { status: 403 }
        );
      }
    } catch (guardError) {
      console.error("Profile init OAuth guard failed:", guardError);

      if (localOAuthReject.reject) {
        return NextResponse.json(
          {
            error: localOAuthReject.error ?? OAUTH_SIGNUP_BLOCKED_MESSAGE,
            blocked: true,
          },
          { status: 403 }
        );
      }
    }

    const profileEmail = email ?? user.email ?? null;

    const { data: existingProfile, error: lookupError } = await profileClient
      .from("profiles")
      .select("email, tier, subscription_status, demo_completed, utm_source")
      .eq("user_id", userId)
      .maybeSingle();

    if (lookupError) {
      return serverFailure("users/init-profile:", lookupError, "We could not set up your profile. Please try again.");
    }

    if (!existingProfile) {
      const now = new Date().toISOString();

      const { error: insertError } = await profileClient.from("profiles").insert({
        user_id: userId,
        email: profileEmail,
        tier: "free",
        subscription_status: "inactive",
        ...(signupUnlock === "demo"
          ? {
              demo_completed: true,
              demo_completed_at: now,
              utm_source: DEMO_SIGNUP_UTM_SOURCE,
              utm_medium: DEMO_SIGNUP_UTM_MEDIUM,
              utm_campaign: DEMO_SIGNUP_UTM_CAMPAIGN,
            }
          : {}),
        ...(signupUnlock === "migration"
          ? {
              utm_source: MIGRATION_SIGNUP_UTM_SOURCE,
              utm_medium: "email",
              utm_campaign: "account_transfer",
            }
          : {}),
      });

      if (insertError) {
        if (insertError.code === "23505") {
          try {
            await applySignupUnlockToProfile({
              profileClient,
              userId,
              email: profileEmail,
              signupUnlock,
            });
          } catch {
            // Profile exists; unlock stamp is best-effort.
          }

          return NextResponse.json({ success: true });
        }

        return serverFailure("users/init-profile:", insertError, "We could not set up your profile. Please try again.");
      }

      try {
        await applySignupUnlockToProfile({
          profileClient,
          userId,
          email: profileEmail,
          signupUnlock,
        });
      } catch (demoError) {
        console.warn("Profile init could not stamp signup unlock:", demoError);
      }

      return NextResponse.json({ success: true });
    }

    const updates: Record<string, unknown> = {};

    if (!existingProfile.email && profileEmail) {
      updates.email = profileEmail;
    }

    if (isMissingProfileValue(existingProfile.subscription_status)) {
      updates.subscription_status = "inactive";
    }

    if (
      isMissingProfileValue(existingProfile.tier) &&
      !hasActiveProfileStatus(existingProfile.subscription_status)
    ) {
      updates.tier = "free";
    }

    if (Object.keys(updates).length > 0) {
      const { error: upsertError } = await profileClient
        .from("profiles")
        .update(updates)
        .eq("user_id", userId);

      if (upsertError) {
        return serverFailure("users/init-profile:", upsertError, "We could not set up your profile. Please try again.");
      }
    }

    try {
      await applySignupUnlockToProfile({
        profileClient,
        userId,
        email: profileEmail,
        signupUnlock,
        alreadyDemoCompleted: Boolean(existingProfile.demo_completed),
        existingUtmSource:
          typeof existingProfile.utm_source === "string" &&
          existingProfile.utm_source.trim().length > 0
            ? existingProfile.utm_source
            : null,
      });
    } catch (demoError) {
      console.warn("Profile init could not stamp signup unlock:", demoError);
    }

    return NextResponse.json({ success: true });
  } catch (e) {
    return serverFailure("users/init-profile:", e, "We could not set up your profile. Please try again.");
  }
}
