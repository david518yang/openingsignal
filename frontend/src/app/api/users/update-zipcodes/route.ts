import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { resolveZipLimit } from "@/lib/zip-limits";

interface ExistingProfileRow {
  email: string | null;
  tier: string | null;
  team_id: string | null;
  subscription_status: string | null;
  unlimited_zipcodes: boolean | null;
}

interface ProfileUpsertRow {
  user_id: string;
  zipcodes: string[];
  email?: string;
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
    const { data: existingProfile, error: fetchError } = await supabase
      .from("profiles")
      .select("email, tier, team_id, subscription_status, unlimited_zipcodes")
      .eq("user_id", user.id)
      .maybeSingle();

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

    if (Number.isFinite(zipLimit) && zipcodes.length > zipLimit) {
      return NextResponse.json(
        { error: `Your account can save up to ${zipLimit} ZIP codes.` },
        { status: 400 }
      );
    }

    const upsertData: ProfileUpsertRow = {
      user_id: user.id,
      zipcodes,
    };

    // Only include email if we have one (avoid NOT NULL constraint violation)
    if (email) {
      upsertData.email = email;
    }

    const { data, error: upsertError } = await supabase
      .from("profiles")
      .upsert(upsertData, { onConflict: "user_id" })
      .select("user_id, zipcodes, email")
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
