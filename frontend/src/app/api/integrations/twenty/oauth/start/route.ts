import { NextRequest } from "next/server";
import { handleTwenty } from "@/lib/crm/twenty";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return handleTwenty("oauth/start", request);
}
