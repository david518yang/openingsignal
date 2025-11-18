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

    console.log('🔍 CA SOS Search Request:', {
      business_name,
      backend_url: backendUrl,
      timestamp: new Date().toISOString(),
    });

    // Call the backend CA SOS endpoint
    const response = await fetch(`${backendUrl}/api/ca-sos/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ business_name }),
      // Disable SSL verification for self-signed certificates in development
      // This is only safe because we trust the backend server
      ...(process.env.NODE_ENV === 'development' && {
        // @ts-ignore - Node.js fetch supports this in Node 18+
        reject_unauthorized: false,
      }),
    });

    const data = await response.json();

    console.log('✅ CA SOS Search Success:', {
      business_name,
      success: data.success,
      entity_found: !!data.entity?.title,
      people_count: data.people?.length || 0,
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json(data);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    console.error('❌ CA SOS Search Error:', {
      error: errorMessage,
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        error: 'Failed to search CA SOS database',
        details: errorMessage,
      },
      { status: 500 }
    );
  }
}
