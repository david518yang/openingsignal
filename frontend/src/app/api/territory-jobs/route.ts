import { NextRequest, NextResponse } from "next/server";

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
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to list jobs" },
      { status: 500 }
    );
  }
}
