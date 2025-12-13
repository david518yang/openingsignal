import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    // Backend removed: this endpoint previously created a long-running batch job.
    // Placeholder until Modal container-based job runner is deployed.
    await request.json().catch(() => null);
    return NextResponse.json(
      {
        error:
          "Territory job creation is temporarily disabled. Placeholder until Modal container runner is deployed.",
      },
      { status: 501 }
    );
  } catch (error) {
    console.error('Error creating territory job:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create job' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    // Backend removed: no job storage/listing yet.
    void request;
    return NextResponse.json(
      {
        error:
          "Territory job listing is not available. Placeholder until Modal runner + storage is implemented.",
      },
      { status: 501 }
    );
  } catch (error) {
    console.error('Error listing territory jobs:', error);
    return NextResponse.json(
      { error: 'Failed to list jobs' },
      { status: 500 }
    );
  }
}
