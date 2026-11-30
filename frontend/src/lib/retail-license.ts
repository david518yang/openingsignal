/**
 * Retail licence rolls (cannabis, salon, sales tax) all arrive under the
 * generic `business_license` evidence key. The record's `source_portal` (or
 * `registry` for NY OCM) names the roll, and the roll decides what the
 * licence means to a rep: "Cannabis Retail License" says more than
 * "Business License".
 */

type RecordData = Record<string, unknown>;

export type RetailLicenseKind = {
  /** Timeline title, e.g. "Cannabis Retail License". */
  title: string;
  /** Issuing agency, short form. */
  agency: string;
  /** Extra fact the roll carries, e.g. "First sales Nov 10, 2026". */
  note?: { label: string; date: string } | null;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function rawField(record: RecordData, field: string): string {
  const raw = record.raw;

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "";

  return text((raw as RecordData)[field]);
}

export function retailLicenseKind(record: RecordData | null | undefined): RetailLicenseKind | null {
  if (!record || typeof record !== "object" || Array.isArray(record)) return null;
  const portal = text(record.source_portal).toLowerCase();
  const registry = text(record.registry).toLowerCase();

  if (portal.startsWith("ca_dcc")) {
    return { title: "Cannabis Retail License", agency: "CA Dept. of Cannabis Control" };
  }

  if (registry.includes("office of cannabis management") || portal.startsWith("ny_ocm")) {
    return { title: "Cannabis Dispensary License", agency: "NY Office of Cannabis Management" };
  }

  if (portal.startsWith("ca_bbc")) {
    return { title: "Salon License", agency: "CA Board of Barbering & Cosmetology" };
  }

  if (portal.startsWith("ny_dos_appearance")) {
    return { title: "Salon License", agency: "NY Department of State" };
  }

  if (portal.startsWith("tx_sales_tax")) {
    const firstSales = rawField(record, "outlet_first_sales_date").slice(0, 10);

    return {
      title: "Sales Tax Permit",
      agency: "Texas Comptroller",
      note: /^\d{4}-\d{2}-\d{2}$/.test(firstSales)
        ? { label: "First sales", date: firstSales }
        : null,
    };
  }

  return null;
}

/**
 * NY OCM marks a licensee "Non-Operational" until the store trades. That is
 * the pre-open fact a rep wants, so say it plainly.
 */
export function retailLicenseTradingNote(record: RecordData | null | undefined): string | null {
  if (!record) return null;
  const status = text(record.operational_status).toLowerCase();

  if (status === "non-operational") return "Not yet trading";

  if (status === "operational") return "Trading";

  return null;
}
