import { coverageAreas } from "@/components/landing/coverage-data";
import {
  countLeadsByArea,
  type AreaLeadCounts,
  type VisibleLeadRow,
} from "@/lib/coverage-live-counts";
import { createServiceRoleClient } from "@/lib/supabase-server";

const PAGE_SIZE = 1000;

/**
 * Visible prod lead ZIPs, read once per revalidate.
 * Returns undefined on any failure so pages fall back to the committed counts.
 */
export async function visibleLeadRows(): Promise<VisibleLeadRow[] | undefined> {
  try {
    const supabase = createServiceRoleClient();
    const rows: VisibleLeadRow[] = [];

    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("restaurants_prod")
        .select("zip_code, first_display_eligible_at")
        .eq("display_eligible", true)
        .order("id")
        .range(from, from + PAGE_SIZE - 1);

      if (error) throw error;
      rows.push(...data);

      if (data.length < PAGE_SIZE) break;
    }

    // Never render zeros: an empty read means the query failed, not no leads.
    if (rows.length === 0) throw new Error("no display_eligible rows returned");

    return rows;
  } catch (error) {
    console.error("coverage: live lead counts failed, using static counts", error);

    return undefined;
  }
}

/** Visible prod leads per coverage area, or undefined to use the committed counts. */
export async function liveLeadCounts(): Promise<AreaLeadCounts | undefined> {
  const rows = await visibleLeadRows();

  return rows ? countLeadsByArea(coverageAreas, rows, new Date()) : undefined;
}
