import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/ca-sos
 *
 * Proxy endpoint for CA Secretary of State business entity search
 * This endpoint calls the backend's CA SOS search API and returns
 * entity information including people found in business records.
 *
 * Request body:
 * {
 *   business_name: string  // Name of the business entity to search
 * }
 *
 * Response:
 * {
 *   success: boolean;
 *   entity: { ... };           // CA SOS entity details
 *   filing_agent: { ... };     // Filing agent information
 *   people: Array<{            // People extracted from documents
 *     name: string;
 *     role: string;
 *     confidence: "High" | "Medium" | "Low";
 *     source_document: string;
 *   }>;
 *   error?: string;
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { business_name } = body;

    if (!business_name || typeof business_name !== 'string') {
      return NextResponse.json(
        { error: 'business_name is required and must be a string' },
        { status: 400 }
      );
    }

    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

    // Call the backend CA SOS endpoint
    const response = await fetch(`${backendUrl}/api/ca-sos/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ business_name }),
    });

    const data = await response.json();

    return NextResponse.json(data);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    return NextResponse.json(
      {
        error: 'Failed to search CA SOS database',
        details: errorMessage,
      },
      { status: 500 }
    );
  }
}
