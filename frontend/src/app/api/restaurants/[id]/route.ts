import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { hydrateRestaurantById } from "@/lib/restaurant-evidence-server";
import { resolveMergedLeadId } from "@/lib/merged-lead-alias";
import { findInactiveLead } from "@/lib/inactive-lead";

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
    const retailSupabase = vertical === "retail" || vertical === "all"
      ? createServiceRoleClient()
      : undefined;

    const hydrate = (leadId: string) =>
      hydrateRestaurantById({
        supabase: isRetail && retailSupabase ? retailSupabase : access.supabase,
        id: leadId,
        isRetail,
        retailSupabase,
      });

    let restaurant = await hydrate(id);

    // A newsletter link may point at a lead that duplicate cleanup merged
    // into a sibling. Follow the merge pointer (service role reads only the
    // pointer) and hydrate the survivor through the viewer's own access.
    if (!restaurant && !isRetail) {
      const serviceRole = createServiceRoleClient();
      const survivorId = await resolveMergedLeadId(serviceRole, id);

      if (survivorId) restaurant = await hydrate(survivorId);

      // A sent lead that was retired (lead_ops retire) or hidden still has its
      // prod row. Say so instead of a bare 404, with only the name and a
      // plain reason. Ids with no prod row stay 404 and reveal nothing.
      if (!restaurant) {
        const inactive = await findInactiveLead(serviceRole, id);

        if (inactive) return NextResponse.json(inactive, { status: 410 });
      }
    }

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
