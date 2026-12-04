"use client";

import { useEffect } from "react";
import { CRM_OAUTH_MESSAGE } from "@/lib/crm-api";

/**
 * The Twenty sign-in popup ends here with `?twenty=connected|<error_code>`.
 * It tells the Settings window that opened it, then closes. Opened without a
 * popup (blocked, or a new tab), it returns to Settings, which reads `?twenty=`.
 */
export default function TwentyDonePage() {
  useEffect(() => {
    const result =
      new URL(window.location.href).searchParams.get("twenty") ?? "error";

    const opener: Window | null = window.opener;
    const settings = `/settings/integrations?twenty=${encodeURIComponent(result)}`;

    if (!opener || opener.closed) {
      window.location.replace(settings);

      return;
    }

    opener.postMessage(
      { type: CRM_OAUTH_MESSAGE, provider: "twenty", result },
      window.location.origin,
    );
    window.close();
    // Some browsers refuse close(); fall back to Settings in this window.
    const fallback = window.setTimeout(() => window.location.replace(settings), 1500);

    return () => window.clearTimeout(fallback);
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-white p-6 text-sm text-slate-600">
      <p role="status">Finishing Twenty sign-in…</p>
    </main>
  );
}
