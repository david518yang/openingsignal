"use client";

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
import {
  REFERRAL_STATUS_LABELS,
  type ReferralStatus,
} from "@/lib/referrals";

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

const mockReferrals: Array<{
  id: string;
  referred_email: string;
  status: ReferralStatus;
  created_at: string;
  referrer_rewarded_at: string | null;
}> = [
  {
    id: "1",
    referred_email: "alex@northwindfoods.com",
    status: "sent",
    created_at: "2026-07-29T15:00:00.000Z",
    referrer_rewarded_at: null,
  },
  {
    id: "2",
    referred_email: "jordan@tableware.co",
    status: "opened",
    created_at: "2026-07-28T15:00:00.000Z",
    referrer_rewarded_at: null,
  },
  {
    id: "3",
    referred_email: "sam@bevsupply.com",
    status: "account_created",
    created_at: "2026-07-25T15:00:00.000Z",
    referrer_rewarded_at: null,
  },
  {
    id: "4",
    referred_email: "casey@pospartners.io",
    status: "free_trial",
    created_at: "2026-07-10T15:00:00.000Z",
    referrer_rewarded_at: null,
  },
  {
    id: "5",
    referred_email: "riley@kitchenline.com",
    status: "active_subscription",
    created_at: "2026-06-01T15:00:00.000Z",
    referrer_rewarded_at: "2026-07-02T15:00:00.000Z",
  },
];

/** Static preview for design review / screenshots. */
export default function ReferralsPreviewPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Header session={null} hasBanner={false} />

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
            <form
              className="mt-5 space-y-3"
              onSubmit={(e) => e.preventDefault()}
            >
              <div>
                <label
                  htmlFor="ref-email-preview"
                  className="mb-1.5 block text-xs font-medium text-slate-500"
                >
                  Work email
                </label>
                <div className="relative flex h-12 items-center rounded-lg border border-slate-200 bg-white">
                  <input
                    id="ref-email-preview"
                    type="email"
                    defaultValue="jane@example.com"
                    readOnly
                    className="h-full min-w-0 flex-1 rounded-lg bg-transparent pl-3 pr-32 text-sm text-slate-950 focus:outline-none sm:pr-36"
                  />
                  <button
                    type="button"
                    className="absolute right-1.5 inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-slate-950 px-2.5 text-sm font-medium text-white sm:px-3"
                  >
                    <Send className="h-4 w-4" />
                    <span className="hidden sm:inline">Send invite</span>
                    <span className="sm:hidden">Send</span>
                  </button>
                </div>
              </div>
            </form>
          </section>

          <section className="mx-auto mt-16 w-full max-w-xl border-t border-slate-200 pt-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-medium text-slate-950">
                Sent invites
              </h2>
              <span className="text-xs text-slate-400">
                {mockReferrals.length} sent
              </span>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              Status updates as sent → opened → account created → free trial →
              active subscription.
            </p>
            <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
              {mockReferrals.map((r) => {
                const cfg = statusConfig[r.status];
                const Icon = cfg.icon;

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
                        {new Date(r.created_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                        {r.referrer_rewarded_at
                          ? " · 50% reward applied"
                          : r.status === "active_subscription"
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
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
