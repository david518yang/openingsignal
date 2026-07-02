import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { recordMarketingLeadEvent } from "@/lib/marketing-events";
import { resolveZipLimit } from "@/lib/zip-limits";

interface SurveyData {
  company_name?: string;
  industry?: string | string[];
  lead_timing?: string[];
  target_types?: string[];
  current_sourcing?: string[];
  lead_priorities?: string[];
  zipcodes?: string[] | string;
  intent?: string;
  plan?: string;
  source?: string;
}

function normalizeStringArray(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean);
}

function normalizeZipcodes(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input.map((entry) => String(entry ?? ""))
    : typeof input === "string"
      ? input.match(/(?<!\d)\d{5}(?!\d)/g) ?? []
      : [];

  const seen = new Set<string>();
  const zips: string[] = [];

  for (const entry of raw) {
    const zip = entry.trim();
    if (!/^\d{5}$/.test(zip) || seen.has(zip)) continue;
    seen.add(zip);
    zips.push(zip);
  }

  return zips;
}

function cleanString(input: unknown) {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed : null;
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

    const zipcodes = normalizeZipcodes(body.zipcodes);

    // Validate required fields
    if (!companyName || industries.length === 0 || zipcodes.length === 0) {
      return NextResponse.json(
        { error: "company_name, industry, and at least one ZIP code are required" },
        { status: 400 }
      );
    }

    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("email, tier, team_id, subscription_status, unlimited_zipcodes")
      .eq("user_id", user.id)
      .maybeSingle();

    const zipLimit = resolveZipLimit({
      tier: existingProfile?.tier,
      hasTeam: Boolean(existingProfile?.team_id),
      subscriptionStatus: existingProfile?.subscription_status,
      email: user.email || existingProfile?.email,
      unlimitedZipcodes: existingProfile?.unlimited_zipcodes,
    });

    if (Number.isFinite(zipLimit) && zipcodes.length > zipLimit) {
      return NextResponse.json(
        { error: `Your account can save up to ${zipLimit} ZIP codes.` },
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

    updateData.zipcodes = zipcodes;

    if (existingProfile?.unlimited_zipcodes === true) {
      updateData.map_access_granted_at = new Date().toISOString();
    }

    // Preserve email if exists
    if (user.email) {
      updateData.email = user.email;
    }

    const { data, error: upsertError } = await supabase
      .from("profiles")
      .upsert(updateData, { onConflict: "user_id" })
      .select(
        "user_id, company_name, industry, lead_timing, target_types, current_sourcing, lead_priorities, zipcodes, map_access_granted_at"
      )
      .single();

    if (upsertError) {
      return NextResponse.json({ error: upsertError.message }, { status: 500 });
    }

    try {
      await recordMarketingLeadEvent({
        eventType: "trial.survey_completed",
        source: cleanString(body.source) ?? "onboarding_survey",
        email: user.email ?? null,
        companyName,
        pagePath: "/onboarding/survey",
        userId: user.id,
        plan: cleanString(body.plan) ?? "pro",
        intent: cleanString(body.intent) ?? "trial",
        metadata: {
          industry: industries,
          lead_timing: leadTiming,
          target_types: targetTypes,
          current_sourcing: currentSourcing,
          lead_priorities: leadPriorities,
          zipcodes,
        },
      });
    } catch (notificationError) {
      console.warn("Failed to record onboarding survey marketing event:", notificationError);
    }

    return NextResponse.json({ success: true, profile: data });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
