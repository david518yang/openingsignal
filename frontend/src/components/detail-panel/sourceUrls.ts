/**
 * Source URL reconstruction.
 *
 * For each evidence source, return a public URL the user can click to view
 * the canonical record on the issuing agency's portal — using only fields
 * we already store. Returns `null` when no public URL is possible.
 *
 * This helper is the single source of truth for "where does this record
 * live online" — the cards call into it instead of templating ad-hoc.
 *
 * A missing license URL stays absent. Never infer the issuing state or
 * construct a record URL from a license number alone.
 */

import { portalLabel } from "@/components/detail-panel/evidenceSourceBuckets";
import {
  isFakeCaAbcLookupUrl,
  isIndianaAtcHubUrl,
  isIndianaAtcRecord,
  isIndianaMyLicenseDetailsUrl,
  isIndianaMyLicenseSearchUrl,
  withHubOmit,
} from "@/components/detail-panel/indianaAtc";
import {
  articleHostFromUrl,
  articleSourceLabel,
  isGenericArticleSourceLabel,
} from "@/lib/article-source";
import { isPrivatePressUrl } from "@/lib/private-press";
import { customerSourceUrl } from "@/lib/customer-source-links";

import { evidenceStateName, jurisdictionAllowsUrl } from "@/lib/evidence-jurisdiction";

type Json = Record<string, unknown>;

