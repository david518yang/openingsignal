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
import SurveyPlanPicker from "@/components/onboarding/SurveyPlanPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/sonner";
import {
  SELF_SERVE_CHECKOUT_PLANS,
  parseSelfServePlan,
  shouldOfferPlanChoice,
  type BillingCycle,
  type CheckoutTier,
  type SelfServeCheckoutTier,
} from "@/lib/checkout-plans";
import {
  getPostAuthRedirect,
  hasCompletedTrialProfile,
  hasPaidAccess,
} from "@/lib/onboarding-routing";
import { captureWarmLeadEvent } from "@/lib/marketing-capture";
import {
  clearSurveyDraft,
  readSurveyDraft,
  saveSurveyDraft,
  type SurveyDraft,
} from "@/lib/survey-draft";
import { trackEvent } from "@/lib/mixpanel";
import { getSupabaseClient } from "@/lib/supabase-client";
import type { Session } from "@supabase/supabase-js";

type Option = {
  id: string;
  label: string;
  description?: string;
};

type StepId =
  | "profile"
  | "company"
  | "territory"
  | "industry"
  | "timing"
  | "plan";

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

const BASE_STEPS: Step[] = [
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
    eyebrow: "Step 5",
    title: "When do you want to catch leads?",
  },
];

const PLAN_STEP: Step = {
  id: "plan",
  eyebrow: "Final step",
  title: "Which plan do you want to start?",
};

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

function buildSurveySteps(showPlanStep: boolean): Step[] {
  if (!showPlanStep) {
    return BASE_STEPS.map((step, index) =>
      index === BASE_STEPS.length - 1
        ? { ...step, eyebrow: "Final step" }
        : step,
    );
  }

  return [...BASE_STEPS, PLAN_STEP];
}

function normalizeBillingCycle(value: string | null): BillingCycle {
  return value === "annual" ? "annual" : "monthly";
}

