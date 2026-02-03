import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

interface SurveyData {
  company_name?: string;
  industry?: string;
  lead_timing?: string[];
  target_types?: string[];
  weekly_lead_goal?: number;
  current_sourcing?: string[];
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabasePublishableKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabasePublishableKey) {
      return NextResponse.json(
        { error: "Supabase env not configured" },
        { status: 500 }
      );
    }

    // Verify caller identity using the provided JWT
    const supabaseAuth = createClient(supabaseUrl, supabasePublishableKey);
    const {
      data: { user },
      error: authError,
    } = await supabaseAuth.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body: SurveyData = await req.json();

    // Validate required fields
    if (!body.company_name || !body.industry) {
      return NextResponse.json(
        { error: "company_name and industry are required" },
        { status: 400 }
      );
    }

    const secretKey =
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SERVICE_KEY;

    if (!secretKey) {
      return NextResponse.json(
        {
          error:
            "Server is not configured for profile writes. Set SUPABASE_SECRET_KEY in your environment.",
        },
        { status: 500 }
      );
    }

    // Use secret key for writes to bypass RLS
    const supabaseAdmin = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Prepare update data
    const updateData: Record<string, unknown> = {
      user_id: user.id,
      company_name: body.company_name,
      industry: body.industry,
    };

    // Add optional array fields if provided
    if (body.lead_timing && Array.isArray(body.lead_timing)) {
      updateData.lead_timing = body.lead_timing;
    }

    if (body.target_types && Array.isArray(body.target_types)) {
      updateData.target_types = body.target_types;
    }

    if (body.current_sourcing && Array.isArray(body.current_sourcing)) {
      updateData.current_sourcing = body.current_sourcing;
    }

    // Add optional numeric field
    if (typeof body.weekly_lead_goal === "number" && body.weekly_lead_goal > 0) {
      updateData.weekly_lead_goal = body.weekly_lead_goal;
    }

    // Preserve email if exists
    if (user.email) {
      updateData.email = user.email;
    }

    const { data, error: upsertError } = await supabaseAdmin
      .from("profiles")
      .upsert(updateData, { onConflict: "user_id" })
      .select("user_id, company_name, industry, lead_timing, target_types, weekly_lead_goal, current_sourcing")
      .single();

    if (upsertError) {
      return NextResponse.json({ error: upsertError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, profile: data });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
