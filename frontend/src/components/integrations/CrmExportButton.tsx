"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, ExternalLink, Loader2 } from "lucide-react";
import { CrmLogo } from "./CrmLogo";
import { openCrmRecord } from "@/lib/crm-record-tab";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CRM_LABEL,
  exportCrmLead,
  fetchCrmStatus,
  safeCrmRecordUrl,
  toCrmRequestError,
  type CrmExport,
  type CrmLeadKind,
  type CrmProvider,
  type CrmStatus,
} from "@/lib/crm-api";

function ExportButtonContent({
  provider,
  busy,
}: {
  provider: CrmProvider | null;
  busy: boolean;
}) {
  return (
    <>
      <CrmLogo
        provider={provider}
        className={
          provider === "salesforce" ? "!h-auto !w-5" : "h-4 w-4"
        }
      />
      <span className="relative inline-flex items-center justify-center">
        <span className={busy ? "invisible" : undefined} aria-hidden={busy || undefined}>
          Export
        </span>
        {busy && (
          <Loader2
            aria-hidden="true"
            className="absolute !h-3.5 !w-3.5 animate-spin"
          />
        )}
      </span>
    </>
  );
}

function exportLabel(provider: CrmProvider | null) {
  return provider ? `Export to ${CRM_LABEL[provider]}` : "Export";
}

/**
 * Receipt text on the exported badge. Twenty says "Open in Twenty" on the
 * record link and "Already in Twenty" for a lead exported before; the other
 * CRMs keep the plain "Exported" badge.
 */
function receiptText(
  provider: CrmProvider | null,
  receipt: CrmExport | null | undefined,
  linked: boolean,
): string {
  if (provider !== "twenty") return "Exported";

  if (receipt?.alreadyExported) return "Already in Twenty";

  return linked ? "Open in Twenty" : "Exported";
}

/** The connected workspace URL, used to vet self-hosted record links. */
function connectionInstanceUrl(
  status: CrmStatus | null | undefined,
  provider: CrmProvider | null | undefined,
): string | undefined {
  return provider ? status?.providers[provider]?.connection?.instanceUrl : undefined;
}

/**
 * Why export is unavailable, or "" when it is not. A teammate who cannot
 * manage CRMs is sent to the team owner, not to a Settings switch they lack.
 */
export function exportUnavailableHint(status: CrmStatus): string {
  const active = status.activeCrm;
  const row = active ? status.providers[active] : null;
  const owner = !status.canManage;

  if (!active)
    return owner
      ? "Ask your team owner to enable a CRM before exporting leads."
      : "Enable a CRM in Settings before exporting leads.";

  if (row?.connected && !row.requiresReconnect) return "";
  const action = row?.requiresReconnect ? "reconnect" : "connect";

  return owner
    ? `Ask your team owner to ${action} ${CRM_LABEL[active]} before exporting leads.`
    : `${action === "reconnect" ? "Reconnect" : "Connect"} ${CRM_LABEL[active]} in Settings before exporting leads.`;
}

