type RecordLike = Record<string, unknown>;

function asRecord(value: unknown): RecordLike | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordLike)
    : null;
}

function stringValue(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }

  return null;
}

export interface AustinPermitEventPresentation {
  headlineStatus: string;
  statusFact: string | null;
  completionDate: string | null;
}

/** Keep Austin's permit issue event separate from its later final status. */
export function austinPermitEventPresentation(
  source: string,
  record: RecordLike,
  status: string | null
): AustinPermitEventPresentation | null {
  if (source.split(":", 1)[0].trim().toLowerCase() !== "tx_austin_building_permit") {
    return null;
  }

  const permit = asRecord(record.record);

  const eventType = stringValue(
    record.source_event_date_type,
    permit?.source_event_date_type
  )?.toLowerCase();

  if (eventType !== "issue") return null;

  const normalizedStatus = status?.trim().toLowerCase();

  return {
    headlineStatus: "issued",
    statusFact: status && normalizedStatus !== "issued" ? `Current permit status: ${status}` : null,
    completionDate: stringValue(record.completed_date, permit?.completed_date),
  };
}
