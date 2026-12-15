"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import type { Restaurant } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ExportUsageMeter, ExportUsageRing } from "@/components/integrations/ExportUsage";
import { toast } from "@/components/ui/sonner";
import {
  countCsvRecords,
  csvExportFilename,
  csvExportSearch,
  csvExportVertical,
  SERVER_EXPORT_MAX_IDS,
} from "@/lib/csv-export";
import {
  type CsvExportQuota,
  csvExportErrorMessage,
  parseCsvExportQuota,
  quotaAllowsExport,
  quotaRemainingText,
} from "@/lib/csv-export-quota";
import { exportUsage } from "@/lib/csv-export-usage";
import { trackEvent } from "@/lib/mixpanel";
import { getSupabaseClient } from "@/lib/supabase-client";

type ServerCsv = { ok: true; csv: string } | { ok: false; message: string };

async function accessToken(): Promise<string | null> {
  const session = await getSupabaseClient()?.auth.getSession();

  return session?.data.session?.access_token ?? null;
}

async function fetchServerCsv(search: string): Promise<ServerCsv> {
  const token = await accessToken();

  if (!token) return { ok: false, message: "Sign in again to export." };

  const response = await fetch(`/api/exports/csv?${search}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "text/csv" },
    cache: "no-store",
  });

  const body = await response.text();

  if (response.ok && response.headers.get("content-type")?.includes("text/csv")) return { ok: true, csv: body };

  return { ok: false, message: csvExportErrorMessage(response.status, body) };
}

async function fetchQuota(): Promise<CsvExportQuota | null> {
  const token = await accessToken();

  if (!token) return null;

  try {
    const response = await fetch("/api/exports/quota", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    return response.ok ? parseCsvExportQuota(await response.text()) : null;
  } catch {
    return null;
  }
}

function downloadCsv(csv: string, filename: string) {
  // The byte-order mark makes Excel read UTF-8 names (café, São) correctly.
  const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports the saved leads on screen as a Toast/CRM-ready CSV. Render it only
 * while the Saved filter is on. The server builds the file and enforces the
 * plan's monthly cap (Regional 100, National 250 leads); there is no browser
 * fallback, so the cap cannot be skipped.
 */
export function CsvExportButton({
  leads,
  leadVertical,
  canExport,
  partial = false,
  disabled = false,
}: {
  /** The filtered, sorted saved leads exactly as shown. */
  leads: readonly Restaurant[];
  /** RestaurantLayout's `leadVertical`; undefined means the food feed. */
  leadVertical: string | undefined;
  /** Paid plan or admin, with the Saved filter on. False renders nothing. */
  canExport: boolean;
  /** More leads exist on the server than the list has loaded. */
  partial?: boolean;
  disabled?: boolean;
}) {
  const [exporting, setExporting] = useState(false);
  const [quota, setQuota] = useState<CsvExportQuota | null>(null);
  const locked = useRef(false);

  useEffect(() => {
    if (!canExport) return;

    let cancelled = false;

    void fetchQuota().then((next) => {
      if (!cancelled) setQuota(next);
    });

    return () => {
      cancelled = true;
    };
  }, [canExport]);

  if (!canExport || !quotaAllowsExport(quota)) return null;

  const count = leads.length;
  const countText = count.toLocaleString();
  const leadWord = count === 1 ? "lead" : "leads";

  const remainingText = quotaRemainingText(quota);

  const title = [
    partial
      ? `Exports the ${countText} saved ${leadWord} loaded so far. Scroll the list to load more first.`
      : `Download ${countText} saved ${leadWord} as CSV`,
    remainingText,
  ]
    .filter(Boolean)
    .join(" · ");

  async function exportLeads() {
    if (locked.current || count === 0) return;
    locked.current = true;
    setExporting(true);

    try {
      const vertical = csvExportVertical(leadVertical);
      const filename = csvExportFilename(vertical, new Date());
      const search = csvExportSearch({ vertical, leadIds: leads.map((lead) => String(lead.id)) });

      if (!search) throw new Error(`Export at most ${SERVER_EXPORT_MAX_IDS} leads at a time.`);

      const result = await fetchServerCsv(search);

      if (!result.ok) throw new Error(result.message);

      const csv = result.csv;

      const rows = countCsvRecords(csv);

      downloadCsv(csv, filename);
      void trackEvent("Leads CSV Exported", {
        vertical,
        row_count: rows,
        source: "server",
        partial,
      });
      toast.success({
        title: `Exported ${rows.toLocaleString()} ${rows === 1 ? "lead" : "leads"}`,
        description: filename,
      });
    } catch (e) {
      toast.error({
        title: "Could not export CSV",
        description: e instanceof Error ? e.message : "Try again in a moment.",
        duration: 8000,
      });
    } finally {
      locked.current = false;
      setExporting(false);
      void fetchQuota().then(setQuota);
    }
  }

  const usage = quota ? exportUsage(quota, count) : null;

  return (
    <span className="inline-flex items-center gap-1">
      <Button
        variant="outline"
        size="sm"
        className="h-7 gap-1.5 whitespace-nowrap border-gray-200 px-2 text-xs shadow-none"
        aria-label={exporting ? "Exporting CSV..." : `Export ${countText} ${leadWord} as CSV`}
        aria-busy={exporting}
        title={title}
        disabled={disabled || exporting || count === 0}
        onClick={() => void exportLeads()}
      >
        {exporting ? (
          <Loader2 aria-hidden="true" className="!h-3.5 !w-3.5 animate-spin" />
        ) : (
          <Download aria-hidden="true" className="!h-3.5 !w-3.5" />
        )}
        Export {countText}
        {partial ? "+" : ""} saved to CSV
      </Button>
      {usage ? (
        <Popover>
          <PopoverTrigger
            className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-xs tabular-nums text-gray-600 hover:bg-gray-100"
            aria-label={remainingText ? `CSV export usage: ${remainingText}` : "CSV export usage"}
          >
            <ExportUsageRing usage={usage} />
            {usage.remaining === null ? null : <span>{usage.remaining.toLocaleString()} left</span>}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-3">
            <ExportUsageMeter usage={usage} />
          </PopoverContent>
        </Popover>
      ) : null}
    </span>
  );
}
