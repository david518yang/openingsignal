import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseServer } from '@/lib/supabase-server';

export async function POST(request: NextRequest) {
  console.log('=== Territory Jobs API ===');
  console.log('Method:', request.method);
  console.log('URL:', request.url);
  
  try {
    // 1. Validate authorization header
    const authHeader = request.headers.get('authorization');
    console.log('Auth header:', authHeader ? '✓ Present' : '✗ Missing');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.error('Auth validation failed');
      return NextResponse.json(
        { error: 'Unauthorized - missing or invalid authorization header' },
        { status: 401 }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    console.log('Token extracted:', token.substring(0, 20) + '...');

    // 2. Verify user with Supabase
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    console.log('Supabase URL:', supabaseUrl ? '✓ Set' : '✗ Missing');
    console.log('Supabase Key:', supabaseAnonKey ? '✓ Set' : '✗ Missing');

    if (!supabaseUrl || !supabaseAnonKey) {
      console.error('Supabase config missing');
      return NextResponse.json(
        { error: 'Server configuration error - missing Supabase credentials' },
        { status: 500 }
      );
    }

    // Create client with user's token for RLS to work
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized - invalid token' },
        { status: 401 }
      );
    }

    // 3. Check user has pro tier (use server client to bypass RLS)
    const supabaseServer = getSupabaseServer();
    const { data: profile, error: profileError } = await supabaseServer
      .from('profiles')
      .select('tier')
      .eq('user_id', user.id)
      .maybeSingle();

    if (profileError) {
      console.error('Error fetching profile:', profileError);
      return NextResponse.json(
        { error: 'Failed to fetch user profile' },
        { status: 500 }
      );
    }

    if (!profile) {
      return NextResponse.json(
        { error: 'User profile not found. Please sign out and sign in again to create your profile.' },
        { status: 403 }
      );
    }

    if (profile.tier !== 'pro') {
      return NextResponse.json(
        { error: 'Pro tier required to create territory jobs. Please upgrade your plan.' },
        { status: 403 }
      );
    }

    // 4. Parse and validate request payload (ONLY ONCE)
    console.log('Parsing request body...');
    const payload = await request.json().catch((e) => {
      console.error('JSON parse error:', e);
      return null;
    });

    console.log('Request body:', payload);

    if (!payload || typeof payload !== 'object') {
      console.error('Invalid payload:', payload);
      return NextResponse.json(
        { error: 'Invalid request payload' },
        { status: 400 }
      );
    }

    const zipcodes = payload.zipcodes || payload.zip_codes || payload.zipCodes || [];
    const userId = payload.user_id || payload.userId;

    if (!Array.isArray(zipcodes) || zipcodes.length === 0) {
      return NextResponse.json(
        { error: 'zipcodes is required' },
        { status: 400 }
      );
    }

    // Ensure the user_id matches the authenticated user
    if (userId !== user.id) {
      return NextResponse.json(
        { error: 'user_id does not match authenticated user' },
        { status: 403 }
      );
    }

    // 5. Call Modal endpoint
    const modalEndpoint =
      process.env.MODAL_API_ENDPOINT ||
      process.env.NEXT_PUBLIC_MODAL_ENDPOINT;

    console.log('Modal Endpoint:', modalEndpoint ? '✓ Set' : '✗ Missing');
    console.log('Modal URL:', modalEndpoint);

    if (!modalEndpoint) {
      console.error('Modal endpoint not configured');
      return NextResponse.json(
        { error: 'Modal endpoint not configured' },
        { status: 500 }
      );
    }

    console.log('Calling Modal with:', { zipcodes, userId });
    const response = await fetch(modalEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        zipcodes,
        user_id: userId,
      }),
    });

    const responseText = await response.text();
    console.log('Modal Response Status:', response.status);
    console.log('Modal Response Text:', responseText.substring(0, 200));

    if (!response.ok) {
      console.error('Modal request failed:', response.status, responseText);
      return NextResponse.json(
        {
          error: 'Failed to create territory job',
          details: responseText || response.statusText,
        },
        { status: response.status }
      );
    }

    try {
      const data = responseText ? JSON.parse(responseText) : {};
      console.log('Modal Success - Job ID:', data.job_id);
      return NextResponse.json(data);
    } catch (parseError) {
      console.error('Modal response parse error:', parseError);
      return NextResponse.json(
        { error: 'Invalid response from Modal backend' },
        { status: 502 }
      );
    }
  } catch (error) {
    console.error('=== TERRITORY JOB API ERROR ===');
    console.error('Error:', error);
    console.error('Stack:', error instanceof Error ? error.stack : 'N/A');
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
