import {
  safeAnalyticsUrl,
  sanitizeEventProperties,
  shouldPersistEvent,
} from "./analytics-core";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const clean = (value: unknown, max = 300) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;

export function engagementRow(
  input: unknown,
  userId: string | null,
  now: number,
  createId: () => string,
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const event = input as Record<string, unknown>;
  const name = clean(event.event_name, 80);

  if (!name || !shouldPersistEvent(name)) return null;

  if (
    event.event_id != null &&
    (typeof event.event_id !== "string" || !UUID.test(event.event_id))
  )
    return null;

  const properties = sanitizeEventProperties(
    event.properties &&
      typeof event.properties === "object" &&
      !Array.isArray(event.properties)
      ? (event.properties as Record<string, unknown>)
      : {},
  );

  delete properties.user_id;
  delete properties.distinct_id;
  delete properties.$user_id;
  const parsedTime = Date.parse(String(event.event_time));

  const eventTime =
    Number.isFinite(parsedTime) &&
    parsedTime <= now + 60_000 &&
    parsedTime >= now - 86_400_000
      ? parsedTime
      : now;

  return {
    id: clean(event.event_id, 36) || createId(),
    event_name: name,
    event_time: new Date(eventTime).toISOString(),
    user_id: userId,
    anonymous_id: clean(event.anonymous_id, 80),
    session_id: clean(event.session_id, 80),
    page_path: clean(event.page_path)?.split(/[?#]/)[0] ?? null,
    page_url:
      typeof event.page_url === "string"
        ? safeAnalyticsUrl(event.page_url)
        : null,
    restaurant_id:
      clean(event.restaurant_id, 80) || clean(properties.restaurant_id, 80),
    restaurant_name:
      clean(event.restaurant_name, 180) ||
      clean(properties.restaurant_name, 180),
    utm_source: clean(properties.utm_source, 120),
    utm_medium: clean(properties.utm_medium, 120),
    utm_campaign: clean(properties.utm_campaign, 120),
    utm_content: clean(properties.utm_content, 180),
    utm_term: clean(properties.utm_term, 180),
    referrer:
      typeof properties.referrer === "string"
        ? safeAnalyticsUrl(properties.referrer)
        : null,
    properties,
  };
}
