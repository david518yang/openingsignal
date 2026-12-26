import { NextRequest, NextResponse } from "next/server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { leadVerticalForAccess } from "@/lib/retail-access";
import { filterRowsToPlan } from "@/lib/plan-zip-scope";
import { toPublicLead } from "@/lib/public-lead";
import { hydrateRestaurantsByIds } from "@/lib/restaurant-evidence-server";
import { MAX_RESTAURANT_HYDRATE_IDS } from "@/lib/restaurant-hydration";
import { serverFailure } from "@/lib/server-failure";

// Lead repairs and withdrawn evidence must be visible on the next request.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function POST(request: NextRequest) {
  const started = performance.now();

  try {
    const body = await request.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? body.ids : [];

    const access = await requireRestaurantMapAccess(request);

    if (!access.ok) return access.response;
    const accessMs = performance.now() - started;

    // Same card rule as the list: shop leads go to admins only.
    const vertical = leadVerticalForAccess(access, typeof body.vertical === "string" ? body.vertical : null);

    const hydrated = await hydrateRestaurantsByIds({
      supabase: access.leads,
      ids,
      isRetail: vertical === "retail",
      retailSupabase: vertical === "retail" || vertical === "all" ? access.leads : undefined,
    });

    const restaurants = filterRowsToPlan(hydrated, access.zipScope).map(toPublicLead);

    const response = NextResponse.json({
      restaurants,
      total: restaurants.length,
      limit: MAX_RESTAURANT_HYDRATE_IDS,
    });

    // Visible in the browser's network panel: where the request's time went.
    response.headers.set(
      "Server-Timing",
      `access;dur=${accessMs.toFixed(0)}, evidence;dur=${(performance.now() - started - accessMs).toFixed(0)}`
    );

    return response;
  } catch (e) {
    return serverFailure("restaurants/hydrate:", e, "We could not load this lead. Please try again.");
  }
}
