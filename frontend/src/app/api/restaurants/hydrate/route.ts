import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { hydrateRestaurantsByIds } from "@/lib/restaurant-evidence-server";
import { MAX_RESTAURANT_HYDRATE_IDS } from "@/lib/restaurant-hydration";

// Lead repairs and withdrawn evidence must be visible on the next request.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function POST(request: NextRequest) {
  const started = performance.now();

  try {
    const body = await request.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? body.ids : [];

    const vertical =
      typeof body.vertical === "string" ? body.vertical.trim().toLowerCase() : null;

    const access = await requireRestaurantMapAccess(request);

    if (!access.ok) return access.response;
    const accessMs = performance.now() - started;

    const isRetail = vertical === "retail";

    // Retail fallback is opt-in and follows the verified map-access check.
    const retailSupabase = vertical === "retail" || vertical === "all"
      ? createServiceRoleClient()
      : undefined;

    const restaurants = await hydrateRestaurantsByIds({
      supabase: isRetail && retailSupabase ? retailSupabase : access.supabase,
      ids,
      isRetail,
      retailSupabase,
    });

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
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