function asString(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function resolveAgencyPath(url: string): string {
  // Atlanta Accela stores root-relative record links. Resolve only its
  // known agency path, never against the customer's OpeningSignal page.
  return /^\/ATLANTA_GA\/Cap\//i.test(url)
    ? `https://aca-prod.accela.com${url}`
    : url;
}

const MSDH_SEARCH_RE = /^https?:\/\/apps\.msdh\.ms\.gov\/food\/ComplaintSearch\.aspx\/?$/i;

/** Mississippi MSDH food search is a bare form page: it shows no record.
 * Its result grid takes the same filters as GET params, and name + ZIP
 * returns the one facility (name matches as a prefix, so "Vibez" finds
 * "Vibez LLC"). Upgrade the stored search URL to that filtered grid. */
export function msdhRecordUrl(url: string, record: Json | null | undefined): string {
  if (!MSDH_SEARCH_RE.test(url.trim())) return url;
  const zip = asString(record?.zip_code)?.match(/^\d{5}/)?.[0];
  const names = Array.isArray(record?.facility_names) ? record?.facility_names : [];

  const name =
    asString(names[0]) ??
    asString(record?.business_name) ??
    asString(record?.restaurant_name) ??
    asString(record?.name);

  if (!zip || !name) return url;
  const params = new URLSearchParams({ s_FacilityName: name, s_FacilityZip: zip });

  return `https://apps.msdh.ms.gov/food/ComplaintGrid.aspx?${params.toString()}`;
}

/* ─────────────────────────────────────────────────────────────────────
 *  Per-source URL templates
 *  ───────────────────────────────────────────────────────────────────── */

/** Every state uses its own issuing system. Only use URLs actually stored
 * with the evidence; a license number alone cannot establish a public link. */
export function abcLicenseUrl(license: Json): string | null {
  for (const key of ["source_record_url", "details_url", "detail_url", "url", "source_url", "source_portal_url"]) {
    const stored = customerSourceUrl(license[key]);

    if (!stored || isPrivatePressUrl(stored) || !jurisdictionAllowsUrl(license, stored)) continue;
    const usable = withHubOmit(stored, license);

    if (usable) return usable;
  }

  return null;
}

/** California Secretary of State — no public per-record deep link. Search
 *  page is useless filler, so we return null. UI shows the entity name. */
export function caSosUrl(_record: Json): string | null {
  return null;
}

/** LA County FBN — no per-filing deep link. */
export function fbnFilingUrl(_record: Json): string | null {
  return null;
}

function asDigitString(v: unknown): string | null {
  if (typeof v === "string") {
    const text = v.trim();

    return /^\d+$/.test(text) ? text : null;
  }

  if (typeof v === "number" && Number.isFinite(v) && Number.isSafeInteger(v)) {
    return String(v);
  }

  return null;
}

/** Google Maps — `place_id` or `cid` give a stable maps URL. */
export function googleMapsUrl(record: Json): string | null {
  if (record.found === false || record.found === "false") return null;

  if (asString(record.invalidated_reason)) return null;

  const stored = [record.google_maps_url, record.url, record.maps_url]
    .map(customerSourceUrl).find((url): url is string => Boolean(url));

  if (stored) return stored;
  const placeId = asString(record.place_id);

  if (placeId) return `https://www.google.com/maps/place/?q=place_id:${placeId}`;
  const cid = asDigitString(record.cid);

  if (cid) return `https://www.google.com/maps?cid=${encodeURIComponent(cid)}`;

  const query = [
    asString(record.name) ?? asString(record.title) ?? asString(record.business_name),
    asString(record.address) ?? asString(record.formatted_address),
  ].filter(Boolean).join(" ");

  if (query) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

  return null;
}

/** Yelp — `url` if stored, else build from `slug`. */
export function yelpListingUrl(record: Json): string | null {
  const stored = customerSourceUrl(record.url);

  if (stored) return stored;
  const slug = asString(record.slug);

  return slug ? `https://www.yelp.com/biz/${encodeURIComponent(slug)}` : null;
}

/** Health inspection — no per-facility deep link without IDs we don't store. */
export function healthInspectionUrl(_record: Json): string | null {
  return null;
}

/** Building permits — no public per-permit deep link works on Tyler EnerGov
 *  (every #/permit/<num> URL redirects to the SSO login page) or Burbank
 *  CCPA (session-bound doc IDs). The only valid case is when the scraper
 *  stored an explicit per-record URL on the row. */
export function buildingPermitUrl(permit: Json): string | null {
  const arr = permit.source_record_urls;

  if (Array.isArray(arr) && arr.length > 0 && typeof arr[0] === "string") {
    return arr[0];
  }

  return (
    asString(permit.url) ??
    asString(permit.permit_url) ??
    asString(permit.detail_url)
  );
}

/** Business license — almost no portal exposes a real per-record URL.
 *  HdL, Tyler EnerGov, LA City NAICS, Anaheim, etc. all 404 / SSO-redirect
 *  on per-record paths. We only return a URL if the row has an explicit
 *  one (rare). UI shows the license number text; users can paste it into
 *  the relevant portal manually. */
export function businessLicenseUrl(record: Json): string | null {
  return (
    asString(record.url) ??
    asString(record.license_url) ??
    asString(record.details_url) ??
    null
  );
}

/** Plan check — no per-record URL. */
export function planCheckUrl(_record: Json): string | null {
  return null;
}

/** LA City Planning hearing notice PDF. */
export function laCityPlanningHearingUrl(record: Json): string | null {
  return (
    asString(record.hearing_doc_url) ??
    asString(toRecordValue(record.primary_document)?.hearing_doc_url) ??
    null
  );
}

function toRecordValue(value: unknown): Json | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Json)
    : null;
}

/** LA City CUB / zoning entitlement — no stable per-case deep link. */
export function cubEntitlementUrl(_record: Json): string | null {
  return null;
}

/** CEQAnet — already stores `portal_url`. */
export function ceqaCupUrl(record: Json): string | null {
  return asString(record.portal_url);
}

/** Burbank Planning caselog — daily-refreshed PDF. Document-level only,
 *  not per-case. We expose it because the PDF IS the authoritative source
 *  (a human can ctrl-F for the project number). */
export function planningEntitlementUrl(record: Json): string | null {
  return (
    asString(record.biweekly_report_url) ??
    asString(record.source_caselog_pdf_url) ??
    asString(record.source_active_projects_url) ??
    null
  );
}

