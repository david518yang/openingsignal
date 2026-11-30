/**
 * Flatten evidence payloads that nest their records in an array field
 * (`abc_licenses.licenses[]`, `building_permits.permits[]`), carrying the
 * parent payload's metadata onto each child so the card renderer still sees
 * it after the parent envelope is discarded. A child's own value always
 * wins over the parent's.
 *
 * Moved verbatim from the restaurants API route so it is unit-testable.
 */
export function flattenObjectArrayField(
  payloads: unknown[],
  field: string,
  parentMetaKeys: string[] = [],
  singleItemMetaKeys: string[] = []
): unknown[] {
  const out: unknown[] = [];

  const extractField = (item: unknown) => {
    if (Array.isArray(item)) {
      for (const el of item) extractField(el);

      return;
    }

    if (!item || typeof item !== "object") return;
    const record = item as Record<string, unknown>;
    const value = record[field];

    // A parent's record URL may identify only one child. Do not apply it to
    // every license in a multi-record bundle; each child needs its own URL.
    const metaKeys = parentMetaKeys.concat(
      !Array.isArray(value) || value.length === 1 ? singleItemMetaKeys : []
    );

    const parentMeta = Object.fromEntries(
      metaKeys
        .filter((key) => record[key] !== undefined && record[key] !== null)
        .map((key) => [key, record[key]])
    );

    if (Array.isArray(value)) {
      out.push(
        ...value.map((entry) =>
          entry && typeof entry === "object" && !Array.isArray(entry)
            ? { ...parentMeta, ...(entry as Record<string, unknown>) }
            : entry
        )
      );
    } else {
      // No nested field found — treat the object itself as a record
      out.push(item);
    }
  };

  for (const payload of payloads) {
    extractField(payload);
  }

  return out;
}
