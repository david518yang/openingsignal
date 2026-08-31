import { NextRequest, NextResponse } from "next/server";

import { requireAdminUser } from "@/lib/require-admin";
import { RESTAURANT_LIST_SELECT } from "@/lib/restaurant-db";
import {
  classifyScale,
  computeLatestActivityAt,
  cutoffMs,
  extractOfficialFacts,
  isAfterCutoff,
  isNewsletterEligible,
  normalizeLeadStatus,
  normalizeZipList,
  officialLicenseSummary,
  scoreNewsletterPick,
  zipMatchesTerritory,
  type TerritoryLead,
  type TerritoryLeadCategory,
} from "@/lib/newsletter/territory-lead";
import { createServiceRoleClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

const INELIGIBLE_STATUS_SQL =
  "(open,permanently_closed,dead,non_restaurant,not_actionable)";

type RestaurantRow = {
  id?: unknown;
  restaurant_name?: unknown;
  address?: unknown;
  city?: unknown;
  state?: unknown;
  zip_code?: unknown;
  created_at?: unknown;
  updated_at?: unknown;
  signals_updated_at?: unknown;
  analysis_generated_at?: unknown;
  operational_status?: unknown;
  ownership_type?: unknown;
  opening_estimate_json?: unknown;
  lead_analysis_json?: unknown;
  display_eligible?: unknown;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseJson(value: unknown): Record<string, unknown> | null {
  if (value == null) return null;
  if (typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value);
    return asRecord(parsed);
  } catch {
    return null;
  }
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function loadSubscriberZips(
  supabase: ReturnType<typeof createServiceRoleClient>,
  userId: string
): Promise<string[]> {
  const { data } = await supabase
    .from("profiles")
    .select("zipcodes")
    .eq("user_id", userId)
    .maybeSingle();
  return normalizeZipList(data?.zipcodes);
}

async function loadLastNewsletterAt(
  supabase: ReturnType<typeof createServiceRoleClient>,
  userId: string
): Promise<string | null> {
  const { data } = await supabase
    .from("newsletter_sends")
    .select("created_at, sent_at")
    .or(`user_id.eq.${userId},profile_id.eq.${userId}`)
    .order("created_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  if (typeof data.sent_at === "string") return data.sent_at;
  if (typeof data.created_at === "string") return data.created_at;
  return null;
}

async function loadSentRestaurantIds(
  supabase: ReturnType<typeof createServiceRoleClient>,
  userId: string
): Promise<Set<string>> {
  const sent = new Set<string>();
  const { data } = await supabase
    .from("newsletter_sends")
    .select("id, cards, leads, restaurant_ids, payload")
    .or(`user_id.eq.${userId},profile_id.eq.${userId}`)
    .limit(50);

  if (!data) return sent;

  const collect = (value: unknown) => {
    if (!value) return;
    if (typeof value === "string" && value.length > 8) sent.add(value);
    if (Array.isArray(value)) {
      for (const entry of value) {
        if (typeof entry === "string") sent.add(entry);
        const record = asRecord(entry);
        const id =
          record?.restaurant_id ||
          record?.restaurantId ||
          record?.id;
        if (typeof id === "string") sent.add(id);
      }
    }
    const record = asRecord(value);
    if (record) {
      collect(record.cards);
      collect(record.leads);
      collect(record.restaurant_ids);
    }
  };

  for (const row of data) collect(row);
  return sent;
}

async function loadEvidenceByRestaurant(
  supabase: ReturnType<typeof createServiceRoleClient>,
  restaurantIds: string[]
): Promise<
  Map<
    string,
    Array<{
      source: string | null;
      raw_data: Record<string, unknown> | null;
      collected_at: string | null;
      updated_at: string | null;
    }>
  >
> {
  const byRestaurant = new Map<
    string,
    Array<{
      source: string | null;
      raw_data: Record<string, unknown> | null;
      collected_at: string | null;
      updated_at: string | null;
    }>
  >();

  for (const ids of chunk(restaurantIds, 80)) {
    const query = supabase
      .from("restaurant_evidence_prod")
      .select("restaurant_id, source, raw_data, collected_at, updated_at")
      .in("restaurant_id", ids)
      .is("raw_data->>revoked_at", null);

    let { data, error } = await query;
    if (error && /updated_at/.test(error.message)) {
      const fallback = await supabase
        .from("restaurant_evidence_prod")
        .select("restaurant_id, source, raw_data, collected_at")
        .in("restaurant_id", ids)
        .is("raw_data->>revoked_at", null);
      data = (fallback.data ?? []).map((row) => ({
        ...row,
        updated_at: null,
      }));
      error = fallback.error;
    }
    if (error || !data) continue;

    for (const row of data) {
      const id = String(row.restaurant_id ?? "");
      if (!id) continue;
      const list = byRestaurant.get(id) ?? [];
      list.push({
        source: typeof row.source === "string" ? row.source : null,
        raw_data: asRecord(row.raw_data),
        collected_at:
          typeof row.collected_at === "string" ? row.collected_at : null,
        updated_at:
          typeof (row as { updated_at?: unknown }).updated_at === "string"
            ? (row as { updated_at: string }).updated_at
            : null,
      });
      byRestaurant.set(id, list);
    }
  }

  return byRestaurant;
}

function categoryForLead(input: {
  createdAt: string | null;
  latestActivityAt: string | null;
  lastNewsletterAt: string | null;
  operationalStatus: string;
}): TerritoryLeadCategory {
  const cutoff = cutoffMs(input.lastNewsletterAt);
  if (isAfterCutoff(input.createdAt, cutoff)) return "since_last_newsletter";
  if (isAfterCutoff(input.latestActivityAt, cutoff)) return "updated_since_last";
  if (
    input.operationalStatus.includes("pre_open") ||
    input.operationalStatus.includes("opening")
  ) {
    return "pre_opening";
  }
  return "available";
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const supabase = createServiceRoleClient();
  const userId = request.nextUrl.searchParams.get("userId")?.trim() || "";
  const explicitZips = normalizeZipList(
    request.nextUrl.searchParams.get("zips")
  );
  const subscriberZips = userId
    ? await loadSubscriberZips(supabase, userId)
    : explicitZips;

  const applyFilters = (
    select: string,
    requireDisplayEligible: boolean
  ) => {
    let query = supabase
      .from("restaurants_prod")
      .select(select)
      .not("operational_status", "in", INELIGIBLE_STATUS_SQL)
      .order("created_at", { ascending: false, nullsFirst: false })
      .limit(400);
    if (requireDisplayEligible) {
      query = query.eq("display_eligible", true);
    }
    if (subscriberZips.length > 0) {
      const zipOr = [
        `zip_code.in.(${subscriberZips.slice(0, 80).join(",")})`,
        ...subscriberZips.slice(0, 40).map((zip) => `zip_code.like.${zip}-%`),
      ].join(",");
      query = query.or(zipOr);
    }
    return query;
  };

  let { data: rows, error } = await applyFilters(
    `${RESTAURANT_LIST_SELECT}, display_eligible, display_eligible_reason`,
    true
  );
  if (error && /display_eligible/.test(error.message)) {
    const fallback = await applyFilters(RESTAURANT_LIST_SELECT, false);
    rows = fallback.data;
    error = fallback.error;
  }
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const restaurantRows = (rows ?? []) as RestaurantRow[];
  const evidenceByRestaurant = await loadEvidenceByRestaurant(
    supabase,
    restaurantRows.map((row) => String(row.id))
  );
  const sentIds = userId
    ? await loadSentRestaurantIds(supabase, userId)
    : new Set<string>();
  const lastNewsletterAt = userId
    ? await loadLastNewsletterAt(supabase, userId)
    : null;

  const leads: TerritoryLead[] = [];
  for (const row of restaurantRows) {
    const openingEstimate = parseJson(row.opening_estimate_json);
    const leadAnalysis = parseJson(row.lead_analysis_json);
    const leadStatus = normalizeLeadStatus(openingEstimate?.lead_status);
    const displayEligible =
      (row as { display_eligible?: boolean }).display_eligible !== false;
    if (
      !isNewsletterEligible({
        leadStatus,
        displayEligible,
      })
    ) {
      continue;
    }

    const zipCode = String(row.zip_code ?? "");
    if (!zipMatchesTerritory(zipCode, subscriberZips)) continue;

    const evidence = evidenceByRestaurant.get(String(row.id)) ?? [];
    const officialFacts = extractOfficialFacts(evidence);
    const official = officialLicenseSummary(officialFacts);
    const createdAt = typeof row.created_at === "string" ? row.created_at : null;
    const latestActivityAt = computeLatestActivityAt({
      createdAt,
      updatedAt: typeof row.updated_at === "string" ? row.updated_at : null,
      signalsUpdatedAt:
        typeof row.signals_updated_at === "string"
          ? row.signals_updated_at
          : null,
      analysisGeneratedAt:
        typeof row.analysis_generated_at === "string"
          ? row.analysis_generated_at
          : null,
      evidenceTimes: evidence.flatMap((item) => [
        item.collected_at,
        item.updated_at,
      ]),
    });
    const operationalStatus = String(row.operational_status ?? "");
    const restaurantName =
      typeof row.restaurant_name === "string" ? row.restaurant_name : null;
    const scaleClass = classifyScale({
      restaurantName,
      scaleScope:
        (leadAnalysis?.scale_scope as string | undefined) ||
        (typeof row.ownership_type === "string" ? row.ownership_type : undefined),
    });
    const previouslySent = sentIds.has(String(row.id));
    const pick = scoreNewsletterPick({
      operationalStatus,
      previouslySent,
      scaleClass,
      restaurantName,
      hasOfficialFiling: officialFacts.length > 0,
    });

    leads.push({
      id: String(row.id),
      restaurantName: restaurantName ?? "Untitled lead",
      address: String(row.address ?? ""),
      city: String(row.city ?? ""),
      state: String(row.state ?? ""),
      zipCode,
      operationalStatus,
      leadStatus,
      createdAt,
      latestActivityAt,
      officialFacts,
      officialLicenseAt: official.officialLicenseAt,
      officialLicenseLabel: official.officialLicenseLabel,
      smartScore: pick.total,
      smartPick: pick.smartPick,
      previouslySent,
      displayEligible,
      category: categoryForLead({
        createdAt,
        latestActivityAt,
        lastNewsletterAt,
        operationalStatus,
      }),
      scaleClass,
    });
  }

  return NextResponse.json({
    leads,
    summary: {
      total: leads.length,
      smartPicks: leads.filter((lead) => lead.smartPick).length,
      newSinceLastNewsletter: leads.filter(
        (lead) => lead.category === "since_last_newsletter"
      ).length,
      updatedSinceLast: leads.filter(
        (lead) => lead.category === "updated_since_last"
      ).length,
    },
    meta: {
      userId: userId || null,
      zipCount: subscriberZips.length,
      lastNewsletterAt,
      backendNeeded: false,
    },
  });
}
