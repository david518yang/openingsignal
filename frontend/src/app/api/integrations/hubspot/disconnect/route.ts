import { NextRequest } from "next/server";
import { handleHubSpot } from "@/lib/hubspot/server";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return handleHubSpot("disconnect", request);
}
