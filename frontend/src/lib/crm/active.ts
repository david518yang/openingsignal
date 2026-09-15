import type { CrmProviderName } from "@/lib/salesforce/store";

export type ActiveCrmSettings = {
  active_provider: CrmProviderName | null;
  exists: boolean;
};

export type ActiveCrmConnection = {
  status?: string | null;
} | null;

/**
 * One CRM may be enabled at a time.
 * A stored `crm_settings` row with a null provider is an explicit "neither"
 * choice. Missing settings (pre-migration) still treat a connected Salesforce
 * org as active so current pilots keep exporting.
 */
export function resolveActiveCrm(
  settings: ActiveCrmSettings,
  connections: {
    salesforce?: ActiveCrmConnection;
    hubspot?: ActiveCrmConnection;
  },
): CrmProviderName | null {
  const requested = settings.active_provider;
  if (requested === "salesforce" && connections.salesforce?.status === "connected")
    return "salesforce";
  if (requested === "hubspot" && connections.hubspot?.status === "connected")
    return "hubspot";
  if (settings.exists) return null;
  if (connections.salesforce?.status === "connected") return "salesforce";
  if (connections.hubspot?.status === "connected") return "hubspot";
  return null;
}
