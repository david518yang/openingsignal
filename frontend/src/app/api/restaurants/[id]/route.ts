import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { hydrateRestaurantById } from "@/lib/restaurant-evidence-server";
import { canAccessRetailLeads } from "@/lib/lead-kind";

// Lead repairs and withdrawn evidence must be visible on the next request.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;
    const vertical =
      new URL(request.url).searchParams.get("vertical")?.trim().toLowerCase() ||
      null;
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
    const restaurant = await hydrateRestaurantById({
      supabase: isRetail && retailSupabase ? retailSupabase : access.supabase,
      id,
      isRetail: isRetail && isAdmin,
      retailSupabase,
    });

    if (!restaurant) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(restaurant);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
