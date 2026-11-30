import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { resolveCheckoutEligibility } from "@/lib/checkout-eligibility-server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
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

  const ref = req.nextUrl.searchParams.get("ref");
  const team = req.nextUrl.searchParams.get("team");

  const decision = await resolveCheckoutEligibility({
    userId: user.id,
    userEmail: user.email,
    referralToken: ref,
    teamId: team,
  });

  return NextResponse.json(decision);
}
