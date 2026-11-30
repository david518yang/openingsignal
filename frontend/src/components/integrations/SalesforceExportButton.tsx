"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ExternalLink, Loader2 } from "lucide-react";
import { SalesforceLogo } from "./SalesforceLogo";
import { openSalesforceRecord } from "@/lib/salesforce-record-tab";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { safeSalesforceRecordUrl, salesforceRequest, SalesforceRequestError, type SalesforceExport, type SalesforceStatus } from "@/lib/salesforce-api";

function ExportButtonContent({ busy }: { busy: boolean }) {
  return <><SalesforceLogo className="!h-auto !w-5" /><span className="relative inline-flex items-center justify-center"><span className={busy ? "invisible" : undefined} aria-hidden={busy || undefined}>Export</span>{busy && <Loader2 aria-hidden="true" className="absolute !h-3.5 !w-3.5 animate-spin" />}</span></>;
}

export function SalesforceExportView({ status, loading, exporting, blocked, onExport, onCheck, inline = false, eligible = false }: {
  status: SalesforceStatus | null; loading: boolean; exporting: boolean; blocked?: boolean; onExport: () => void; onCheck: () => void; inline?: boolean; eligible?: boolean;
}) {
  if (!status && loading && eligible) return <div className={inline ? "contents" : "space-y-1.5 border-b border-slate-100 px-4 py-2 text-sm"}>
    <Button variant="outline" size="sm" className="h-6 gap-1.5 border-gray-200 px-2 text-[11px] shadow-none" aria-label="Checking Salesforce" aria-busy="true" disabled><ExportButtonContent busy /></Button>
  </div>;

  if (!status?.featureEnabled || !status.teamAvailable) return null;
  const exported = status?.export?.status === "exported";
  const uncertain = blocked || status?.export?.status === "pending" || status?.export?.status === "uncertain";
  const recordUrl = safeSalesforceRecordUrl(status?.export?.recordUrl);

  const connectionHint = !loading && (!status.connected || status.requiresReconnect)
    ? `${status.requiresReconnect ? "Reconnect" : "Connect"} Salesforce before exporting leads.`
    : "";

  const exportButton = <Button variant="outline" size="sm" className="h-6 gap-1.5 border-gray-200 px-2 text-[11px] shadow-none" aria-label={loading ? "Checking Salesforce" : exporting ? "Exporting..." : "Export to Salesforce"} aria-busy={loading || exporting} disabled={loading || exporting || !status?.connected || status.requiresReconnect} onClick={onExport}><ExportButtonContent busy={loading || exporting} /></Button>;

  return <div className={inline ? "contents" : "space-y-1.5 border-b border-slate-100 px-4 py-2 text-sm"}>
    {exported && inline ? <>
      {recordUrl ? <a href={recordUrl} target="_blank" rel="noopener noreferrer" aria-label="View exported lead in Salesforce" className="inline-flex h-6 items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-medium text-emerald-700"><SalesforceLogo className="h-auto w-5" />Exported<ExternalLink className="h-3 w-3" /></a> : <span role="status" className="inline-flex h-6 items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-medium text-emerald-700"><SalesforceLogo className="h-auto w-5" />Exported</span>}
    </> : exported ? <div className="flex flex-wrap items-center gap-2"><span role="status" className="inline-flex items-center gap-1.5 font-medium text-emerald-700"><SalesforceLogo /> <Check className="h-4 w-4" /> Exported to Salesforce</span>{recordUrl && <a href={recordUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-slate-600 underline">View in Salesforce <ExternalLink className="h-3 w-3" /></a>}</div> : uncertain ? <Button variant="outline" size="sm" className="h-6 gap-1.5 px-2 text-[11px]" aria-label="Check Salesforce export status" title="Export needs verification before another attempt" disabled={loading || exporting} onClick={onCheck}><SalesforceLogo className="!h-auto !w-5" />Check export</Button> : <>
      {connectionHint ? <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0} aria-label="Export to Salesforce unavailable" className="inline-flex cursor-not-allowed rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {exportButton}
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom" align="end" className="max-w-56 text-xs">{connectionHint}</TooltipContent>
        </Tooltip>
      </TooltipProvider> : exportButton}
    </>}
  </div>;
}

export default function SalesforceExportButton({ leadId, inline = false, eligible = false }: { leadId: string; inline?: boolean; eligible?: boolean }) {
  const [status, setStatus] = useState<SalesforceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const locked = useRef(false);
  const generation = useRef(0);

  const check = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true);

    try {
      const result = await salesforceRequest<SalesforceStatus>(`status?leadId=${encodeURIComponent(leadId)}`);

      if (generation.current === current) {
        setStatus(result); setBlocked(false);

        if (result.export?.status === "pending" || result.export?.status === "uncertain") {
          toast.error({ title: "Export needs verification", description: "Check Salesforce before trying again. The export may already exist.", duration: 8000 });
        }
      }
    } catch (e) { if (generation.current === current) toast.error({ title: "Could not check Salesforce", description: e instanceof Error ? e.message : "Unable to check export status.", duration: 8000 }); }
    finally { if (generation.current === current) setLoading(false); }
  }, [leadId]);

  useEffect(() => {
    const requests = generation;
    void check();

    return () => { requests.current++; };
  }, [check]);

  async function exportLead() {
    if (locked.current || loading || blocked || !status?.connected || status.requiresReconnect || status.export) return;
    locked.current = true; setExporting(true);
    const current = generation.current;

    try {
      const result = await salesforceRequest<SalesforceExport>("export", { leadId });
      openSalesforceRecord(result);

      if (generation.current === current) {
        setStatus(previous => previous ? { ...previous, export: result } : previous);

        if (result.status !== "exported") toast.error({ title: "Export needs verification", description: "Check Salesforce before trying again. The export may already exist.", duration: 8000 });
      }
    } catch (e) {
      if (generation.current !== current) return;
      toast.error({
        title: "Could not export to Salesforce",
        description: e instanceof Error ? e.message : "Unable to export this lead.",
        duration: 8000,
        actionLabel: "Check export status",
        onAction: () => void check(),
      });

      // An interrupted response may follow a successful Salesforce write. Read status before retrying.
      if (!(e instanceof SalesforceRequestError) || ["busy", "unavailable", "export_uncertain", "export_pending"].includes(e.code)) setBlocked(true);

      if (e instanceof SalesforceRequestError && e.code === "reconnect_required") setStatus(previous => previous ? { ...previous, requiresReconnect: true } : previous);
    } finally {
      locked.current = false;

      if (generation.current === current) setExporting(false);
    }
  }

  return <SalesforceExportView eligible={eligible} inline={inline} status={status} loading={loading} exporting={exporting} blocked={blocked} onExport={() => void exportLead()} onCheck={() => void check()} />;
}
