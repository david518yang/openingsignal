import { NextRequest, NextResponse } from "next/server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { hydrateRestaurantById } from "@/lib/restaurant-evidence-server";
import { resolveMergedLeadId } from "@/lib/merged-lead-alias";
import { findInactiveLead } from "@/lib/inactive-lead";
import { leadIdsInPlan, leadOutsidePlanResponse } from "@/lib/plan-lead-scope";
import { zipInScope } from "@/lib/plan-zip-scope";
import { toPublicLead } from "@/lib/public-lead";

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

    const isRetail = vertical === "retail";

    // Retail fallback is opt-in and follows the verified map-access check.
    const retailSupabase = vertical === "retail" || vertical === "all" ? access.leads : undefined;

    const hydrate = (leadId: string) =>
      hydrateRestaurantById({
        supabase: access.leads,
        id: leadId,
        isRetail,
        retailSupabase,
      });

    let restaurant = await hydrate(id);

    // A newsletter link may point at a lead that duplicate cleanup merged
    // into a sibling. Follow the merge pointer and hydrate the survivor.
    if (!restaurant && !isRetail) {
      const survivorId = await resolveMergedLeadId(access.leads, id);

      if (survivorId) restaurant = await hydrate(survivorId);

      // A sent lead that was retired (lead_ops retire) or hidden still has its
      // prod row. Say so instead of a bare 404, with only the name and a
      // plain reason. Ids with no prod row stay 404 and reveal nothing.
      if (!restaurant) {
        const inactive = await findInactiveLead(access.leads, id);

        if (inactive && (await leadIdsInPlan(access, [id])).length === 0) return leadOutsidePlanResponse();

        if (inactive) return NextResponse.json(inactive, { status: 410 });
      }
    }

    if (!restaurant) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (!zipInScope(access.zipScope, restaurant.zip_code)) return leadOutsidePlanResponse();

    return NextResponse.json(toPublicLead(restaurant));
  } catch (e) {
    // The database's own words name tables and columns: they stay in the server log.
    console.error("Lead lookup failed:", e);

    return NextResponse.json({ error: "Could not load this lead. Please try again." }, { status: 500 });
  }
}
