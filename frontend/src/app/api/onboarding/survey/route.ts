import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";

interface SurveyData {
  company_name?: string;
  industry?: string | string[];
  lead_timing?: string[];
  target_types?: string[];
  current_sourcing?: string[];
  lead_priorities?: string[];
}

function normalizeStringArray(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean);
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
    const companyName = String(body.company_name ?? "").trim();
    const industries = Array.isArray(body.industry)
      ? normalizeStringArray(body.industry)
      : typeof body.industry === "string" && body.industry.trim()
        ? [body.industry.trim()]
        : [];

    // Validate required fields
    if (!companyName || industries.length === 0) {
      return NextResponse.json(
        { error: "company_name and industry are required" },
        { status: 400 }
      );
    }

    // Prepare update data
    const updateData: Record<string, unknown> = {
      user_id: user.id,
      company_name: companyName,
      industry: industries,
    };

    // Add optional array fields if provided
    const leadTiming = normalizeStringArray(body.lead_timing);
    if (leadTiming.length > 0) {
      updateData.lead_timing = leadTiming;
    }

    const targetTypes = normalizeStringArray(body.target_types);
    if (targetTypes.length > 0) {
      updateData.target_types = targetTypes;
    }

    const currentSourcing = normalizeStringArray(body.current_sourcing);
    if (currentSourcing.length > 0) {
      updateData.current_sourcing = currentSourcing;
    }

    const leadPriorities = normalizeStringArray(body.lead_priorities);
    if (leadPriorities.length > 0) {
      updateData.lead_priorities = leadPriorities;
    }

    // Preserve email if exists
    if (user.email) {
      updateData.email = user.email;
    }

    const { data, error: upsertError } = await supabase
      .from("profiles")
      .upsert(updateData, { onConflict: "user_id" })
      .select(
        "user_id, company_name, industry, lead_timing, target_types, current_sourcing, lead_priorities"
      )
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
