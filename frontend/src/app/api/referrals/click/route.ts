import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { isReferralToken } from "@/lib/referrals";
import { markReferralOpened } from "@/lib/referral-server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("t") || req.nextUrl.searchParams.get("token");
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    req.headers.get("origin") ||
    req.nextUrl.origin;

  const fallbackUrl = `${origin}/sign-up`;

  if (!token || !isReferralToken(token)) {
    return NextResponse.redirect(fallbackUrl);
  }

  try {
    const supabase = createServiceRoleClient();
    await markReferralOpened(supabase, token);
  } catch (error) {
    console.error("Referral click tracking error:", error);
  }

  const signupUrl = `${origin}/sign-up?ref=${token}`;
  return NextResponse.redirect(signupUrl);
}
