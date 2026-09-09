"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";
import Header from "@/components/landing/Header";
import Footer from "@/components/landing/Footer";
import BillingToggle from "@/components/landing/BillingToggle";
import PricingCard from "@/components/landing/PricingCard";
import FAQSection from "@/components/landing/FAQSection";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LogOut, Settings } from "lucide-react";
import { trackEvent } from "@/lib/mixpanel";
import type { Session } from "@supabase/supabase-js";
import { usePathname, useRouter } from "next/navigation";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import {
  CHECKOUT_REQUIRES_DEMO_MESSAGE,
  individualCheckoutTrialPeriodDays,
  profileIsChurnedCanceledIndividual,
} from "@/lib/checkout-eligibility";
import { isReferralToken } from "@/lib/referrals";

function PricingContent() {
  const { isPaid, userTier, billingCycle, subscriptionStatus } =
    usePaidStatus();
  const [loading, setLoading] = useState(false);
  const [checkoutTier, setCheckoutTier] = useState<"pro" | "max" | null>(null);
  const [error, setError] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [isAnnual, setIsAnnual] = useState(false);
  const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [canCheckout, setCanCheckout] = useState(false);
  const [offerTrial, setOfferTrial] = useState(true);
  const [demoSignup, setDemoSignup] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const openSettings = () => {
    // Read live query at click-time instead of useSearchParams so /pricing can SSR.
    const nextParams = new URLSearchParams(window.location.search);
    nextParams.set("settings", "1");
    const nextQuery = nextParams.toString();
    router.push(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
      scroll: false,
    });
  };
  const isAnnualInitialRender = useRef(true);

  // Pricing Page Viewed — fires after auth resolves
  useEffect(() => {
    if (isLoggedIn === null) return;
    trackEvent("Pricing Page Viewed", {
      is_authenticated: !!isLoggedIn,
      user_tier: userTier,
      billing_cycle: billingCycle,
      subscription_status: subscriptionStatus,
    });
  }, [isLoggedIn, userTier, billingCycle, subscriptionStatus]);

  // Billing Cycle Toggled — skip initial render
  useEffect(() => {
    if (isAnnualInitialRender.current) {
      isAnnualInitialRender.current = false;
      return;
    }
    trackEvent("Billing Cycle Toggled", {
      billing_cycle: isAnnual ? "annual" : "monthly",
    });
  }, [isAnnual]);

  // Checkout Canceled — detect ?checkout_canceled=true. Still reachable: the
  // onboarding survey creates Stripe sessions whose cancel URL points here.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout_canceled") === "true") {
      trackEvent("Checkout Canceled");
      params.delete("checkout_canceled");
      const newUrl = params.toString()
        ? `${window.location.pathname}?${params}`
        : window.location.pathname;
      window.history.replaceState({}, "", newUrl);
    }
  }, []);

  useEffect(() => {
    const resolveAvatarUrl = (user: Session["user"] | null): string | null => {
      if (!user) return null;
      const meta = (user.user_metadata || {}) as Record<string, unknown>;
      const identityData = (user.identities?.[0]?.identity_data ||
        {}) as Record<string, unknown>;
      const candidates = [
        meta.picture,
        meta.avatar_url,
        meta.avatarUrl,
        identityData.avatar_url,
        identityData.picture,
        identityData.avatarUrl,
      ];
      return (
        candidates.find(
          (u): u is string => typeof u === "string" && u.length > 0,
        ) ?? null
      );
    };

    const checkSession = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setIsLoggedIn(false);
        return;
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(session);
      setIsLoggedIn(!!session);
      if (session?.user) {
        setUserEmail(session.user.email || null);
        setUserAvatarUrl(resolveAvatarUrl(session.user));
        const ref =
          typeof window !== "undefined" ? localStorage.getItem("os_ref") : null;
        const params = new URLSearchParams();
        if (isReferralToken(ref)) params.set("ref", ref);
        try {
          const eligibility = await fetch(
            `/api/stripe/checkout-eligibility${params.toString() ? `?${params}` : ""}`,
            {
              headers: { Authorization: `Bearer ${session.access_token}` },
            }
          );
          const data = await eligibility.json().catch(() => ({}));
          setCanCheckout(data?.allowed === true);
          setOfferTrial(data?.trialAllowed !== false);
          setDemoSignup(data?.demoSignup === true);
        } catch {
          setCanCheckout(false);
          setOfferTrial(true);
          setDemoSignup(false);
        }
      } else {
        setCanCheckout(false);
        setOfferTrial(true);
        setDemoSignup(false);
      }
    };
    checkSession();
  }, []);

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

  const handleStartCheckout = async (tier: "pro" | "max") => {
    setLoading(true);
    setCheckoutTier(tier);
    setError("");

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError("Configuration error. Please try again later.");
        setLoading(false);
        setCheckoutTier(null);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        setError("Please sign in to continue to checkout.");
        setLoading(false);
        setCheckoutTier(null);
        return;
      }

      const ref =
        typeof window !== "undefined"
          ? localStorage.getItem("os_ref") || undefined
          : undefined;

      const response = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tier,
          billingCycle: isAnnual ? "annual" : "monthly",
          ref,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(
          typeof data.error === "string"
            ? data.error
            : "Failed to start checkout",
        );
        setLoading(false);
        setCheckoutTier(null);
        return;
      }

      if (data.url) {
        window.location.href = data.url;
        return;
      }

      setError("Failed to start checkout");
      setLoading(false);
      setCheckoutTier(null);
    } catch {
      setError("An error occurred. Please try again.");
      setLoading(false);
      setCheckoutTier(null);
    }
  };

  const churnedBlocksTrial = profileIsChurnedCanceledIndividual({
    tier: userTier,
    subscription_status: subscriptionStatus,
  });
  const showTrialCheckout = offerTrial && !churnedBlocksTrial;
  const proTrialDays = individualCheckoutTrialPeriodDays({
    tier: "pro",
    trialAllowed: showTrialCheckout,
    demoSignup,
  });
  const maxTrialDays = individualCheckoutTrialPeriodDays({
    tier: "max",
    trialAllowed: showTrialCheckout,
    demoSignup,
  });
  const showIndividualCheckout =
    isLoggedIn === true && !isPaid && canCheckout;
  const showDemoInsteadOfCheckout =
    isLoggedIn === true && !isPaid && !canCheckout;

  // Render the static marketing page immediately. Cards default to logged-out
  // CTAs and update in place once auth resolves.
  return (
    <div className="flex min-h-screen flex-col bg-[#f5f0e8] text-[#18211c]">
      <Header session={session} hasBanner={false} />

      <main className="flex-1 px-4 pb-8 pt-24 sm:px-6 md:pb-16 lg:px-10 xl:px-14">
        <div className="mx-auto max-w-[1180px]">
          {/* Page Header */}
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-[2.15rem] font-semibold leading-tight tracking-normal text-[#17211c] sm:text-5xl">
              Choose by coverage, contacts, and how your team sells.
            </h1>
          </div>

          <div className="mt-6 flex justify-center">
            <BillingToggle isAnnual={isAnnual} onChange={setIsAnnual} />
          </div>

          {/* Pricing Cards - Grid */}
          <div className="mt-8 overflow-hidden rounded-[1.35rem] border border-[#d8d0c3] bg-[#fffdf8] shadow-[0_24px_70px_rgba(36,42,38,0.08)]">
            <div
              className={
                showIndividualCheckout
                  ? "grid grid-cols-1 items-stretch md:grid-cols-2"
                  : "grid grid-cols-1 items-stretch md:grid-cols-3"
              }
            >
              <PricingCard
                tier="pro"
                isAnnual={isAnnual}
                loading={loading && checkoutTier === "pro"}
                isPaid={isPaid}
                userTier={userTier}
                currentBillingCycle={billingCycle}
                subscriptionStatus={subscriptionStatus}
                onManageSubscription={handleManageSubscription}
                onCheckout={
                  showIndividualCheckout
                    ? () => {
                        void handleStartCheckout("pro");
                      }
                    : undefined
                }
                offerTrial={showTrialCheckout}
                trialDays={proTrialDays}
              />
              <PricingCard
                tier="max"
                isAnnual={isAnnual}
                loading={loading && checkoutTier === "max"}
                isFeatured={true}
                featuredLabel="Most coverage"
                isPaid={isPaid}
                userTier={userTier}
                currentBillingCycle={billingCycle}
                subscriptionStatus={subscriptionStatus}
                onManageSubscription={handleManageSubscription}
                onCheckout={
                  showIndividualCheckout
                    ? () => {
                        void handleStartCheckout("max");
                      }
                    : undefined
                }
                offerTrial={showTrialCheckout}
                trialDays={maxTrialDays}
              />
              {showIndividualCheckout ? null : (
                <PricingCard
                  tier="team"
                  isAnnual={isAnnual}
                  loading={loading}
                  isPaid={isPaid}
                  userTier={userTier}
                  currentBillingCycle={billingCycle}
                  subscriptionStatus={subscriptionStatus}
                  onManageSubscription={handleManageSubscription}
                />
              )}
            </div>
          </div>

          {showDemoInsteadOfCheckout && (
            <p className="mt-4 text-center text-sm text-[#5c645c]">
              {CHECKOUT_REQUIRES_DEMO_MESSAGE}{" "}
              <a
                href={CALENDLY_DEMO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline underline-offset-2"
              >
                Book a demo
              </a>
            </p>
          )}

          {error && (
            <p className="mt-4 text-center text-sm text-red-500">
              {error}
            </p>
          )}

          {/* FAQ Section */}
          <FAQSection />
        </div>
      </main>

      <Footer />

      {/* User menu (bottom-right) - only show when logged in */}
      {isLoggedIn && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="fixed bottom-6 right-6 z-[60] h-12 w-12 overflow-hidden rounded-full border-slate-200 bg-white p-0 shadow-lg hover:bg-slate-50"
              title="Account"
            >
              <Avatar className="h-full w-full border-0">
                {userAvatarUrl ? (
                  <AvatarImage
                    src={userAvatarUrl}
                    alt="User avatar"
                    referrerPolicy="no-referrer"
                    onError={() => setUserAvatarUrl(null)}
                  />
                ) : null}
                <AvatarFallback className="bg-white text-sm font-semibold text-slate-700">
                  {(userEmail?.[0] || "U").toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="z-[80] w-44">
            <DropdownMenuItem onSelect={openSettings}>
              <Settings className="h-4 w-4" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                void (async () => {
                  try {
                    localStorage.removeItem("os_ref");
                    const supabase = getSupabaseClient();
                    if (supabase) {
                      await supabase.auth.signOut({ scope: "local" });
                    }
                  } catch {
                    // ignore
                  } finally {
                    window.location.assign("/");
                  }
                })();
              }}
            >
              <LogOut className="h-4 w-4" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

export default function PricingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-white">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-900" />
        </div>
      }
    >
      <PricingContent />
    </Suspense>
  );
}