function normalizeSeatCount(value: string | null): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed)) return 5;
  return Math.max(5, Math.min(99, parsed));
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type SurveyAnswers = {
  fullName: string;
  jobPosition: string;
  companyName: string;
  zipcodes: string[];
  industries: string[];
  timings: string[];
};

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
  const requestedPlan = searchParams.get("plan");
  const plan = normalizeCheckoutTier(requestedPlan);
  const billingCycleFromUrl = normalizeBillingCycle(
    searchParams.get("billingCycle"),
  );
  const seats = normalizeSeatCount(searchParams.get("seats"));
  const checkoutCanceled = searchParams.get("checkout_canceled") === "true";
  const captureStartedRef = useRef(false);
  // Guards the draft auto-submit so re-renders (or dev strict-mode double
  // effects) can't create duplicate survey submissions or checkout sessions.
  const autoResumeRef = useRef(false);

  const [session, setSession] = useState<Session | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isResuming, setIsResuming] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [jobPosition, setJobPosition] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [zipCodes, setZipCodes] = useState("");
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [selectedTimings, setSelectedTimings] = useState<string[]>([]);
  const [hasActiveAccess, setHasActiveAccess] = useState(false);
  const [isDirectCheckout, setIsDirectCheckout] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SelfServeCheckoutTier | null>(
    () => parseSelfServePlan(requestedPlan),
  );
  const [selectedBillingCycle, setSelectedBillingCycle] =
    useState<BillingCycle>(billingCycleFromUrl);

  const showPlanStep = shouldOfferPlanChoice({
    hasPaidAccess: hasActiveAccess,
    isDirectCheckout,
    requestedPlan,
  });
  const steps = useMemo(() => buildSurveySteps(showPlanStep), [showPlanStep]);
  const checkoutPlan: CheckoutTier =
    requestedPlan === "team" ? "team" : (selectedPlan ?? "pro");
  const checkoutBillingCycle =
    requestedPlan === "team" ? billingCycleFromUrl : selectedBillingCycle;

  const parsedZips = useMemo(() => parseZipCodes(zipCodes), [zipCodes]);
  const safeStepIndex = Math.min(stepIndex, steps.length - 1);
  const currentStep = steps[safeStepIndex];
  const isFirstStep = safeStepIndex === 0;
  const isLastStep = safeStepIndex === steps.length - 1;
  const progress = ((safeStepIndex + 1) / steps.length) * 100;
  const isEmailValid = EMAIL_REGEX.test(email.trim());
  const hasChosenPlan = !showPlanStep || selectedPlan !== null;
  const canSubmit =
    (session ? true : isEmailValid) &&
    fullName.trim().length > 1 &&
    jobPosition.trim().length > 1 &&
    companyName.trim().length > 1 &&
    parsedZips.length > 0 &&
    selectedIndustries.length > 0 &&
    selectedTimings.length > 0 &&
    hasChosenPlan;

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
      return (
        (session ? true : isEmailValid) &&
        fullName.trim().length > 1 &&
        jobPosition.trim().length > 1
      );
    }
    if (currentStep.id === "company") return companyName.trim().length > 1;
    if (currentStep.id === "territory") return parsedZips.length > 0;
    if (currentStep.id === "industry") return selectedIndustries.length > 0;
    if (currentStep.id === "timing") return selectedTimings.length > 0;
    if (currentStep.id === "plan") return selectedPlan !== null;
    return true;
  })();

  const persistCheckoutQuery = (
    nextPlan: SelfServeCheckoutTier,
    nextCycle: BillingCycle,
  ) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("intent", intent);
    params.set("plan", nextPlan);
    if (nextCycle === "annual") {
      params.set("billingCycle", "annual");
    } else {
      params.delete("billingCycle");
    }
    params.delete("checkout_canceled");
    router.replace(`/onboarding/survey?${params.toString()}`, { scroll: false });
  };

  // Saves the survey to the API and continues to checkout (or the app for
  // users who already have access). Used by both the signed-in submit button
  // and the automatic resume after a pre-signup visitor creates an account.
  const submitAnswers = async (
    activeSession: Session,
    answers: SurveyAnswers,
    options: {
      hasAccess: boolean;
      directCheckout: boolean;
      plan: CheckoutTier;
      billingCycle: BillingCycle;
      seats: number;
    },
  ) => {
    const response = await fetch("/api/onboarding/survey", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${activeSession.access_token}`,
      },
      body: JSON.stringify({
        full_name: answers.fullName,
        job_position: answers.jobPosition,
        company_name: answers.companyName,
        industry: answers.industries,
        lead_timing: answers.timings,
        zipcodes: answers.zipcodes,
        intent,
        plan: options.plan,
        source: options.directCheckout
          ? "direct_checkout_survey"
          : "pre_checkout_survey",
        survey_responses: {
          full_name: answers.fullName,
          job_position: answers.jobPosition,
          company_name: answers.companyName,
          industry: answers.industries,
          lead_timing: answers.timings,
          zipcodes: answers.zipcodes,
        },
      }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload?.error || "Failed to save survey");
    }

    clearSurveyDraft();

    trackEvent("Pre Checkout Survey Completed", {
      zip_count: answers.zipcodes.length,
      industry_count: answers.industries.length,
      timing_count: answers.timings.length,
      plan: options.plan,
      intent,
    });

    if (options.hasAccess) {
      router.push(options.directCheckout ? "/restaurantmap" : "/welcome");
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
        Authorization: `Bearer ${activeSession.access_token}`,
      },
      body: JSON.stringify({
        tier: options.plan,
        billingCycle: options.billingCycle,
        seats: options.plan === "team" ? options.seats : undefined,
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
      plan_tier: options.plan,
      billing_cycle: options.billingCycle,
      checkout_session_id: sessionId,
      source: "pre_checkout_survey",
      team_seats: options.plan === "team" ? options.seats : 1,
    });

    if (!url) {
      throw new Error("Failed to redirect to checkout. Please try again.");
    }

    localStorage.removeItem("os_ref");

    await trackEvent("Checkout Redirected", {
      plan_tier: options.plan,
      billing_cycle: options.billingCycle,
      checkout_session_id: sessionId,
      source: "pre_checkout_survey",
    });

    window.location.href = url;
  };

  useEffect(() => {
    const supabase = getSupabaseClient();

    const hydrateFromDraft = (draft: SurveyDraft | null) => {
      if (!draft) return;
      if (draft.email) setEmail(draft.email);
      if (draft.fullName) setFullName(draft.fullName);
      if (draft.jobPosition) setJobPosition(draft.jobPosition);
      if (draft.companyName) setCompanyName(draft.companyName);
      if (draft.zipCodes) setZipCodes(draft.zipCodes);
      if (draft.industries?.length) {
        setSelectedIndustries(parseStringArray(draft.industries));
      }
      if (draft.timings?.length) {
        setSelectedTimings(parseStringArray(draft.timings));
      }
      const draftPlan = parseSelfServePlan(draft.plan);
      if (draftPlan) setSelectedPlan(draftPlan);
      if (draft.billingCycle === "annual" || draft.billingCycle === "monthly") {
        setSelectedBillingCycle(draft.billingCycle);
      }
    };

    if (!supabase) {
      hydrateFromDraft(readSurveyDraft());
      setIsCheckingSession(false);
      return;
    }

    const loadSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        // Self-serve signup is closed: accounts are created on sales-led
        // flows (demo with Matt, Stripe payment links, team invites), so the
        // survey requires a session. The anonymous pre-signup mode below is
        // kept dormant in case self-serve reopens.
        router.replace("/sign-in");
        return;
      }

      setSession(session);

      const [{ data: profile }, { data: responseProfile }] = await Promise.all([
        supabase
          .from("profiles")
          .select(
            "tier, team_id, subscription_status, company_name, industry, lead_timing, zipcodes, unlimited_zipcodes",
          )
          .eq("user_id", session.user.id)
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("onboarding_survey_responses")
          .eq("user_id", session.user.id)
          .maybeSingle(),
      ]);

      const profileComplete = hasCompletedTrialProfile(profile);
      const paidAccess = hasPaidAccess(profile);

      setHasActiveAccess(paidAccess);
      setIsDirectCheckout(profile?.unlimited_zipcodes === true);

      if (profileComplete) {
        // Never let a leftover pre-signup draft overwrite answers a user
        // already finished; and if they also have access, the survey has
        // nothing left to collect — send them onward instead.
        clearSurveyDraft();
        if (paidAccess) {
          router.replace(getPostAuthRedirect(profile));
          return;
        }
      }

      const userMetadata = parseResponseObject(session.user.user_metadata);
      const savedResponses = {
        ...parseResponseObject(userMetadata.onboarding_survey_responses),
        ...parseResponseObject(responseProfile?.onboarding_survey_responses),
      };
      setFullName(
        parseResponseString(savedResponses.full_name) ||
          parseResponseString(userMetadata.full_name) ||
          parseResponseString(userMetadata.name),
      );
      setJobPosition(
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

      const draft = profileComplete ? null : readSurveyDraft();
      hydrateFromDraft(draft);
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
            plan: requestedPlan ?? plan,
            intent,
          }),
        }).catch(() => {});
      }

      const offerPlanChoice = shouldOfferPlanChoice({
        hasPaidAccess: paidAccess,
        isDirectCheckout: profile?.unlimited_zipcodes === true,
        requestedPlan,
      });
      const visibleSteps = buildSurveySteps(offerPlanChoice);

      if (profileComplete && !paidAccess && offerPlanChoice) {
        setStepIndex(visibleSteps.length - 1);
      }

      // A complete pre-signup draft means the visitor already answered
      // everything before creating this account — submit it for them and
      // continue straight to checkout instead of replaying the survey.
      // If they have not chosen Pro vs Max yet, land on that step instead.
      if (draft) {
        const draftZips = parseZipCodes(draft.zipCodes ?? "");
        const draftIndustries = parseStringArray(draft.industries);
        const draftTimings = parseStringArray(draft.timings);
        const draftComplete =
          (draft.fullName ?? "").trim().length > 1 &&
          (draft.jobPosition ?? "").trim().length > 1 &&
          (draft.companyName ?? "").trim().length > 1 &&
          draftZips.length > 0 &&
          draftIndustries.length > 0 &&
          draftTimings.length > 0;

        if (draftComplete && offerPlanChoice && !draft.chosePlan) {
          setStepIndex(visibleSteps.length - 1);
        } else if (draftComplete && !autoResumeRef.current) {
          autoResumeRef.current = true;
          setIsResuming(true);
          try {
            await submitAnswers(
              session,
              {
                fullName: (draft.fullName ?? "").trim(),
                jobPosition: (draft.jobPosition ?? "").trim(),
                companyName: (draft.companyName ?? "").trim(),
                zipcodes: draftZips,
                industries: draftIndustries,
                timings: draftTimings,
              },
              {
                hasAccess: hasPaidAccess(profile),
                directCheckout: profile?.unlimited_zipcodes === true,
                plan: draft.plan ?? plan,
                billingCycle: draft.billingCycle ?? billingCycleFromUrl,
                seats: draft.seats ?? seats,
              },
            );
          } catch (error) {
            setIsResuming(false);
            setStepIndex(visibleSteps.length - 1);
            toast.error({
              title: "Could not finish setup",
              description:
                error instanceof Error
                  ? error.message
                  : "Please review your answers and try again.",
            });
          }
        }
      }
    };

    void loadSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billingCycleFromUrl, intent, plan, requestedPlan, router, seats]);

  useEffect(() => {
    if (!checkoutCanceled) return;
    trackEvent("Checkout Canceled");
    if (showPlanStep) {
      setStepIndex(steps.length - 1);
    }
    const params = new URLSearchParams(searchParams.toString());
    params.delete("checkout_canceled");
    const nextQuery = params.toString();
    router.replace(
      nextQuery ? `/onboarding/survey?${nextQuery}` : "/onboarding/survey",
      { scroll: false },
    );
  }, [checkoutCanceled, router, searchParams, showPlanStep, steps.length]);

  const buildDraft = (): SurveyDraft => ({
    email: email.trim(),
    fullName: fullName.trim(),
    jobPosition: jobPosition.trim(),
    companyName: companyName.trim(),
    zipCodes: zipCodes,
    industries: selectedIndustries,
    timings: selectedTimings,
    intent,
    plan: checkoutPlan,
    billingCycle: checkoutBillingCycle,
    seats: checkoutPlan === "team" ? seats : undefined,
    chosePlan: showPlanStep ? selectedPlan !== null : undefined,
  });

  const handleNext = () => {
    if (!canContinue) return;
    if (!session) {
      saveSurveyDraft(buildDraft());
      if (
        currentStep.id === "profile" &&
        !captureStartedRef.current &&
        isEmailValid
      ) {
        captureStartedRef.current = true;
        captureWarmLeadEvent({
          eventType: "trial.survey_started",
          source: "pre_signup_survey",
          email: email.trim(),
          name: fullName.trim(),
          plan: checkoutPlan,
          intent,
          metadata: { job_position: jobPosition.trim(), pre_signup: true },
        });
      }
    }
    setStepIndex((value) => Math.min(value + 1, steps.length - 1));
  };

  const handleBack = () => {
    setStepIndex((value) => Math.max(value - 1, 0));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;

    if (!session) {
      // Warm-lead capture: persist the completed survey locally and record the
      // lead before the visitor is asked to create an account.
      saveSurveyDraft(buildDraft());
      captureWarmLeadEvent({
        eventType: "trial.survey_completed",
        source: "pre_signup_survey",
        email: email.trim(),
        name: fullName.trim(),
        companyName: companyName.trim(),
        plan: checkoutPlan,
        intent,
        metadata: {
          job_position: jobPosition.trim(),
          zipcodes: parsedZips,
          industry: selectedIndustries,
          lead_timing: selectedTimings,
          billing_cycle: checkoutBillingCycle,
          pre_signup: true,
        },
      });
      trackEvent("Pre Signup Survey Completed", {
        zip_count: parsedZips.length,
        industry_count: selectedIndustries.length,
        timing_count: selectedTimings.length,
        plan: checkoutPlan,
        intent,
      });

      const signupParams = new URLSearchParams({
        intent,
        plan: checkoutPlan,
        billingCycle: checkoutBillingCycle,
      });
      if (checkoutPlan === "team") {
        signupParams.set("seats", String(seats));
      }
      router.push(`/sign-up?${signupParams.toString()}`);
      return;
    }

    setIsSubmitting(true);
    try {
      await submitAnswers(
        session,
        {
          fullName: fullName.trim(),
          jobPosition: jobPosition.trim(),
          companyName: companyName.trim(),
          zipcodes: parsedZips,
          industries: selectedIndustries,
          timings: selectedTimings,
        },
        {
          hasAccess: hasActiveAccess,
          directCheckout: isDirectCheckout,
          plan: checkoutPlan,
          billingCycle: checkoutBillingCycle,
          seats,
        },
      );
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
          <div className="grid gap-5">
            {!session ? (
              <div className="grid gap-2">
                <Label htmlFor="email" className="font-semibold">
                  Work email
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  autoComplete="email"
                  maxLength={254}
                  disabled={isSubmitting}
                  required
                  className="h-12 rounded-[0.9rem] border-[#d8d0c3] bg-white px-4 text-base shadow-sm"
                />
              </div>
            ) : null}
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
      case "plan":
        return (
          <SurveyPlanPicker
            selectedPlan={selectedPlan}
            billingCycle={selectedBillingCycle}
            onSelectPlan={(nextPlan) => {
              setSelectedPlan(nextPlan);
              persistCheckoutQuery(nextPlan, selectedBillingCycle);
            }}
            onBillingCycleChange={(nextCycle) => {
              setSelectedBillingCycle(nextCycle);
              if (selectedPlan) {
                persistCheckoutQuery(selectedPlan, nextCycle);
              }
            }}
          />
        );
    }
  };

  if (isCheckingSession || isResuming) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#f6f1e9]">
        <Loader2 className="h-6 w-6 animate-spin text-[#10B981]" />
        {isResuming ? (
          <p className="text-sm font-medium text-[#60675c]">
            Saving your answers…
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#f6f1e9] text-[#17211c]">
      <Header session={session} hasBanner={false} />

      <main className="relative flex flex-1 items-center px-4 pb-14 pt-28 sm:px-6 lg:px-10">
        <form
          onSubmit={handleSubmit}
          className={[
            "mx-auto w-full rounded-[1.25rem] border border-[#ded7ca] bg-[#fffdf8] p-4 shadow-[0_20px_58px_rgba(36,42,38,0.1)] sm:p-5",
            currentStep.id === "plan" ? "max-w-[52rem]" : "max-w-[44rem]",
          ].join(" ")}
        >
          <div className="flex items-center justify-end">
            <p className="shrink-0 text-xs font-semibold text-[#7a7368]">
              {safeStepIndex + 1} / {steps.length}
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

          <div
            className={[
              "mx-auto mt-6 w-full",
              currentStep.id === "plan" ? "max-w-[46rem]" : "max-w-[38rem]",
            ].join(" ")}
          >
            {renderStep()}
          </div>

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
                ) : !session ? (
                  <>
                    Create my account
                    <ArrowRight className="h-4 w-4" />
                  </>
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
                    {selectedPlan
                      ? `Start ${SELF_SERVE_CHECKOUT_PLANS[selectedPlan].name} trial`
                      : "Continue to checkout"}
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
