import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { isClaimableReferralStatus, isReferralToken } from "@/lib/referrals";
import { getReferralByToken } from "@/lib/referral-server";
import { isDemoAccessToken } from "@/lib/checkout-eligibility";
import {
  demoTokenExists,
  teamInviteExists,
} from "@/lib/checkout-eligibility-server";

export const runtime = "nodejs";

/**
 * Server-verify signup unlock tokens. Query strings and sessionStorage are
 * not enough — team IDs and referral/demo tokens must exist in the database.
 * utm_source=demo is intentionally ignored.
 */
export async function GET(req: NextRequest) {
  const team = req.nextUrl.searchParams.get("team");
  const ref = req.nextUrl.searchParams.get("ref");
  const demo = req.nextUrl.searchParams.get("demo");

  try {
    const serviceClient = createServiceRoleClient();

    if (team && (await teamInviteExists(serviceClient, team))) {
      return NextResponse.json({ allowed: true, reason: "team" });
    }

    if (isReferralToken(ref)) {
      const referral = await getReferralByToken(serviceClient, ref);
      if (referral && isClaimableReferralStatus(referral.status)) {
        return NextResponse.json({ allowed: true, reason: "referral" });
      }
    }

    if (isDemoAccessToken(demo) && (await demoTokenExists(serviceClient, demo))) {
      return NextResponse.json({ allowed: true, reason: "demo" });
    }

    return NextResponse.json({ allowed: false, reason: null });
  } catch (error) {
    console.error("Signup access lookup failed:", error);
    return NextResponse.json({ allowed: false, reason: null }, { status: 500 });
  }
}
