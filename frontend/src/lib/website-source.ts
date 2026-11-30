import { hasVerifiedGoogleMapsPlace } from "@/lib/location-quality";
import { toCleanString } from "@/lib/lead-summary";

/** Third-party hosts that cannot be promoted to a business website. */
const NON_FIRST_PARTY_HOSTS = [
  "wanderlog.com", "loopnet.com", "crexi.com", "cityfeet.com", "costar.com",
  "showcase.com", "yelp.com", "tripadvisor.com", "redfin.com", "zillow.com",
  "realtor.com", "trulia.com", "homes.com", "google.com", "maps.google.com",
];

export function websiteUrlFromValue(value: unknown): string | null {
  const direct = toCleanString(value);

  if (direct) {
    try {
      const url = new URL(direct);

      if (url.protocol === "http:" || url.protocol === "https:") return url.toString();
    } catch {
      // Nested values are checked below.
    }
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;

  return websiteUrlFromValue(record.url) ?? websiteUrlFromValue(record.website) ??
    websiteUrlFromValue(record.website_url) ?? websiteUrlFromValue(record.href);
}

export function isFirstPartyWebsiteUrl(url: string): boolean {
  try {
    const domain = new URL(url).hostname.toLowerCase().replace(/^www\./, "");

    return !NON_FIRST_PARTY_HOSTS.some(
      (host) => domain === host || domain.endsWith(`.${host}`)
    );
  } catch {
    return false;
  }
}

/** Official site on a verified Maps place, when it is first-party. */
export function firstPartyWebsiteFromMapsRecord(record: Record<string, unknown>): string | null {
  if (!hasVerifiedGoogleMapsPlace(record)) return null;
  const website = websiteUrlFromValue(record.website) ?? websiteUrlFromValue(record.website_url);

  return website && isFirstPartyWebsiteUrl(website) ? website : null;
}
