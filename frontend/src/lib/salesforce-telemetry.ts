/** OAuth callbacks and token exchanges must never enter error/trace telemetry.
 * Safe integration outcomes are logged explicitly by the server service.
 */
const OAUTH_PATTERN =
  /(?:integrations\/(?:salesforce|hubspot|twenty)|twenty\.com\/oauth|services\/oauth2|\.salesforce\.com|app\.hubspot\.com|api\.hubapi\.com)/i;

/** Sentry's SDK-internal field. It holds raw request, scope and span objects
 * (often circular) and is stripped before the event is sent. */
const SKIP_KEYS = new Set(["sdkProcessingMetadata"]);

/** Sentry normalizes sent data far shallower than this; deeper values never leave the app. */
const MAX_DEPTH = 20;

export function containsSalesforceTelemetry(value: unknown): boolean {
  const seen = new WeakSet<object>();

  const walk = (node: unknown, depth: number): boolean => {
    if (typeof node === "string") return OAUTH_PATTERN.test(node);

    if (!node || typeof node !== "object" || depth > MAX_DEPTH) return false;

    // Events can reference themselves; without this check the walk never ends.
    if (seen.has(node)) return false;
    seen.add(node);

    if (Array.isArray(node)) return node.some((item) => walk(item, depth + 1));

    return Object.entries(node).some(
      ([key, item]) => !SKIP_KEYS.has(key) && walk(item, depth + 1)
    );
  };

  return walk(value, 0);
}

export function omitSalesforceTelemetry<T>(event: T): T | null {
  return containsSalesforceTelemetry(event) ? null : event;
}
