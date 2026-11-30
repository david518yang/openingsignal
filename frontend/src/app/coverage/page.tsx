import type { Metadata } from "next";
import CoverageMarketingPage from "./CoverageMarketingPage";
import { coverageAreas } from "@/components/landing/coverage-data";
import {
  countLeadsByArea,
  type AreaLeadCounts,
  type VisibleLeadRow,
} from "@/lib/coverage-live-counts";
import { createPageMetadata } from "@/lib/site-metadata";
import { createServiceRoleClient } from "@/lib/supabase-server";

export const metadata: Metadata = createPageMetadata({
  title: "Coverage | OpeningSignal",
  description:
    "OpeningSignal coverage by metro, county, and ZIP-level market area.",
  path: "/coverage",
  openGraphTitle: "OpeningSignal Coverage",
});

// Lead counts come from prod once a day; areas and geometry stay static.
export const revalidate = 86400;

const PAGE_SIZE = 1000;

async function liveLeadCounts(): Promise<AreaLeadCounts | undefined> {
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

    return countLeadsByArea(coverageAreas, rows, new Date());
  } catch (error) {
    console.error("coverage: live lead counts failed, using static counts", error);

    return undefined;
  }
}

export default async function CoveragePage() {
  return <CoverageMarketingPage leadCounts={await liveLeadCounts()} />;
}
