import { NextRequest } from "next/server";
import { handleHubSpot } from "@/lib/hubspot/server";
export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
/** Canonical BE #802: PATCH /api/integrations/hubspot/settings `{ static_list_id }` stub. */
export function PATCH(request: NextRequest) {
  return handleHubSpot("settings", request);
}
