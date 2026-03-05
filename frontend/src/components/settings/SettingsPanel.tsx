"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  User,
  CreditCard,
  Mail,
  Copy,
  Check,
  Users,
  X,
} from "lucide-react";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";
import { hasActiveSubscriptionStatus } from "@/lib/onboarding-routing";

type SettingsPanelProps = {
  onClose?: () => void;
};

type Tier = "basic" | "pro" | "team" | "trial" | "free" | null;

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
    normalized === "team" ||
    normalized === "trial" ||
    normalized === "free"
  ) {
    return normalized;
  }
  return null;
}

export default function SettingsPanel({ onClose }: SettingsPanelProps = {}) {
  const { user, isPaid, isLoaded, userTier, teamInfo, subscriptionStatus } =
    usePaidStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [directProfile, setDirectProfile] = useState<ProfilePlan | null>(null);
  const hasActiveSubscription = hasActiveSubscriptionStatus(subscriptionStatus);
  const normalizedDirectTier = normalizeTier(directProfile?.tier);
  const hasDirectTeam = Boolean(directProfile?.team_id);
  const normalizedDirectStatus = (directProfile?.subscription_status ?? "").trim().toLowerCase();
  const hasDirectActiveSubscription = hasActiveSubscriptionStatus(
    normalizedDirectStatus
  );
  const hasDirectPaidTier =
    normalizedDirectTier === "basic" ||
    normalizedDirectTier === "pro" ||
    normalizedDirectTier === "trial" ||
    normalizedDirectTier === "team";
  const hasDisplayPaidAccess = isPaid || (hasDirectPaidTier && hasDirectActiveSubscription);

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
          .select("tier, team_id, subscription_status")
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

      const { data: { session } } = await supabase.auth.getSession();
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

  const getUserInitial = () => {
    if (user?.email) {
      return user.email.charAt(0).toUpperCase();
    }
    return "?";
  };

  if (!isLoaded) {
    return (
      <div className="min-h-48 flex items-center justify-center text-slate-600">
        Loading...
      </div>
    );
  }

  return (
    <div className="relative w-full max-w-2xl rounded-2xl border border-slate-200 bg-white px-4 py-5 shadow-xl sm:px-6">
      <button
        onClick={onClose}
        className="absolute right-3 top-3 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
        aria-label="Close settings"
      >
        <X className="h-4 w-4" />
      </button>

      <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
      <p className="mt-1 text-sm text-slate-500">
        Manage your account and preferences
      </p>

      <div className="mt-6 space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-3">
            <User className="h-5 w-5 text-slate-600" />
            <h2 className="text-lg font-semibold text-slate-900">Profile</h2>
          </div>
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-emerald-600 flex items-center justify-center text-white font-semibold text-lg">
                {getUserInitial()}
              </div>
              <div>
                <p className="text-sm text-slate-500">Email</p>
                <p className="font-medium text-slate-900">{user?.email}</p>
              </div>
            </div>
            <div>
              <p className="text-sm text-slate-500 mb-1">User ID</p>
              <div className="flex items-center gap-2">
                <code className="font-mono text-sm text-slate-700 bg-slate-100 px-2 py-1 rounded">
                  {user?.id}
                </code>
                <button
                  onClick={copyUserId}
                  className="p-1.5 rounded-md hover:bg-slate-100 transition-colors duration-200"
                  title="Copy User ID"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-green-500" />
                  ) : (
                    <Copy className="h-4 w-4 text-slate-500" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-3">
            <CreditCard className="h-5 w-5 text-slate-600" />
            <h2 className="text-lg font-semibold text-slate-900">Subscription</h2>
          </div>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <p className="text-sm text-slate-500">Current Plan</p>
              {teamInfo?.isOwner || hasDirectTeam || normalizedDirectTier === "team" || userTier === "team" ? (
                <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                  Team
                </span>
              ) : teamInfo && !teamInfo.isOwner ? (
                <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                  Team Member
                </span>
              ) : userTier === "pro" || normalizedDirectTier === "pro" ? (
                <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                  Pro (Individual)
                </span>
              ) : userTier === "basic" || normalizedDirectTier === "basic" ? (
                <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                  Basic
                </span>
              ) : userTier === "trial" || normalizedDirectTier === "trial" ? (
                <span className="inline-flex items-center rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-medium text-yellow-700">
                  Trial
                </span>
              ) : userTier === "free" || normalizedDirectTier === "free" ? (
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                  Free
                </span>
              ) : hasActiveSubscription || hasDirectActiveSubscription ? (
                <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                  Pro (Individual)
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                  Free
                </span>
              )}
            </div>

            {teamInfo?.isOwner && (
              <div className="text-sm text-slate-500">
                Seats: {teamInfo.seatsUsed} of {teamInfo.seatCount} claimed
              </div>
            )}

            {teamInfo && !teamInfo.isOwner && (
              <div className="text-sm text-slate-500">Team: {teamInfo.name}</div>
            )}

            <div className="flex flex-wrap gap-2">
              {!teamInfo && hasDisplayPaidAccess && (
                <button
                  onClick={handleManageSubscription}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors duration-200 disabled:opacity-50"
                >
                  {loading ? "Loading..." : "Manage Subscription"}
                </button>
              )}

              {teamInfo?.isOwner && (
                <>
                  <Link
                    href="/settings/team"
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-600/25 transition-all duration-200 hover:bg-emerald-700"
                  >
                    <Users size={14} />
                    Manage Team
                  </Link>
                  <button
                    onClick={handleManageSubscription}
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors duration-200 disabled:opacity-50"
                  >
                    {loading ? "Loading..." : "Manage Billing"}
                  </button>
                </>
              )}

              {teamInfo && !teamInfo.isOwner && (
                <p className="text-sm text-slate-500">
                  Contact your team admin to manage subscription.
                </p>
              )}

              {!hasDisplayPaidAccess && (
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-emerald-600/25 transition-all duration-200 hover:bg-emerald-700"
                >
                  Upgrade to Pro
                  <ArrowUpRight size={14} />
                </Link>
              )}
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-3">
            <Mail className="h-5 w-5 text-slate-600" />
            <h2 className="text-lg font-semibold text-slate-900">Support</h2>
          </div>
          <p className="text-sm text-slate-500">
            Need help? Contact us at{" "}
            <a
              href="mailto:support@openingsignal.com"
              className="text-emerald-700 hover:underline"
            >
              support@openingsignal.com
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
