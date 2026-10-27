import { NextRequest } from "next/server";
import { getStoredEnrichments } from "./handler";

export async function GET(request: NextRequest) {
  return getStoredEnrichments(request);
}
