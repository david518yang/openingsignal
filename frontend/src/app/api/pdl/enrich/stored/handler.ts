import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { canReadLeads } from "@/lib/plan-access";
import { leadIdsInPlan, leadOutsidePlanResponse, resolvePlanZipScope } from "@/lib/plan-lead-scope";
import {
  readSavedEmails,
  readSavedPhones,
  type UserContactEnrichment,
} from "@/lib/contact-enrichment-access";
import {
  parsePersonNameForSearch,
  readContactMatchProvenance,
  readUnverifiedPossibleMatch,
} from "@/lib/people-search-match";
import { LOOKUP_RESULTS_TABLE, normalizeNameForMatch } from "../handler";

type JsonRecord = Record<string, unknown>;

const GRADES = new Set(["A", "B", "C", "D", "F"]);
const AGREEMENTS = new Set(["unanimous", "partial", "conflicting", "single_source"]);

// The person_key values the enrich route can store a lookup on this name
// under: the name itself, and the "Last, First" -> "First Last" form it also
// matches on. No looser fuzzy match: "John Smith" must never reveal a stored
// "Jane Smith" that this user did not unlock.
function storedKeysFor(personName: string): string[] {
  const keys = [
    normalizeNameForMatch(personName),
    normalizeNameForMatch(parsePersonNameForSearch(personName).display),
  ];

  return Array.from(new Set(keys.filter(Boolean)));
}

/** Display fields only. Never provider_response or the payer's ids. */
function storedContactFields(patch: JsonRecord): Partial<UserContactEnrichment> {
  const str = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);
  const phone = str(patch.phone);
  const email = str(patch.email);

  if (phone || email) {
    return {
      phone,
      email,
      phone_type: str(patch.phone_type),
      carrier: str(patch.carrier),
      carrier_type: str(patch.carrier_type),
      sources: Array.isArray(patch.sources) ? patch.sources.map(String) : [],
      confidence: typeof patch.confidence === "number" ? patch.confidence : null,
      retrieved_at: str(patch.retrieved_at),
      verification_grade: GRADES.has(String(patch.verification_grade))
        ? (patch.verification_grade as UserContactEnrichment["verification_grade"])
        : null,
      provider_agreement: AGREEMENTS.has(String(patch.provider_agreement))
        ? (patch.provider_agreement as UserContactEnrichment["provider_agreement"])
        : null,
      match_status: readContactMatchProvenance(patch.contact_match)?.status ?? null,
      phones: readSavedPhones(patch.phones),
      emails: readSavedEmails(patch.emails),
    };
  }

  // Only an unverified people-search hit: the panel labels it as such.
  const possible = readUnverifiedPossibleMatch(patch.unverified_possible_match);

  if (!possible) return {};

  return {
    retrieved_at: possible.retrieved_at || str(patch.retrieved_at),
    match_status: "unverified_possible_match",
    unverified_possible_match: possible,
  };
}

export interface StoredEnrichmentRouteDependencies {
  createServerClient?: typeof createServerClient;
  createServiceRoleClient?: () => SupabaseClient;
}

/**
 * GET ?restaurantId= : the stored paid contacts this user already unlocked on
 * a lead, for a current plan. Reads only; never charges a lookup. A user without
 * an unlock row gets nothing here and must go through POST /api/pdl/enrich.
 */
export function createStoredEnrichmentGetHandler(
  dependencies: StoredEnrichmentRouteDependencies = {}
) {
  const routeCreateServerClient = dependencies.createServerClient || createServerClient;

  const routeCreateServiceRoleClient =
    dependencies.createServiceRoleClient || (() => createServiceRoleClient());

  return async function GET(request: NextRequest) {
    const token = request.headers.get("authorization")?.replace("Bearer ", "");

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = routeCreateServerClient(token);

    const {
      data: { user },
    } = await supabase.auth.getUser(token);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select(
        "tier, team_id, subscription_status, subscription_cancel_at, unlimited_zipcodes, zipcodes, total_zips"
      )
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json({ error: "Failed to verify plan access" }, { status: 500 });
    }

    // Unlocks stay on the account, but open again only with a current plan.
    if (!(await canReadLeads(supabase, profile))) {
      return NextResponse.json({ error: "A current plan is required" }, { status: 403 });
    }

    const restaurantId = request.nextUrl.searchParams.get("restaurantId");

    if (!restaurantId) {
      return NextResponse.json({ error: "restaurantId is required" }, { status: 400 });
    }

    const zipScope = await resolvePlanZipScope(routeCreateServiceRoleClient, profile, user.email);

    // Contacts stay on the account, but a metro plan opens them only in its metros.
    if (zipScope) {
      try {
        const inPlan = await leadIdsInPlan({ leads: routeCreateServiceRoleClient(), zipScope }, [restaurantId]);

        if (inPlan.length === 0) return leadOutsidePlanResponse();
      } catch {
        return NextResponse.json({ error: "Failed to verify plan access" }, { status: 500 });
      }
    }

    // Prod has only id/user_id/restaurant_id/person_name/created_at here.
    const { data: unlockRows, error: unlockError } = await supabase
      .from("user_contact_enrichments")
      .select("person_name, created_at")
      .eq("user_id", user.id)
      .eq("restaurant_id", restaurantId);

    if (unlockError) {
      console.error("[ContactEnrichment] Unlock read failed:", unlockError.message);

      return NextResponse.json({ error: "Failed to load contact access" }, { status: 500 });
    }

    const names = Array.from(
      new Set(
        ((unlockRows || []) as Array<{ person_name?: unknown }>)
          .map((row) => String(row.person_name || "").trim())
          .filter(Boolean)
      )
    );

    // A row means this user already unlocked that person.
    const enrichments: UserContactEnrichment[] = names.map((person_name) => ({
      person_name,
      has_direct_contact: true,
    }));

    if (enrichments.length === 0) {
      return NextResponse.json({ enrichments });
    }

    try {
      const { data, error } = await routeCreateServiceRoleClient()
        .from(LOOKUP_RESULTS_TABLE)
        .select("person_key, person_patch")
        .eq("restaurant_id", restaurantId)
        .in("person_key", Array.from(new Set(names.flatMap(storedKeysFor))));

      if (error) throw new Error(error.message);

      const patches = new Map<string, JsonRecord>();

      for (const row of (data || []) as Array<{ person_key?: unknown; person_patch?: unknown }>) {
        if (row.person_patch && typeof row.person_patch === "object") {
          patches.set(String(row.person_key), row.person_patch as JsonRecord);
        }
      }

      for (const enrichment of enrichments) {
        const key = storedKeysFor(enrichment.person_name).find((k) => patches.has(k));

        if (key) Object.assign(enrichment, storedContactFields(patches.get(key)!));
      }
    } catch (error) {
      // Same as before this route: unlocked names without stored values.
      console.error(
        "[ContactEnrichment] Stored lookup read failed:",
        error instanceof Error ? error.message : error
      );
    }

    return NextResponse.json({ enrichments });
  };
}

export const getStoredEnrichments = createStoredEnrichmentGetHandler();
