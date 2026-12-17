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
  connectTwenty,
  disconnectCrm,
  fetchCrmStatus,
  parseCrmOAuthMessage,
  setActiveCrm,
  startTwentyOAuth,
  toCrmRequestError,
  twentyOAuthErrorMessage,
  type CrmProvider,
  type CrmStatus,
} from "@/lib/crm-api";

const PROVIDERS: CrmProvider[] = ["salesforce", "hubspot", "freshsales", "twenty"];

/** CRMs connected in a dialog: Freshworks by API key; Twenty by sign-in, or an API key. */
type KeyCrmProvider = "freshsales" | "twenty";

type KeyFormCopy = {
  idPrefix: string;
  urlLabel: string;
  urlPlaceholder: string;
  urlHelp: string;
  keyHelp: string;
};

const KEY_FORM_COPY: Record<KeyCrmProvider, KeyFormCopy> = {
  freshsales: {
    idPrefix: "freshworks",
    urlLabel: "CRM URL",
    urlPlaceholder: "yourcompany.myfreshworks.com",
    urlHelp: "The address you use to open Freshworks.",
    keyHelp: "Find it in Personal Settings → API Settings in Freshworks.",
  },
  twenty: {
    idPrefix: "twenty",
    urlLabel: "Workspace URL",
    urlPlaceholder: "https://yourworkspace.twenty.com",
    urlHelp: "The address you use to open Twenty.",
    keyHelp:
      "In Twenty, open Settings → APIs & Webhooks (Developers) → Create API key. Give the key a role that can create companies, people, opportunities and notes.",
  },
};

function isKeyCrmProvider(provider: CrmProvider): provider is KeyCrmProvider {
  return provider === "freshsales" || provider === "twenty";
}

/**
 * The team owner pastes the CRM URL and an API key (Freshworks; Twenty's
 * fallback). `onSubmit` resolves to an error message, or null on success.
 */
