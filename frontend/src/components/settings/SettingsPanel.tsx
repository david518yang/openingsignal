"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import CrmIntegrations from "@/components/integrations/CrmIntegrations";
import LeadPreferencesSection from "@/components/settings/LeadPreferencesSection";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { isCrmCandidate } from "@/lib/crm-access";
import { getSupabaseClient } from "@/lib/supabase-client";
import { Button } from "@/components/ui/button";

type SettingsPanelProps = {
  onClose?: () => void;
};

type Tier = "basic" | "pro" | "max" | "team" | "trial" | "admin" | "free" | null;

type ProfilePlan = {
  tier: string | null;
  team_id: string | null;
  subscription_status: string | null;
};

function normalizeTier(value: unknown): Tier {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();

  if (
    normalized === "basic" ||
    normalized === "pro" ||
    normalized === "max" ||
    normalized === "team" ||
    normalized === "trial" ||
    normalized === "admin" ||
    normalized === "free"
  ) {
    return normalized;
  }

  return null;
}

function isActiveSubscriptionStatus(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const normalized = value.trim().toLowerCase();

  return ["active", "trialing", "past_due"].includes(normalized);
}

export default function SettingsPanel({ onClose }: SettingsPanelProps = {}) {
  void onClose;

  const { user, isPaid, isLoaded, userTier, teamInfo, subscriptionStatus } =
    usePaidStatus();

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

  const hasDirectPaidTier =
    normalizedDirectTier === "basic" ||
    normalizedDirectTier === "pro" ||
    normalizedDirectTier === "max" ||
    normalizedDirectTier === "trial" ||
    normalizedDirectTier === "team" ||
    normalizedDirectTier === "admin";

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
        : userTier === "max" || normalizedDirectTier === "max"
          ? "Max"
          : userTier === "pro" || normalizedDirectTier === "pro" ||
            userTier === "basic" || normalizedDirectTier === "basic"
          ? "Pro (Individual)"
          : userTier === "trial" || normalizedDirectTier === "trial"
              ? "Trial"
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
        setDirectProfile(null);

        const response = await supabase
          .from("profiles")
          .select("tier, team_id, subscription_status, subscription_cancel_at")
          .eq("user_id", user.id)
          .maybeSingle();

        if (response.data) {
          setDirectProfile({
            tier: (response.data.tier as string | null) ?? null,
            team_id: (response.data.team_id as string | null) ?? null,
            subscription_status:
              (response.data.subscription_status as string | null) ?? null,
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
      <header className="border-b border-slate-200 px-5 py-5 pr-14 sm:px-6 sm:pr-14">
        <h1 className="text-xl font-semibold">Settings</h1>
      </header>

      <div className="divide-y divide-slate-200 px-5 sm:px-6">
        <section aria-labelledby="account-heading" className="space-y-4 py-6">
          <h2 id="account-heading" className="font-semibold">Account</h2>
          <div className="space-y-1">
            <p className="text-slate-500">Email</p>
            <p className="break-words">{user?.email}</p>
          </div>
          <details className="text-slate-500">
            <summary className="w-fit cursor-pointer text-xs hover:text-slate-900">Account ID</summary>
            <div className="mt-2 flex items-center gap-2">
              <code className="min-w-0 break-all text-xs">{user?.id}</code>
              <Button type="button" variant="ghost" size="icon" onClick={copyUserId}
                className="h-8 w-8 shrink-0" aria-label={copied ? "Account ID copied" : "Copy account ID"}>
                {copied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </details>
        </section>

        <section aria-labelledby="subscription-heading" className="space-y-4 py-6">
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

        {user?.id && <LeadPreferencesSection key={user.id} userId={user.id} />}

        {user && isCrmCandidate(directProfile) && (
          <CrmIntegrations key={user.id} />
        )}

        <section aria-labelledby="support-heading" className="space-y-3 py-6">
          <h2 id="support-heading" className="font-semibold">Support</h2>
          <a href="mailto:support@openingsignal.com" className="text-slate-600 underline underline-offset-4 hover:text-slate-900">
            support@openingsignal.com
          </a>
        </section>
      </div>
    </div>
  );
}
