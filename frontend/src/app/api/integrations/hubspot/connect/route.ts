import { NextRequest } from "next/server";
import { handleHubSpot } from "@/lib/hubspot/server";
export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
export function GET(request: NextRequest) {
  return handleHubSpot("connect", request);
}
export function POST(request: NextRequest) {
  return handleHubSpot("connect", request);
}
