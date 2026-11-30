"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { CrmLogo } from "./CrmLogo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  CRM_LABEL,
  connectCrm,
  connectFreshsales,
  disconnectCrm,
  fetchCrmStatus,
  setActiveCrm,
  toCrmRequestError,
  type CrmProvider,
  type CrmStatus,
} from "@/lib/crm-api";

const PROVIDERS: CrmProvider[] = ["salesforce", "hubspot", "freshsales"];

/**
 * Freshworks has no OAuth app flow: the team owner pastes the org URL and an
 * API key. `onSubmit` resolves to an error message, or null on success.
 */
export function FreshsalesConnectForm({
  reconnect,
  onSubmit,
}: {
  reconnect: boolean;
  onSubmit: (bundleUrl: string, apiKey: string) => Promise<string | null>;
}) {
  const [bundleUrl, setBundleUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = Boolean(bundleUrl.trim() && apiKey.trim());

  return (
    <form
      className="space-y-4 text-sm"
      onSubmit={async (event) => {
        event.preventDefault();

        if (!ready || busy) return;
        setBusy(true);
        setError("");
        const failure = await onSubmit(bundleUrl, apiKey);
        setBusy(false);

        if (failure) setError(failure);
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="freshworks-url">CRM URL</Label>
        <Input
          id="freshworks-url"
          placeholder="yourcompany.myfreshworks.com"
          value={bundleUrl}
          onChange={(event) => setBundleUrl(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          disabled={busy}
        />
        <p className="text-xs text-slate-500">
          The address you use to open Freshworks.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="freshworks-key">API key</Label>
        <Input
          id="freshworks-key"
          type="password"
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          disabled={busy}
        />
        <p className="text-xs text-slate-500">
          Find it in Personal Settings &gt; API Settings in Freshworks.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="submit" size="sm" disabled={busy || !ready}>
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Connecting...
            </>
          ) : reconnect ? (
            "Reconnect"
          ) : (
            "Connect"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

function statusPill(
  label: string,
  connected: boolean,
  loading: boolean,
) {
  if (loading)
    return (
      <span role="status" className="text-xs text-slate-500">
        Checking connection...
      </span>
    );

  return connected ? (
    <span
      role="status"
      aria-label={`${label} Connected`}
      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
      Connected
    </span>
  ) : (
    <span
      role="status"
      aria-label={`${label} Not connected`}
      className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600"
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-slate-400" />
      Not connected
    </span>
  );
}

export function CrmIntegrationsView({
  status,
  loading,
  busy,
  enabling,
  error,
  notice,
  onConnect,
  onConnectFreshsales,
  onDisconnect,
  onEnable,
  onReload,
}: {
  status: CrmStatus | null;
  loading: boolean;
  busy: string | null;
  enabling: CrmProvider | null;
  error: string;
  notice?: string;
  onConnect: (provider: CrmProvider) => void;
  onConnectFreshsales: (
    bundleUrl: string,
    apiKey: string,
  ) => Promise<string | null>;
  onDisconnect: (provider: CrmProvider) => void;
  onEnable: (provider: CrmProvider, enabled: boolean) => void;
  onReload: () => void;
}) {
  const [freshworksOpen, setFreshworksOpen] = useState(false);

  if (!status?.featureEnabled) {
    if (!error) return null;

    return (
      <div role="alert" className="space-y-2 py-6 text-sm text-red-700">
        <p>{error}</p>
        <Button variant="outline" size="sm" onClick={onReload} disabled={loading}>
          Retry integrations
        </Button>
      </div>
    );
  }

  return (
    <section
      id="integrations"
      aria-labelledby="integrations-heading"
      className="space-y-4 py-6 text-sm"
    >
      <h2 id="integrations-heading" className="font-semibold text-slate-900">
        CRM integration
      </h2>
      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
        {PROVIDERS.map((provider) => {
          const row = status.providers[provider];
          const label = CRM_LABEL[provider];
          const connected = row.connected && !row.requiresReconnect;
          const enabled = status.activeCrm === provider;
          // One CRM exports at a time: the other rows are inert until this one is off.
          const locked = Boolean(status.activeCrm) && !enabled;
          const idle = loading || Boolean(busy) || locked;
          const manage = status.teamAvailable && status.canManage;

          return (
            <li
              key={provider}
              data-locked={locked || undefined}
              title={
                locked
                  ? `Turn off ${CRM_LABEL[status.activeCrm!]} to use ${label}.`
                  : undefined
              }
              className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5${locked ? " opacity-50" : ""}`}
            >
              <span className="flex w-6 shrink-0 justify-center">
                <CrmLogo
                  provider={provider}
                  className={provider === "salesforce" ? "h-auto w-6" : "h-5 w-5"}
                />
              </span>
              <span className="font-medium text-slate-900">{label}</span>
              {statusPill(label, connected, loading)}
              {manage && (
                <div className="ml-auto flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={enabled}
                      disabled={idle || Boolean(enabling) || !connected}
                      onCheckedChange={(checked) => onEnable(provider, checked)}
                      aria-label={`Enable ${label}`}
                      className={enabled ? "bg-emerald-600" : undefined}
                    />
                    <span className="text-xs font-medium text-slate-600">
                      {enabling === provider ? "Updating..." : "Enable"}
                    </span>
                  </div>
                  {row.connected ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-24"
                      disabled={idle}
                      onClick={() => onDisconnect(provider)}
                    >
                      {busy === `${provider}:disconnect`
                        ? "Disconnecting..."
                        : "Disconnect"}
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-24"
                      disabled={idle}
                      onClick={() =>
                        provider === "freshsales"
                          ? setFreshworksOpen(true)
                          : onConnect(provider)
                      }
                    >
                      {busy === `${provider}:connect` ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : row.requiresReconnect ? (
                        "Reconnect"
                      ) : (
                        "Connect"
                      )}
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Dialog open={freshworksOpen} onOpenChange={setFreshworksOpen}>
        <DialogContent className="max-w-md">
          <DialogTitle>Connect Freshworks</DialogTitle>
          {freshworksOpen && (
            <FreshsalesConnectForm
              reconnect={status.providers.freshsales.requiresReconnect}
              onSubmit={async (bundleUrl, apiKey) => {
                const failure = await onConnectFreshsales(bundleUrl, apiKey);

                if (!failure) setFreshworksOpen(false);

                return failure;
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      {!status.teamAvailable && (
        <p className="text-slate-500">
          <Link className="underline" href="/settings/team">
            Manage your team
          </Link>{" "}
          to connect a CRM.
        </p>
      )}
      {!status.canManage && (
        <p className="text-slate-500">Your team owner manages these connections.</p>
      )}
      {notice && (
        <p role="status" className="text-slate-500">
          {notice}
        </p>
      )}
      {error && (
        <div role="alert" className="space-y-2 text-red-700">
          <p>{error}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={onReload}
            disabled={loading || Boolean(busy)}
          >
            Check connection
          </Button>
        </div>
      )}
    </section>
  );
}

export default function CrmIntegrations() {
  const [status, setStatus] = useState<CrmStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [enabling, setEnabling] = useState<CrmProvider | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const locked = useRef(false);
  const requestGeneration = useRef(0);

  const [callbackResults, setCallbackResults] = useState<
    Partial<Record<CrmProvider, string>>
  >({});

  async function reload() {
    const generation = ++requestGeneration.current;
    setLoading(true);
    setError("");

    try {
      const result = await fetchCrmStatus();

      if (generation === requestGeneration.current) setStatus(result);
    } catch (e) {
      if (generation === requestGeneration.current)
        setError(
          e instanceof Error ? e.message : "Unable to check CRM integrations.",
        );
    } finally {
      if (generation === requestGeneration.current) setLoading(false);
    }
  }

  useEffect(() => {
    const requests = requestGeneration;
    const url = new URL(window.location.href);
    const next: Partial<Record<CrmProvider, string>> = {};

    for (const provider of PROVIDERS) {
      const result = url.searchParams.get(provider);

      if (!result) continue;
      next[provider] = result;
      url.searchParams.delete(provider);
    }

    if (Object.keys(next).length) {
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      setCallbackResults(next);
    }

    void reload();

    return () => {
      requests.current++;
    };
  }, []);

  async function perform(provider: CrmProvider, action: "connect" | "disconnect") {
    if (locked.current) return;
    locked.current = true;
    setBusy(`${provider}:${action}`);
    setError("");
    setNotice("");
    setCallbackResults({});

    try {
      if (action === "connect") {
        const { authorizationUrl } = await connectCrm(provider);
        window.location.assign(authorizationUrl);
      } else {
        await disconnectCrm(provider);
        await reload();
        setNotice(
          `${CRM_LABEL[provider]} disconnected. Previous exports are preserved.`,
        );
      }
    } catch (e) {
      setError(toCrmRequestError(e).message);
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  async function connectFreshsalesKey(
    bundleUrl: string,
    apiKey: string,
  ): Promise<string | null> {
    if (locked.current) return "Another CRM change is in progress.";
    locked.current = true;
    setBusy("freshsales:connect");
    setError("");
    setNotice("");
    setCallbackResults({});

    try {
      const next = await connectFreshsales(bundleUrl, apiKey);
      setStatus(next);
      setNotice(
        next.activeCrm === "freshsales"
          ? "Freshworks connected. It is now the active CRM for export."
          : "Freshworks connected.",
      );

      return null;
    } catch (e) {
      return toCrmRequestError(e).message;
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  async function enable(provider: CrmProvider, enabled: boolean) {
    if (locked.current) return;
    locked.current = true;
    setEnabling(provider);
    setError("");
    setNotice("");

    try {
      const next = await setActiveCrm(enabled ? provider : "none");
      setStatus(next);
      const nowActive = next.activeCrm === provider;
      setNotice(
        enabled && nowActive
          ? `${CRM_LABEL[provider]} is now the active CRM for export.`
          : !enabled && !nowActive
            ? `${CRM_LABEL[provider]} export disabled.`
            : "",
      );
    } catch (e) {
      setError(toCrmRequestError(e).message);
    } finally {
      locked.current = false;
      setEnabling(null);
    }
  }

  const confirmed = PROVIDERS.filter((provider) => {
    if (callbackResults[provider] !== "connected") return false;
    const row = status?.providers[provider];

    return Boolean(row?.connected && !row.requiresReconnect);
  }).map((provider) => CRM_LABEL[provider]);

  const pending = PROVIDERS.filter((provider) => {
    if (callbackResults[provider] !== "connected") return false;

    return !confirmed.includes(CRM_LABEL[provider]);
  }).map((provider) => CRM_LABEL[provider]);

  const failed = PROVIDERS.filter(
    (provider) =>
      callbackResults[provider] && callbackResults[provider] !== "connected",
  ).map((provider) => CRM_LABEL[provider]);

  const callbackNotice = failed.length
    ? `${failed.join(" and ")} connection did not complete. Please try connecting again.`
    : !loading && !error && confirmed.length
      ? `${confirmed.join(" and ")} connection saved.`
      : "";

  const verificationError =
    !loading && status?.featureEnabled && pending.length
      ? `${pending.join(" and ")} returned successfully, but the connection could not be verified. Check the connection status before trying again.`
      : "";

  return (
    <CrmIntegrationsView
      status={status}
      loading={loading}
      busy={busy}
      enabling={enabling}
      error={error || verificationError}
      notice={notice || callbackNotice}
      onConnect={(provider) => void perform(provider, "connect")}
      onConnectFreshsales={connectFreshsalesKey}
      onDisconnect={(provider) => void perform(provider, "disconnect")}
      onEnable={(provider, enabled) => void enable(provider, enabled)}
      onReload={() => void reload()}
    />
  );
}
