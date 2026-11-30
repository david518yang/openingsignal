type Filing = Record<string, unknown>;

function field(record: Filing, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];

    if ((typeof value === "string" || typeof value === "number") && String(value).trim()) {
      return String(value).trim();
    }
  }

  return null;
}

/** Read the single lead's filing fields, including Colorado's trade-name shape. */
export function fbnFilingDetails(raw: Filing) {
  const nested = raw.la_county_fbn;

  const filing = nested && typeof nested === "object" && !Array.isArray(nested)
    ? nested as Filing : raw;

  const colorado = field(filing, "source_portal") === "co_sos_trade_name" ||
    field(filing, "catalog_key") === "co_sos_trade_names";

  if (colorado) {
    const street = field(filing, "address");
    const place = [field(filing, "city"), "CO", field(filing, "zip")].filter(Boolean).join(" ");

    return {
      title: "Colorado Trade Name Filing",
      businessName: field(filing, "trade_name", "doing_business_as_name", "doing_business_as"),
      filingNumber: field(filing, "mastertradenameid", "permit_or_license_number"),
      identifierLabel: "Trade name ID",
      entityId: field(filing, "entityid"),
      status: field(filing, "tradename_status", "filing_status"),
      filingType: null,
      date: field(filing, "effectivedate", "source_event_date"),
      dateLabel: "Effective",
      registrant: field(filing, "registrant", "legal_name"),
      registrantLabel: "Registrant",
      address: street ? [street, place].filter(Boolean).join(", ") : null,
    };
  }

  return {
    title: "FBN Filing",
    businessName: field(filing, "business_name"),
    filingNumber: field(filing, "filing_number", "fbn_number") ?? field(raw, "filing_number"),
    identifierLabel: "Filing #",
    entityId: null,
    status: field(filing, "status") ?? field(raw, "status"),
    filingType: field(filing, "filing_type") ?? field(raw, "filing_type"),
    date: field(filing, "filed_date", "filing_date", "source_event_date") ??
      field(raw, "filed_date", "filing_date", "source_event_date"),
    dateLabel: null,
    registrant: field(filing, "registered_owner", "owner_name") ?? field(raw, "registered_owner"),
    registrantLabel: "Owner",
    address: null,
  };
}
