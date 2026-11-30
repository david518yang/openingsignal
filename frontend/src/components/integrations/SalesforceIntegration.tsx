"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { SalesforceLogo } from "./SalesforceLogo";
import { Button } from "@/components/ui/button";
import { salesforceRequest, type SalesforceStatus } from "@/lib/salesforce-api";

export function SalesforceIntegrationView({ status, loading, busy, error, notice, onConnect, onDisconnect, onReload }: {
  status: SalesforceStatus | null; loading: boolean; busy: string | null; error: string; notice?: string;
  onConnect: () => void; onDisconnect: () => void; onReload: () => void;
}) {
  if (!status?.featureEnabled) {
    if (!error) return null;

    return <div role="alert" className="space-y-2 py-6 text-sm text-red-700">
      <p>{error}</p>
      <Button variant="outline" size="sm" onClick={onReload} disabled={loading}>Retry integrations</Button>
    </div>;
  }

  const connected = status.connected && !status.requiresReconnect;

  return <section id="integrations" aria-labelledby="integrations-heading" className="space-y-4 py-6 text-sm">
    <h2 id="integrations-heading" className="font-semibold text-slate-900">Integrations</h2>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <SalesforceLogo className="h-auto w-9" />
        <span className="sr-only">Salesforce</span>
        {loading ? <span role="status" className="text-xs text-slate-500">Checking connection...</span> : connected ? (
          <span role="status" aria-label="Salesforce Connected" className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-600" />Connected
          </span>
        ) : <span role="status" aria-label="Salesforce Not connected" className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-slate-400" />Not connected
        </span>}
      </div>
      {status.teamAvailable && status.canManage && <div className="flex items-center gap-2">
        {!connected && <Button variant="outline" size="sm" disabled={loading || Boolean(busy)} onClick={onConnect}>
          {busy === "connect" ? <><Loader2 className="h-4 w-4 animate-spin" /> Connecting...</> : status.requiresReconnect ? "Reconnect" : "Connect"}
        </Button>}
        {status.connected && <Button variant="ghost" size="sm" className="text-slate-500" disabled={loading || Boolean(busy)} onClick={onDisconnect}>
          {busy === "disconnect" ? "Disconnecting..." : "Disconnect"}
        </Button>}
      </div>}
    </div>
    {!status.teamAvailable && <p className="text-slate-500"><Link className="underline" href="/settings/team">Manage your team</Link> to connect Salesforce.</p>}
    {status.requiresReconnect && <p className="text-amber-700">Salesforce authorization expired. Reconnect to export leads.</p>}
    {!status.canManage && <p className="text-slate-500">Your team owner manages this connection.</p>}
    {notice && <p role="status" className="text-slate-500">{notice}</p>}
    {error && <div role="alert" className="space-y-2 text-red-700"><p>{error}</p><Button variant="outline" size="sm" onClick={onReload} disabled={loading || Boolean(busy)}>Check connection</Button></div>}
  </section>;
}

export default function SalesforceIntegration() {
  const [status, setStatus] = useState<SalesforceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const locked = useRef(false);
  const requestGeneration = useRef(0);
  const [callbackResult, setCallbackResult] = useState<string | null>(null);

  async function reload() {
    const generation = ++requestGeneration.current;
    setLoading(true); setError("");

    try {
      const result = await salesforceRequest<SalesforceStatus>("status");

      if (generation === requestGeneration.current) setStatus(result);
    } catch (e) {
      if (generation === requestGeneration.current) setError(e instanceof Error ? e.message : "Unable to check Salesforce.");
    } finally {
      if (generation === requestGeneration.current) setLoading(false);
    }
  }

  useEffect(() => {
    const requests = requestGeneration;
    const url = new URL(window.location.href);
    const result = url.searchParams.get("salesforce");

    if (result) {
      setCallbackResult(result);
      url.searchParams.delete("salesforce");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }

    void reload();

    return () => { requests.current++; };
  }, []);

  async function perform(action: "connect" | "disconnect") {
    if (locked.current) return;
    locked.current = true; setBusy(action); setError(""); setNotice(""); setCallbackResult(null);

    try {
      if (action === "connect") {
        const { authorizationUrl } = await salesforceRequest<{ authorizationUrl: string }>("connect");
        window.location.assign(authorizationUrl);
      } else {
        await salesforceRequest("disconnect", {});
        await reload();
        setNotice("Salesforce disconnected. Previous exports are preserved.");
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Salesforce is unavailable."); }
    finally { locked.current = false; setBusy(null); }
  }

  const confirmed = status?.connected && !status.requiresReconnect;

  const callbackNotice = callbackResult === "connected"
    ? (!loading && !error && confirmed ? "Salesforce connection saved." : "")
    : callbackResult ? "Salesforce connection did not complete. Please try connecting again." : "";

  const verificationError = callbackResult === "connected" && !loading && status?.featureEnabled && !confirmed
    ? "Salesforce returned successfully, but the connection could not be verified. Check the connection status before trying again."
    : "";

  return <SalesforceIntegrationView status={status} loading={loading} busy={busy} error={error || verificationError} notice={notice || callbackNotice} onConnect={() => void perform("connect")} onDisconnect={() => void perform("disconnect")} onReload={() => void reload()} />;
}
