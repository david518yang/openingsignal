"use client";

import { useEffect, useState } from "react";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";
import Header from "@/components/landing/Header";
import Footer from "@/components/landing/Footer";
import {
  Send,
  Mail,
  Eye,
  UserPlus,
  Sparkles,
  BadgeCheck,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import {
  REFERRAL_STATUS_LABELS,
  normalizeReferralStatus,
  type ReferralStatus,
} from "@/lib/referrals";

type Referral = {
  id: string;
  referred_email: string;
  referral_token: string;
  status: string;
  created_at: string;
  opened_at: string | null;
  account_created_at: string | null;
  trial_started_at: string | null;
  activated_at: string | null;
  referrer_rewarded_at: string | null;
  completed_at: string | null;
};

const statusConfig: Record<
  ReferralStatus,
  { label: string; color: string; icon: typeof Mail }
> = {
  sent: {
    label: REFERRAL_STATUS_LABELS.sent,
    color: "bg-slate-50 text-slate-700 ring-1 ring-slate-200",
    icon: Mail,
  },
  opened: {
    label: REFERRAL_STATUS_LABELS.opened,
    color: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    icon: Eye,
  },
  account_created: {
    label: REFERRAL_STATUS_LABELS.account_created,
    color: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
    icon: UserPlus,
  },
  free_trial: {
    label: REFERRAL_STATUS_LABELS.free_trial,
    color: "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
    icon: Sparkles,
  },
  active_subscription: {
    label: REFERRAL_STATUS_LABELS.active_subscription,
    color: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    icon: BadgeCheck,
  },
};

const STATUS_PIPELINE: ReferralStatus[] = [
  "sent",
  "opened",
  "account_created",
  "free_trial",
  "active_subscription",
];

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

  const isAdmin = normalizedTier === "admin";
  const isActiveMembership = normalizedStatus === "active";

  const canRefer =
    isAdmin ||
    (isActiveMembership &&
      (normalizedTier === "basic" || normalizedTier === "pro"));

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

  // No full-page gate on paid-status load — isLoaded isn't used in the body, and
  // the session-dependent invite form + referral list already have their own
  // loading states. Render the (static) page immediately so it SSRs.
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Header session={session} hasBanner={false} />

      <main className="flex-1 px-5 pb-16 pt-14 md:px-8 md:pb-20 md:pt-20">
        <div className="mx-auto max-w-[58rem]">
          <div>
            <h1 className="text-center text-2xl font-semibold tracking-tight text-slate-950 md:text-3xl">
              Referrals
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-center text-base leading-7 text-slate-600">
              Invite someone who might find OpeningSignal useful. When they
              finish their free trial and become a paying subscriber, you get
              50% off your next month.
            </p>
          </div>

          <section className="mx-auto mt-10 w-full max-w-xl rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-center text-lg font-medium tracking-tight text-slate-950">
              Send invite
            </h2>

            {!session ? (
              <p className="mt-5 text-center text-sm leading-6 text-slate-500">
                <a
                  href="/sign-in"
                  className="font-medium text-slate-950 underline decoration-slate-300 underline-offset-4"
                >
                  Sign in
                </a>{" "}
                to send an invite.
              </p>
            ) : !canRefer ? (
              <p className="mt-5 text-center text-sm leading-6 text-slate-500">
                {normalizedStatus === "trialing"
                  ? "Available after your trial ends."
                  : normalizedTier === "team"
                    ? "Team users can request access in Workspace settings."
                    : "Requires an active Individual plan."}
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-3">
                <div>
                  <label
                    htmlFor="ref-email"
                    className="mb-1.5 block text-xs font-medium text-slate-500"
                  >
                    Work email
                  </label>
                  <div className="relative flex h-12 items-center rounded-lg border border-slate-200 bg-white transition focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-200">
                    <input
                      id="ref-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jane@example.com"
                      required
                      className="h-full min-w-0 flex-1 rounded-lg bg-transparent pl-3 pr-32 text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none sm:pr-36"
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="absolute right-1.5 inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-slate-950 px-2.5 text-sm font-medium text-white transition hover:bg-[#007aff] focus-visible:bg-[#007aff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007aff]/25 disabled:opacity-50 sm:px-3"
                    >
                      <Send className="h-4 w-4" />
                      <span className="hidden sm:inline">
                        {loading ? "Sending..." : "Send invite"}
                      </span>
                      <span className="sm:hidden">
                        {loading ? "..." : "Send"}
                      </span>
                    </button>
                  </div>
                </div>

                {error && <p className="text-xs text-red-500">{error}</p>}
                {success && (
                  <p className="text-xs text-emerald-600">{success}</p>
                )}
              </form>
            )}
          </section>

          {session && (
            <section className="mx-auto mt-16 w-full max-w-xl border-t border-slate-200 pt-6">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-base font-medium text-slate-950">
                  Sent invites
                </h2>
                {referrals.length > 0 ? (
                  <span className="text-xs text-slate-400">
                    {referrals.length} sent
                  </span>
                ) : null}
              </div>

              <p className="mt-2 text-xs leading-5 text-slate-400">
                Status updates as {STATUS_PIPELINE.map((s) => REFERRAL_STATUS_LABELS[s].toLowerCase()).join(" → ")}.
              </p>

              {fetchingReferrals ? (
                <p className="mt-4 text-sm text-slate-400">Loading...</p>
              ) : referrals.length === 0 ? (
                <div className="mt-4 rounded-lg border border-dashed border-slate-200 p-6 text-center">
                  <UserPlus className="mx-auto h-7 w-7 text-slate-300" />
                  <p className="mt-2 text-sm text-slate-500">
                    No invites sent yet.
                  </p>
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
                  {referrals.map((r) => {
                    const status =
                      normalizeReferralStatus(r.status) ?? "sent";

                    const cfg = statusConfig[status];
                    const Icon = cfg.icon;
                    const rewarded = Boolean(r.referrer_rewarded_at);

                    return (
                      <li
                        key={r.id}
                        className="flex items-start justify-between gap-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-950">
                            {r.referred_email}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {new Date(r.created_at).toLocaleDateString(
                              "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              }
                            )}
                            {rewarded
                              ? " · 50% reward applied"
                              : status === "active_subscription"
                                ? " · reward pending"
                                : ""}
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
        </div>
      </main>

      <Footer />
    </div>
  );
}
