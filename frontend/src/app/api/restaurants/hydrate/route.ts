import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { hydrateRestaurantsByIds } from "@/lib/restaurant-evidence-server";
import { MAX_RESTAURANT_HYDRATE_IDS } from "@/lib/restaurant-hydration";
import { canAccessRetailLeads } from "@/lib/lead-kind";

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

    const isAdmin = canAccessRetailLeads(access.tier);
    const isRetail = vertical === "retail";
    if (isRetail && !isAdmin) {
      return NextResponse.json(
        { error: "Retail leads are admin-only" },
        { status: 403 }
      );
    }

    // Retail fallback (food miss → retail_leads_prod) is admin-only.
    const retailSupabase = isAdmin ? createServiceRoleClient() : undefined;
    const restaurants = await hydrateRestaurantsByIds({
      supabase: isRetail && retailSupabase ? retailSupabase : access.supabase,
      ids,
      isRetail: isRetail && isAdmin,
      retailSupabase,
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
