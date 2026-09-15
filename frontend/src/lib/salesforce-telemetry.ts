/** OAuth callbacks and token exchanges must never enter error/trace telemetry.
 * Safe integration outcomes are logged explicitly by the server service.
 */
export function containsSalesforceTelemetry(value: unknown): boolean {
  if (typeof value === "string") {
    return /(?:integrations\/(?:salesforce|hubspot)|services\/oauth2|\.salesforce\.com|app\.hubspot\.com|api\.hubapi\.com)/i.test(value);
  }
  if (Array.isArray(value)) return value.some(containsSalesforceTelemetry);
  if (value && typeof value === "object") {
    return Object.values(value).some(containsSalesforceTelemetry);
  }
  return false;
}

export function omitSalesforceTelemetry<T>(event: T): T | null {
  return containsSalesforceTelemetry(event) ? null : event;
}
