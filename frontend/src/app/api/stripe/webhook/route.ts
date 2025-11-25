import { NextRequest, NextResponse } from "next/server";

// This webhook is handled by the backend API
// Frontend just provides a passthrough in case needed
// Backend handles: /api/webhooks/stripe

export async function POST(req: NextRequest) {
  // This endpoint is deprecated - use backend webhook instead
  // Kept for backward compatibility
  return NextResponse.json(
    { message: "Webhooks handled by backend API" },
    { status: 200 }
  );
}
