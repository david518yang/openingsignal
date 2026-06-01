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
import { Settings, LogOut } from "lucide-react";
import { trackEvent } from "@/lib/mixpanel";
import type { Session } from "@supabase/supabase-js";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

function PricingContent() {
  const { isPaid, userTier, isLoaded, billingCycle, subscriptionStatus } =
    usePaidStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [isAnnual, setIsAnnual] = useState(false);
  const teamSeats = 5;
  const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [hasReferral, setHasReferral] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const openSettings = () => {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("settings", "1");
    const nextQuery = nextParams.toString();
    router.push(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
      scroll: false,
    });
  };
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
        setError("Please sign in to subscribe.");
        trackEvent("Checkout Failed", {
          plan_tier: tier,
          billing_cycle: isAnnual ? "annual" : "monthly",
          error: "unauthenticated",
        });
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

  if (!isLoaded || isLoggedIn === null) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-[#d4d7dd]">
        <div className="animate-pulse text-slate-600">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f8fb] flex flex-col">
      <Header session={session} hasBanner={false} />

      <main className="flex-1 px-4 pt-12 pb-8 md:px-6 md:pt-28 md:pb-20">
        <div className="mx-auto max-w-6xl">
          {/* Referral Banner */}
          {hasReferral && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-medium text-emerald-700">
              Referral applied! Get 50% off your first month.
            </div>
          )}

          {/* Page Header */}
          <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end md:justify-between md:pb-7">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-950 md:text-[2.75rem] md:leading-none">
                Choose your plan
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 md:text-base">
                Start with a focused territory. Expand when coverage or contact
                volume needs it.
              </p>
            </div>

            {/* Billing Toggle — hidden for referral users (monthly only) */}
            {!hasReferral && (
              <div className="flex justify-start md:justify-end">
                <BillingToggle isAnnual={isAnnual} onChange={setIsAnnual} />
              </div>
            )}
          </div>

          {/* Trust signal */}
          <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500 md:mt-5">
            {hasReferral
              ? "50% off your first month · Cancel anytime"
              : "Free first month · Cancel anytime"}
          </p>

          {/* Pricing Cards - Grid */}
          <div className="mt-4 grid grid-cols-1 items-stretch gap-3 md:mt-9 md:grid-cols-[1fr_1.08fr_1fr]">
            <div className="h-full md:order-2">
              <PricingCard
                tier="pro"
                isAnnual={isAnnual}
                onCheckout={() => handleCheckout("pro")}
                loading={loading}
                isFeatured={true}
                isPaid={isPaid}
                userTier={userTier}
                currentBillingCycle={billingCycle}
                subscriptionStatus={subscriptionStatus}
                isLoggedIn={isLoggedIn}
                onManageSubscription={handleManageSubscription}
                calendlyUrl="https://calendly.com/matt-openingsignal/openingsignal-demo-remote"
                hasReferral={hasReferral}
              />
            </div>
            <div className="h-full md:order-1">
              <PricingCard
                tier="max"
                isAnnual={isAnnual}
                onCheckout={() => handleCheckout("max")}
                loading={loading}
                isPaid={isPaid}
                userTier={userTier}
                currentBillingCycle={billingCycle}
                subscriptionStatus={subscriptionStatus}
                isLoggedIn={isLoggedIn}
                onManageSubscription={handleManageSubscription}
                calendlyUrl="https://calendly.com/matt-openingsignal/openingsignal-demo-remote"
                hasReferral={hasReferral}
              />
            </div>
            <div className="h-full md:order-3">
              <PricingCard
                tier="team"
                isAnnual={isAnnual}
                seats={teamSeats}
                onCheckout={() => handleCheckout("team")}
                loading={loading}
                isPaid={isPaid}
                userTier={userTier}
                currentBillingCycle={billingCycle}
                subscriptionStatus={subscriptionStatus}
                isLoggedIn={isLoggedIn}
                onManageSubscription={handleManageSubscription}
                calendlyUrl="https://calendly.com/matt-openingsignal/openingsignal-demo-remote"
                hasReferral={hasReferral}
              />
            </div>
          </div>

          {error && (
            <p className="mt-4 md:mt-6 text-center text-xs md:text-sm text-red-500">
              {error}
            </p>
          )}

          {/* Talk to Sales */}
          <div className="mt-5 md:mt-8">
            <a
              href="https://calendly.com/matt-openingsignal/openingsignal-demo-remote"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-slate-950"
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
