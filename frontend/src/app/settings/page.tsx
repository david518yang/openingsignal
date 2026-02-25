"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, User, CreditCard, Mail, Copy, Check, Users } from "lucide-react";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";

export default function SettingsPage() {
  const { user, isPaid, isLoaded, userTier, teamInfo } = usePaidStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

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
    } catch (err) {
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
      <div className="min-h-screen bg-[#d4d7dd] flex items-center justify-center">
        Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#d4d7dd]">
      {/* Fixed Header - matching pricing page style */}
      <header className="fixed z-50 top-0 left-0 right-0 pt-10 pb-6 px-6 sm:px-12">
        <div className="w-full max-w-7xl mx-auto relative">
          <div className="relative flex items-center justify-between">
            <Link
              href="/"
              className="text-2xl font-bold tracking-tight text-slate-900 transition-all duration-300 hover:opacity-80"
            >
              OpeningSignal
            </Link>
            <div className="flex items-center gap-8">
              <Link
                href="/"
                className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900 whitespace-nowrap"
              >
                Home
              </Link>
              <Link
                href="/restaurantmap"
                className="inline-flex items-center gap-1 rounded-lg bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#3B82F6]/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#2563eb] hover:shadow-lg whitespace-nowrap"
              >
                Find Leads
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="px-4 pt-32 pb-16">
        <div className="mx-auto max-w-2xl">
          <h1 className="text-3xl font-bold text-slate-900">Settings</h1>
          <p className="mt-2 text-muted-foreground">Manage your account and preferences</p>

          <div className="mt-8 space-y-6">
            {/* Profile Section */}
            <div className="rounded-xl border border-border bg-white/80 p-6">
              <div className="flex items-center gap-3 mb-4">
                <User className="h-5 w-5 text-slate-600" />
                <h2 className="text-lg font-semibold text-slate-900">Profile</h2>
              </div>
              <div className="space-y-4">
                {/* Avatar and Email */}
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-full bg-[#3B82F6] flex items-center justify-center text-white font-semibold text-lg">
                    {getUserInitial()}
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Email</p>
                    <p className="font-medium text-slate-900">{user?.email}</p>
                  </div>
                </div>
                {/* User ID */}
                <div>
                  <p className="text-sm text-muted-foreground mb-1">User ID</p>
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

            {/* Subscription Section */}
            <div className="rounded-xl border border-border bg-white/80 p-6">
              <div className="flex items-center gap-3 mb-4">
                <CreditCard className="h-5 w-5 text-slate-600" />
                <h2 className="text-lg font-semibold text-slate-900">Subscription</h2>
              </div>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <p className="text-sm text-muted-foreground">Current Plan</p>
                  {userTier === "pro" ? (
                    <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-700">
                      Pro (Individual)
                    </span>
                  ) : userTier === "team" || teamInfo?.isOwner ? (
                    <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                      Team
                    </span>
                  ) : teamInfo && !teamInfo.isOwner ? (
                    <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                      Team Member
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                      Free
                    </span>
                  )}
                </div>

                {/* Team info for team owners */}
                {teamInfo?.isOwner && (
                  <div className="text-sm text-muted-foreground">
                    Seats: {teamInfo.seatsUsed} of {teamInfo.seatCount} claimed
                  </div>
                )}

                {/* Team info for team members */}
                {teamInfo && !teamInfo.isOwner && (
                  <div className="text-sm text-muted-foreground">
                    Team: {teamInfo.name}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {/* Pro tier - just manage subscription */}
                  {userTier === "pro" && (
                    <button
                      onClick={handleManageSubscription}
                      disabled={loading}
                      className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors duration-200 disabled:opacity-50"
                    >
                      {loading ? "Loading..." : "Manage Subscription"}
                    </button>
                  )}

                  {/* Team owner - manage team and billing */}
                  {teamInfo?.isOwner && (
                    <>
                      <Link
                        href="/settings/team"
                        className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white shadow-md shadow-[#3B82F6]/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#2563eb] hover:shadow-lg"
                      >
                        <Users size={14} />
                        Manage Team
                      </Link>
                      <button
                        onClick={handleManageSubscription}
                        disabled={loading}
                        className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors duration-200 disabled:opacity-50"
                      >
                        {loading ? "Loading..." : "Manage Billing"}
                      </button>
                    </>
                  )}

                  {/* Team member - just show info */}
                  {teamInfo && !teamInfo.isOwner && (
                    <p className="text-sm text-muted-foreground">
                      Contact your team admin to manage subscription.
                    </p>
                  )}

                  {/* Not paid - upgrade prompt */}
                  {!isPaid && (
                    <Link
                      href="/pricing"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white shadow-md shadow-[#3B82F6]/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#2563eb] hover:shadow-lg"
                    >
                      Upgrade to Pro
                      <ArrowUpRight size={14} />
                    </Link>
                  )}
                </div>
                {error && (
                  <p className="text-sm text-red-500">{error}</p>
                )}
              </div>
            </div>

            {/* Support Section */}
            <div className="rounded-xl border border-border bg-white/80 p-6">
              <div className="flex items-center gap-3 mb-4">
                <Mail className="h-5 w-5 text-slate-600" />
                <h2 className="text-lg font-semibold text-slate-900">Support</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Need help? Contact us at{" "}
                <a
                  href="mailto:support@openingsignal.com"
                  className="text-[#3B82F6] hover:underline"
                >
                  support@openingsignal.com
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
