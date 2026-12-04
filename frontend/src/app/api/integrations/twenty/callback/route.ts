import { NextRequest } from "next/server";
import { handleTwentyCallback } from "@/lib/crm/twenty";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  return handleTwentyCallback(request);
}
