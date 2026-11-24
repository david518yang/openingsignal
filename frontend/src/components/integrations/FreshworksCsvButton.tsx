"use client";

import { useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { getSupabaseClient } from "@/lib/supabase-client";

const FALLBACK_NAME = "openingsignal-freshworks-deal.csv";

/** `attachment; filename="x.csv"` -> `x.csv`. */
export function attachmentFileName(header: string | null): string {
  const name = header?.match(/filename="([^"]+)"/)?.[1];
  return name && /^[\w.-]+\.csv$/.test(name) ? name : FALLBACK_NAME;
}

/**
 * Downloads this one lead as a Freshworks CRM deal-import CSV.
 * The user imports it in Freshworks under Deals > Import.
 */
export default function FreshworksCsvButton({
  leadId,
  eligible = false,
}: {
  leadId: string;
  eligible?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  if (!eligible) return null;

  async function download() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const client = getSupabaseClient();
      const session = client ? (await client.auth.getSession()).data.session : null;
      if (!session) throw new Error("Sign in to export leads.");
      const response = await fetch("/api/integrations/freshworks/deal-csv", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ leadId }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Could not build the Freshworks file.");
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = attachmentFileName(response.headers.get("content-disposition"));
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success({
        title: "Freshworks CSV downloaded",
        description: "In Freshworks, open Deals > Import and upload this file.",
        duration: 8000,
      });
    } catch (e) {
      toast.error({
        title: "Could not export to Freshworks",
        description: e instanceof Error ? e.message : "Please try again.",
        duration: 8000,
      });
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="h-6 gap-1.5 border-gray-200 px-2 text-[11px] shadow-none"
      aria-label="Download Freshworks deal CSV"
      title="Download this lead as a Freshworks deal CSV"
      aria-busy={busy}
      disabled={busy}
      onClick={() => void download()}
    >
      {busy ? (
        <Loader2 aria-hidden="true" className="!h-3.5 !w-3.5 animate-spin" />
      ) : (
        <Download aria-hidden="true" className="!h-3.5 !w-3.5" />
      )}
      Freshworks
    </Button>
  );
}
