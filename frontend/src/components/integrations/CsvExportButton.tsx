"use client";

import React, { useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import type { Restaurant } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import {
  buildLeadsCsv,
  countCsvRecords,
  csvExportFilename,
  csvExportSearch,
  csvExportVertical,
} from "@/lib/csv-export";
import { trackEvent } from "@/lib/mixpanel";
import { getSupabaseClient } from "@/lib/supabase-client";

// Set after the server says it has no export backend, so later clicks skip the round trip.
let serverExportUnavailable = false;

async function fetchServerCsv(search: string): Promise<string | null> {
  if (serverExportUnavailable) return null;

  try {
    const session = await getSupabaseClient()?.auth.getSession();
    const token = session?.data.session?.access_token;

    if (!token) return null;

    const response = await fetch(`/api/exports/csv?${search}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "text/csv" },
      cache: "no-store",
    });

    if (response.status === 501) serverExportUnavailable = true;

    if (!response.ok || !response.headers.get("content-type")?.includes("text/csv")) return null;

    return await response.text();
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
 * Downloads the leads on screen (after search, pills, quick filters and the
 * food/retail toggle) as a Toast/CRM-ready CSV. Render it only for paid and
 * admin users: it exports contact columns.
 */
export function CsvExportButton({
  leads,
  leadVertical,
  canExport,
  partial = false,
  disabled = false,
}: {
  /** The filtered, sorted list exactly as shown. */
  leads: readonly Restaurant[];
  /** RestaurantLayout's `leadVertical`; undefined means the food feed. */
  leadVertical: string | undefined;
  /** Paid plan or admin. False renders nothing. */
  canExport: boolean;
  /** More leads exist on the server than the list has loaded. */
  partial?: boolean;
  disabled?: boolean;
}) {
  const [exporting, setExporting] = useState(false);
  const locked = useRef(false);

  if (!canExport) return null;

  const count = leads.length;
  const countText = count.toLocaleString();
  const leadWord = count === 1 ? "lead" : "leads";

  const title = partial
    ? `Exports the ${countText} ${leadWord} loaded so far. Scroll the list to load more first.`
    : `Download ${countText} ${leadWord} as CSV`;

  async function exportLeads() {
    if (locked.current || count === 0) return;
    locked.current = true;
    setExporting(true);

    try {
      const vertical = csvExportVertical(leadVertical);
      const filename = csvExportFilename(vertical, new Date());
      const search = csvExportSearch({ vertical, leadIds: leads.map((lead) => String(lead.id)) });
      const serverCsv = search ? await fetchServerCsv(search) : null;

      const csv =
        serverCsv ??
        buildLeadsCsv(leads, { includeContacts: canExport, origin: window.location.origin });

      const rows = countCsvRecords(csv);

      downloadCsv(csv, filename);
      void trackEvent("Leads CSV Exported", {
        vertical,
        row_count: rows,
        source: serverCsv ? "server" : "browser",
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
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="h-7 gap-1.5 border-gray-200 px-2 text-xs shadow-none"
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
      CSV
      <span className="tabular-nums text-gray-500">
        {countText}
        {partial ? "+" : ""}
      </span>
    </Button>
  );
}
