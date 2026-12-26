import { NextRequest, NextResponse } from "next/server";
import { serverFailure } from "@/lib/server-failure";

export { POST } from "./start/route";

export async function GET(request: NextRequest) {
  try {
    void request;

    return NextResponse.json(
      {
        error:
          "Territory job listing is not available. Placeholder until Modal runner + storage is implemented.",
      },
      { status: 501 }
    );
  } catch (error) {
    return serverFailure("territory-jobs:", error, "We could not load the jobs. Please try again.");
  }
}
