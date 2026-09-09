"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Loader2 } from "lucide-react";
import { SalesforceLogo } from "./SalesforceLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { salesforceRequest, type SalesforceStatus } from "@/lib/salesforce-api";

export function SalesforceIntegrationView({ status, loading, busy, error, notice, onConnect, onDisconnect, onReload }: {
  status: SalesforceStatus | null; loading: boolean; busy: string | null; error: string; notice?: string;
  onConnect: () => void; onDisconnect: () => void; onReload: () => void;
}) {
  if (!status?.featureEnabled) return <p role={error ? "alert" : "status"} className="text-sm text-slate-600">{loading ? "Checking integrations..." : error || "No integrations are available for this account."}</p>;
  return <Card className="border-slate-200 bg-white shadow-sm">
    <CardHeader><CardTitle className="flex items-center gap-2 text-lg text-slate-900"><SalesforceLogo className="h-auto w-10" /> Salesforce</CardTitle>
      <p className="text-sm text-slate-500">Export OpeningSignal leads directly into Salesforce.</p>
    </CardHeader>
    <CardContent className="space-y-4">
      {loading ? <p role="status" className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Checking connection...</p> : status && <>
        {!status.teamAvailable ? <p className="text-sm text-slate-600">Salesforce connects to an OpeningSignal team. <Link className="underline" href="/settings/team">Manage your team</Link> to get started.</p> : <>
          {status.connected && !status.requiresReconnect && <p role="status" className="flex items-center gap-2 text-sm font-medium text-emerald-700"><Check className="h-4 w-4" /> Salesforce Connected</p>}
          {status.requiresReconnect && <p className="text-sm text-amber-700">Salesforce authorization expired. Reconnect Salesforce.</p>}
          {status.canManage ? <div className="flex flex-wrap gap-2">
            <Button disabled={Boolean(busy)} onClick={onConnect}>{busy === "connect" ? <><Loader2 className="h-4 w-4 animate-spin" /> Connecting...</> : status.connected || status.requiresReconnect ? "Reconnect Salesforce" : "Connect Salesforce"}</Button>
            {status.connected && <Button variant="outline" disabled={Boolean(busy)} onClick={onDisconnect}>{busy === "disconnect" ? "Disconnecting..." : "Disconnect"}</Button>}
          </div> : <p className="text-sm text-slate-500">Your team owner manages the Salesforce connection.</p>}
        </>}
      </>}
      {notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}
      {error && <div role="alert" className="space-y-2 text-sm text-red-700"><p>{error}</p><Button variant="outline" onClick={onReload} disabled={Boolean(busy)}>Check connection</Button></div>}
    </CardContent>
  </Card>;
}

export default function SalesforceIntegration() {
  const [status, setStatus] = useState<SalesforceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const locked = useRef(false);
  async function reload() {
    setLoading(true); setError("");
    try { setStatus(await salesforceRequest<SalesforceStatus>("status")); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to check Salesforce."); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("salesforce");
    if (result) {
      setNotice(result === "connected" ? "Salesforce connection saved." : "Salesforce connection did not complete. Please try connecting again.");
      url.searchParams.delete("salesforce");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    void reload();
  }, []);
  async function perform(action: "connect" | "disconnect") {
    if (locked.current) return;
    locked.current = true; setBusy(action); setError(""); setNotice("");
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
  return <SalesforceIntegrationView status={status} loading={loading} busy={busy} error={error} notice={notice} onConnect={() => void perform("connect")} onDisconnect={() => void perform("disconnect")} onReload={() => void reload()} />;
}


/** The server decides pilot access; a profile tier never grants CRM access. */
export function SalesforceSettingsLink() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    void salesforceRequest<SalesforceStatus>("status").then(result => {
      if (active) setEnabled(result.featureEnabled === true);
    }).catch(() => { if (active) setEnabled(false); });
    return () => { active = false; };
  }, []);
  if (!enabled) return null;
  return <Link href="/settings/integrations" className="flex items-center justify-between rounded-lg border border-slate-200 p-4 text-sm font-medium text-slate-900 hover:bg-slate-50">Integrations <span aria-hidden="true">↗</span></Link>;
}