/** Burbank EconDev press release. */
export function burbankEconDevUrl(record: Json): string | null {
  return asString(record.source_url);
}

/** Media feed — article URL. */
export function mediaFeedUrl(record: Json): string | null {
  const url =
    asString(record.article_url) ??
    asString(record.url) ??
    asString(record.source_url) ??
    asString(record.link);

  if (url && isPrivatePressUrl(url)) return null;

  return url;
}

/** Instagram. */
export function instagramUrl(record: Json): string | null {
  const direct =
    asString(record.url) ??
    asString(record.profile_url) ??
    asString(record.post_url) ??
    asString(record.handle_url);

  if (direct) return direct;
  const handle = (asString(record.handle) ?? "").replace(/^@/, "");

  return handle ? `https://www.instagram.com/${encodeURIComponent(handle)}/` : null;
}

/** SD DEH permit — no public per-record URL. The `gate_url` field is the
 *  agent's gate-check (the business's external website), not a permit
 *  page; mislabelling it "SD DEH" misrepresents the source. */
export function sdDehUrl(_record: Json): string | null {
  return null;
}

/** Hyland portals (Burbank CCPA / similar). */
export function ccpaPortalUrl(_record: Json): string | null {
  return null;
}

/* ─────────────────────────────────────────────────────────────────────
 *  Dispatcher
 *  ───────────────────────────────────────────────────────────────────── */

/**
 * Return the best public URL to view a single record from a given source.
 * `record` is either an item out of an array (e.g. one entry of
 * `permits[]`) OR the full evidence raw_data object — both are tried.
 */
