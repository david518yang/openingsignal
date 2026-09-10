import { safeSalesforceRecordUrl, type SalesforceExport } from "./salesforce-api";

export function reserveSalesforceTab(open: () => Window | null = () => window.open("about:blank", "_blank")) {
  let tab: Window | null = null;
  let navigated = false;
  const close = () => { try { if (!navigated && tab && !tab.closed) tab.close(); } catch { /* Export must not depend on tab access. */ } };
  try {
    tab = open();
    if (tab) {
      tab.opener = null;
      tab.document.title = "Exporting to Salesforce…";
      tab.document.body.textContent = "Exporting your lead to Salesforce…";
    }
  } catch { close(); tab = null; }
  return {
    show(result: SalesforceExport) {
      const url = result.status === "exported" ? safeSalesforceRecordUrl(result.recordUrl) : undefined;
      try {
        if (url && tab && !tab.closed) { tab.location.replace(url); navigated = true; }
      } catch { /* The exported badge remains a manual link if navigation fails. */ }
    },
    close,
  };
}
