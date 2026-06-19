"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { captureWarmLeadEvent } from "@/lib/marketing-capture";
import { hasCompletedTrialProfile } from "@/lib/onboarding-routing";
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
import { Check, LogOut, Settings } from "lucide-react";
import { trackEvent } from "@/lib/mixpanel";
import type { Session } from "@supabase/supabase-js";
import { usePathname, useRouter } from "next/navigation";

function PricingContent() {
  const { isPaid, userTier, isLoaded, billingCycle, subscriptionStatus } =
    usePaidStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [isAnnual, setIsAnnual] = useState(false);
  const [teamSeats, setTeamSeats] = useState(5);
  const [teamZones, setTeamZones] = useState(5);
  const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [hasReferral, setHasReferral] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const openSettings = () => {
    // Read live query at click-time (handler is client-only) instead of the
    // useSearchParams() hook — that hook forces the whole page into client-side
    // rendering, so the content can't SSR and LCP waits on hydration.
    const nextParams = new URLSearchParams(window.location.search);
    nextParams.set("settings", "1");
    const nextQuery = nextParams.toString();
    router.push(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
      scroll: false,
    });
  };
  const comparisonSignals = [
    "Territory size",
    "Contact credits",
    "Workflow depth",
    "Team rollout",
  ];
  const isAnnualInitialRender = useRef(true);
  const pageLoadTime = useRef(Date.now());
  const checkoutIntentStartedRef = useRef(false);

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

  // Checkout Abandoned — beforeunload after 5s on page
  useEffect(() => {
    const handler = () => {
      if (checkoutIntentStartedRef.current) return;
      if (isPaid) return;

      const timeOnPage = Date.now() - pageLoadTime.current;
      if (timeOnPage > 5000) {
        trackEvent("Checkout Abandoned", {
          time_on_page_ms: timeOnPage,
          is_authenticated: !!isLoggedIn,
        });
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isLoggedIn, isPaid]);

  // Validate referral token from localStorage
  useEffect(() => {
    const osRef = localStorage.getItem("os_ref");
    if (osRef && /^[0-9a-f]{16}$/.test(osRef)) {
      fetch(`/api/referrals/validate?token=${osRef}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.valid) {
            setHasReferral(true);
            setIsAnnual(false); // Force monthly for referral users
          }
        })
        .catch(() => {});
    }
  }, []);

  // Checkout Canceled — detect ?checkout_canceled=true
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
      }
    };
    checkSession();
  }, []);

  const handleCheckout = async (tier: "pro" | "max" | "team") => {
    checkoutIntentStartedRef.current = true;

    trackEvent("Checkout Started", {
      plan_tier: tier,
      billing_cycle: isAnnual ? "annual" : "monthly",
      team_seats: tier === "team" ? teamSeats : 1,
      team_zones: tier === "team" ? teamZones : undefined,
    });

    setLoading(true);
    setError("");

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError("Configuration error. Please try again later.");
        trackEvent("Checkout Failed", {
          plan_tier: tier,
          billing_cycle: isAnnual ? "annual" : "monthly",
          error: "supabase_not_configured",
        });
        setLoading(false);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        trackEvent("Checkout Failed", {
          plan_tier: tier,
          billing_cycle: isAnnual ? "annual" : "monthly",
          error: "unauthenticated",
        });
        router.push(`/sign-up?intent=trial&plan=${tier}`);
        setLoading(false);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("company_name, industry, zipcodes")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (session.user.email) {
        captureWarmLeadEvent({
          eventType: "checkout.intent",
          source: "pricing",
          email: session.user.email,
          companyName:
            typeof profile?.company_name === "string"
              ? profile.company_name
              : null,
          intent: "trial",
          plan: tier,
          metadata: {
            billing_cycle: isAnnual ? "annual" : "monthly",
            has_completed_profile: hasCompletedTrialProfile(profile),
          },
        });
      }

      if (!hasCompletedTrialProfile(profile)) {
        trackEvent("Checkout Interrupted For Survey", {
          plan_tier: tier,
          billing_cycle: isAnnual ? "annual" : "monthly",
        });
        router.push(`/onboarding/survey?intent=trial&plan=${tier}`);
        setLoading(false);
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
          seats: tier === "team" ? teamSeats : undefined,
          zones: tier === "team" ? teamZones : undefined,
          ref,
        }),
      });

      const responseData = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errorMessage =
          typeof responseData.error === "string"
            ? responseData.error
            : "Failed to create checkout session";
        setError(errorMessage);
        trackEvent("Checkout Failed", {
          plan_tier: tier,
          billing_cycle: isAnnual ? "annual" : "monthly",
          error: "checkout_session_create_failed",
          error_message: errorMessage,
        });
        setLoading(false);
        return;
      }

      const { url, session_id: sessionId } = responseData as {
        url?: string;
        session_id?: string;
      };

      await trackEvent("Checkout Session Created Client", {
        plan_tier: tier,
        billing_cycle: isAnnual ? "annual" : "monthly",
        checkout_session_id: sessionId,
      });

      if (url) {
        // Clear referral token after successful checkout creation
        localStorage.removeItem("os_ref");

        await trackEvent("Checkout Redirected", {
          plan_tier: tier,
          billing_cycle: isAnnual ? "annual" : "monthly",
          checkout_session_id: sessionId,
        });
        window.location.href = url;
      } else {
        trackEvent("Checkout Failed", {
          plan_tier: tier,
          billing_cycle: isAnnual ? "annual" : "monthly",
          error: "checkout_session_missing_url",
          checkout_session_id: sessionId,
        });
        setError("Failed to redirect to checkout. Please try again.");
        setLoading(false);
      }
    } catch (err) {
      setError("An error occurred. Please try again.");
      trackEvent("Checkout Failed", {
        plan_tier: tier,
        billing_cycle: isAnnual ? "annual" : "monthly",
        error: err instanceof Error ? err.message : "checkout_exception",
      });
      setLoading(false);
    }
  };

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

  // Render the static marketing page immediately (it SSRs) instead of gating the
  // whole thing on client-side auth/paid-status. Cards default to the logged-out
  // CTA (isLoggedIn ?? false) and update in place once auth resolves — no spinner,
  // no layout shift (CTA text swaps within the same-size button).
  return (
    <div className="flex min-h-screen flex-col bg-[#f5f0e8] text-[#18211c]">
      <Header session={session} hasBanner={false} />

      <main className="flex-1 px-4 pb-8 pt-24 sm:px-6 md:pb-16 lg:px-10 xl:px-14">
        <div className="mx-auto max-w-[1180px]">
          {/* Referral Banner */}
          {hasReferral && (
            <div className="mb-4 rounded-[0.9rem] border border-[#cdddcf] bg-[#f3fbf3] px-4 py-3 text-center text-sm font-medium text-[#315748]">
              Referral applied! Get 50% off your first month.
            </div>
          )}

          {/* Page Header */}
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[0.75rem] font-semibold uppercase tracking-normal text-[#756f63]">
              OpeningSignal pricing
            </p>
            <h1 className="mt-3 text-[2.15rem] font-semibold leading-tight tracking-normal text-[#17211c] sm:text-5xl">
              Choose by coverage, contacts, and how your team sells.
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-[#60675c]">
              Current rates are founding pricing. If public pricing changes,
              active subscribers keep their current plan price while their
              subscription stays active.
            </p>
          </div>

          {/* Billing Toggle — hidden for referral users (monthly only) */}
          {!hasReferral && (
            <div className="mt-6 flex justify-center">
              <BillingToggle isAnnual={isAnnual} onChange={setIsAnnual} />
            </div>
          )}

          {/* Trust signal */}
          <div className="mx-auto mt-5 flex max-w-3xl flex-col gap-3 rounded-[1rem] border border-[#ded7ca] bg-[#fffdf8]/82 px-4 py-4 shadow-[0_16px_44px_rgba(36,42,38,0.06)] sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium leading-6 text-[#424a43]">
              {hasReferral
                ? "50% off your first month. Cancel anytime."
                : "Free first month. Cancel anytime. Upgrade when territory demand grows."}
            </p>
            <div className="flex flex-wrap gap-2">
              {comparisonSignals.map((signal) => (
                <span
                  key={signal}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#e2d9cc] bg-[#fbf8f2] px-2.5 py-1 text-[0.72rem] font-semibold text-[#60675c]"
                >
                  <Check className="h-3 w-3 text-[#315748]" />
                  {signal}
                </span>
              ))}
            </div>
          </div>

          {/* Pricing Cards - Grid */}
          <div className="mt-8 overflow-hidden rounded-[1.35rem] border border-[#d8d0c3] bg-[#fffdf8] shadow-[0_24px_70px_rgba(36,42,38,0.08)]">
            <div className="grid grid-cols-1 items-stretch md:grid-cols-3">
              <PricingCard
                tier="pro"
                isAnnual={isAnnual}
                onCheckout={() => handleCheckout("pro")}
                loading={loading}
                isPaid={isPaid}
                userTier={userTier}
                currentBillingCycle={billingCycle}
                subscriptionStatus={subscriptionStatus}
                isLoggedIn={isLoggedIn ?? false}
                onManageSubscription={handleManageSubscription}
                calendlyUrl={CALENDLY_DEMO_URL}
                hasReferral={hasReferral}
              />
              <PricingCard
                tier="max"
                isAnnual={isAnnual}
                onCheckout={() => handleCheckout("max")}
                loading={loading}
                isFeatured={true}
                featuredLabel="Most coverage"
                isPaid={isPaid}
                userTier={userTier}
                currentBillingCycle={billingCycle}
                subscriptionStatus={subscriptionStatus}
                isLoggedIn={isLoggedIn ?? false}
                onManageSubscription={handleManageSubscription}
                calendlyUrl={CALENDLY_DEMO_URL}
                hasReferral={hasReferral}
              />
              <PricingCard
                tier="team"
                isAnnual={isAnnual}
                seats={teamSeats}
                onSeatsChange={setTeamSeats}
                zones={teamZones}
                onZonesChange={setTeamZones}
                onCheckout={() => handleCheckout("team")}
                loading={loading}
                isPaid={isPaid}
                userTier={userTier}
                currentBillingCycle={billingCycle}
                subscriptionStatus={subscriptionStatus}
                isLoggedIn={isLoggedIn ?? false}
                onManageSubscription={handleManageSubscription}
                calendlyUrl={CALENDLY_DEMO_URL}
                hasReferral={hasReferral}
              />
            </div>
          </div>

          {error && (
            <p className="mt-4 text-center text-sm text-red-500">
              {error}
            </p>
          )}

          {/* Talk to Sales */}
          <div className="mt-6 text-center">
            <a
              href={CALENDLY_DEMO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-[#60675c] underline underline-offset-4 hover:text-[#17211c]"
            >
              Questions? Talk to sales
            </a>
          </div>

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
