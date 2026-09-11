import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { hydrateRestaurantsByIds } from "@/lib/restaurant-evidence-server";
import { MAX_RESTAURANT_HYDRATE_IDS } from "@/lib/restaurant-hydration";

// Lead repairs and withdrawn evidence must be visible on the next request.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? body.ids : [];
    const vertical =
      typeof body.vertical === "string" ? body.vertical.trim().toLowerCase() : null;

    const access = await requireRestaurantMapAccess(request);
    if (!access.ok) return access.response;

    const isRetail = vertical === "retail";
    if (isRetail && access.tier !== "admin") {
      return NextResponse.json(
        { error: "Retail leads are admin-only" },
        { status: 403 }
      );
    }

    const supabaseServer = isRetail ? createServiceRoleClient() : access.supabase;
    const restaurants = await hydrateRestaurantsByIds({
      supabase: supabaseServer,
      ids,
      isRetail,
    });

    return NextResponse.json({
      restaurants,
      total: restaurants.length,
      limit: MAX_RESTAURANT_HYDRATE_IDS,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
