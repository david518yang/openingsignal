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
function usable(connection?: ActiveCrmConnection) {
  return (
    connection?.status === "connected" ||
    connection?.status === "reconnect_required"
  );
}

export function resolveActiveCrm(
  settings: ActiveCrmSettings,
  connections: {
    salesforce?: ActiveCrmConnection;
    hubspot?: ActiveCrmConnection;
  },
): CrmProviderName | null {
  const requested = settings.active_provider;

  if (requested === "salesforce" && usable(connections.salesforce))
    return "salesforce";

  if (requested === "hubspot" && usable(connections.hubspot)) return "hubspot";

  if (settings.exists) return null;

  if (connections.salesforce?.status === "connected") return "salesforce";

  if (connections.hubspot?.status === "connected") return "hubspot";

  if (usable(connections.salesforce)) return "salesforce";

  if (usable(connections.hubspot)) return "hubspot";

  return null;
}
