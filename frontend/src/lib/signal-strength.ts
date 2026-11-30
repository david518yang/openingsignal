import { Restaurant } from './api';
import { getGoogleMapsUrl, hasStreetAddress } from './location-quality';
import {
  extractSocialHandle,
  normalizeInstagramHandle as normalizeInstagramSocialHandle,
  socialUrlKind,
} from './social-links';
import { isRestaurantOpeningWithinDays } from './opening-estimate';
import {
  formatRestaurantSignalLabel,
  getRestaurantSignalStatus,
  restaurantSignalMatches,
} from './restaurant-signals';

export type SignalStrength = 'detected' | 'emerging' | 'developing' | 'imminent' | 'ready';

export interface SignalSource {
  id: string;
  name: string;
  icon: string;
  present: boolean;
  score: number;
  status?: string;
  details?: string;
  // Additional data for expandable sections
  rating?: number;
  reviewCount?: number;
  rawData?: any[];
  isOperational?: boolean;
  url?: string;
}

export interface SignalBreakdown {
  overall: SignalStrength;
  score: number;
  signals: SignalSource[];
}

const WEIGHTS = {
  googleMaps: 15,
  caSos: 20,
  abcLicense: 10,
  healthInspection: 15,
  buildingPermit: 15,
  cubEntitlement: 12,
  instagram: 10,
  yelp: 10,
  website: 5,
};

function toBooleanFlag(value: unknown): boolean {
  if (typeof value === "boolean") return value;

  if (typeof value === "number") return value === 1;

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();

    return ["true", "1", "yes", "y", "on"].includes(normalized);
  }

  return false;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function normalizedToken(value: unknown): string {
  return typeof value === "string"
    ? value.trim().toLowerCase().replace(/[\s-]+/g, "_")
    : "";
}

function hasTrueFlag(record: Record<string, unknown>, keys: string[]): boolean {
  return keys.some((key) => record[key] === true);
}

function hasExplicitFalseMatch(record: Record<string, unknown>, keys: string[]): boolean {
  return keys.some((key) => record[key] === false);
}

function hasMisleadingListingVerdict(record: Record<string, unknown>): boolean {
  const verdict = [
    record.verdict,
    record.match_verdict,
    record.listing_verdict,
    record.relationship,
    record.classification,
    record.match_status,
  ]
    .map(normalizedToken)
    .find(Boolean);

  if (!verdict) return false;

  return [
    "predecessor",
    "closed_predecessor",
    "different_tenant",
    "host_venue",
    "suite_mismatch",
    "no_match",
    "mismatch",
    "match_closed",
  ].some((term) => verdict.includes(term));
}

function isOfficialGoogleMapsRecord(record: Record<string, unknown> | null | undefined): boolean {
  if (!record) return false;

  if (record.found === false || record.found === "false") return false;

  if (typeof record.invalidated_reason === "string" && record.invalidated_reason.trim()) return false;

  if (record.found !== true && !record.place_id && !record.cid) return false;

  const status = normalizedToken(record.business_status);

  if (status === "closed_permanently" || status === "closed_temporarily") {
    return false;
  }

  if (
    hasTrueFlag(record, [
      "city_mismatch",
      "address_mismatch",
      "name_mismatch",
      "is_predecessor",
      "predecessor",
      "closed_predecessor",
      "is_closed_predecessor",
      "different_tenant",
      "is_different_tenant",
      "host_venue",
    ])
  ) {
    return false;
  }

  if (
    hasExplicitFalseMatch(record, [
      "matches_lead",
      "lead_match",
      "is_match",
      "name_matches",
      "address_matches",
      "same_business",
      "official_match",
    ])
  ) {
    return false;
  }

  return !hasMisleadingListingVerdict(record);
}

function isOfficialYelpRecord(record: Record<string, unknown> | null | undefined): boolean {
  if (!record) return false;

  if (normalizedToken(record.verdict) !== "match_open") return false;

  if (record.addresses_match === false || record.name_matches === false) return false;
  const closedStatus = normalizedToken(record.closed_status);

  return !closedStatus || closedStatus === "open";
}

