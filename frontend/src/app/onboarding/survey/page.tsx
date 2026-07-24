"use client";

import {
  FormEvent,
  Suspense,
  type Dispatch,
  type SetStateAction,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  MapPin,
  Search,
} from "lucide-react";
import Header from "@/components/landing/Header";
import Footer from "@/components/landing/Footer";
import CompanySelect from "@/components/onboarding/CompanySelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/sonner";
import { hasPaidAccess } from "@/lib/onboarding-routing";
import { trackEvent } from "@/lib/mixpanel";
import { getSupabaseClient } from "@/lib/supabase-client";
import type { Session } from "@supabase/supabase-js";

type Option = {
  id: string;
  label: string;
  description?: string;
};

type CheckoutTier = "pro" | "max" | "team";
type BillingCycle = "monthly" | "annual";

type StepId =
  | "profile"
  | "company"
  | "territory"
  | "industry"
  | "timing";

type Step = {
  id: StepId;
  eyebrow: string;
  title: string;
};

const INDUSTRY_OPTIONS: Option[] = [
  { id: "point-of-sale", label: "Point of sale" },
  { id: "payment-tech", label: "Payments" },
  { id: "food-distribution", label: "Food distribution" },
  { id: "beverage-alcohol", label: "Alcohol/beverage" },
  { id: "commercial-kitchen-equipment", label: "Kitchen equipment" },
  { id: "marketing-loyalty", label: "Marketing/loyalty" },
  { id: "online-ordering-delivery", label: "Ordering/delivery" },
  { id: "professional-services", label: "Professional services" },
];

const TIMING_OPTIONS: Option[] = [
  {
    id: "initial-filing",
    label: "Initial filing",
  },
  {
    id: "permitting",
    label: "Permitting",
  },
  {
    id: "buildout",
    label: "Buildout",
  },
  {
    id: "pre-open",
    label: "Pre open",
  },
  {
    id: "newly-operational",
    label: "Newly operational",
  },
];

const STEPS: Step[] = [
  {
    id: "profile",
    eyebrow: "Step 1",
    title: "What's your name and job position?",
  },
  {
    id: "company",
    eyebrow: "Step 2",
    title: "What company do you work at?",
  },
  {
    id: "territory",
    eyebrow: "Step 3",
    title: "What ZIP codes do you want us to monitor?",
  },
  {
    id: "industry",
    eyebrow: "Step 4",
    title: "What do you sell?",
  },
  {
    id: "timing",
    eyebrow: "Final step",
    title: "When do you want to catch leads?",
  },
];

function parseZipCodes(input: string): string[] {
  const parts = input.match(/(?<!\d)\d{5}(?!\d)/g) ?? [];
  const seen = new Set<string>();
  const zips: string[] = [];

  for (const zip of parts) {
    if (seen.has(zip)) continue;
    seen.add(zip);
    zips.push(zip);
  }

  return zips;
}

function parseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
      .filter(Boolean);
  }

  if (typeof value === "string" && value.trim()) {
    try {
      return parseStringArray(JSON.parse(value));
    } catch {
      return [value.trim()];
    }
  }

  return [];
}

function parseResponseObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function parseResponseString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeCheckoutTier(value: string | null): CheckoutTier {
  if (value === "max" || value === "team") return value;
  return "pro";
}

function normalizeBillingCycle(value: string | null): BillingCycle {
  return value === "annual" ? "annual" : "monthly";
}

function normalizeSeatCount(value: string | null): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed)) return 5;
  return Math.max(5, Math.min(99, parsed));
}

