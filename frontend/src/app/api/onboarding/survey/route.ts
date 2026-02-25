import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";

interface SurveyData {
  company_name?: string;
  industry?: string;
  lead_timing?: string[];
  target_types?: string[];
  current_sourcing?: string[];
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const supabase = createServerClient(token);

    // Verify caller identity using the provided JWT
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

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

    // Preserve email if exists
    if (user.email) {
      updateData.email = user.email;
    }

    const { data, error: upsertError } = await supabase
      .from("profiles")
      .upsert(updateData, { onConflict: "user_id" })
      .select("user_id, company_name, industry, lead_timing, target_types, current_sourcing")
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
