import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { checkMetroCap, metroCapMessage } from "@/lib/metro-limits";
import { isMetroPlanTier } from "@/lib/plan-limits";
import { isEnterpriseTeam } from "@/lib/plan-lead-scope";
import {
  checkZipCap,
  hasUnlimitedZipcodes,
  resolveZipLimitOverride,
  resolveZipLimitPolicy,
} from "@/lib/zip-limits";
import { serverFailure } from "@/lib/server-failure";

interface ExistingProfileRow {
  email: string | null;
  tier: string | null;
  team_id: string | null;
  subscription_status: string | null;
  unlimited_zipcodes: boolean | null;
  zipcodes: string[] | null;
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
        "email, tier, team_id, subscription_status, unlimited_zipcodes, zipcodes, total_zips"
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
        .select(
          "email, tier, team_id, subscription_status, unlimited_zipcodes, zipcodes"
        )
        .eq("user_id", user.id)
        .maybeSingle();

      existingProfile = fallback.data as typeof existingProfile;
      fetchError = fallback.error;
    }

    if (fetchError && fetchError.code !== "PGRST116") {
      // PGRST116 = row not found, which is fine
      return serverFailure("users/update-zipcodes:", fetchError, "We could not save your ZIP codes. Please try again.");
    }

    // The saved ZIPs decide which leads a metro plan can read, so the database
    // lets only the service role write them (after the checks below).
    const serviceClient = createServiceRoleClient();

    // Use existing email or auth user email, but don't set null
    const existing = existingProfile as ExistingProfileRow | null;
    const email = user.email || existing?.email || null;

    const {
      limit: zipLimit,
      basis: zipLimitBasis,
      tier: zipLimitTier,
    } = resolveZipLimitPolicy({
      tier: existing?.tier,
      hasTeam: Boolean(existing?.team_id),
      subscriptionStatus: existing?.subscription_status,
      email,
      unlimitedZipcodes: existing?.unlimited_zipcodes,
    });

    // total_zips keeps the lifetime set of unique ZIPs (prior lifetime ∪
    // currently held ∪ this request) for every account. Whether the cap is
    // counted against that lifetime set (Pro/Basic/trial) or only against the
    // ZIPs held at once (Max) depends on the tier — see ZIP_LIMIT_BASIS. A
    // save is only refused when it grows the counted set past the cap, so
    // removing ZIPs always works.
    const cap = checkZipCap({
      limit: zipLimit,
      basis: zipLimitBasis,
      currentZips: normalizeZipcodes(existing?.zipcodes),
      priorTotalZips: normalizeZipcodes(existing?.total_zips),
      requestedZips: zipcodes,
    });

    let totalZips = cap.totalZips;

    if (!cap.allowed) {
      return NextResponse.json(
        {
          error:
            zipLimitBasis === "current"
              ? `Your account can hold up to ${zipLimit} ZIP codes at a time.`
              : `Your account can use up to ${zipLimit} unique ZIP codes.`,
          code: "ZIP_LIMIT_REACHED",
          totalZipCount: cap.countedBefore,
          zipLimit,
          zipLimitBasis,
        },
        { status: 400 }
      );
    }

    // Local, Regional and National are capped by metros, not ZIP count.
    if (isMetroPlanTier(zipLimitTier)) {
      const metroCap = checkMetroCap({
        tier: zipLimitTier,
        currentZips: normalizeZipcodes(existing?.zipcodes),
        priorTotalZips: normalizeZipcodes(existing?.total_zips),
        requestedZips: zipcodes,
        capLifted:
          hasUnlimitedZipcodes(existing?.unlimited_zipcodes) ||
          resolveZipLimitOverride(user.email) === Infinity ||
          (await isEnterpriseTeam(serviceClient, existing?.team_id)),
      });

      if (!metroCap.allowed) {
        return NextResponse.json(
          {
            error: metroCapMessage(metroCap),
            code: metroCap.code,
            metroLimit: metroCap.metroLimit,
            metroCount: metroCap.metrosBefore.length,
            outsideZips: metroCap.outsideZips,
          },
          { status: 400 }
        );
      }

      totalZips = metroCap.totalZips;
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

    let { data, error: upsertError } = await serviceClient
      .from("profiles")
      .upsert(upsertData, { onConflict: "user_id" })
      .select("user_id, zipcodes, email")
      .single();

    if (upsertError && isMissingColumnError(upsertError)) {
      delete upsertData.total_zips;

      const retry = await serviceClient
        .from("profiles")
        .upsert(upsertData, { onConflict: "user_id" })
        .select("user_id, zipcodes, email")
        .single();

      data = retry.data;
      upsertError = retry.error;
    }

    if (upsertError) {
      return serverFailure("users/update-zipcodes:", upsertError, "We could not save your ZIP codes. Please try again.");
    }

    return NextResponse.json({
      success: true,
      profile: data ? { ...data, total_zips: totalZips } : data,
    });
  } catch (e) {
    return serverFailure("users/update-zipcodes:", e, "We could not save your ZIP codes. Please try again.");
  }
}
