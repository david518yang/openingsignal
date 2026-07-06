"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Copy,
  CreditCard,
  Mail,
  User,
  Users,
} from "lucide-react";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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
    <Card className="relative w-full max-w-2xl overflow-hidden border-slate-200 bg-white shadow-2xl">
      <CardHeader className="space-y-1 border-b border-slate-100 bg-gradient-to-b from-slate-50 to-white pb-5 pr-14">
        <CardTitle className="text-2xl text-slate-900">Settings</CardTitle>
        <CardDescription>
          Manage your account and preferences
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 p-4 sm:p-6">
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <User className="h-5 w-5" />
              </div>
              <div className="space-y-0.5">
                <CardTitle className="text-lg text-slate-900">Profile</CardTitle>
                <CardDescription>
                  Account identity and sign-in details
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-sm font-semibold text-white">
                {getUserInitial()}
              </div>
              <div className="min-w-0">
                <p className="text-sm text-slate-500">Email</p>
                <p className="truncate font-medium text-slate-900">
                  {user?.email}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-slate-500">User ID</p>
              <div className="flex items-center gap-2">
                <code className="max-w-full truncate rounded-md bg-slate-100 px-2 py-1 font-mono text-sm text-slate-700">
                  {user?.id}
                </code>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={copyUserId}
                  className="h-9 w-9 shrink-0"
                  title="Copy User ID"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4 text-slate-500" />
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                <CreditCard className="h-5 w-5" />
              </div>
              <div className="space-y-0.5">
                <CardTitle className="text-lg text-slate-900">
                  Subscription
                </CardTitle>
                <CardDescription>
                  Billing plan and access overview
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-slate-500">Current Plan</p>
              <Badge
                variant={
                  currentPlanLabel === "Team"
                    ? "default"
                    : currentPlanLabel === "Admin"
                      ? "default"
                    : currentPlanLabel === "Pro (Individual)"
                      ? "success"
                      : currentPlanLabel === "Trial"
                          ? "warning"
                          : "outline"
                }
                className={cn(
                  currentPlanLabel === "Team" && "bg-blue-600",
                  currentPlanLabel === "Admin" && "bg-slate-900",
                  currentPlanLabel === "Pro (Individual)" && "bg-emerald-600"
                )}
              >
                {currentPlanLabel}
              </Badge>
            </div>

            {teamInfo?.isOwner && (
              <p className="text-sm text-slate-500">
                Seats: {teamInfo.seatsUsed} of {teamInfo.seatCount} claimed
              </p>
            )}

            {teamInfo && !teamInfo.isOwner && (
              <p className="text-sm text-slate-500">Team: {teamInfo.name}</p>
            )}

            <div className="flex flex-wrap gap-2">
              {!teamInfo && hasDisplayPaidAccess && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleManageSubscription}
                  disabled={loading}
                >
                  {loading ? "Loading..." : "Manage Subscription"}
                </Button>
              )}

              {teamInfo?.isOwner && (
                <>
                  <Button asChild>
                    <Link href="/settings/team">
                      <Users size={14} />
                      Manage Team
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleManageSubscription}
                    disabled={loading}
                  >
                    {loading ? "Loading..." : "Manage Billing"}
                  </Button>
                </>
              )}

              {teamInfo && !teamInfo.isOwner && (
                <p className="text-sm text-slate-500">
                  Contact your team admin to manage subscription.
                </p>
              )}

              {!hasDisplayPaidAccess && (
                <Button asChild>
                  <Link href="/pricing">
                    Upgrade to Pro
                    <ArrowUpRight size={14} />
                  </Link>
                </Button>
              )}
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700">
                <Mail className="h-5 w-5" />
              </div>
              <div className="space-y-0.5">
                <CardTitle className="text-lg text-slate-900">Support</CardTitle>
                <CardDescription>
                  Need help getting unstuck?
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-500">
              Contact us at{" "}
              <a
                href="mailto:support@openingsignal.com"
                className="font-medium text-emerald-700 hover:underline"
              >
                support@openingsignal.com
              </a>
            </p>
          </CardContent>
        </Card>
      </CardContent>
    </Card>
  );
}
