import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    // Backend removed: this endpoint previously proxied to a separate enrichment service.
    // Keep the route so the UI can fail gracefully.
    await request.json().catch(() => null);
    return NextResponse.json(
      {
        error:
          "Enrichment is not available (backend removed). Re-implement this using Supabase + a 3rd-party enrichment provider.",
      },
      { status: 501 }
    );
  } catch (error) {
    console.error("Enrichment endpoint error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
