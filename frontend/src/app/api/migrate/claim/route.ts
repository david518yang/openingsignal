import { NextRequest, NextResponse } from "next/server";
import {
  createServerClient,
  createServiceRoleClient,
} from "@/lib/supabase-server";
import {
  buildToastTransferProfileUpdates,
  escapeIlikeExact,
  matchToastTransferEmail,
  MIGRATE_CLAIM_NOT_FOUND,
  pickToastTransferSourceProfile,
  toastTransferGrantsPaidAccess,
  type ToastTransferSourceProfile,
} from "@/lib/migrate-toast-transfer";

export const runtime = "nodejs";

const SOURCE_PROFILE_SELECT = [
  "user_id",
  "email",
  "tier",
  "subscription_status",
  "stripe_customer_id",
  "stripe_subscription_id",
  "subscription_cancel_at",
  "billing_cycle",
  "zipcodes",
  "unlimited_zipcodes",
].join(", ");

function notFound() {
  return NextResponse.json({ error: MIGRATE_CLAIM_NOT_FOUND }, { status: 404 });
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

    const body = await req.json().catch(() => ({}));
    const matchedEmail = matchToastTransferEmail(
      body && typeof body === "object"
        ? (body as { email?: unknown }).email
        : null
    );

    if (!matchedEmail) {
      return notFound();
    }

    const serviceClient = createServiceRoleClient();
    const { data: rows, error: lookupError } = await serviceClient
      .from("profiles")
      .select(SOURCE_PROFILE_SELECT)
      .ilike("email", escapeIlikeExact(matchedEmail));

    if (lookupError) {
      console.error("Migrate claim profile lookup failed:", lookupError);
      return notFound();
    }

    const source = pickToastTransferSourceProfile(
      (rows as ToastTransferSourceProfile[] | null) ?? [],
      user.id
    );

    if (!source) {
      return notFound();
    }

    const updates = buildToastTransferProfileUpdates(
      source,
      new Date().toISOString()
    );

    if (!toastTransferGrantsPaidAccess(updates)) {
      return notFound();
    }

    const { data: updated, error: updateError } = await serviceClient
      .from("profiles")
      .update(updates)
      .eq("user_id", user.id)
      .select("user_id")
      .maybeSingle();

    if (updateError || !updated?.user_id) {
      console.error("Migrate claim profile copy failed:", updateError);
      return notFound();
    }

    if (source.user_id !== user.id) {
      const { error: releaseError } = await serviceClient
        .from("profiles")
        .update({
          stripe_customer_id: null,
          stripe_subscription_id: null,
        })
        .eq("user_id", source.user_id);

      if (releaseError) {
        console.warn(
          "Migrate claim copied access but could not detach Stripe ids from the old profile:",
          releaseError
        );
      }
    }

    return NextResponse.json({
      success: true,
      redirect: "/restaurantmap",
    });
  } catch (error) {
    console.error("Migrate claim failed:", error);
    return NextResponse.json({ error: MIGRATE_CLAIM_NOT_FOUND }, { status: 500 });
  }
}