function normalizeUrl(value: unknown): string | null {
  if (!isString(value)) return null;
  const trimmed = value.trim();

  if (!trimmed) return null;

  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)) return trimmed;

  if (trimmed.startsWith("//")) return `https:${trimmed}`;

  return `https://${trimmed}`;
}

function normalizeInstagramHandle(value: unknown): string | null {
  if (!isString(value)) return null;
  const trimmed = value.trim();

  if (!trimmed) return null;

  // URLs only yield a handle when they point at a profile — post/reel
  // URLs carry a content shortcode in the path, not a username.
  if (/^(https?:)?\/\//i.test(trimmed) || /instagram\.com\//i.test(trimmed)) {
    const handle = extractSocialHandle("instagram", trimmed);

    return handle ? `@${handle}` : null;
  }

  const handle = normalizeInstagramSocialHandle(trimmed);

  return handle ? `@${handle}` : null;
}

function getSignalValue<T>(
  restaurant: Restaurant,
  key: string
): T | undefined {
  const record = restaurant as unknown as Record<string, unknown>;

  return record[key] as T | undefined;
}

function getLeadAnalysis(restaurant: Restaurant): Record<string, unknown> | null {
  const lead = getSignalValue<unknown>(restaurant, "lead_analysis_json");

  if (!lead) return null;

  if (typeof lead === "object") return lead as Record<string, unknown>;

  if (!isString(lead)) return null;

  try {
    const parsed = JSON.parse(lead);

    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function buildWebPresenceFromRowSignals(restaurant: Restaurant) {
  const leadAnalysis = getLeadAnalysis(restaurant);
  const signalInstagram = toBooleanFlag(getSignalValue<boolean>(restaurant, "signal_instagram"));
  const signalFacebook = toBooleanFlag(getSignalValue<boolean>(restaurant, "signal_facebook"));
  const signalYelp = toBooleanFlag(getSignalValue<boolean>(restaurant, "signal_yelp"));

  const leadInstagram = normalizeInstagramHandle(leadAnalysis?.instagram);

  const leadFacebook = isString(leadAnalysis?.facebook)
    ? leadAnalysis.facebook.trim() || null
    : null;

  const leadYelp = isString(leadAnalysis?.yelp) ? leadAnalysis?.yelp.trim() || null : null;
  const leadWebsite = normalizeUrl(leadAnalysis?.website);

  const socialMedia: Record<string, { url?: string; handle?: string }> = {};

  if (signalInstagram && !leadInstagram) {
    socialMedia.instagram = { handle: "Instagram" };
  } else if (leadInstagram) {
    socialMedia.instagram = { handle: leadInstagram };
  }

  if (signalFacebook && !leadFacebook) {
    socialMedia.facebook = { handle: "Facebook" };
  } else if (leadFacebook) {
    socialMedia.facebook = { handle: leadFacebook };
  }

  if (signalYelp && !leadYelp) {
    socialMedia.yelp = { handle: "Yelp" };
  } else if (leadYelp) {
    socialMedia.yelp = { handle: leadYelp };
  }

  const hasLeadHandleOnly =
    !Object.keys(socialMedia).length && (signalInstagram || signalFacebook || signalYelp);

  if (hasLeadHandleOnly) {
    // Preserve intent for visible social indicators even without explicit handles.
    if (signalInstagram && !socialMedia.instagram) {
      socialMedia.instagram = { handle: "Instagram" };
    }

    if (signalFacebook && !socialMedia.facebook) {
      socialMedia.facebook = { handle: "Facebook" };
    }

    if (signalYelp && !socialMedia.yelp) {
      socialMedia.yelp = { handle: "Yelp" };
    }
  }

  const officialWebsite = leadWebsite
    ? { url: leadWebsite, title: "Official Website" }
    : null;

  if (
    !officialWebsite &&
    !Object.keys(socialMedia).length
  ) {
    return null;
  }

  return {
    social_media: socialMedia,
    official_website: officialWebsite,
  };
}

function looksLikeWebPresence(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;

  return Object.prototype.hasOwnProperty.call(value, "social_media") ||
    Object.prototype.hasOwnProperty.call(value, "official_website") ||
    Object.prototype.hasOwnProperty.call(value, "news_articles") ||
    Object.prototype.hasOwnProperty.call(value, "delivery_apps");
}

function getWebPresence(restaurant: Restaurant) {
  const evidence = restaurant.evidence as any;

  if (evidence && typeof evidence === "object") {
    const webPresence = evidence.web_presence;

    if (webPresence !== undefined) {
      return webPresence;
    }

    if (looksLikeWebPresence(evidence)) {
      return evidence;
    }
  }

  return buildWebPresenceFromRowSignals(restaurant);
}

function evaluateGoogleMaps(restaurant: Restaurant): SignalSource {
  const gmaps = (restaurant.evidence as any)?.google_maps as Record<string, unknown> | undefined;

  // Extract closed businesses at address data (handle both singular and plural keys)
  const closedBusinessesRaw = gmaps?.closed_business_at_address || gmaps?.closed_businesses_at_address;

  const closedBusinesses =
    closedBusinessesRaw && typeof closedBusinessesRaw === "object"
      ? (closedBusinessesRaw as Record<string, unknown>)
      : null;

  const closedBusinessList = Array.isArray(closedBusinesses?.businesses)
    ? closedBusinesses.businesses
    : [];

  const hasClosedBusinessData =
    closedBusinesses?.detected === true && closedBusinessList.length > 0;

  if (!gmaps) {
    return {
      id: 'googleMaps',
      name: 'Google Maps',
      icon: 'MapPin',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  if (!isOfficialGoogleMapsRecord(gmaps)) {
    return {
      id: 'googleMaps',
      name: 'Google Maps',
      icon: 'MapPin',
      present: false,
      score: 0,
      status: hasClosedBusinessData ? 'Prior closure only' : 'Not listed',
      rawData: hasClosedBusinessData && closedBusinesses ? [{
        type: 'closed_businesses',
        ...closedBusinesses,
      }] : undefined,
    };
  }

  const rating =
    typeof gmaps.rating === "number"
      ? gmaps.rating
      : typeof gmaps.rating === "string"
        ? Number(gmaps.rating)
        : null;

  const reviewCount =
    typeof gmaps.user_rating_count === "number"
      ? gmaps.user_rating_count
      : typeof gmaps.user_rating_count === "string"
        ? Number(gmaps.user_rating_count)
        : null;

  const businessStatus = typeof gmaps.business_status === "string" ? gmaps.business_status : null;
  const isOperational = businessStatus?.toUpperCase() === 'OPERATIONAL';

  // Only consider it a real listing if there's actual Places API business data
  // (not just a place_id which could be residential)
  const hasRealListing = isOperational || rating || reviewCount;

  // Generate Google Maps URL - prefer verified Google identity, then a real street address.
  let mapsUrl: string | undefined =
    getGoogleMapsUrl(
      gmaps,
      typeof gmaps.name === "string" ? gmaps.name : restaurant.restaurant_name || ""
    ) ?? undefined;

  if (
    !mapsUrl &&
    restaurant.address &&
    hasStreetAddress(
      restaurant.address,
      restaurant.city,
      restaurant.state,
      restaurant.zip_code
    )
  ) {
    mapsUrl = `https://maps.google.com/?q=${encodeURIComponent(restaurant.address)}`;
  }

  // If no real lead listing but a predecessor closure exists, keep it out of
  // opening strength. The evidence card can explain turnover separately.
  if (!hasRealListing && hasClosedBusinessData) {
    return {
      id: 'googleMaps',
      name: 'Google Maps',
      icon: 'MapPin',
      present: false,
      score: 0,
      status: 'Prior closure only',
      rawData: closedBusinesses ? [{
        type: 'closed_businesses',
        ...closedBusinesses,
      }] : undefined,
    };
  }

  if (!hasRealListing) {
    // No actual business data from Places API
    return {
      id: 'googleMaps',
      name: 'Google Maps',
      icon: 'MapPin',
      present: false,
      score: 0,
      status: 'Not listed',
    };
  }

  let score = 50;
  const details: string[] = [];

  if (rating !== null && rating >= 4.0) {
    score += 25;
    details.push(`${rating}/5`);
  } else if (rating !== null) {
    details.push(`${rating}/5`);
  }

  if (reviewCount !== null && reviewCount > 10) {
    score += 25;
    details.push(`${reviewCount} reviews`);
  } else if (reviewCount !== null) {
    details.push(`${reviewCount} reviews`);
  }

  if (isOperational) {
    score = Math.min(100, score + 10);
  }

  // Determine status
  let status = 'Has reviews';

  if (isOperational) {
    status = 'Operational';
  }

  return {
    id: 'googleMaps',
    name: 'Google Maps',
    icon: 'MapPin',
    present: true,
    score: Math.min(100, score),
    status,
    details: details.length > 0 ? details.join(' | ') : undefined,
    rating: rating ?? undefined,
    reviewCount: reviewCount ?? undefined,
    isOperational: isOperational,
    url: mapsUrl,
    rawData: hasClosedBusinessData && closedBusinesses ? [{
      type: 'closed_businesses',
      ...closedBusinesses,
    }] : undefined,
  };
}

function evaluateSos(restaurant: Restaurant): SignalSource {
  const evidenceSos = (restaurant.evidence as any)?.ca_sos;

  const signalSosStatus = getRestaurantSignalStatus(
    getSignalValue<unknown>(restaurant, "signal_sos")
  );

  const status = evidenceSos?.status ?? formatRestaurantSignalLabel(signalSosStatus);
  const filingDate = evidenceSos?.initial_filing_date;
  const hasData = filingDate || status || signalSosStatus;

  if (!hasData) {
    return {
      id: 'caSos',
      name: 'CA SOS',
      icon: 'Building2',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  let score = 60;
  const details: string[] = [];

  if (restaurantSignalMatches(status, ['active'])) {
    score += 40;
  } else if (signalSosStatus) {
    score += 10;
  }

  if (filingDate) {
    const date = new Date(filingDate);
    details.push(`Filed: ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`);
  }

  // Include raw SOS data for expandable details
  const rawSosData = evidenceSos ? {
    status: evidenceSos.status,
    initial_filing_date: evidenceSos.initial_filing_date,
    filing_agent: evidenceSos.filing_agent,
    principal_address: evidenceSos.principal_address,
    entity_name: evidenceSos.entity_name,
    entity_number: evidenceSos.entity_number,
  } : null;

  return {
    id: 'caSos',
    name: 'CA SOS',
    icon: 'Building2',
    present: true,
    score,
    status: status || 'Filed',
    details: details.length > 0 ? details.join(' | ') : undefined,
    rawData: rawSosData ? [rawSosData] : undefined,
  };
}

function evaluateAbcLicense(restaurant: Restaurant): SignalSource {
  const abc = (restaurant.evidence as any)?.abc_licenses ?? restaurant.alcohol_license_details;

  const signalStatus = getRestaurantSignalStatus(
    getSignalValue<unknown>(restaurant, "signal_abc_license")
  );

  if ((!abc || !Array.isArray(abc) || abc.length === 0) && !signalStatus) {
    return {
      id: 'abcLicense',
      name: 'ABC License',
      icon: 'Wine',
      present: false,
      score: 0,
      status: 'None found',
    };
  }

  if (!abc || !Array.isArray(abc) || abc.length === 0) {
    const isActive = restaurantSignalMatches(signalStatus, ['active']);
    const isPending = restaurantSignalMatches(signalStatus, ['pending']);

    return {
      id: 'abcLicense',
      name: 'ABC License',
      icon: 'Wine',
      present: true,
      score: isActive ? 100 : isPending ? 60 : 35,
      status: formatRestaurantSignalLabel(signalStatus) ?? 'Found',
      details: 'Row signal only',
    };
  }

  const hasActive = abc.some((l: any) =>
    l.status?.toLowerCase().includes('active') ||
    l.license_status?.toLowerCase().includes('active')
  );

  return {
    id: 'abcLicense',
    name: 'ABC License',
    icon: 'Wine',
    present: true,
    score: hasActive ? 100 : 50,
    status: hasActive ? 'Active' : 'Pending',
    details: `${abc.length} license(s)`,
    rawData: abc,
  };
}

function evaluateHealthInspection(restaurant: Restaurant): SignalSource {
  const health = (restaurant.evidence as any)?.health_inspection?.inspections;

  const signalStatus = getRestaurantSignalStatus(
    getSignalValue<unknown>(restaurant, "signal_health_inspection")
  );

  if ((!health || !Array.isArray(health) || health.length === 0) && !signalStatus) {
    return {
      id: 'healthInspection',
      name: 'Health Inspection',
      icon: 'HeartPulse',
      present: false,
      score: 0,
      status: 'No inspections',
    };
  }

  if (!health || !Array.isArray(health) || health.length === 0) {
    const passed = restaurantSignalMatches(signalStatus, ['passed']);
    const failed = restaurantSignalMatches(signalStatus, ['failed']);

    return {
      id: 'healthInspection',
      name: 'Health Inspection',
      icon: 'HeartPulse',
      present: true,
      score: passed ? 100 : failed ? 30 : 50,
      status: formatRestaurantSignalLabel(signalStatus) ?? 'Inspected',
      details: 'Row signal only',
      rawData: undefined,
    };
  }

  const latest = health[0];

  const gradeRaw = String(
    latest?.grade ?? latest?.result ?? latest?.status ?? latest?.rating ?? ''
  ).trim().toUpperCase();

  const numericScore = latest?.score ?? latest?.inspection_score ?? latest?.points;
  const grade = gradeRaw ? gradeRaw[0] : '';

  let score: number;

  if (grade === 'A' || gradeRaw.includes('PASS')) {
    score = 100;
  } else if (grade === 'B') {
    score = 75;
  } else if (grade === 'C') {
    score = 50;
  } else if (grade === 'F' || gradeRaw.includes('FAIL')) {
    score = 25;
  } else if (numericScore !== undefined) {
    score = Math.min(100, Math.max(0, Number(numericScore)));
  } else {
    score = 50;
  }

  const details: string[] = [];

  if (numericScore !== undefined) {
    details.push(`Score: ${numericScore}`);
  }

  if (latest?.inspection_date || latest?.date) {
    const date = new Date(latest.inspection_date || latest.date);
    details.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
  }

  return {
    id: 'healthInspection',
    name: 'Health Inspection',
    icon: 'HeartPulse',
    present: true,
    score,
    status: gradeRaw || 'Inspected',
    details: details.length > 0 ? details.join(' | ') : undefined,
    rawData: health,
  };
}

function evaluateBuildingPermit(restaurant: Restaurant): SignalSource {
  const permits = (restaurant.evidence as any)?.building_permits;

  const signalStatus = getRestaurantSignalStatus(
    getSignalValue<unknown>(restaurant, "signal_building_permit")
  );

  if ((!permits || !Array.isArray(permits) || permits.length === 0) && !signalStatus) {
    return {
      id: 'buildingPermit',
      name: 'Building Permit',
      icon: 'HardHat',
      present: false,
      score: 0,
      status: 'None found',
    };
  }

  if (!permits || !Array.isArray(permits) || permits.length === 0) {
    const issued = restaurantSignalMatches(signalStatus, ['issued']);
    const pending = restaurantSignalMatches(signalStatus, ['pending']);

    return {
      id: 'buildingPermit',
      name: 'Building Permit',
      icon: 'HardHat',
      present: true,
      score: issued ? 90 : pending ? 60 : 35,
      status: formatRestaurantSignalLabel(signalStatus) ?? 'Found',
      details: 'Row signal only',
      rawData: undefined,
    };
  }

  const now = Date.now();
  const oneYearAgo = now - 365 * 24 * 60 * 60 * 1000;

  const hasRecent = permits.some((p: any) => {
    const dateStr = p.permit_issue_date ?? p.issue_date ?? p.date ?? p.issued_at;

    if (!dateStr) return false;
    const date = new Date(dateStr);

    return date.getTime() > oneYearAgo;
  });

  const latestPermit = permits[0];
  const valuation = latestPermit?.valuation ?? latestPermit?.project_valuation ?? latestPermit?.estimated_value;

  const details: string[] = [];
  details.push(`${permits.length} permit(s)`);

  if (valuation) {
    const num = Number(String(valuation).replace(/[$,]/g, ''));

    if (!isNaN(num)) {
      details.push(`$${num.toLocaleString()}`);
    }
  }

  return {
    id: 'buildingPermit',
    name: 'Building Permit',
    icon: 'HardHat',
    present: true,
    score: hasRecent ? 100 : 60,
    status: hasRecent ? 'Recent' : 'Older',
    details: details.length > 0 ? details.join(' | ') : undefined,
    rawData: permits,
  };
}

function evaluateInstagram(restaurant: Restaurant): SignalSource {
  const signalInstagram = toBooleanFlag(getSignalValue<boolean>(restaurant, "signal_instagram"));
  const webPresence = getWebPresence(restaurant);
  const social = webPresence?.social_media;
  const instagram = social?.instagram;

  // A community-feed post (e.g. @whatsnewsfv mentioning the lead) IS an
  // Instagram signal even when we don't have the brand's own handle yet.
  // Pull the source handle so the pill shows "via @whatsnewsfv" rather
  // than a generic "Found".
  const evidence = restaurant.evidence as Record<string, unknown> | undefined;
  const igCommunityRaw = evidence?.instagram_community_feed;

  const igCommunityCandidate: Record<string, unknown> | null = Array.isArray(igCommunityRaw)
    ? (igCommunityRaw[0] as Record<string, unknown> | undefined) ?? null
    : igCommunityRaw && typeof igCommunityRaw === "object"
      ? (igCommunityRaw as Record<string, unknown>)
      : null;

  const igCommunity = isString(igCommunityCandidate?.source_handle) &&
    (igCommunityCandidate.source_handle as string).replace(/^@/, "").toLowerCase() === "whatsnewsfv"
      ? null
      : igCommunityCandidate;

  const communitySourceHandle = isString(igCommunity?.source_handle)
    ? `@${(igCommunity!.source_handle as string).replace(/^@/, "")}`
    : null;

  const communityPostUrl = isString(igCommunity?.post_url)
    ? (igCommunity!.post_url as string)
    : null;

  if (signalInstagram && (!instagram?.url && !instagram?.handle)) {
    return {
      id: 'instagram',
      name: 'Instagram',
      icon: 'Instagram',
      present: true,
      score: 100,
      status: 'Found',
      details: undefined,
      rawData: undefined,
    };
  }

  if (!instagram?.url && !instagram?.handle) {
    if (igCommunity) {
      return {
        id: 'instagram',
        name: 'Instagram',
        icon: 'Instagram',
        present: true,
        score: 70,
        status: communitySourceHandle ? `via ${communitySourceHandle}` : 'Mentioned',
        details: undefined,
        url: communityPostUrl ?? undefined,
        rawData: [igCommunity],
      };
    }

    return {
      id: 'instagram',
      name: 'Instagram',
      icon: 'Instagram',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  // Only surface a real username. "Instagram" is the row-signal placeholder,
  // and a post/reel URL carries a content shortcode, not a handle.
  const igUrl = isString(instagram.url) ? instagram.url : undefined;
  const igKind = igUrl ? socialUrlKind('instagram', igUrl) : 'invalid';

  const explicitHandle =
    isString(instagram.handle) && instagram.handle.trim() !== 'Instagram'
      ? normalizeInstagramSocialHandle(instagram.handle)
      : undefined;

  const igHandle = explicitHandle ?? (igUrl ? extractSocialHandle('instagram', igUrl) : undefined);

  const status = igHandle
    ? `@${igHandle}`
    : igKind === 'post' || igKind === 'story'
      ? 'Instagram post'
      : 'Found';

  return {
    id: 'instagram',
    name: 'Instagram',
    icon: 'Instagram',
    present: true,
    score: 100,
    status,
    details: undefined,
    rawData: instagram ? [instagram] : undefined,
  };
}

function evaluateYelp(restaurant: Restaurant): SignalSource {
  const webPresence = getWebPresence(restaurant);
  const social = webPresence?.social_media;
  const webYelp = social?.yelp;
  const evidenceYelp = (restaurant.evidence as any)?.yelp_listing as Record<string, unknown> | undefined;

  const yelp = isOfficialYelpRecord(evidenceYelp)
    ? {
        url: evidenceYelp?.url,
        handle: evidenceYelp?.name ?? webYelp?.handle,
        rating: evidenceYelp?.rating,
        review_count: evidenceYelp?.review_count,
      }
    : null;

  if (!yelp?.url && !yelp?.handle) {
    return {
      id: 'yelp',
      name: 'Yelp',
      icon: 'Yelp',
      present: false,
      score: 0,
      status: 'Not listed',
    };
  }

  let score = 60;
  const details: string[] = [];

  // Check for rating/review info if available
  if (yelp.rating) {
    score = Math.min(100, score + 20);
    details.push(`${yelp.rating}/5`);
  }

  if (yelp.review_count) {
    score = Math.min(100, score + 20);
    details.push(`${yelp.review_count} reviews`);
  }

  return {
    id: 'yelp',
    name: 'Yelp',
    icon: 'Yelp',
    present: true,
    score,
    status: 'Listed',
    details: details.length > 0 ? details.join(' | ') : undefined,
    rawData: yelp ? [yelp] : undefined,
  };
}

function evaluateWebsite(restaurant: Restaurant): SignalSource {
  const signalWebsite = toBooleanFlag(getSignalValue<boolean>(restaurant, "signal_website"));
  const signalWebPresence = toBooleanFlag(getSignalValue<boolean>(restaurant, "signal_web_presence"));
  const webPresence = getWebPresence(restaurant);
  const website = webPresence?.official_website;

  if (!website?.url && (signalWebsite || signalWebPresence)) {
    return {
      id: 'website',
      name: 'Website',
      icon: 'Globe',
      present: true,
      score: 100,
      status: 'Found',
      details: undefined,
      rawData: [],
    };
  }

  if (!website?.url) {
    return {
      id: 'website',
      name: 'Website',
      icon: 'Globe',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  let displayUrl = website.url;

  try {
    const url = new URL(website.url);
    displayUrl = url.hostname.replace(/^www\./, '');
  } catch {
    // Keep original if parsing fails
  }

  return {
    id: 'website',
    name: 'Website',
    icon: 'Globe',
    present: true,
    score: 100,
    status: displayUrl,
    details: undefined,
    rawData: website ? [website] : undefined,
  };
}

function evaluateFacebook(restaurant: Restaurant): SignalSource {
  const signalFacebook = toBooleanFlag(getSignalValue<boolean>(restaurant, "signal_facebook"));
  const webPresence = getWebPresence(restaurant);
  const social = webPresence?.social_media;
  const facebook = social?.facebook;

  if (signalFacebook && (!facebook?.url && !facebook?.handle)) {
    return {
      id: 'facebook',
      name: 'Facebook',
      icon: 'Facebook',
      present: true,
      score: 80,
      status: 'Found',
      details: undefined,
      rawData: undefined,
    };
  }

  if (!facebook?.url && !facebook?.handle) {
    return {
      id: 'facebook',
      name: 'Facebook',
      icon: 'Facebook',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  return {
    id: 'facebook',
    name: 'Facebook',
    icon: 'Facebook',
    present: true,
    score: 80,
    status: facebook.handle || 'Found',
    details: undefined,
    rawData: facebook ? [facebook] : undefined,
  };
}

function evaluateCubEntitlement(restaurant: Restaurant): SignalSource {
  const cub = (restaurant.evidence as any)?.cub_entitlement;

  if (!cub) {
    return {
      id: 'cubEntitlement',
      name: 'Zoning Filing',
      icon: 'Gavel',
      present: false,
      score: 0,
      status: 'None found',
    };
  }

  let score = 60;
  const details: string[] = [];

  const determination = cub.case_determination?.toUpperCase();

  if (determination === 'AUTHORIZED' || determination?.includes('APPROVED')) {
    score = 100;
  } else if (determination === 'PENDING' || !determination) {
    score = 70;
  }

  if (cub.case_number) {
    details.push(cub.case_number);
  }

  if (cub.case_type) {
    details.push(cub.case_type);
  }

  const statusText = determination || 'Filed';

  return {
    id: 'cubEntitlement',
    name: 'Zoning Filing',
    icon: 'Gavel',
    present: true,
    score,
    status: statusText,
    details: details.length > 0 ? details.join(' | ') : undefined,
    rawData: [cub],
  };
}

function evaluatePhone(restaurant: Restaurant): SignalSource {
  const phoneNumbers = restaurant.phone_numbers;
  const people = Array.isArray(restaurant.people) ? restaurant.people : [];
  
  // Collect all phone numbers from various sources
  const phones: string[] = [];
  
  if (Array.isArray(phoneNumbers) && phoneNumbers.length > 0) {
    phoneNumbers.forEach((p: any) => {
      if (typeof p === 'string' && p.trim()) {
        phones.push(p.trim());
      } else if (p?.number) {
        phones.push(String(p.number));
      }
    });
  }
  
  // Also check people for phones
  for (const person of people) {
    if (person?.phone_number) {
      const num = typeof person.phone_number === 'string' 
        ? person.phone_number 
        : person.phone_number.number;

      if (num && !phones.includes(num)) {
        phones.push(num);
      }
    }
  }

  if (phones.length === 0) {
    return {
      id: 'phone',
      name: 'Phone',
      icon: 'Phone',
      present: false,
      score: 0,
      status: 'Not found',
    };
  }

  return {
    id: 'phone',
    name: 'Phone',
    icon: 'Phone',
    present: true,
    score: 100,
    status: phones[0],
    details: phones.length > 1 ? `+${phones.length - 1} more` : undefined,
    rawData: phones,
  };
}

export function calculateSignalStrength(restaurant: Restaurant): SignalBreakdown {
  const googleMaps = evaluateGoogleMaps(restaurant);
  const caSos = evaluateSos(restaurant);
  const abcLicense = evaluateAbcLicense(restaurant);
  const healthInspection = evaluateHealthInspection(restaurant);
  const buildingPermit = evaluateBuildingPermit(restaurant);
  const cubEntitlement = evaluateCubEntitlement(restaurant);
  const instagram = evaluateInstagram(restaurant);
  const yelp = evaluateYelp(restaurant);
  const website = evaluateWebsite(restaurant);
  const facebook = evaluateFacebook(restaurant);
  const phone = evaluatePhone(restaurant);

  // All signals including web presence (for display)
  const signals = [caSos, buildingPermit, cubEntitlement, abcLicense, healthInspection, instagram, yelp, website, facebook, phone, googleMaps];

  const totalScore =
    (googleMaps.score * WEIGHTS.googleMaps +
      caSos.score * WEIGHTS.caSos +
      abcLicense.score * WEIGHTS.abcLicense +
      healthInspection.score * WEIGHTS.healthInspection +
      buildingPermit.score * WEIGHTS.buildingPermit +
      cubEntitlement.score * WEIGHTS.cubEntitlement +
      instagram.score * WEIGHTS.instagram +
      yelp.score * WEIGHTS.yelp +
      website.score * WEIGHTS.website) / 100;

  const roundedScore = Math.round(totalScore);

  let overall: SignalStrength;

  if (roundedScore >= 80) {
    overall = 'ready';
  } else if (roundedScore >= 60) {
    overall = 'imminent';
  } else if (roundedScore >= 40) {
    overall = 'developing';
  } else if (roundedScore >= 25) {
    overall = 'emerging';
  } else {
    overall = 'detected';
  }

  // Imminent override: if opening window is within 60 days and score >= 40, bump to at least 'imminent'
  if (overall === 'developing' && roundedScore >= 40 && isRestaurantOpeningWithinDays(restaurant, 60)) {
    overall = 'imminent';
  }

  return {
    overall,
    score: roundedScore,
    signals,
  };
}

export function getSignalStrengthColor(strength: SignalStrength): {
  dot: string;
  text: string;
  bg: string;
} {
  switch (strength) {
    case 'ready':
      return { dot: 'bg-emerald-600', text: 'text-emerald-800', bg: 'bg-emerald-100' };
    case 'imminent':
      return { dot: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50' };
    case 'developing':
      return { dot: 'bg-emerald-400', text: 'text-emerald-700', bg: 'bg-emerald-50/70' };
    case 'emerging':
      return { dot: 'bg-emerald-300', text: 'text-emerald-600', bg: 'bg-emerald-50/50' };
    case 'detected':
      return { dot: 'bg-emerald-200', text: 'text-emerald-600', bg: 'bg-emerald-50/40' };
  }
}
