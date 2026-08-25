import { NextRequest, NextResponse } from "next/server";
import {
  createServerClient,
  createServiceRoleClient,
} from "@/lib/supabase-server";
import { applyDemoCompletedToProfile } from "@/lib/checkout-eligibility-server";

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

    const profileEmail = email ?? user.email ?? null;
    const { data: existingProfile, error: lookupError } = await profileClient
      .from("profiles")
      .select("email, tier, subscription_status")
      .eq("user_id", userId)
      .maybeSingle();

    if (lookupError) {
      return NextResponse.json({ error: lookupError.message }, { status: 500 });
    }

    if (!existingProfile) {
      const { error: insertError } = await profileClient.from("profiles").insert({
        user_id: userId,
        email: profileEmail,
        tier: "free",
        subscription_status: "inactive",
      });

      if (insertError) {
        if (insertError.code === "23505") {
          try {
            await applyDemoCompletedToProfile({
              serviceClient: profileClient,
              userId,
              email: profileEmail,
            });
          } catch {
            // Profile exists; demo stamp is best-effort.
          }
          return NextResponse.json({ success: true });
        }

        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }

      try {
        await applyDemoCompletedToProfile({
          serviceClient: profileClient,
          userId,
          email: profileEmail,
        });
      } catch (demoError) {
        console.warn("Profile init could not stamp demo_completed:", demoError);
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
        return NextResponse.json({ error: upsertError.message }, { status: 500 });
      }
    }

    try {
      await applyDemoCompletedToProfile({
        serviceClient: profileClient,
        userId,
        email: profileEmail,
      });
    } catch (demoError) {
      console.warn("Profile init could not stamp demo_completed:", demoError);
    }

    return NextResponse.json({ success: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
