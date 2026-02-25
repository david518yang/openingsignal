import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");

  if (!token || typeof token !== "string") {
    return NextResponse.json({ valid: false, reason: "Missing token" });
  }

  try {
    const supabase = createServiceRoleClient();

    const { data: referral } = await supabase
      .from("referrals")
      .select("id, status")
      .eq("referral_token", token)
      .maybeSingle();

    if (!referral) {
      return NextResponse.json({ valid: false, reason: "Token not found" });
    }

    if (referral.status !== "pending") {
      return NextResponse.json({ valid: false, reason: "Token already used" });
    }

    return NextResponse.json({ valid: true });
  } catch (error) {
    console.error("Referral validate error:", error);
    return NextResponse.json({ valid: false, reason: "Server error" });
  }
}
