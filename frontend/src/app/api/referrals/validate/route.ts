import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { isClaimableReferralStatus, isReferralToken } from "@/lib/referrals";
import { getReferralByToken, markReferralOpened } from "@/lib/referral-server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");

  if (!token || !isReferralToken(token)) {
    return NextResponse.json({ valid: false, reason: "Missing token" });
  }

  try {
    const supabase = createServiceRoleClient();
    const referral = await getReferralByToken(supabase, token);

    if (!referral) {
      return NextResponse.json({ valid: false, reason: "Token not found" });
    }

    if (!isClaimableReferralStatus(referral.status)) {
      return NextResponse.json({ valid: false, reason: "Token already used" });
    }

    // Visiting the signup link counts as an open; overlap with referrer lookup
    // and reuse the already-fetched referral row instead of reading it twice.
    const [, { data: referrerProfile }] = await Promise.all([
      markReferralOpened(supabase, token, referral),
      supabase
        .from("profiles")
        .select("email")
        .eq("user_id", referral.referrer_user_id)
        .maybeSingle(),
    ]);

    return NextResponse.json({
      valid: true,
      referrer_email: referrerProfile?.email ?? null,
    });
  } catch (error) {
    console.error("Referral validate error:", error);

    return NextResponse.json({ valid: false, reason: "Server error" });
  }
}