function KeyConnectForm({
  copy,
  reconnect,
  onSubmit,
}: {
  copy: KeyFormCopy;
  reconnect: boolean;
  onSubmit: (crmUrl: string, apiKey: string) => Promise<string | null>;
}) {
  const [crmUrl, setCrmUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = Boolean(crmUrl.trim() && apiKey.trim());

  return (
    <form
      className="space-y-4 text-sm"
      onSubmit={async (event) => {
        event.preventDefault();

        if (!ready || busy) return;
        setBusy(true);
        setError("");
        const failure = await onSubmit(crmUrl, apiKey);
        setBusy(false);

        if (failure) setError(failure);
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${copy.idPrefix}-url`}>{copy.urlLabel}</Label>
        <Input
          id={`${copy.idPrefix}-url`}
          placeholder={copy.urlPlaceholder}
          value={crmUrl}
          onChange={(event) => setCrmUrl(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          disabled={busy}
        />
        <p className="text-xs text-slate-500">{copy.urlHelp}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${copy.idPrefix}-key`}>API key</Label>
        <Input
          id={`${copy.idPrefix}-key`}
          type="password"
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          disabled={busy}
        />
        <p className="text-xs text-slate-500">{copy.keyHelp}</p>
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

export function FreshsalesConnectForm(props: {
  reconnect: boolean;
  onSubmit: (bundleUrl: string, apiKey: string) => Promise<string | null>;
}) {
  return <KeyConnectForm copy={KEY_FORM_COPY.freshsales} {...props} />;
}

export function TwentyConnectForm(props: {
  reconnect: boolean;
  onSubmit: (baseUrl: string, apiKey: string) => Promise<string | null>;
}) {
  return <KeyConnectForm copy={KEY_FORM_COPY.twenty} {...props} />;
}

/**
 * "Sign in with Twenty": a popup runs Twenty's sign-in and approval. The
 * workspace URL is optional (blank = Twenty Cloud). An API key stays
 * available for teams that prefer one. Both callbacks resolve to an error
 * message, or null on success.
 */
export function TwentyConnect({
  reconnect,
  onSignIn,
  onSubmitKey,
}: {
  reconnect: boolean;
  onSignIn: (workspaceUrl: string) => Promise<string | null>;
  onSubmitKey: (baseUrl: string, apiKey: string) => Promise<string | null>;
}) {
  const [useKey, setUseKey] = useState(false);
  const [workspaceUrl, setWorkspaceUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (useKey)
    return (
      <div className="space-y-3">
        <KeyConnectForm
          copy={KEY_FORM_COPY.twenty}
          reconnect={reconnect}
          onSubmit={onSubmitKey}
        />
        <button
          type="button"
          className="text-xs text-slate-500 underline underline-offset-2 hover:text-slate-900"
          onClick={() => setUseKey(false)}
        >
          Sign in with Twenty instead
        </button>
      </div>
    );

  return (
    <form
      className="space-y-4 text-sm"
      onSubmit={async (event) => {
        event.preventDefault();

        if (busy) return;
        setBusy(true);
        setError("");
        // onSignIn opens the popup before it awaits, inside this click.
        const failure = await onSignIn(workspaceUrl);
        setBusy(false);

        if (failure) setError(failure);
      }}
    >
      <p className="text-slate-600">
        Sign in to Twenty and approve OpeningSignal. Leads export to the
        workspace you approve, mapping Companies (Name, Website, AI Enrichment
        Analysis, ICP), People (Name, Email, Title, Phone, Source), and
        Opportunities matched to your workspace stages.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="twenty-workspace">Workspace URL (optional)</Label>
        <Input
          id="twenty-workspace"
          placeholder="yourworkspace.twenty.com"
          value={workspaceUrl}
          onChange={(event) => setWorkspaceUrl(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          disabled={busy}
        />
        <p className="text-xs text-slate-500">
          Leave blank for Twenty Cloud. Enter it for a self-hosted Twenty.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <DialogFooter className="items-center gap-2 sm:justify-between">
        <button
          type="button"
          className="text-xs text-slate-500 underline underline-offset-2 hover:text-slate-900"
          onClick={() => setUseKey(true)}
          disabled={busy}
        >
          Use an API key instead
        </button>
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Waiting for Twenty...
            </>
          ) : reconnect ? (
            "Reconnect with Twenty"
          ) : (
            "Sign in with Twenty"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Resolves with the popup's report, or null when it closes without one. */
function waitForTwentyPopup(popup: Window): Promise<string | null> {
  return new Promise((resolve) => {
    const finish = (result: string | null) => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(timer);
      resolve(result);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== popup)
        return;
      const message = parseCrmOAuthMessage(event);

      if (message) finish(message.result);
    };

    const timer = window.setInterval(() => {
      if (popup.closed) finish(null);
    }, 500);

    window.addEventListener("message", onMessage);
  });
}

/**
 * The one line under the CRM list for someone who cannot change it. A user
 * with no team gets the team link; a teammate learns who manages the CRMs and
 * where their exports go.
 */
export function crmAccessNote(status: CrmStatus): string | null {
  if (!status.teamAvailable) return null;

  if (status.canManage) return null;

  return status.activeCrm
    ? `Your team owner manages these connections. Leads export to ${CRM_LABEL[status.activeCrm]}.`
    : "Your team owner manages these connections. No CRM is enabled for export yet.";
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
  onConnectTwenty,
  onSignInTwenty,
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
  onConnectTwenty: (baseUrl: string, apiKey: string) => Promise<string | null>;
  onSignInTwenty: (workspaceUrl: string) => Promise<string | null>;
  onDisconnect: (provider: CrmProvider) => void;
  onEnable: (provider: CrmProvider, enabled: boolean) => void;
  onReload: () => void;
}) {
  const [keyDialog, setKeyDialog] = useState<KeyCrmProvider | null>(null);

  const reconnectDialog = keyDialog
    ? Boolean(status?.providers[keyDialog].requiresReconnect)
    : false;

  if (!status?.featureEnabled) {
    if (!error) return null;

    return (
      <div role="alert" className="space-y-2 py-3 text-sm text-red-700">
        <p>{error}</p>
        <Button variant="outline" size="sm" onClick={onReload} disabled={loading}>
          Retry integrations
        </Button>
      </div>
    );
  }

  const accessNote = crmAccessNote(status);

  return (
    <section
      id="integrations"
      aria-labelledby="integrations-heading"
      className="space-y-2 py-3 text-sm"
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
              className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-1.5${locked ? " opacity-50" : ""}`}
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
                        isKeyCrmProvider(provider)
                          ? setKeyDialog(provider)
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
      <Dialog
        open={keyDialog !== null}
        onOpenChange={(open) => {
          if (!open) setKeyDialog(null);
        }}
      >
        {/* Opens over the settings modal (z-[95]/z-[96]), so it sits above it. */}
        <DialogContent className="z-[98] max-w-md" overlayClassName="z-[97]">
          <DialogTitle>
            {reconnectDialog ? "Reconnect" : "Connect"}{" "}
            {keyDialog ? CRM_LABEL[keyDialog] : "CRM"}
          </DialogTitle>
          {keyDialog === "twenty" && (
            <TwentyConnect
              reconnect={status.providers.twenty.requiresReconnect}
              onSignIn={async (workspaceUrl) => {
                const failure = await onSignInTwenty(workspaceUrl);

                if (!failure) setKeyDialog(null);

                return failure;
              }}
              onSubmitKey={async (crmUrl, apiKey) => {
                const failure = await onConnectTwenty(crmUrl, apiKey);

                if (!failure) setKeyDialog(null);

                return failure;
              }}
            />
          )}
          {keyDialog === "freshsales" && (
            <KeyConnectForm
              copy={KEY_FORM_COPY.freshsales}
              reconnect={status.providers.freshsales.requiresReconnect}
              onSubmit={async (crmUrl, apiKey) => {
                const failure = await onConnectFreshsales(crmUrl, apiKey);

                if (!failure) setKeyDialog(null);

                return failure;
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      {!status.teamAvailable && (
        <p className="text-slate-500">
          <Link className="underline" href="/settings/team">
            Set up your team
          </Link>{" "}
          to connect a CRM.
        </p>
      )}
      {accessNote && <p className="text-slate-500">{accessNote}</p>}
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

  async function connectWithKey(
    provider: KeyCrmProvider,
    crmUrl: string,
    apiKey: string,
  ): Promise<string | null> {
    if (locked.current) return "Another CRM change is in progress.";
    locked.current = true;
    setBusy(`${provider}:connect`);
    setError("");
    setNotice("");
    setCallbackResults({});

    try {
      const next = await (provider === "twenty"
        ? connectTwenty(crmUrl, apiKey)
        : connectFreshsales(crmUrl, apiKey));

      setStatus(next);
      setNotice(
        next.activeCrm === provider
          ? `${CRM_LABEL[provider]} connected. It is now the active CRM for export.`
          : `${CRM_LABEL[provider]} connected.`,
      );

      return null;
    } catch (e) {
      return toCrmRequestError(e).message;
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }

  async function signInTwenty(workspaceUrl: string): Promise<string | null> {
    if (locked.current) return "Another CRM change is in progress.";
    // Open the popup now, inside the click, so the browser allows it.
    const popup = window.open("", "openingsignal-twenty", "popup,width=520,height=720");
    locked.current = true;
    setBusy("twenty:connect");
    setError("");
    setNotice("");
    setCallbackResults({});

    try {
      const { authorizationUrl } = await startTwentyOAuth(workspaceUrl);

      if (!popup) {
        // Popup blocked: sign in in this tab; the done page returns to Settings.
        window.location.assign(authorizationUrl);

        return null;
      }

      popup.location.href = authorizationUrl;
      const result = await waitForTwentyPopup(popup);
      const next = await fetchCrmStatus();
      setStatus(next);
      const row = next.providers.twenty;
      const connected = row.connected && !row.requiresReconnect;

      if (connected && (result === "connected" || result === null)) {
        setNotice(
          next.activeCrm === "twenty"
            ? "Twenty connected. It is now the active CRM for export."
            : "Twenty connected.",
        );

        return null;
      }

      if (result === null) return "The Twenty window closed before sign-in finished.";

      return result === "connected"
        ? "Twenty returned successfully, but the connection could not be verified. Check the connection status before trying again."
        : twentyOAuthErrorMessage(result);
    } catch (e) {
      popup?.close();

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

  const confirmed = PROVIDERS.flatMap((provider) => {
    if (callbackResults[provider] !== "connected") return [];
    const row = status?.providers[provider];

    return row?.connected && !row.requiresReconnect ? [CRM_LABEL[provider]] : [];
  });

  const pending = PROVIDERS.flatMap((provider) => {
    if (callbackResults[provider] !== "connected") return [];

    return confirmed.includes(CRM_LABEL[provider]) ? [] : [CRM_LABEL[provider]];
  });

  const failed = PROVIDERS.flatMap((provider) =>
    callbackResults[provider] && callbackResults[provider] !== "connected"
      ? [CRM_LABEL[provider]]
      : [],
  );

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
      onConnectFreshsales={(bundleUrl, apiKey) =>
        connectWithKey("freshsales", bundleUrl, apiKey)
      }
      onConnectTwenty={(baseUrl, apiKey) =>
        connectWithKey("twenty", baseUrl, apiKey)
      }
      onSignInTwenty={signInTwenty}
      onDisconnect={(provider) => void perform(provider, "disconnect")}
      onEnable={(provider, enabled) => void enable(provider, enabled)}
      onReload={() => void reload()}
    />
  );
}
