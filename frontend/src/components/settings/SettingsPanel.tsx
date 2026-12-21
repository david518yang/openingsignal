"use client";

import { PLAN_LABELS, isMetroPlanTier, parsePlanTier, type PlanTier } from "@/lib/plan-limits";
import { isNewsletterAdvocateTier } from "@/lib/plan-access";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import CrmIntegrations from "@/components/integrations/CrmIntegrations";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSharedClientProfile } from "@/lib/client-profile-cache";
import { isCrmCandidate } from "@/lib/crm-access";
import { getSupabaseClient } from "@/lib/supabase-client";
import { parseViewAsTier, VIEW_AS_OPTIONS, writeViewAsTier } from "@/lib/view-as-tier";
import { Button } from "@/components/ui/button";

type SettingsPanelProps = {
  onClose?: () => void;
};

type Tier = PlanTier | null;

type ProfilePlan = {
  tier: string | null;
  team_id: string | null;
  subscription_status: string | null;
};

function normalizeTier(value: string | null | undefined): Tier {
  return parsePlanTier(value);
}

function isActiveSubscriptionStatus(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const normalized = value.trim().toLowerCase();

  return ["active", "trialing", "past_due"].includes(normalized);
}

export default function SettingsPanel({ onClose }: SettingsPanelProps = {}) {
  void onClose;

  const { user, isPaid, isLoaded, userTier, teamInfo, subscriptionStatus, isAccountAdmin, viewAsTier } =
    usePaidStatus({ includeLookupCount: false });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [directProfile, setDirectProfile] = useState<ProfilePlan | null>(null);

  const hasActiveSubscription = isActiveSubscriptionStatus(subscriptionStatus);
  const normalizedDirectTier = normalizeTier(directProfile?.tier);
  const hasDirectTeam = Boolean(directProfile?.team_id);

  const normalizedDirectStatus = (directProfile?.subscription_status ?? "")
    .trim()
    .toLowerCase();

  const hasDirectActiveSubscription = isActiveSubscriptionStatus(
    normalizedDirectStatus
  );

  const hasDirectPaidTier = normalizedDirectTier !== null && normalizedDirectTier !== "free";

  const metroPlanTier = isMetroPlanTier(userTier)
    ? userTier
    : isMetroPlanTier(normalizedDirectTier)
      ? normalizedDirectTier
      : null;

  const hasDisplayPaidAccess =
    isPaid ||
    normalizedDirectTier === "admin" ||
    (hasDirectPaidTier && hasDirectActiveSubscription);

  const currentPlanLabel =
    userTier === "admin" || normalizedDirectTier === "admin"
      ? "Admin"
      : teamInfo?.isOwner ||
    hasDirectTeam ||
    normalizedDirectTier === "team" ||
    userTier === "team"
      ? "Team"
      : teamInfo && !teamInfo.isOwner
        ? "Team Member"
        : metroPlanTier
          ? PLAN_LABELS[metroPlanTier]
        : userTier === "max" || normalizedDirectTier === "max"
          ? "Max"
          : userTier === "pro" || normalizedDirectTier === "pro" ||
            userTier === "basic" || normalizedDirectTier === "basic"
          ? "Pro (Individual)"
          : userTier === "trial" || normalizedDirectTier === "trial"
              ? "Trial"
              : isNewsletterAdvocateTier(directProfile?.tier)
                ? "Newsletter Advocate"
                : userTier === "free" || normalizedDirectTier === "free"
                  ? "Free"
                  : hasActiveSubscription || hasDirectActiveSubscription
                    ? "Pro (Individual)"
                    : "Free";

  useEffect(() => {
    const loadDirectProfile = async () => {
      if (!user?.id) {
        setDirectProfile(null);

        return;
      }

      const supabase = getSupabaseClient();

      if (!supabase) return;

      try {
        const profile = await getSharedClientProfile(supabase, user.id);

        if (profile) {
          setDirectProfile({
            tier: profile.tier ?? null,
            team_id: profile.team_id ?? null,
            subscription_status: profile.subscription_status ?? null,
          });
        } else {
          setDirectProfile(null);
        }
      } catch {
        setDirectProfile(null);
      }
    };

    loadDirectProfile();
  }, [user?.id]);

  const handleManageSubscription = async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = getSupabaseClient();

      if (!supabase) {
        setError("Configuration error. Please try again later.");
        setLoading(false);

        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setError("Please sign in to manage your subscription.");
        setLoading(false);

        return;
      }

      const response = await fetch("/api/stripe/create-portal-session", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ return_url: window.location.href }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        setError(errorData.error || "Failed to open billing portal");
        setLoading(false);

        return;
      }

      const { url } = await response.json();

      if (url) {
        window.location.href = url;
      }
    } catch {
      setError("An error occurred. Please try again.");
      setLoading(false);
    }
  };

  const copyUserId = async () => {
    if (user?.id) {
      await navigator.clipboard.writeText(user.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!isLoaded) {
    return (
      <div className="min-h-48 flex items-center justify-center text-slate-600">
        Loading...
      </div>
    );
  }

  return (
    <div className="w-full rounded-xl border border-slate-200 bg-white text-sm text-slate-900">
      <header className="border-b border-slate-200 px-4 py-3 pr-12">
        <h1 className="text-base font-semibold">Settings</h1>
      </header>

      <div className="divide-y divide-slate-200 px-4">
        <section aria-labelledby="account-heading" className="space-y-1.5 py-3">
          <h2 id="account-heading" className="font-semibold">Account</h2>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500">Email</span>
            <span className="min-w-0 break-words text-right">{user?.email}</span>
          </div>
          <details className="text-slate-500">
            <summary className="w-fit cursor-pointer text-xs hover:text-slate-900">Account ID</summary>
            <div className="mt-1 flex items-center gap-2">
              <code className="min-w-0 break-all text-xs">{user?.id}</code>
              <Button type="button" variant="ghost" size="icon" onClick={copyUserId}
                className="h-7 w-7 shrink-0" aria-label={copied ? "Account ID copied" : "Copy account ID"}>
                {copied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </details>
        </section>

        <section aria-labelledby="subscription-heading" className="space-y-2 py-3">
          <h2 id="subscription-heading" className="font-semibold">Subscription</h2>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500">Current plan</span>
            <span className="font-medium">{currentPlanLabel}</span>
          </div>
          {teamInfo?.isOwner && <p className="text-slate-500">{teamInfo.seatsUsed} of {teamInfo.seatCount} seats used</p>}
          {teamInfo && !teamInfo.isOwner && <p className="text-slate-500">Team: {teamInfo.name}</p>}
          <div className="flex flex-wrap gap-2">
            {!teamInfo && hasDisplayPaidAccess && (
              <Button type="button" variant="outline" size="sm" onClick={handleManageSubscription} disabled={loading}>
                {loading ? "Opening billing..." : "Manage subscription"}
              </Button>
            )}
            {teamInfo?.isOwner && <>
              <Button asChild variant="outline" size="sm"><Link href="/settings/team">Manage team</Link></Button>
              <Button type="button" variant="outline" size="sm" onClick={handleManageSubscription} disabled={loading}>
                {loading ? "Opening billing..." : "Manage billing"}
              </Button>
            </>}
            {teamInfo && !teamInfo.isOwner && <p className="text-slate-500">Your team admin manages your subscription.</p>}
            {!hasDisplayPaidAccess && <Button asChild size="sm"><Link href="/pricing">Upgrade to Pro</Link></Button>}
          </div>
          {error && <p role="alert" className="text-red-700">{error}</p>}
        </section>

        {isAccountAdmin && (
          <section aria-labelledby="view-as-heading" className="space-y-1.5 py-3">
            <div className="flex items-center justify-between gap-4">
              <h2 id="view-as-heading" className="font-semibold">
                <label htmlFor="view-as-tier">View the app as</label>
              </h2>
              <select
                id="view-as-tier"
                value={viewAsTier ?? "admin"}
                onChange={(event) => {
                  const next = parseViewAsTier(event.target.value);

                  if (next) writeViewAsTier(next);
                }}
                className="h-8 rounded-md border border-slate-300 bg-white px-2 text-sm"
              >
                {VIEW_AS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-slate-500">
              Changes only what this browser shows: plan limits, labels and admin tools. Your
              account stays admin, and the server still applies admin access.
            </p>
          </section>
        )}

        {user && isCrmCandidate(directProfile) && (
          <CrmIntegrations key={user.id} />
        )}

        <section aria-labelledby="support-heading" className="flex items-center justify-between gap-4 py-3">
          <h2 id="support-heading" className="font-semibold">Support</h2>
          <a href="mailto:support@openingsignal.com" className="text-slate-600 underline underline-offset-4 hover:text-slate-900">
            support@openingsignal.com
          </a>
        </section>
      </div>
    </div>
  );
}
