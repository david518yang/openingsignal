import { safeSalesforceRecordUrl, type SalesforceExport } from "./salesforce-api";

// Called only after Salesforce confirms creation; never open an interim blank tab.
export function openSalesforceRecord(result: SalesforceExport, open: (url: string, target: string, features: string) => unknown = (url, target, features) => window.open(url, target, features)) {
  const url = result.status === "exported" ? safeSalesforceRecordUrl(result.recordUrl) : undefined;

  if (!url) return;

  try { open(url, "_blank", "noopener,noreferrer"); }
  catch { /* The exported badge is a manual link if the browser blocks opening. */ }
}
