import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { isReferralToken } from "@/lib/referrals";
import { markReferralOpened } from "@/lib/referral-server";

export const runtime = "nodejs";

// 1x1 transparent GIF
const PIXEL = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

function pixelResponse() {
  return new NextResponse(PIXEL, {
    status: 200,
    headers: {
      "Content-Type": "image/gif",
      "Content-Length": String(PIXEL.length),
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  });
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("t") || req.nextUrl.searchParams.get("token");

  if (!token || !isReferralToken(token)) {
    return pixelResponse();
  }

  try {
    const supabase = createServiceRoleClient();
    await markReferralOpened(supabase, token);
  } catch (error) {
    console.error("Referral open tracking error:", error);
  }

  return pixelResponse();
}