function resolveSourceRecordUrl(source: string, record: Json | null | undefined): string | null {
  if (!record) return null;

  if (source.split(":")[0] === "abc_licenses") return abcLicenseUrl(record);

  // Austin's source_url is the public-data feed. Prefer the direct ABC page
  // that is nested in the exact permit record when one is present.
  if (source.split(":", 1)[0].trim().toLowerCase() === "tx_austin_building_permit") {
    const nestedPermit = toRecordValue(record.record);
    const link = toRecordValue(record.link) ?? toRecordValue(nestedPermit?.link);
    const direct = customerSourceUrl(asString(link?.url));

    if (direct) {
      try {
        const parsed = new URL(direct);

        if (
          parsed.protocol === "https:" &&
          parsed.hostname.toLowerCase() === "abc.austintexas.gov" &&
          parsed.pathname.startsWith("/web/permit/")
        ) {
          return direct;
        }
      } catch {
        // Continue to the stored official data URL when the direct link is malformed.
      }
    }
  }

  // 1) If the record/raw_data carries a self-referential URL field, prefer it.
  for (const candidate of [record.source_record_url, record.detail_url, record.url,
    record.source_url, record.source_portal_url]) {
    const raw = asString(candidate);
    const stored = raw ? msdhRecordUrl(raw, record) : null;

    if (!stored || !customerSourceUrl(resolveAgencyPath(stored)) ||
      isPrivatePressUrl(stored) || !jurisdictionAllowsUrl(record, resolveAgencyPath(stored))) continue;
    const usable = withHubOmit(resolveAgencyPath(stored), record);

    if (usable) return usable;

    // Dead ATC hub, generic MyLicense search, expiring Details GUID, or a
    // CA ABC lookup with a non-CA number: do not fall through to a templated
    // abc.ca.gov URL or mint Details.aspx?result=.
    if (
      isIndianaAtcHubUrl(stored) ||
      isIndianaMyLicenseSearchUrl(stored) ||
      isIndianaMyLicenseDetailsUrl(stored) ||
      isFakeCaAbcLookupUrl(stored)
    ) {
      return null;
    }
  }

  // 2) Source-specific dispatch.
  switch (source) {
    case "abc_licenses":
      return abcLicenseUrl(record);
    case "ca_sos":
    case "ca_sos_filing":
      return caSosUrl(record);
    case "fbn_filing":
      return fbnFilingUrl(record);
    case "google_maps":
    case "google_maps_manual":
      return googleMapsUrl(record);
    case "yelp_listing":
    case "yelp_listing:v9_overlay":
    case "yelp_listing:v12_overlay":
      return yelpListingUrl(record);
    case "health_inspection":
      return healthInspectionUrl(record);
    case "building_permits":
      return buildingPermitUrl(record);
    case "business_license":
      return businessLicenseUrl(record);
    case "plan_check":
      return planCheckUrl(record);
    case "cub_entitlement":
      return cubEntitlementUrl(record);
    case "ceqa_cup":
      return ceqaCupUrl(record);
    case "planning_entitlement":
    case "la_city_planning_case":
    case "gov_decision_letter":
    case "glendale_decision_letter":
    case "gov_record":
      return (
        asString(record.source_url) ??
        asString(record.url) ??
        (Array.isArray(record.document_urls)
          ? asString(record.document_urls[0])
          : null) ??
        (Array.isArray(record.pdf_urls) ? asString(record.pdf_urls[0]) : null) ??
        (Array.isArray(record.index_urls) ? asString(record.index_urls[0]) : null) ??
        planningEntitlementUrl(record)
      );
    case "la_city_planning_hearing":
      return laCityPlanningHearingUrl(record);
    case "burbank_econdev":
      return burbankEconDevUrl(record);
    case "burbank_pdf":
      // Migrating to business_license — fall through to that template.
      return businessLicenseUrl({ ...record, source_portal: "burbank_pdf" });
    case "bakersfield_pdf":
      return businessLicenseUrl({ ...record, source_portal: "bakersfield_pdf" });
    case "media_feed":
      return mediaFeedUrl(record);
    case "instagram":
    case "instagram_analysis":
    case "instagram_community_feed":
    case "instagram_analysis:v9_overlay":
    case "instagram_analysis:v12_overlay":
      return instagramUrl(record);
    case "sd_deh_permit":
      return sdDehUrl(record);
    case "pv_blogs":
      return asString(record.source_url);
    case "web_research":
    case "web_search":
    case "gemini_audit":
    case "dead_audit_gemini_v1":
      // These store URL arrays — caller should iterate; first one is OK as fallback.
      const arr =
        (record.results as Array<{ link?: string; url?: string }> | undefined) ??
        (record.sources as Array<{ url?: string }> | undefined) ??
        (record.key_urls as string[] | undefined) ??
        (record.urls as string[] | undefined);

      if (Array.isArray(arr) && arr.length > 0) {
        const first = arr[0];

        if (typeof first === "string") return first;

        if (first && typeof first === "object") {
          return asString((first as Record<string, unknown>).link) ??
                 asString((first as Record<string, unknown>).url);
        }
      }

      return null;
    default:
      return null;
  }
}

/** Apply the same safety and jurisdiction guard to every dispatcher branch. */
export function sourceRecordUrl(source: string, record: Json | null | undefined): string | null {
  if (!record) return null;
  const url = resolveSourceRecordUrl(source, record);
  const customerUrl = customerSourceUrl(url);

  if (!customerUrl || !jurisdictionAllowsUrl(record, customerUrl)) return null;

  return withHubOmit(customerUrl, record);
}

/**
 * Prefer `sourceRecordUrl`, then extra stored keys, then omit dead hubs /
 * fake CA ABC lookups on whatever resolved. Used by bucketed cards and the
 * bucketed timeline so they cannot re-introduce a hub `source_url`.
 */
export function resolvedPublicRecordUrl(
  source: string,
  record: Json | null | undefined,
  extras: readonly unknown[] = []
): string | null {
  if (!record) return null;
  const primary = sourceRecordUrl(source, record);

  if (primary) return primary;

  for (const extra of extras) {
    const extraText = asString(extra);
    const text = extraText ? msdhRecordUrl(extraText, record) : null;

    if (!text || !customerSourceUrl(resolveAgencyPath(text)) || isPrivatePressUrl(text) || !jurisdictionAllowsUrl(record, resolveAgencyPath(text))) continue;
    const usable = withHubOmit(resolveAgencyPath(text), record);

    if (usable) return usable;
  }

  return null;
}

