import { NextRequest, NextResponse } from "next/server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { filterRowsByZip, getEligiblePinRows } from "@/lib/restaurant-pins";
import { computeRecentlyAdded } from "@/lib/recently-added";
import { visibleLeadRowsForAccess } from "@/lib/lead-kind";

export async function GET(request: NextRequest) {
  try {
    const access = await requireRestaurantMapAccess(request);

    if (!access.ok) return access.response;

    // Same cached eligible set the pins route serves: one database read per
    // minute per instance instead of three queries on every map load.
    const params = request.nextUrl.searchParams;

    const rows = filterRowsByZip(
      visibleLeadRowsForAccess(await getEligiblePinRows(access.token, Date.now(), params.get("vertical"), params.getAll("zip_code")), { vertical: params.get("vertical") }),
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
