import { NextRequest, NextResponse } from "next/server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { filterRowsByZip, getEligiblePinRows } from "@/lib/restaurant-pins";
import { computeRecentlyAdded } from "@/lib/recently-added";
import { visibleLeadRowsForAccess } from "@/lib/lead-kind";
import { leadVerticalForAccess } from "@/lib/retail-access";
import { filterRowsToPlan } from "@/lib/plan-zip-scope";
import { serverFailure } from "@/lib/server-failure";

export async function GET(request: NextRequest) {
  try {
    const access = await requireRestaurantMapAccess(request);

    if (!access.ok) return access.response;

    // Same cached eligible set the pins route serves: one database read per
    // minute per instance instead of three queries on every map load.
    const params = request.nextUrl.searchParams;
    const vertical = leadVerticalForAccess(access, params.get("vertical"));

    const rows = filterRowsToPlan(
      filterRowsByZip(
        visibleLeadRowsForAccess(await getEligiblePinRows(access.token, Date.now(), vertical, params.getAll("zip_code")), { vertical }),
        params.getAll("zip_code")
      ),
      access.zipScope
    );

    return NextResponse.json({
      ...computeRecentlyAdded(rows),
      date_column: "created_at",
    });
  } catch (e) {
    return serverFailure("restaurants/recently-added:", e, "We could not load the new leads. Please try again.");
  }
}
