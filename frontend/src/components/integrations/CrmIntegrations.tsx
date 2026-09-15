"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { CrmLogo } from "./CrmLogo";
import { HubSpotSettingsForm, type SaveHubSpotSettings } from "./HubSpotSettingsForm";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  CRM_LABEL,
  connectCrm,
  disconnectCrm,
  fetchCrmStatus,
  setActiveCrm,
  toCrmRequestError,
  updateHubSpotSettings,
  type CrmProvider,
  type CrmStatus,
  type HubSpotSettingsPatch,
} from "@/lib/crm-api";

const PROVIDERS: CrmProvider[] = ["salesforce", "hubspot"];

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
  onDisconnect,
  onEnable,
  onReload,
  onSaveHubSpotSettings,
}: {
  status: CrmStatus | null;
  loading: boolean;
  busy: string | null;
  enabling: CrmProvider | null;
  error: string;
  notice?: string;
  onConnect: (provider: CrmProvider) => void;
  onDisconnect: (provider: CrmProvider) => void;
  onEnable: (provider: CrmProvider, enabled: boolean) => void;
  onReload: () => void;
  /** FM-OS-199: when provided, the HubSpot card shows app credential fields. */
  onSaveHubSpotSettings?: SaveHubSpotSettings;
}) {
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
      <div className="space-y-1">
        <h2 id="integrations-heading" className="font-semibold text-slate-900">
          Integrations
        </h2>
        <p className="text-xs text-slate-500">
          Connect Salesforce or HubSpot. Only one CRM can be enabled for export
          at a time.
        </p>
      </div>
      <ul className="space-y-3">
        {PROVIDERS.map((provider) => {
          const row = status.providers[provider];
          const label = CRM_LABEL[provider];
          const connected = row.connected && !row.requiresReconnect;
          const enabled = status.activeCrm === provider;
          const rowBusy = busy === `${provider}:connect` || busy === `${provider}:disconnect`;
          return (
            <li
              key={provider}
              className="rounded-lg border border-slate-200 px-3 py-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                  <CrmLogo
                    provider={provider}
                    className={
                      provider === "hubspot" ? "h-7 w-7" : "h-auto w-9"
                    }
                  />
                  <span className="font-medium text-slate-900">{label}</span>
                  {statusPill(label, connected, loading)}
                </div>
                {status.teamAvailable && status.canManage && (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={enabled}
                        disabled={
                          loading ||
                          Boolean(busy) ||
                          Boolean(enabling) ||
                          !connected
                        }
                        onCheckedChange={(checked) => onEnable(provider, checked)}
                        aria-label={`Enable ${label}`}
                        className={enabled ? "bg-emerald-600" : undefined}
                      />
                      <span className="text-xs font-medium text-slate-600">
                        {enabling === provider ? "Updating..." : "Enable"}
                      </span>
                    </div>
                    {!connected && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={loading || Boolean(busy)}
                        onClick={() => onConnect(provider)}
                      >
                        {busy === `${provider}:connect` ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />{" "}
                            Connecting...
                          </>
                        ) : row.requiresReconnect ? (
                          "Reconnect"
                        ) : (
                          "Connect"
                        )}
                      </Button>
                    )}
                    {row.connected && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-slate-500"
                        disabled={loading || Boolean(busy)}
                        onClick={() => onDisconnect(provider)}
                      >
                        {busy === `${provider}:disconnect`
                          ? "Disconnecting..."
                          : "Disconnect"}
                      </Button>
                    )}
                  </div>
                )}
              </div>
              {row.requiresReconnect && (
                <p className="mt-2 text-amber-700">
                  {label} authorization expired. Reconnect to export leads.
                </p>
              )}
              {provider === "hubspot" &&
                status.teamAvailable &&
                status.canManage &&
                onSaveHubSpotSettings && (
                  <HubSpotSettingsForm
                    settings={row.settings ?? null}
                    disabled={loading || Boolean(busy)}
                    onSave={onSaveHubSpotSettings}
                  />
                )}
            </li>
          );
        })}
      </ul>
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

  async function saveHubSpotSettings(patch: HubSpotSettingsPatch) {
    const saved = await updateHubSpotSettings(patch);
    if (saved) {
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              providers: {
                ...prev.providers,
                hubspot: { ...prev.providers.hubspot, settings: saved },
              },
            }
          : prev,
      );
    } else {
      // Backend acknowledged without a settings body; refresh masked state.
      void reload();
    }
    return saved;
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
      onDisconnect={(provider) => void perform(provider, "disconnect")}
      onEnable={(provider, enabled) => void enable(provider, enabled)}
      onReload={() => void reload()}
      onSaveHubSpotSettings={saveHubSpotSettings}
    />
  );
}
