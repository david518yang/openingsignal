import { NextRequest } from "next/server";
import { handleFreshsales } from "@/lib/crm/freshsales";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return handleFreshsales("disconnect", request);
}