function OptionGrid({
  options,
  selected,
  onToggle,
  variant = "default",
}: {
  options: Option[];
  selected: string[];
  onToggle: (id: string) => void;
  variant?: "default" | "square";
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {options.map((option) => {
        const isSelected = selected.includes(option.id);
        const isSquare = variant === "square";
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onToggle(option.id)}
            className={[
              "flex min-h-[3.25rem] w-full items-center justify-between gap-3 border px-4 py-3 text-left text-sm font-semibold leading-5 transition-all",
              "whitespace-normal break-words focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] focus-visible:ring-offset-2",
              isSquare ? "rounded-md" : "rounded-[0.95rem]",
              isSelected
                ? "border-[#10B981] bg-[#e8f8f1] text-[#116548] shadow-[inset_0_0_0_1px_rgba(16,185,129,0.16)]"
                : "border-[#ded7ca] bg-white text-[#4f594f] hover:border-[#c7bdad] hover:bg-[#fffdf8]",
            ].join(" ")}
            aria-pressed={isSelected}
          >
            <span className="min-w-0">
              <span className="block">{option.label}</span>
              {option.description ? (
                <span
                  className={[
                    "mt-0.5 block text-xs font-medium leading-5",
                    isSelected ? "text-[#2d765d]" : "text-[#60675c]",
                  ].join(" ")}
                >
                  {option.description}
                </span>
              ) : null}
            </span>
            <span
              className={[
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                isSquare ? "rounded-[0.2rem]" : "rounded-full",
                isSelected
                  ? "border-[#10B981] bg-[#10B981] text-white"
                  : "border-[#d6cdbc] bg-[#fbf8f2] text-transparent",
              ].join(" ")}
              aria-hidden="true"
            >
              <Check className="h-3.5 w-3.5" />
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SurveyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const intent = searchParams.get("intent") || "trial";
  const plan = normalizeCheckoutTier(searchParams.get("plan"));
  const billingCycle = normalizeBillingCycle(searchParams.get("billingCycle"));
  const seats = normalizeSeatCount(searchParams.get("seats"));
  const captureStartedRef = useRef(false);

  const [session, setSession] = useState<Session | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [fullName, setFullName] = useState("");
  const [jobPosition, setJobPosition] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [zipCodes, setZipCodes] = useState("");
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [selectedTimings, setSelectedTimings] = useState<string[]>([]);
  const [hasActiveAccess, setHasActiveAccess] = useState(false);
  const [isDirectCheckout, setIsDirectCheckout] = useState(false);

  const parsedZips = useMemo(() => parseZipCodes(zipCodes), [zipCodes]);
  const currentStep = STEPS[stepIndex];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === STEPS.length - 1;
  const progress = ((stepIndex + 1) / STEPS.length) * 100;
  const setupLabel = intent === "paid" ? "Account setup" : "Quick trial setup";
  const canSubmit =
    fullName.trim().length > 1 &&
    jobPosition.trim().length > 1 &&
    companyName.trim().length > 1 &&
    parsedZips.length > 0 &&
    selectedIndustries.length > 0 &&
    selectedTimings.length > 0;

  const toggleSelected = (
    setter: Dispatch<SetStateAction<string[]>>,
    id: string,
  ) => {
    setter((values) =>
      values.includes(id)
        ? values.filter((value) => value !== id)
        : [...values, id],
    );
  };

  const canContinue = (() => {
    if (currentStep.id === "profile") {
      return fullName.trim().length > 1 && jobPosition.trim().length > 1;
    }
    if (currentStep.id === "company") return companyName.trim().length > 1;
    if (currentStep.id === "territory") return parsedZips.length > 0;
    if (currentStep.id === "industry") return selectedIndustries.length > 0;
    if (currentStep.id === "timing") return selectedTimings.length > 0;
    return true;
  })();

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setIsCheckingSession(false);
      return;
    }

    const loadSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        const checkoutParams = new URLSearchParams({
          intent,
          plan,
          billingCycle,
        });

        if (plan === "team") {
          checkoutParams.set("seats", String(seats));
        }

        router.replace(`/sign-up?${checkoutParams.toString()}`);
        return;
      }

      setSession(session);

      const [{ data: profile }, { data: responseProfile }] = await Promise.all([
        supabase
          .from("profiles")
          .select(
            "tier, team_id, subscription_status, full_name, job_position, company_name, industry, lead_timing, zipcodes, unlimited_zipcodes",
          )
          .eq("user_id", session.user.id)
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("onboarding_survey_responses")
          .eq("user_id", session.user.id)
          .maybeSingle(),
      ]);

      setHasActiveAccess(hasPaidAccess(profile));
      setIsDirectCheckout(profile?.unlimited_zipcodes === true);
      const userMetadata = parseResponseObject(session.user.user_metadata);
      const savedResponses = {
        ...parseResponseObject(userMetadata.onboarding_survey_responses),
        ...parseResponseObject(responseProfile?.onboarding_survey_responses),
      };
      setFullName(
        parseResponseString(profile?.full_name) ||
          parseResponseString(savedResponses.full_name) ||
          parseResponseString(userMetadata.full_name) ||
          parseResponseString(userMetadata.name),
      );
      setJobPosition(
        parseResponseString(profile?.job_position) ||
          parseResponseString(savedResponses.job_position) ||
          parseResponseString(userMetadata.job_position) ||
          parseResponseString(userMetadata.job_title),
      );
      setCompanyName(
        typeof profile?.company_name === "string" ? profile.company_name : "",
      );
      setSelectedIndustries(parseStringArray(profile?.industry));
      setSelectedTimings(parseStringArray(profile?.lead_timing));
      setZipCodes(parseStringArray(profile?.zipcodes).join(", "));
      setIsCheckingSession(false);

      if (!captureStartedRef.current && session.user.email) {
        captureStartedRef.current = true;
        void fetch("/api/marketing/lead-capture", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            event_type: "trial.survey_started",
            source: "onboarding_survey",
            email: session.user.email,
            page_path: "/onboarding/survey",
            plan,
            intent,
          }),
        }).catch(() => {});
      }
    };

    void loadSession();
  }, [billingCycle, intent, plan, router, seats]);

  const handleNext = () => {
    if (!canContinue) return;
    setStepIndex((value) => Math.min(value + 1, STEPS.length - 1));
  };

  const handleBack = () => {
    setStepIndex((value) => Math.max(value - 1, 0));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session || !canSubmit) return;

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/onboarding/survey", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          full_name: fullName.trim(),
          job_position: jobPosition.trim(),
          company_name: companyName.trim(),
          industry: selectedIndustries,
          lead_timing: selectedTimings,
          zipcodes: parsedZips,
          intent,
          plan,
          source: isDirectCheckout ? "direct_checkout_survey" : "pre_checkout_survey",
          survey_responses: {
            full_name: fullName.trim(),
            job_position: jobPosition.trim(),
            company_name: companyName.trim(),
            industry: selectedIndustries,
            lead_timing: selectedTimings,
            zipcodes: parsedZips,
          },
        }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.error || "Failed to save survey");
      }

      trackEvent("Pre Checkout Survey Completed", {
        zip_count: parsedZips.length,
        industry_count: selectedIndustries.length,
        timing_count: selectedTimings.length,
        plan,
        intent,
      });

      if (hasActiveAccess) {
        router.push(isDirectCheckout ? "/restaurantmap" : "/onboarding/territory");
        return;
      }

      const ref =
        typeof window !== "undefined"
          ? localStorage.getItem("os_ref") || undefined
          : undefined;

      const checkoutResponse = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          tier: plan,
          billingCycle,
          seats: plan === "team" ? seats : undefined,
          ref,
        }),
      });

      const checkoutData = await checkoutResponse.json().catch(() => ({}));

      if (!checkoutResponse.ok) {
        throw new Error(
          typeof checkoutData?.error === "string"
            ? checkoutData.error
            : "Failed to create checkout session",
        );
      }

      const { url, session_id: sessionId } = checkoutData as {
        url?: string;
        session_id?: string;
      };

      await trackEvent("Checkout Session Created Client", {
        plan_tier: plan,
        billing_cycle: billingCycle,
        checkout_session_id: sessionId,
        source: "pre_checkout_survey",
        team_seats: plan === "team" ? seats : 1,
      });

      if (!url) {
        throw new Error("Failed to redirect to checkout. Please try again.");
      }

      localStorage.removeItem("os_ref");

      await trackEvent("Checkout Redirected", {
        plan_tier: plan,
        billing_cycle: billingCycle,
        checkout_session_id: sessionId,
        source: "pre_checkout_survey",
      });

      window.location.href = url;
    } catch (error) {
      toast.error({
        title: "Could not continue to checkout",
        description:
          error instanceof Error ? error.message : "Please try again in a moment.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStep = () => {
    switch (currentStep.id) {
      case "profile":
        return (
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="full-name" className="font-semibold">
                Name
              </Label>
              <Input
                id="full-name"
                name="full_name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Jane Smith"
                autoComplete="name"
                maxLength={120}
                disabled={isSubmitting}
                required
                className="h-12 rounded-[0.9rem] border-[#d8d0c3] bg-white px-4 text-base shadow-sm"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="job-position" className="font-semibold">
                Job position
              </Label>
              <Input
                id="job-position"
                name="job_position"
                value={jobPosition}
                onChange={(event) => setJobPosition(event.target.value)}
                placeholder="Sales manager"
                autoComplete="organization-title"
                maxLength={120}
                disabled={isSubmitting}
                required
                className="h-12 rounded-[0.9rem] border-[#d8d0c3] bg-white px-4 text-base shadow-sm"
              />
            </div>
          </div>
        );
      case "company":
        return (
          <div className="grid gap-2">
            <Label htmlFor="company-name" className="font-semibold">
              Company name
            </Label>
            <CompanySelect
              value={companyName}
              onChange={setCompanyName}
              disabled={isSubmitting}
            />
          </div>
        );
      case "territory":
        return (
          <div className="grid gap-2">
            <Label htmlFor="zipcodes" className="font-semibold">
              ZIP codes
            </Label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-4 top-4 h-4 w-4 text-[#8a9188]" />
              <textarea
                id="zipcodes"
                value={zipCodes}
                onChange={(event) => setZipCodes(event.target.value)}
                placeholder="90025, 90401, 90210"
                rows={4}
                disabled={isSubmitting}
                required
                className="min-h-[8rem] w-full resize-none rounded-[0.9rem] border border-[#d8d0c3] bg-white px-4 py-3 pl-11 text-base leading-7 shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
          </div>
        );
      case "industry":
        return (
          <OptionGrid
            options={INDUSTRY_OPTIONS}
            selected={selectedIndustries}
            onToggle={(id) => toggleSelected(setSelectedIndustries, id)}
          />
        );
      case "timing":
        return (
          <OptionGrid
            options={TIMING_OPTIONS}
            selected={selectedTimings}
            onToggle={(id) => toggleSelected(setSelectedTimings, id)}
            variant="square"
          />
        );
    }
  };

  if (isCheckingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f1e9]">
        <Loader2 className="h-6 w-6 animate-spin text-[#10B981]" />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#f6f1e9] text-[#17211c]">
      <Header session={session} hasBanner={false} />

      <main className="relative flex flex-1 items-center px-4 pb-14 pt-28 sm:px-6 lg:px-10">
        <form
          onSubmit={handleSubmit}
          className="mx-auto w-full max-w-[44rem] rounded-[1.25rem] border border-[#ded7ca] bg-[#fffdf8] p-4 shadow-[0_20px_58px_rgba(36,42,38,0.1)] sm:p-5"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="inline-flex min-w-0 items-center rounded-full border border-[#ded7ca] bg-white px-3 py-1.5 text-xs font-semibold text-[#60675c]">
              <span className="truncate">{setupLabel}</span>
            </div>
            <p className="shrink-0 text-xs font-semibold text-[#7a7368]">
              {stepIndex + 1} / {STEPS.length}
            </p>
          </div>

          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#e7dfd2]">
            <div
              className="h-full rounded-full bg-[#10B981] transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="mx-auto mt-7 max-w-[38rem] text-center">
            <p className="text-xs font-semibold uppercase tracking-normal text-[#7b7469]">
              {currentStep.eyebrow}
            </p>
            <h1 className="mt-2 text-balance text-[1.85rem] font-semibold leading-tight tracking-normal text-[#17211c] sm:text-[2.18rem]">
              {currentStep.title}
            </h1>
          </div>

          <div className="mx-auto mt-6 w-full max-w-[38rem]">{renderStep()}</div>

          <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[#ece5d8] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              disabled={isFirstStep || isSubmitting}
              className="h-11 rounded-[0.9rem] border-[#d8d0c3] bg-white px-5 text-sm font-semibold text-[#404941] disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>

            {isLastStep ? (
              <Button
                type="submit"
                disabled={!canSubmit || isSubmitting}
                className="h-11 min-w-[12rem] rounded-[0.9rem] bg-[#10B981] px-5 text-sm font-semibold text-white hover:bg-[#0ea371] disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : hasActiveAccess ? (
                  isDirectCheckout ? (
                    <>
                      Open RestaurantMap
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      Save and continue
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )
                ) : (
                  <>
                    Continue to checkout
                    <Search className="h-4 w-4" />
                  </>
                )}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleNext}
                disabled={!canContinue || isSubmitting}
                className="h-11 min-w-[9rem] rounded-[0.9rem] bg-[#17211c] px-5 text-sm font-semibold text-white hover:bg-[#26342c] disabled:opacity-50"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </form>
      </main>

      <Footer />
    </div>
  );
}

export default function OnboardingSurveyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f6f1e9]">
          <Loader2 className="h-6 w-6 animate-spin text-[#10B981]" />
        </div>
      }
    >
      <SurveyContent />
    </Suspense>
  );
}
