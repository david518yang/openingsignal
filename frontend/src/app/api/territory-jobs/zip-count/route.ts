import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { RETAIL_FORMAT_RESTAURANT_TYPE } from "@/lib/lead-kind";
import { zipsOutsidePlanResponse } from "@/lib/plan-lead-scope";
import { zipInScope } from "@/lib/plan-zip-scope";
import { authenticateTerritoryRequest } from "../_lib";
import { serverFailure } from "@/lib/server-failure";

// The count is the same for every plan holder. Cache per ZIP for 60s to avoid
// redundant scans. Read with the service role, after the plan gate: with a
// user's token, one plan that just ended would cache a zero for everybody.
const ZIP_COUNT_TTL_MS = 60_000;
const zipCountCache = new Map<string, { count: number; at: number }>();

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateTerritoryRequest(request);

    if (!auth.ok) return auth.response;

    const zip = request.nextUrl.searchParams.get("zip")?.trim() || "";

    if (!/^\d{5}$/.test(zip)) {
      return NextResponse.json({ error: "zip must be a 5-digit ZIP code" }, { status: 400 });
    }

    if (!zipInScope(auth.zipScope, zip)) return zipsOutsidePlanResponse();

    const cached = zipCountCache.get(zip);

    if (cached && Date.now() - cached.at < ZIP_COUNT_TTL_MS) {
      return NextResponse.json(
        { zip, count: cached.count },
        { headers: { "Cache-Control": "private, max-age=60, stale-while-revalidate=300" } }
      );
    }

    const supabase = createServiceRoleClient();

    // The food map hides store-format rows (isRetailFormatRow), so the count
    // does too. Only restaurant_type is checked here; tag-only rows are rare.
    // A plain neq would also drop NULL types, so keep them explicitly.
    // Single `like.%${zip}%` covers exact equality AND comma-separated/ZIP+4
    // values without triggering a BitmapOr double index scan.
    const { count, error } = await supabase
      .from("restaurants_prod")
      .select("id", { count: "exact", head: true })
      .eq("display_eligible", true)
      .like("zip_code", `%${zip}%`)
      .or(`restaurant_type.is.null,restaurant_type.neq.${RETAIL_FORMAT_RESTAURANT_TYPE}`);

    if (error) {
      return serverFailure("territory-jobs/zip-count:", error, "We could not load the count. Please try again.");
    }

    const value = count ?? 0;

    if (zipCountCache.size > 2000) zipCountCache.clear();
    zipCountCache.set(zip, { count: value, at: Date.now() });

    return NextResponse.json(
      { zip, count: value },
      { headers: { "Cache-Control": "private, max-age=60, stale-while-revalidate=300" } }
    );
  } catch (error) {
    return serverFailure("territory-jobs/zip-count:", error, "We could not load the count. Please try again.");
  }
}
