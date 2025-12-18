import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function normalizeZipcodes(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input
    : typeof input === "string"
    ? input.split(/[\s,\n]+/)
    : [];

  const seen = new Set<string>();
  const zips: string[] = [];

  for (const v of raw) {
    const s = String(v ?? "").trim();
    if (!s) continue;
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

    // Verify caller identity using the provided JWT (publishable key is fine for verification).
    const supabaseAuth = createClient(supabaseUrl, supabasePublishableKey);
    const {
      data: { user },
      error: authError,
    } = await supabaseAuth.auth.getUser(token);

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

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

    if (!serviceRoleKey) {
      return NextResponse.json(
        {
          error:
            "Server is not configured for profile writes. Set SUPABASE_SERVICE_ROLE_KEY (recommended) or SUPABASE_SERVICE_KEY in your environment.",
        },
        { status: 500 }
      );
    }

    // Use service role for writes so we can bypass RLS safely.
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Fetch existing profile to preserve email (in case it's missing from auth.user)
    const { data: existingProfile, error: fetchError } = await supabaseAdmin
      .from("profiles")
      .select("email")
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
    const email = user.email || (existingProfile as any)?.email;
    const upsertData: any = {
      user_id: user.id,
      zipcodes,
    };

    // Only include email if we have one (avoid NOT NULL constraint violation)
    if (email) {
      upsertData.email = email;
    }

    const { data, error: upsertError } = await supabaseAdmin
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
