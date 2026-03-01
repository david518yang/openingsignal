import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";

interface RestaurantEvidenceRow {
  id: string;
  restaurant_id: string;
  source: string | null;
  raw_data: unknown;
  collected_at: string | null;
}

function canonicalEvidenceSource(source: string): string {
  if (source === "health_inspections") return "health_inspection";
  return source;
}

const SINGLETON_EVIDENCE_SOURCES = new Set([
  "business_license",
  "cub_entitlement",
  "plan_check",
  "ca_sos",
  "google_maps",
  "health_inspection",
  "web_presence",
  "web_research",
]);

const MULTI_EVIDENCE_SOURCES = new Set([
  "abc_key_people",
]);

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function parseJsonSafe(value: unknown) {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return value;
  if (typeof value !== "string") return null;
  const s = value.trim();
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

function toIsoDateBounds(monthValue: string): { start: string; end: string } | null {
  const match = monthValue.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${match[1]}-${match[2]}-01`,
    end: `${match[1]}-${match[2]}-${String(lastDay).padStart(2, "0")}`,
  };
}

function normalizeEstimateDate(
  rawValue: unknown,
  edge: "start" | "end"
): string | null {
  if (typeof rawValue !== "string") return null;
  const value = rawValue.trim();
  if (!value) return null;

  const upper = value.toUpperCase();
  if (upper === "TBD" || upper === "PERMANENTLY_CLOSED") return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;

  const bounds = toIsoDateBounds(value);
  if (bounds) return edge === "start" ? bounds.start : bounds.end;

  return null;
}

function deriveLegacyOpeningEstimate(
  row: any,
  openingEstimateJson: any
): {
  estimated_opening_start: string | null;
  estimated_opening_end: string | null;
  opening_estimate_method: string | null;
} {
  const existingStart = normalizeEstimateDate(row.estimated_opening_start, "start");
  const existingEnd = normalizeEstimateDate(row.estimated_opening_end, "end");
  const existingMethod =
    typeof row.opening_estimate_method === "string" && row.opening_estimate_method.trim()
      ? row.opening_estimate_method.trim()
      : null;

  if (existingStart || existingEnd || existingMethod) {
    return {
      estimated_opening_start: existingStart,
      estimated_opening_end: existingEnd,
      opening_estimate_method: existingMethod,
    };
  }

  if (!openingEstimateJson || typeof openingEstimateJson !== "object") {
    return {
      estimated_opening_start: null,
      estimated_opening_end: null,
      opening_estimate_method: null,
    };
  }

  const confidence = String(openingEstimateJson.confidence ?? "").toLowerCase();
  const alreadyOpen = Boolean(openingEstimateJson.already_open);
  const primaryBasis = String(openingEstimateJson.primary_basis ?? "").toLowerCase();

  const methodMap: Record<string, string> = {
    "license-based": "license_based",
    "permit-based": "permit_based",
    "routine-inspection": "inspection_based",
    "inspection-based": "inspection_based",
    "review-based": "review_based",
    "filing-based": "filing_based",
    "direct-source": "direct_source",
    "permanently-closed": "permanently_closed",
  };

  if (alreadyOpen) {
    return {
      estimated_opening_start: null,
      estimated_opening_end: null,
      opening_estimate_method: "inspection_based",
    };
  }

  if (confidence === "insufficient_data") {
    return {
      estimated_opening_start: null,
      estimated_opening_end: null,
      opening_estimate_method: "weak_signals",
    };
  }

  return {
    estimated_opening_start: normalizeEstimateDate(
      openingEstimateJson.estimate_range_start,
      "start"
    ),
    estimated_opening_end: normalizeEstimateDate(
      openingEstimateJson.estimate_range_end,
      "end"
    ),
    opening_estimate_method: methodMap[primaryBasis] ?? "mixed_signals",
  };
}

function sortEvidenceRowsByCollectedAtDesc(
  rows: RestaurantEvidenceRow[]
): RestaurantEvidenceRow[] {
  return [...rows].sort((a, b) => {
    const at = a.collected_at ? new Date(a.collected_at).getTime() : -Infinity;
    const bt = b.collected_at ? new Date(b.collected_at).getTime() : -Infinity;
    return bt - at;
  });
}

function mergeEvidenceRows(
  rows: RestaurantEvidenceRow[]
): Record<string, unknown> | null {
  if (!rows.length) return null;

  const grouped = new Map<string, unknown[]>();
  const sortedRows = sortEvidenceRowsByCollectedAtDesc(rows);

  for (const row of sortedRows) {
    const source = canonicalEvidenceSource(String(row.source ?? "").trim());
    if (!source) continue;

    const parsed = parseJsonSafe(row.raw_data) ?? row.raw_data ?? null;
    if (parsed === null) continue;

    const existing = grouped.get(source) ?? [];
    existing.push(parsed);
    grouped.set(source, existing);
  }

  if (grouped.size === 0) return null;

  const merged: Record<string, unknown> = {};
  const flattenObjectArrayField = (
    payloads: unknown[],
    field: string
  ): unknown[] => {
    const out: unknown[] = [];
    for (const payload of payloads) {
      if (Array.isArray(payload)) {
        out.push(...payload);
        continue;
      }
      if (!payload || typeof payload !== "object") continue;
      const value = (payload as Record<string, unknown>)[field];
      if (Array.isArray(value)) {
        out.push(...value);
      }
    }
    return out;
  };

  grouped.forEach((payloads, source) => {
    if (payloads.length === 0) return;

    if (source === "abc_licenses") {
      merged[source] = flattenObjectArrayField(payloads, "licenses");
      return;
    }

    if (source === "building_permits") {
      merged[source] = flattenObjectArrayField(payloads, "permits");
      return;
    }

    if (SINGLETON_EVIDENCE_SOURCES.has(source)) {
      merged[source] = payloads[0];
      return;
    }

    if (MULTI_EVIDENCE_SOURCES.has(source)) {
      merged[source] = payloads;
      return;
    }

    merged[source] = payloads.length === 1 ? payloads[0] : payloads;
  });

  return Object.keys(merged).length > 0 ? merged : null;
}

function normalizeRestaurantRow(row: any, evidenceOverride?: unknown) {
  const lat = toNumberOrNull(row.lat ?? row.latitude);
  const lon = toNumberOrNull(row.lon ?? row.longitude);

  const street =
    (row.address ?? row.street_address ?? row.streetAddress ?? "") as string;
  const city = (row.city ?? "") as string;
  const state = (row.state ?? row.region ?? "") as string;
  const zip = (row.zip_code ?? row.zipCode ?? "") as string;

  const addressParts = [street, city, state, zip].map((p) =>
    String(p || "").trim()
  );
  const computedAddress = addressParts.filter(Boolean).join(", ");

  const fallbackEvidence = parseJsonSafe(row.evidence) ?? row.evidence ?? null;
  const evidence =
    evidenceOverride === undefined ? fallbackEvidence : evidenceOverride;
  const people = parseJsonSafe(row.people) ?? row.people ?? null;
  const phoneNumbers =
    Array.isArray(row.phone_numbers) ? row.phone_numbers : row.phone_numbers ?? [];

  // Parse SOS JSONB fields
  const authorizedEmployees = parseJsonSafe(row.authorized_employees) ?? row.authorized_employees ?? [];
  const sosOrganizers = parseJsonSafe(row.sos_organizers) ?? row.sos_organizers ?? [];
  const openingEstimateJson = parseJsonSafe(row.opening_estimate_json) ?? row.opening_estimate_json ?? null;
  const leadAnalysisJson = parseJsonSafe(row.lead_analysis_json) ?? row.lead_analysis_json ?? null;
  const industryOpportunitiesJson = parseJsonSafe(row.industry_opportunities_json) ?? row.industry_opportunities_json ?? null;
  const legacyEstimate = deriveLegacyOpeningEstimate(row, openingEstimateJson);

  const abcLicenses = Array.isArray((evidence as any)?.abc_licenses)
    ? (evidence as any).abc_licenses
    : [];
  const buildingPermits = Array.isArray((evidence as any)?.building_permits)
    ? (evidence as any).building_permits
    : [];

  const latestPermit =
    buildingPermits
      .map((p: any) => {
        const d = p?.permit_issue_date ?? p?.issue_date ?? p?.date ?? null;
        const ts = d ? new Date(d).getTime() : NaN;
        return { p, ts };
      })
      .filter((x: any) => Number.isFinite(x.ts))
      .sort((a: any, b: any) => b.ts - a.ts)[0]?.p ?? null;

  return {
    ...row,
    llc_name:
      row.llc_name ??
      row.business_entity_name ??
      row.business_name ??
      row.businessName ??
      null,
    dba_name:
      row.dba_name ??
      row.restaurant_name ??
      row.business_name ??
      row.businessName ??
      null,
    concept_type: row.concept_type ?? row.restaurant_type ?? null,
    address: (computedAddress || street || null) as string | null,
    zip_code: (row.zip_code || zip || null) as string | null,
    city: row.city ?? city ?? null,
    state: row.state ?? state ?? null,
    restaurant_name: row.restaurant_name ?? row.dba_name ?? null,
    business_entity_name:
      row.business_entity_name ?? row.llc_name ?? row.business_name ?? null,
    restaurant_type: row.restaurant_type ?? row.concept_type ?? null,
    start_date:
      row.start_date ??
      row.location_start_date ??
      row.locationStartDate ??
      null,
    evidence,
    people,
    phone_numbers: phoneNumbers,
    has_alcohol_license:
      typeof row.has_alcohol_license === "boolean"
        ? row.has_alcohol_license
        : abcLicenses.length > 0,
    alcohol_license_details:
      Array.isArray(row.alcohol_license_details) && row.alcohol_license_details.length
        ? row.alcohol_license_details
        : abcLicenses,
    alcohol_license_status:
      row.alcohol_license_status ??
      (abcLicenses.length > 0 ? "Active" : "None"),
    latest_permit_date:
      row.latest_permit_date ??
      row.permit_issue_date ??
      latestPermit?.permit_issue_date ??
      latestPermit?.issue_date ??
      null,
    latest_permit_type:
      row.latest_permit_type ??
      latestPermit?.permit_type ??
      latestPermit?.permit_category ??
      null,
    latest_permit_desc:
      row.latest_permit_desc ??
      latestPermit?.work_description ??
      latestPermit?.description ??
      null,
    building_permit_number:
      row.building_permit_number ??
      latestPermit?.permit_number ??
      latestPermit?.permit_id ??
      null,
    lat,
    lon,
    confidence_score:
      typeof row.confidence_score === "number"
        ? row.confidence_score
        : typeof row.confidence_score === "string"
          ? Number(row.confidence_score)
          : row.confidence_score ?? null,
    // SOS data fields - ensure they're properly parsed
    authorized_employees: authorizedEmployees,
    sos_organizers: sosOrganizers,
    opening_estimate_json: openingEstimateJson,
    lead_analysis_json: leadAnalysisJson,
    industry_opportunities_json: industryOpportunitiesJson,
    estimated_opening_start: legacyEstimate.estimated_opening_start,
    estimated_opening_end: legacyEstimate.estimated_opening_end,
    opening_estimate_method: legacyEstimate.opening_estimate_method,
    analysis_pipeline_version: row.analysis_pipeline_version ?? null,
    analysis_generated_at: row.analysis_generated_at ?? null,
  };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const id = params.id;

    // Try exact match on id; if your `id` is numeric in Supabase, it still works as text.
    const supabaseServer = createServerClient();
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

    let mergedEvidence: Record<string, unknown> | null = null;
    const { data: evidenceRows, error: evidenceError } = await supabaseServer
      .from("restaurant_evidence")
      .select("id, restaurant_id, source, raw_data, collected_at")
      .eq("restaurant_id", id)
      .order("collected_at", { ascending: false, nullsFirst: false });

    if (evidenceError) {
      console.warn(
        `[restaurants/${id}] Failed to load restaurant_evidence, falling back to restaurants.evidence`,
        evidenceError
      );
    } else {
      mergedEvidence = mergeEvidenceRows(
        (evidenceRows as RestaurantEvidenceRow[] | null) ?? []
      );
    }

    return NextResponse.json(normalizeRestaurantRow(data, mergedEvidence ?? undefined));
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
