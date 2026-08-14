import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { resolveZipLimit } from "@/lib/zip-limits";

interface ExistingProfileRow {
  email: string | null;
  tier: string | null;
  team_id: string | null;
  subscription_status: string | null;
  unlimited_zipcodes: boolean | null;
  total_zips: string[] | null;
}

interface ProfileUpsertRow {
  user_id: string;
  zipcodes: string[];
  total_zips?: string[];
  email?: string;
}

function isMissingColumnError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = String((error as { code?: unknown }).code || "");
  const message = String((error as { message?: unknown }).message || "");
  return (
    code === "42703" ||
    code === "PGRST204" ||
    (message.includes("column") && message.includes("does not exist")) ||
    (message.includes("Could not find") && message.includes("column"))
  );
}

function normalizeZipcodes(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input.map((v) => String(v ?? ""))
    : typeof input === "string"
      ? (input.match(/(?<!\d)\d{5}(?!\d)/g) ?? [])
      : [];

  const seen = new Set<string>();
  const zips: string[] = [];

  for (const v of raw) {
    const s = String(v ?? "").trim();
    if (!s) continue;
    if (!/^\d{5}$/.test(s)) continue;
    if (seen.has(s)) continue;
    seen.add(s);
    zips.push(s);
  }

  return zips;
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const supabase = createServerClient(token);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const zipcodes = normalizeZipcodes(body?.zipcodes);

    if (zipcodes.length === 0) {
      return NextResponse.json(
        { error: "zipcodes must include at least one ZIP code" },
        { status: 400 }
      );
    }

    // Fetch existing profile to preserve email and enforce the account's ZIP cap.
    let { data: existingProfile, error: fetchError } = await supabase
      .from("profiles")
      .select(
        "email, tier, team_id, subscription_status, unlimited_zipcodes, total_zips"
      )
      .eq("user_id", user.id)
      .maybeSingle();

    // Deploy-order safety: if the total_zips migration hasn't run yet, fall
    // back to the legacy shape instead of failing every save.
    let totalZipsColumnExists = true;
    if (fetchError && isMissingColumnError(fetchError)) {
      totalZipsColumnExists = false;
      const fallback = await supabase
        .from("profiles")
        .select("email, tier, team_id, subscription_status, unlimited_zipcodes")
        .eq("user_id", user.id)
        .maybeSingle();
      existingProfile = fallback.data as typeof existingProfile;
      fetchError = fallback.error;
    }

    if (fetchError && fetchError.code !== "PGRST116") {
      // PGRST116 = row not found, which is fine
      return NextResponse.json(
        { error: `Failed to fetch existing profile: ${fetchError.message}` },
        { status: 500 }
      );
    }

    // Use existing email or auth user email, but don't set null
    const existing = existingProfile as ExistingProfileRow | null;
    const email = user.email || existing?.email || null;
    const zipLimit = resolveZipLimit({
      tier: existing?.tier,
      hasTeam: Boolean(existing?.team_id),
      subscriptionStatus: existing?.subscription_status,
      email,
      unlimitedZipcodes: existing?.unlimited_zipcodes,
    });

    // Lifetime unique ZIP tracking: every unique ZIP the user has ever added
    // counts toward the tier limit. Editing/removing the active list is free —
    // only NEW unique ZIPs grow the lifetime set.
    const priorTotalZips = normalizeZipcodes(existing?.total_zips);
    const totalZipsSet = new Set(priorTotalZips);
    for (const zip of zipcodes) totalZipsSet.add(zip);
    const totalZips = Array.from(totalZipsSet);

    if (Number.isFinite(zipLimit) && totalZips.length > zipLimit) {
      return NextResponse.json(
        {
          error: `Your account can use up to ${zipLimit} unique ZIP codes.`,
          code: "ZIP_LIMIT_REACHED",
          totalZipCount: priorTotalZips.length,
          zipLimit,
        },
        { status: 400 }
      );
    }

    const upsertData: ProfileUpsertRow = {
      user_id: user.id,
      zipcodes,
    };
    if (totalZipsColumnExists) {
      upsertData.total_zips = totalZips;
    }

    // Only include email if we have one (avoid NOT NULL constraint violation)
    if (email) {
      upsertData.email = email;
    }

    let { data, error: upsertError } = await supabase
      .from("profiles")
      .upsert(upsertData, { onConflict: "user_id" })
      .select("user_id, zipcodes, email")
      .single();

    if (upsertError && isMissingColumnError(upsertError)) {
      delete upsertData.total_zips;
      const retry = await supabase
        .from("profiles")
        .upsert(upsertData, { onConflict: "user_id" })
        .select("user_id, zipcodes, email")
        .single();
      data = retry.data;
      upsertError = retry.error;
    }

    if (upsertError) {
      return NextResponse.json({ error: upsertError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      profile: data ? { ...data, total_zips: totalZips } : data,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
