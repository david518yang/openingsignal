import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { jobId: string } }
) {
  const { jobId } = params;

  try {
    // Backend removed: this route previously proxied SSE from an external worker.
    // Keep SSE shape so EventSource clients can fail gracefully.
    const payload = {
      error:
        "Territory job streaming is not available (backend removed). Replace with Modal container streaming endpoint.",
      jobId,
    };

    return new Response(`data: ${JSON.stringify(payload)}\n\n`, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
      status: 501,
    });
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
