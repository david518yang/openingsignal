import { NextRequest, NextResponse } from "next/server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { filterRowsByZip, getEligiblePinRows } from "@/lib/restaurant-pins";
import { computeRecentlyAdded } from "@/lib/recently-added";
import { visibleLeadRowsForAccess } from "@/lib/lead-kind";
import { leadVerticalForAccess } from "@/lib/retail-access";

export async function GET(request: NextRequest) {
  try {
    const access = await requireRestaurantMapAccess(request);

    if (!access.ok) return access.response;

    // Same cached eligible set the pins route serves: one database read per
    // minute per instance instead of three queries on every map load.
    const params = request.nextUrl.searchParams;
    const vertical = leadVerticalForAccess(access, params.get("vertical"));

    const rows = filterRowsByZip(
      visibleLeadRowsForAccess(await getEligiblePinRows(access.token, Date.now(), vertical, params.getAll("zip_code")), { vertical }),
      params.getAll("zip_code")
    );

    return NextResponse.json({
      ...computeRecentlyAdded(rows),
      date_column: "created_at",
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
