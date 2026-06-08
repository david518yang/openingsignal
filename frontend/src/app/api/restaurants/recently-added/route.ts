import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";

type CandidateDateColumn = "created_at" | "latest_permit_date" | "start_date";

async function pickRecentDateColumn(token: string): Promise<CandidateDateColumn | null> {
  const supabaseServer = createServerClient(token);
  const candidates: CandidateDateColumn[] = [
    "created_at",
    "latest_permit_date",
    "start_date",
  ];

  for (const col of candidates) {
    const { error } = await supabaseServer
      .from("restaurants_prod")
      .select(col)
      .eq("display_eligible", true)
      .limit(1);

    if (!error) return col;

    const msg = error.message || "";
    if (msg.includes(`column restaurants_prod.${col} does not exist`)) {
      continue;
    }

    // Unexpected errors (permissions, etc.) should bubble up so we can see them.
    throw error;
  }

  return null;
}

export async function GET(request: NextRequest) {
  try {
    const access = await requireRestaurantMapAccess(request);
    if (!access.ok) return access.response;

    const token = access.token;
    const supabaseServer = access.supabase;
    const dateColumn = await pickRecentDateColumn(token);
    if (!dateColumn) {
      return NextResponse.json(
        {
          error:
            "No supported date column found for recently-added calculation",
        },
        { status: 500 }
      );
    }

    // Determine "recently added" using the best available date column:
    // take all rows within 7 days of the most recent value.
    const { data: mostRecentRows, error: mostRecentErr } = await supabaseServer
      .from("restaurants_prod")
      // Use a stable alias so TypeScript doesn't infer a union shape.
      .select(`most_recent_date:${dateColumn}`)
      .eq("display_eligible", true)
      .not(dateColumn, "is", null)
      .order(dateColumn, { ascending: false })
      .limit(1);

    if (mostRecentErr) {
      return NextResponse.json(
        { error: mostRecentErr.message },
        { status: 500 }
      );
    }

    const mostRecentDate = mostRecentRows?.[0]?.most_recent_date as
      | string
      | undefined;
    if (!mostRecentDate) {
      return NextResponse.json({
        count: 0,
        restaurant_ids: [],
        most_recent_date: null,
        date_column: dateColumn,
      });
    }

    const mostRecentMs = new Date(mostRecentDate).getTime();
    if (Number.isNaN(mostRecentMs)) {
      return NextResponse.json(
        { error: `Invalid ${dateColumn} format in database` },
        { status: 500 }
      );
    }

    const thresholdMs = mostRecentMs - 7 * 24 * 60 * 60 * 1000;
    const thresholdIso = new Date(thresholdMs).toISOString();

    const { data: recentRows, error: recentErr } = await supabaseServer
      .from("restaurants_prod")
      .select(`id, recent_date:${dateColumn}`)
      .eq("display_eligible", true)
      .gte(dateColumn, thresholdIso)
      .order(dateColumn, { ascending: false })
      .limit(5000);

    if (recentErr) {
      return NextResponse.json({ error: recentErr.message }, { status: 500 });
    }

    return NextResponse.json({
      count: recentRows?.length || 0,
      restaurant_ids: (recentRows || []).map((r: any) => r.id),
      most_recent_date: mostRecentDate,
      date_column: dateColumn,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
