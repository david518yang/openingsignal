import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { RETAIL_FORMAT_RESTAURANT_TYPE } from "@/lib/lead-kind";
import { authenticateTerritoryRequest } from "../_lib";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateTerritoryRequest(request);

    if (!auth.ok) return auth.response;

    const zip = request.nextUrl.searchParams.get("zip")?.trim() || "";

    if (!/^\d{5}$/.test(zip)) {
      return NextResponse.json({ error: "zip must be a 5-digit ZIP code" }, { status: 400 });
    }

    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    const supabase = createServerClient(token);

    // The food map hides store-format rows (isRetailFormatRow), so the count
    // does too. Only restaurant_type is checked here; tag-only rows are rare.
    // A plain neq would also drop NULL types, so keep them explicitly. The
    // two or() params are ANDed by PostgREST.
    const { count, error } = await supabase
      .from("restaurants_prod")
      .select("*", { count: "exact", head: true })
      .eq("display_eligible", true)
      .or(`zip_code.eq.${zip},zip_code.like.%${zip}%`)
      .or(`restaurant_type.is.null,restaurant_type.neq.${RETAIL_FORMAT_RESTAURANT_TYPE}`);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      zip,
      count: count ?? 0,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch zip count" },
      { status: 500 }
    );
  }
}
