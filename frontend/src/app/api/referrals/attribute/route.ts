import { NextRequest, NextResponse } from "next/server";
import Mixpanel from "mixpanel";
import { trackServerEvent } from "@/lib/mixpanel-server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { isReferralToken } from "@/lib/referrals";
import { attributeReferralToUser } from "@/lib/referral-server";

export const runtime = "nodejs";

const mixpanelServerToken =
  process.env.MIXPANEL_TOKEN || process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;

const mixpanelServer = mixpanelServerToken
  ? Mixpanel.init(mixpanelServerToken)
  : null;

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

    const referralToken =
      typeof body.referral_token === "string" ? body.referral_token.trim() : "";

    if (!isReferralToken(referralToken)) {
      return NextResponse.json({ error: "Invalid referral token" }, { status: 400 });
    }

    const serviceClient = createServiceRoleClient();

    const { referral, error, newlyClaimed } = await attributeReferralToUser(
      serviceClient,
      referralToken,
      user.id
    );

    if (error || !referral) {
      return NextResponse.json(
        { success: false, error: error || "Unable to attribute referral" },
        { status: error === "Token not found" ? 404 : 409 }
      );
    }

    // The profile hook re-posts the stored token on every load; count the claim once.
    if (mixpanelServer && newlyClaimed) {
      await trackServerEvent(mixpanelServer, "Referral Account Created", {
        distinct_id: user.id,
        referral_token: referralToken,
        referrer_user_id: referral.referrer_user_id,
      });
    }

    return NextResponse.json({
      success: true,
      referral: {
        id: referral.id,
        status: referral.status,
        referral_token: referral.referral_token,
      },
    });
  } catch (error) {
    console.error("Referral attribute error:", error);

    return NextResponse.json({ error: "Failed to attribute referral" }, { status: 500 });
  }
}
