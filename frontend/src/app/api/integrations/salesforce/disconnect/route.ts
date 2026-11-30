import { NextRequest } from "next/server";
import { handleSalesforce } from "@/lib/salesforce/server";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export function POST(request: NextRequest) {
  return handleSalesforce("disconnect", request);
}
