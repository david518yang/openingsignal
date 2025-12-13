import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function normalizeRestaurantRow(row: any) {
  const lat = toNumberOrNull(row.lat ?? row.latitude);
  const lon = toNumberOrNull(row.lon ?? row.longitude);

  const street =
    (row.address ?? row.street_address ?? row.streetAddress ?? "") as string;
  const city = (row.city ?? "") as string;
  const zip = (row.zip_code ?? row.zipCode ?? "") as string;

  const addressParts = [street, city, zip].map((p) => String(p || "").trim());
  const address = addressParts.filter(Boolean).join(", ");

  return {
    ...row,
    llc_name: row.llc_name ?? row.business_name ?? row.businessName ?? null,
    dba_name: row.dba_name ?? row.business_name ?? row.businessName ?? null,
    address: (row.address || address || null) as string | null,
    zip_code: (row.zip_code || zip || null) as string | null,
    start_date:
      row.start_date ??
      row.location_start_date ??
      row.locationStartDate ??
      null,
    latest_permit_date: row.latest_permit_date ?? row.permit_issue_date ?? null,
    lat,
    lon,
    confidence_score:
      typeof row.confidence_score === "number"
        ? row.confidence_score
        : typeof row.confidence_score === "string"
          ? Number(row.confidence_score)
          : row.confidence_score ?? null,
  };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;

    // Try exact match on id; if your `id` is numeric in Supabase, it still works as text.
    const { data, error } = await supabaseServer
      .from("restaurants")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(normalizeRestaurantRow(data));
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}


