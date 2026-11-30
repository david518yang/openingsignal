import { NextRequest } from "next/server";
import { handleCrm } from "@/lib/crm/server";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Non-canonical alias. FE and BE #802 use GET /api/integrations/crm. */
export function GET(request: NextRequest) {
  return handleCrm("status", request);
}
