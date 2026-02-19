"use client";

import { useState, useEffect } from "react";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";
import Header from "@/components/landing/Header";
import Footer from "@/components/landing/Footer";
import {
  Gift,
  Send,
  Clock,
  CheckCircle2,
  Award,
  UserPlus,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";

type Referral = {
  id: string;
  referred_email: string;
  referral_token: string;
  status: string;
  created_at: string;
  completed_at: string | null;
};

const statusConfig: Record<
  string,
  { label: string; color: string; icon: typeof Clock }
> = {
  pending: {
    label: "Pending",
    color: "bg-yellow-100 text-yellow-800",
    icon: Clock,
  },
  completed: {
    label: "Completed",
    color: "bg-blue-100 text-blue-800",
    icon: CheckCircle2,
  },
  rewarded: {
    label: "Rewarded",
    color: "bg-green-100 text-green-800",
    icon: Award,
  },
};

export default function ReferralsPage() {
  const { isPaid, userTier, isLoaded, subscriptionStatus } = usePaidStatus();
  const [session, setSession] = useState<Session | null>(null);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetchingReferrals, setFetchingReferrals] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canRefer =
    subscriptionStatus === "active" &&
    (userTier === "basic" || userTier === "pro");

  useEffect(() => {
    const init = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;

      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(session);

      if (session) {
        await fetchReferrals(session.access_token);
      }
      setFetchingReferrals(false);
    };
    init();
  }, []);

  const fetchReferrals = async (accessToken: string) => {
    try {
      const res = await fetch("/api/referrals", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setReferrals(data.referrals);
      }
    } catch {
      // silently fail
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError("Configuration error.");
        setLoading(false);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        setError("Please sign in.");
        setLoading(false);
        return;
      }

      const res = await fetch("/api/referrals", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          referred_email: email,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to send referral");
        setLoading(false);
        return;
      }

      setSuccess(`Invite sent to ${email}!`);
      setEmail("");
      await fetchReferrals(session.access_token);
    } catch {
      setError("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!isLoaded) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-[#eceff4]">
        <div className="animate-pulse text-slate-600">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#eceff4] flex flex-col">
      <Header session={session} hasBanner={false} />

      <main className="flex-1 px-4 pt-28 pb-16">
        <div className="mx-auto max-w-2xl">
          {/* Hero */}
          <div className="text-center mb-3">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
              <Gift className="h-6 w-6 text-emerald-600" />
            </div>
            <h1 className="text-2xl font-semibold text-slate-900">
              Spread the word, save together
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
              Refer a friend to OpeningSignal. They get 50% off their first
              month, and you get 50% off your next one.
            </p>
          </div>

          {/* Form Card */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm max-w-md mx-auto">
            <h2 className="text-base font-semibold text-slate-900">
              Invite a friend
            </h2>

            {!session ? (
              <p className="mt-3 text-sm text-slate-500">
                <a href="/sign-in" className="text-emerald-600 underline">
                  Sign in
                </a>{" "}
                to send referrals.
              </p>
            ) : !canRefer ? (
              <p className="mt-3 text-sm text-slate-500">
                {subscriptionStatus === "trialing"
                  ? "Referrals are available after your trial ends and you have an active subscription."
                  : userTier === "team"
                    ? "Team tier subscribers use Talk to Sales for team invites."
                    : "You need an active Basic or Pro subscription to send referrals."}
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="ref-email"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Their email address
                  </label>
                  <input
                    id="ref-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jane@example.com"
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                {error && <p className="text-xs text-red-500">{error}</p>}
                {success && (
                  <p className="text-xs text-emerald-600">{success}</p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {loading ? "Sending..." : "Send Invite"}
                </button>
              </form>
            )}
          </div>

          {/* Referral History — card grid */}
          {session && (
            <div className="mt-10">
              <h2 className="text-base font-semibold text-slate-900 mb-3">
                Your referrals
              </h2>

              {fetchingReferrals ? (
                <p className="text-sm text-slate-400">Loading...</p>
              ) : referrals.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center">
                  <UserPlus className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-2 text-sm text-slate-500">
                    No referrals yet. Send your first invite above!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {referrals.map((r) => {
                    const cfg = statusConfig[r.status] || statusConfig.pending;
                    const Icon = cfg.icon;
                    return (
                      <div
                        key={r.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {r.referred_email}
                            </p>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.color}`}
                          >
                            <Icon className="h-3 w-3" />
                            {cfg.label}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-slate-400">
                          {new Date(r.created_at).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
