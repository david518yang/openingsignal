import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { isReferralToken } from "@/lib/referrals";
import { markReferralOpened } from "@/lib/referral-server";
import { CALENDLY_DEMO_URL, buildReferralDemoUrl } from "@/lib/demo-links";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("t") || req.nextUrl.searchParams.get("token");

  if (!token || !isReferralToken(token)) {
    return NextResponse.redirect(CALENDLY_DEMO_URL);
  }

  try {
    const supabase = createServiceRoleClient();
    await markReferralOpened(supabase, token);
  } catch (error) {
    console.error("Referral click tracking error:", error);
  }

  return NextResponse.redirect(buildReferralDemoUrl(token));
}