export function CrmExportView({
  status,
  loading,
  exporting,
  blocked,
  onExport,
  onCheck,
  inline = false,
  eligible = false,
}: {
  status: CrmStatus | null;
  loading: boolean;
  exporting: boolean;
  blocked?: boolean;
  onExport: () => void;
  onCheck: () => void;
  inline?: boolean;
  eligible?: boolean;
}) {
  const active = status?.activeCrm ?? null;
  const activeRow = active ? status?.providers[active] : null;
  const label = active ? CRM_LABEL[active] : "CRM";

  if (!eligible) return null;

  if (!status && loading)
    return (
      <div
        className={
          inline ? "contents" : "space-y-1.5 border-b border-slate-100 px-4 py-2 text-sm"
        }
      >
        <Button
          variant="outline"
          size="sm"
          className="h-6 gap-1.5 border-gray-200 px-2 text-[11px] shadow-none"
          aria-label="Checking CRM"
          aria-busy="true"
          disabled
        >
          <ExportButtonContent provider={null} busy />
        </Button>
      </div>
    );

  if (!status?.featureEnabled || !status.teamAvailable) return null;

  const exported = status?.export?.status === "exported";

  const uncertain =
    blocked ||
    status?.export?.status === "pending" ||
    status?.export?.status === "uncertain";

  const receiptProvider = status?.export?.provider ?? active ?? undefined;

  const recordUrl = safeCrmRecordUrl(
    receiptProvider,
    status?.export?.recordUrl,
    connectionInstanceUrl(status, receiptProvider),
  );

  const receipt = receiptText(active, status?.export, Boolean(recordUrl));

  const connectionHint = loading ? "" : exportUnavailableHint(status);

  const exportButton = (
    <Button
      variant="outline"
      size="sm"
      className="h-6 gap-1.5 border-gray-200 px-2 text-[11px] shadow-none"
      aria-label={
        loading
          ? `Checking ${label}`
          : exporting
            ? "Exporting..."
            : exportLabel(active)
      }
      aria-busy={loading || exporting}
      disabled={
        loading ||
        exporting ||
        !active ||
        !activeRow?.connected ||
        Boolean(activeRow?.requiresReconnect)
      }
      onClick={onExport}
    >
      <ExportButtonContent provider={active} busy={loading || exporting} />
    </Button>
  );

  return (
    <div
      className={
        inline ? "contents" : "space-y-1.5 border-b border-slate-100 px-4 py-2 text-sm"
      }
    >
      {exported && inline ? (
        recordUrl ? (
          <a
            href={recordUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`View exported lead in ${label}`}
            className="inline-flex h-6 items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-medium text-emerald-700"
          >
            <CrmLogo
              provider={active}
              className={active === "salesforce" ? "h-auto w-5" : "h-4 w-4"}
            />
            {receipt}
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span
            role="status"
            className="inline-flex h-6 items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-medium text-emerald-700"
          >
            <CrmLogo
              provider={active}
              className={active === "salesforce" ? "h-auto w-5" : "h-4 w-4"}
            />
            {receipt}
          </span>
        )
      ) : exported ? (
        <div className="flex flex-wrap items-center gap-2">
          <span
            role="status"
            className="inline-flex items-center gap-1.5 font-medium text-emerald-700"
          >
            <CrmLogo provider={active} /> <Check className="h-4 w-4" />{" "}
            {status?.export?.alreadyExported && active === "twenty"
              ? receipt
              : `Exported to ${label}`}
          </span>
          {recordUrl && (
            <a
              href={recordUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-slate-600 underline"
            >
              {active === "twenty" ? "Open" : "View"} in {label}{" "}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      ) : uncertain ? (
        <Button
          variant="outline"
          size="sm"
          className="h-6 gap-1.5 px-2 text-[11px]"
          aria-label={`Check ${label} export status`}
          title="Export needs verification before another attempt"
          disabled={loading || exporting}
          onClick={onCheck}
        >
          <CrmLogo
            provider={active}
            className={active === "salesforce" ? "!h-auto !w-5" : "h-4 w-4"}
          />
          Check export
        </Button>
      ) : connectionHint ? (
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                tabIndex={0}
                aria-label={`${exportLabel(active)} unavailable`}
                className="inline-flex cursor-not-allowed rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {exportButton}
              </span>
            </TooltipTrigger>
            <TooltipContent
              side="bottom"
              align="end"
              className="max-w-56 text-xs"
            >
              {connectionHint}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        exportButton
      )}
    </div>
  );
}

export default function CrmExportButton({
  leadId,
  leadKind = null,
  inline = false,
  eligible = false,
}: {
  leadId: string;
  leadKind?: CrmLeadKind | null;
  inline?: boolean;
  eligible?: boolean;
}) {
  const [status, setStatus] = useState<CrmStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const locked = useRef(false);
  const generation = useRef(0);

  const check = useCallback(async (force = false) => {
    const current = ++generation.current;
    setLoading(true);

    try {
      const result = await fetchCrmStatus(leadId, { force });

      if (generation.current === current) {
        setStatus(result);
        setBlocked(false);

        if (
          result.export?.status === "pending" ||
          result.export?.status === "uncertain"
        ) {
          const name = result.export.provider
            ? CRM_LABEL[result.export.provider]
            : "CRM";

          toast.error({
            title: "Export needs verification",
            description: `Check ${name} before trying again. The export may already exist.`,
            duration: 8000,
          });
        }
      }
    } catch (e) {
      if (generation.current === current)
        toast.error({
          title: "Could not check CRM",
          description:
            e instanceof Error ? e.message : "Unable to check export status.",
          duration: 8000,
        });
    } finally {
      if (generation.current === current) setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    if (!eligible) return;
    const requests = generation;
    void check();

    return () => {
      requests.current++;
    };
  }, [check, eligible]);

  async function exportLead() {
    const active = status?.activeCrm;
    const row = active ? status?.providers[active] : null;

    if (
      locked.current ||
      loading ||
      blocked ||
      !eligible ||
      !active ||
      !row?.connected ||
      row.requiresReconnect ||
      status?.export
    )
      return;
    locked.current = true;
    setExporting(true);
    const current = generation.current;

    try {
      const result: CrmExport = await exportCrmLead(leadId, {
        activeCrm: active,
        portalId: status?.providers.hubspot.connection?.portalId,
        leadKind,
      });

      const provider = result.provider ?? active;

      openCrmRecord(
        result,
        provider,
        undefined,
        connectionInstanceUrl(status, provider),
      );

      if (generation.current === current) {
        setStatus((previous) =>
          previous ? { ...previous, export: result } : previous,
        );

        if (result.status !== "exported")
          toast.error({
            title: "Export needs verification",
            description: `Check ${CRM_LABEL[active]} before trying again. The export may already exist.`,
            duration: 8000,
          });
        else if (result.skippedContacts?.length)
          toast.error({
            title: `Some people were not added to ${CRM_LABEL[active]}`,
            description: `${CRM_LABEL[active]} was busy, so we did not add ${result.skippedContacts.join(", ")}. We skip a person rather than risk a duplicate. Their details are in the "OpeningSignal people and sources" field of the exported contact.`,
            duration: 12000,
          });
      }
    } catch (e) {
      if (generation.current !== current) return;
      const err = toCrmRequestError(e);
      toast.error({
        title: `Could not export to ${CRM_LABEL[active]}`,
        description: err.message,
        duration: 8000,
        actionLabel: "Check export status",
        onAction: () => void check(true),
      });

      if (
        ["busy", "unavailable", "export_uncertain", "export_pending"].includes(
          err.code,
        )
      )
        setBlocked(true);

      if (err.code === "reconnect_required")
        setStatus((previous) =>
          previous && previous.activeCrm
            ? {
                ...previous,
                providers: {
                  ...previous.providers,
                  [previous.activeCrm]: {
                    ...previous.providers[previous.activeCrm],
                    requiresReconnect: true,
                  },
                },
              }
            : previous,
        );
    } finally {
      locked.current = false;

      if (generation.current === current) setExporting(false);
    }
  }

  return (
    <CrmExportView
      eligible={eligible}
      inline={inline}
      status={status}
      loading={loading}
      exporting={exporting}
      blocked={blocked}
      onExport={() => void exportLead()}
      onCheck={() => void check(true)}
    />
  );
}
