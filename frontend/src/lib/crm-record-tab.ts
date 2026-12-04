import { safeCrmRecordUrl, type CrmExport, type CrmProvider } from "./crm-api";

export function openCrmRecord(
  result: CrmExport,
  provider: CrmProvider | undefined = result.provider,
  open: (
    url: string,
    target: string,
    features: string,
  ) => unknown = (url, target, features) => window.open(url, target, features),
  /** The connected workspace URL; needed for self-hosted Twenty links. */
  instanceUrl?: string,
) {
  const url =
    result.status === "exported"
      ? safeCrmRecordUrl(provider, result.recordUrl, instanceUrl)
      : undefined;

  if (!url) return;

  try {
    open(url, "_blank", "noopener,noreferrer");
  } catch {
    /* The exported badge is a manual link if the browser blocks opening. */
  }
}
