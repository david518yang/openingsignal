import { NextRequest, NextResponse } from 'next/server';
import { territoryJobsAPI } from '@/lib/api/territory-jobs';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { zip_codes, filters } = body;

    // Validate input
    if (!zip_codes || !Array.isArray(zip_codes) || zip_codes.length === 0) {
      return NextResponse.json(
        { error: 'zip_codes is required and must be a non-empty array' },
        { status: 400 }
      );
    }

    // Create job
    const job = await territoryJobsAPI.createJob({ zip_codes, filters });

    return NextResponse.json(job);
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
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    const jobs = await territoryJobsAPI.listJobs(limit, offset);

    return NextResponse.json(jobs);
  } catch (error) {
    console.error('Error listing territory jobs:', error);
    return NextResponse.json(
      { error: 'Failed to list jobs' },
      { status: 500 }
    );
  }
}
