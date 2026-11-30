/** Literal registry roles shown with filing evidence, outside outreach contacts. */
export function ndFilingAgents(raw: unknown): { name: string; sourceUrl: string; controlNumber: string }[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const record = raw as Record<string, unknown>;
  const match = record.legal_entity_match as Record<string, unknown> | undefined;

  const norm = (value: unknown) => typeof value === "string"
    ? value.toLowerCase().replace(/[^a-z0-9]/g, "") : "";

  const gate = record.evidence_gate as Record<string, unknown> | undefined;

  if (record.source_portal !== "nd_sos_firststop" || record.entity_status !== "Active"
      || record.revoked_at || ["rejected", "review", "error", "probe", "predecessor"].includes(String(gate?.relevance))
      || !match || typeof record.control_number !== "string" || !/^\d+$/.test(record.control_number)
      || !Number.isInteger(record.entity_id) || Number(record.entity_id) <= 0
      || match.reviewed_control_number !== record.control_number
      || !norm(record.entity_name) || norm(match.official_legal_name) !== norm(record.entity_name)
      || typeof match.municipal_source_url !== "string" || !match.municipal_source_url.startsWith("https://")
      || !match.municipal_source_key || !Array.isArray(record.contacts)) return [];
  const sourceUrl = `https://firststop.sos.nd.gov/api/FilingDetail/business/${record.entity_id}/false`;
  const seen = new Set<string>();

  return record.contacts.flatMap((value: unknown) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return [];
    const contact = value as Record<string, unknown>;
    const name = typeof contact.name === "string" ? contact.name.trim().replace(/\s+/g, " ") : "";
    const label = typeof contact.source_label === "string" ? contact.source_label.trim().toLowerCase() : "";
    const sourceName = typeof contact.source_value === "string" ? contact.source_value.split(/\r?\n/)[0].trim().replace(/\s+/g, " ") : "";

    if (contact.role !== "registered_agent" || !["registered agent", "commercial registered agent"].includes(label)
        || contact.entity_id !== record.entity_id || contact.control_number !== record.control_number
        || contact.source_url !== sourceUrl || !name || name.toLowerCase() !== sourceName.toLowerCase()
        || seen.has(name.toLowerCase())) return [];
    seen.add(name.toLowerCase());

    // The API detail endpoint needs the site's anonymous request header.
    // Give readers the working public search page and the exact control ID.
    return [{ name, sourceUrl: "https://firststop.sos.nd.gov/search/business", controlNumber: String(record.control_number) }];
  });
}
