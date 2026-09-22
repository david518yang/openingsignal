import { NextRequest } from "next/server";
import { postEnrichment } from "./handler";

export async function POST(request: NextRequest) {
  return postEnrichment(request);
}
