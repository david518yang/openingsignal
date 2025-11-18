import { NextRequest, NextResponse } from "next/server";

const BACKEND_API_BASE =
  process.env.TERRITORY_BACKEND_URL || "https://api.openingsignal.com";

export async function GET(
  request: NextRequest,
  { params }: { params: { jobId: string } }
) {
  const { jobId } = params;

  console.log(`[Stream] Proxying SSE request for job: ${jobId}`);

  try {
    // Fetch the stream from the backend
    const backendStreamUrl = `${BACKEND_API_BASE}/api/territory-jobs/${jobId}/stream`;
    console.log(`[Stream] Connecting to backend: ${backendStreamUrl}`);

    const response = await fetch(backendStreamUrl);

    if (!response.ok) {
      console.error(
        `[Stream] Backend returned ${response.status}: ${response.statusText}`
      );
      return NextResponse.json(
        { error: `Backend error: ${response.statusText}` },
        { status: response.status }
      );
    }

    // Check if response body is readable
    if (!response.body) {
      console.error("[Stream] Backend response has no body");
      return NextResponse.json(
        { error: "No stream data from backend" },
        { status: 500 }
      );
    }

    console.log(`[Stream] Successfully connected to backend stream`);

    // Create a new response with SSE headers
    const sseResponse = new Response(response.body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });

    return sseResponse;
  } catch (error) {
    console.error("[Stream] Error:", error);
    const errorMsg = error instanceof Error ? error.message : "Unknown error";

    // Try to return proper SSE error format
    return new Response(`data: ${JSON.stringify({ error: errorMsg })}\n\n`, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
      status: 500,
    });
  }
}

export async function OPTIONS(request: NextRequest) {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