/** Human-readable label for the source — for "View on [LABEL] ↗" link text.
 *
 *  The backend stamps `agency` on every evidence row at the write chokepoint
 *  (`scripts/lib/evidence_agency.py`): the exact issuing body when it knows one
 *  ("Chicago Department of Public Health"), otherwise the normalized DEPARTMENT
 *  ("Health Department") from a closed vocabulary of eight. Rendering that is
 *  the whole job — a market that launches tomorrow labels correctly with no
 *  change here, which the per-city `case` arms below could never do.
 *
 *  Those arms stay for rows written before the stamp existed. They are a
 *  backstop, not the path.
 *
 *  Only 10% of prod evidence carries the stamp today, so most rows reach the
 *  bottom of the switch. That default used to hand back the scraper's own slug
 *  with the underscores swapped for spaces, which is how a paying customer came
 *  to read "View on serper name web", "View on health plan check" and "View on
 *  google maps:scc overlay 20260724". `portalLabel` already knows how to name
 *  the place a record lives — the link URL included — so the default asks it
 *  instead of inventing a second, worse answer. */
export function sourceLabel(
  source: string,
  record?: Json | null,
  url?: string | null
): string {
  // Historical DBA stamps name the source family, not the issuing state.
  // Colorado's SOS publishes trade names; it is not a county-clerk record.
  const portal = (asString(record?.source_portal) ?? "").toLowerCase();

  if (source.split(":")[0] === "fbn_filing" && (
    /^co_sos(?:_|$)/.test(portal) || record?.catalog_key === "co_sos_trade_names"
  )) return "Colorado Secretary of State";
  const stamped = asString(record?.agency);

  if (stamped) return stamped;

  switch (source) {
    case "abc_licenses": {
      if (isIndianaAtcRecord(record ?? null, url)) return "Indiana ATC";
      const portal = (asString(record?.source_portal) ?? "").toLowerCase();

      if (portal.includes("ny_state_sla") || portal.includes("nys_sla")) {
        return "NY State Liquor Authority";
      }

      const state = evidenceStateName(record ?? {});

      if (state === "California") return "California ABC";

      return state ? `${state} Alcohol Licensing` : "Alcohol Licensing";
    }

    case "ca_sos":
    case "ca_sos_filing": return "CA Secretary of State";
    case "fbn_filing": return "LA County FBN";
    case "google_maps":
    case "google_maps_manual": return "Google Maps";
    case "yelp_listing":
    case "yelp_listing:v9_overlay":
    case "yelp_listing:v12_overlay": return "Yelp";
    case "health_inspection": {
      const j = (asString(record?.jurisdiction) ?? "").toLowerCase();

      if (j.includes("la")) return "LA County Public Health";

      if (j.includes("orange")) return "OC Food Info";

      if (j.includes("san diego")) return "SD County DEH";

      if (j.includes("kern")) return "Kern Public Health";

      return "Health Department";
    }

    case "building_permits": {
      const portal = (asString(record?.source_portal) ?? "").toLowerCase();

      if (portal.includes("chino_hills")) return "Chino Hills EnerGov";

      if (portal.includes("glendale")) return "Glendale EnerGov";

      if (portal.includes("west_hollywood") || portal.includes("weho")) return "WeHo EnerGov";

      if (portal.includes("burbank")) return "Burbank Public Access";

      if (portal.includes("kern")) return "Kern Accela";

      if (portal.includes("ladbs")) return "LA DBS";

      return "Building Department";
    }

    case "business_license": {
      const portal = (asString(record?.source_portal) ?? "").toLowerCase();
      const hdl = portal.match(/^([a-z_]+)_hdl$/);

      if (hdl) {
        const city = hdl[1].replace(/_/g, " ");

        return `${city.replace(/\b\w/g, c => c.toUpperCase())} Business License`;
      }

      switch (portal) {
        case "glendale_energov": return "Glendale Business License";
        case "costa_mesa_energov": return "Costa Mesa Business License";
        case "lacanada_energov": return "La Cañada Business License";
        case "epicla_energov": return "EPICLA";
        case "anaheim_business_license": return "Anaheim Business License";
        case "long_beach_arcgis_business_licenses": return "Long Beach Business License";
        case "pasadena_new_business_listings": return "Pasadena Business License";
        case "burbank_pdf": return "Burbank Business License";
        case "bakersfield_pdf": return "Bakersfield Business License";
        case "la_city_naics": return "LA City Business License";
      }

      return asString(record?.city_portal)?.replace(".hdlgov.com", " Business License") ??
             "Business License";
    }

    case "plan_check": return "Plan Check (Accela)";
    case "cub_entitlement": return "LA City Planning";
    case "la_city_planning_case": return "LA City Planning";
    case "la_city_planning_hearing": return "LA City Planning Hearing";
    case "ceqa_cup": return "CEQAnet";
    case "sd_county_deh_aca": return "SD County DEH (Accela)";
    case "sb_county_official": return "SB County DPH";
    case "sd_city_dev_permit": return "SD City Building Permit";
    case "chula_vista_building": return "Chula Vista Building";
    case "chula_vista_planning": return "Chula Vista Planning";
    case "anaheim_planning": return "Anaheim Planning";
    case "planning_entitlement": {
      const j = (asString(record?.jurisdiction) ?? asString(record?.city) ?? "").toLowerCase();

      if (j.includes("glendale")) return "Glendale Planning";

      if (j.includes("burbank")) return "Burbank Planning";

      return j ? `${j.replace(/\b\w/g, (c) => c.toUpperCase())} Planning` : "Planning Entitlement";
    }

    case "gov_decision_letter":
    case "glendale_decision_letter":
    case "gov_record": {
      const j = (asString(record?.jurisdiction) ?? asString(record?.city) ?? "").toLowerCase();

      if (j.includes("glendale")) return "Glendale Decision Letter";

      return j
        ? `${j.replace(/\b\w/g, (c) => c.toUpperCase())} Decision Letter`
        : "Decision Letter";
    }

    case "burbank_econdev": return "Burbank Economic Development";
    case "burbank_pdf": return "Burbank Business License";
    case "media_feed": {
      const articleUrl =
        asString(record?.article_url) ??
        asString(record?.source_url) ??
        asString(record?.url) ??
        url;

      const named = articleSourceLabel({
        url: articleUrl,
        feedSource: asString(record?.feed_source),
        publication: asString(record?.publication),
        publisher: asString(record?.publisher),
        outlet: asString(record?.outlet),
        source: asString(record?.source),
      });

      if (named) return named;
      const host = articleHostFromUrl(articleUrl);

      if (host) return host;

      const outlet =
        asString(record?.feed_source) ??
        asString(record?.publication) ??
        asString(record?.publisher) ??
        asString(record?.outlet);

      if (outlet && !isGenericArticleSourceLabel(outlet)) {
        return outlet
          .split(/[_\s-]+/)
          .filter(Boolean)
          .map((token) =>
            token.length <= 3
              ? token.toUpperCase()
              : token.charAt(0).toUpperCase() + token.slice(1)
          )
          .join(" ");
      }

      return "Press";
    }

    case "instagram":
    case "instagram_analysis":
    case "instagram_community_feed": return "Instagram";
    case "sd_deh_permit": return "SD DEH";
    case "pv_blogs": return "Blog";
    case "web_research": return "Web Search";
    case "web_search": return "Web Search";
    default: return portalLabel(source, record as Record<string, unknown> | null, url);
  }
}
