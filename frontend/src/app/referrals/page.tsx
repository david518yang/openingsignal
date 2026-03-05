"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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
  const { userTier, isLoaded, subscriptionStatus } = usePaidStatus();
  const normalizedStatus = (subscriptionStatus ?? "").trim().toLowerCase();
  const normalizedTier = (userTier ?? "").trim().toLowerCase();
  const [session, setSession] = useState<Session | null>(null);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetchingReferrals, setFetchingReferrals] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isActiveMembership = normalizedStatus === "active";
  const canRefer =
    isActiveMembership &&
    (normalizedTier === "basic" || normalizedTier === "pro");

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
      // intentionally non-blocking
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
        <div className="mx-auto max-w-4xl">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
              Referral Program
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900 sm:text-4xl">
              Invite friends. Grow together.
            </h1>
            <p className="mt-3 max-w-2xl mx-auto text-sm text-slate-600 sm:text-base">
              Invite a friend to OpeningSignal and both of you can get 50% off your
              first eligible month.
            </p>
          </div>

          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
                <Gift className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Send a referral invite
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  One invite at a time. Keep it simple.
                </p>
              </div>
            </div>

            {!session ? (
              <p className="text-sm text-slate-500">
                <a href="/sign-in" className="text-emerald-600 underline">
                  Sign in
                </a>{" "}
                to send referrals.
              </p>
            ) : !canRefer ? (
              <p className="text-sm text-slate-500">
                {normalizedStatus === "trialing"
                  ? "Referrals are available after your trial ends and you have an active subscription."
                  : normalizedTier === "team"
                    ? "Team users can request referral access in Workspace settings."
                    : "You need an active Basic or Pro subscription to send referrals."}
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="ref-email"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Email address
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
                {success && <p className="text-xs text-emerald-600">{success}</p>}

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
          </section>

          {session && (
            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Your referral activity
              </h2>

              {fetchingReferrals ? (
                <p className="mt-3 text-sm text-slate-400">Loading...</p>
              ) : referrals.length === 0 ? (
                <div className="mt-3 rounded-xl border border-dashed border-slate-200 p-6 text-center">
                  <UserPlus className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-2 text-sm text-slate-500">
                    No referrals yet. Send your first invite above.
                  </p>
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
                  {referrals.map((r) => {
                    const cfg = statusConfig[r.status] || statusConfig.pending;
                    const Icon = cfg.icon;
                    return (
                      <li
                        key={r.id}
                        className="flex items-start justify-between gap-2 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {r.referred_email}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {new Date(r.created_at).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.color}`}
                        >
                          <Icon className="h-3 w-3" />
                          {cfg.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          <p className="mt-5 text-center text-sm text-slate-600">
            Want more lead capacity for referrals and pipeline?{" "}
            <Link href="/pricing" className="font-semibold text-emerald-700">
              See Individual Pro
            </Link>
            .
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
