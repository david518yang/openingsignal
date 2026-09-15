"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  toCrmRequestError,
  type HubSpotSettings,
  type HubSpotSettingsPatch,
} from "@/lib/crm-api";
import {
  DEFAULT_HUBSPOT_REDIRECT_URI,
  hubspotSettingsForm,
  hubspotSettingsFormProblem,
  hubspotSettingsPatch,
  isEmptyPatch,
  type HubSpotSettingsForm as FormState,
} from "@/lib/hubspot/settings";

export type SaveHubSpotSettings = (
  patch: HubSpotSettingsPatch,
) => Promise<HubSpotSettings | null>;

const SECRET_PLACEHOLDER = "•••••••• configured — leave blank to keep";

/**
 * FM-OS-199 — HubSpot app credential fields inside the HubSpot integration
 * card. The secret is write-only: it is posted once through the same-origin
 * proxy to the CRM backend and only `client_secret_set` ever comes back.
 */
export function HubSpotSettingsForm({
  settings,
  disabled = false,
  onSave,
}: {
  settings: HubSpotSettings | null;
  disabled?: boolean;
  onSave: SaveHubSpotSettings;
}) {
  const [form, setForm] = useState<FormState>(() => hubspotSettingsForm(settings));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Re-seed from fresh status unless the admin is mid-edit.
  useEffect(() => {
    if (!dirty) setForm(hubspotSettingsForm(settings));
  }, [settings, dirty]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setDirty(true);
    setError("");
    setNotice("");
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || disabled) return;
    setError("");
    setNotice("");
    const problem = hubspotSettingsFormProblem(form, settings);
    if (problem) {
      setError(problem);
      return;
    }
    const patch = hubspotSettingsPatch(form, settings);
    if (isEmptyPatch(patch)) {
      setNotice("No changes to save.");
      return;
    }
    setSaving(true);
    try {
      const saved = await onSave(patch);
      setDirty(false);
      setForm(hubspotSettingsForm(saved ?? settings));
      setNotice(
        patch.client_secret
          ? "HubSpot app credentials saved. The secret is stored encrypted and will not be shown again."
          : "HubSpot settings saved.",
      );
    } catch (e) {
      setError(toCrmRequestError(e).message);
    } finally {
      setSaving(false);
    }
  }

  const busy = saving || disabled;
  const secretSet = Boolean(settings?.clientSecretSet);
  const usingEnv = settings?.source === "env";

  return (
    <form
      onSubmit={(event) => void submit(event)}
      aria-labelledby="hubspot-app-heading"
      className="mt-3 space-y-3 border-t border-slate-100 pt-3"
    >
      <div className="space-y-0.5">
        <h3 id="hubspot-app-heading" className="text-sm font-medium text-slate-900">
          HubSpot app credentials
        </h3>
        <p className="text-xs text-slate-500">
          From your HubSpot developer app. The client secret is stored encrypted
          by the CRM backend and is never shown again.
        </p>
        {usingEnv && (
          <p className="text-xs text-slate-500">
            Using server defaults until team credentials are saved.
          </p>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="hubspot-client-id" className="text-xs text-slate-700">
            Client ID
          </Label>
          <Input
            id="hubspot-client-id"
            name="client_id"
            value={form.clientId}
            onChange={(event) => update("clientId", event.target.value)}
            disabled={busy}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
            className="h-9 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="hubspot-client-secret" className="text-xs text-slate-700">
            Client Secret
          </Label>
          <Input
            id="hubspot-client-secret"
            name="client_secret"
            type="password"
            value={form.clientSecret}
            onChange={(event) => update("clientSecret", event.target.value)}
            disabled={busy}
            autoComplete="new-password"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={secretSet ? SECRET_PLACEHOLDER : "Client secret"}
            aria-describedby="hubspot-client-secret-help"
            className="h-9 text-sm"
          />
          <p id="hubspot-client-secret-help" className="text-xs text-slate-500">
            {secretSet
              ? "A secret is configured. Enter a new one only to rotate it."
              : "Write-only. Sent once to the CRM backend and encrypted at rest."}
          </p>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="hubspot-redirect-uri" className="text-xs text-slate-700">
              Redirect URI
            </Label>
            {form.redirectUri.trim() !== DEFAULT_HUBSPOT_REDIRECT_URI && (
              <button
                type="button"
                disabled={busy}
                onClick={() => update("redirectUri", DEFAULT_HUBSPOT_REDIRECT_URI)}
                className="text-xs text-slate-500 underline-offset-2 hover:underline disabled:opacity-50"
              >
                Use default
              </button>
            )}
          </div>
          <Input
            id="hubspot-redirect-uri"
            name="redirect_uri"
            type="url"
            inputMode="url"
            value={form.redirectUri}
            onChange={(event) => update("redirectUri", event.target.value)}
            disabled={busy}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={DEFAULT_HUBSPOT_REDIRECT_URI}
            aria-describedby="hubspot-redirect-uri-help"
            className="h-9 text-sm"
          />
          <p id="hubspot-redirect-uri-help" className="text-xs text-slate-500">
            Add this exact URL to the HubSpot app&apos;s redirect URLs.
          </p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="hubspot-static-list-id" className="text-xs text-slate-700">
            Static list ID{" "}
            <span className="font-normal text-slate-500">(optional)</span>
          </Label>
          <Input
            id="hubspot-static-list-id"
            name="static_list_id"
            inputMode="numeric"
            value={form.staticListId}
            onChange={(event) => update("staticListId", event.target.value)}
            disabled={busy}
            autoComplete="off"
            spellCheck={false}
            placeholder="123"
            aria-describedby="hubspot-static-list-id-help"
            className="h-9 text-sm"
          />
          <p id="hubspot-static-list-id-help" className="text-xs text-slate-500">
            HubSpot static list for exported contacts.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" size="sm" disabled={busy}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Saving...
            </>
          ) : (
            "Save HubSpot settings"
          )}
        </Button>
        {notice && (
          <p role="status" className="text-xs text-slate-500">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="text-xs text-red-700">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}
