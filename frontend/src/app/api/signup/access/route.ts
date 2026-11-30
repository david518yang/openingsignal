import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { isClaimableReferralStatus, isReferralToken } from "@/lib/referrals";
import { getReferralByToken } from "@/lib/referral-server";
import { isDemoAccessToken } from "@/lib/checkout-eligibility";
import {
  demoTokenExists,
  teamInviteExists,
} from "@/lib/checkout-eligibility-server";
import {
  isDemoSignupUtm,
  isMigrationSignupParam,
  isMigrationSignupUtm,
} from "@/lib/signup-access";

export const runtime = "nodejs";

/**
 * Server-verify signup unlock. Team IDs and referral tokens must exist in
 * the database. Matt's reusable demo UTM and the account-migration link are
 * shareable unlocks and do not require a demo_completions row.
 */
export async function GET(req: NextRequest) {
  const team = req.nextUrl.searchParams.get("team");
  const ref = req.nextUrl.searchParams.get("ref");
  const demo = req.nextUrl.searchParams.get("demo");
  const utmSource = req.nextUrl.searchParams.get("utm_source");
  const migrate = req.nextUrl.searchParams.get("migrate");

  try {
    if (isMigrationSignupUtm(utmSource) || isMigrationSignupParam(migrate)) {
      return NextResponse.json({ allowed: true, reason: "migration" });
    }

    if (isDemoSignupUtm(utmSource)) {
      return NextResponse.json({ allowed: true, reason: "demo" });
    }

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
