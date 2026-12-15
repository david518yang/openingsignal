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
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  MapPin,
} from "lucide-react";
import Header from "@/components/landing/Header";
import Footer from "@/components/landing/Footer";
import CompanySelect from "@/components/onboarding/CompanySelect";
import MetroPicker, { type MetroPickerValue } from "@/components/onboarding/MetroPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/sonner";
import {
  getPostAuthRedirect,
  hasCompletedTrialProfile,
  hasPaidAccess,
  isAccountMigrationProfile,
  skipsNewsletterGate,
  ONBOARDING_PROFILE_SELECT,
} from "@/lib/onboarding-routing";
import { captureWarmLeadEvent } from "@/lib/marketing-capture";
import {
  clearSurveyDraft,
  readSurveyDraft,
  saveSurveyDraft,
  type SurveyDraft,
} from "@/lib/survey-draft";
import { trackEvent } from "@/lib/mixpanel";
import {
  OPERATOR_TYPE_CHOICES,
  SERVICE_STYLE_CHOICES,
  TIMING_CHOICES,
  choicesForOperatorTypes,
  normalizeLeadTiming,
  normalizeServiceStyles,
  operatorTypesForChoices,
  toggleAllChoices,
} from "@/lib/lead-preferences";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  isOnboardingPreviewer,
  PREVIEW_PLAN_OPTIONS,
  previewMetroPlan,
  previewSubmitSummary,
  type PreviewPlanValue,
} from "@/lib/onboarding-preview";
import { isMetroPlanTier, type MetroPlanTier } from "@/lib/plan-limits";
import { resolveZipLimitTier } from "@/lib/zip-limits";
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
  | "openings"
  | "formats"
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

// Shared with settings so both write the same lead_timing vocabulary.
const TIMING_OPTIONS: Option[] = TIMING_CHOICES;

// "Which openings do you sell into?" Each choice stores one or more
// operator types in profiles.operator_types_wanted.
const OPENING_OPTIONS: Option[] = OPERATOR_TYPE_CHOICES.map(({ id, label, description }) => ({
  id,
  label,
  description,
}));

const FORMAT_OPTIONS: Option[] = SERVICE_STYLE_CHOICES;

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
    id: "openings",
    eyebrow: "Step 5",
    title: "Which openings do you sell into?",
  },
  {
    id: "formats",
    eyebrow: "Step 6",
    title: "Which formats do you sell into?",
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type SurveyAnswers = {
  fullName: string;
  jobPosition: string;
  companyName: string;
  zipcodes: string[];
  /** Metro plans: the metros picked on the territory step. */
  metroIds?: string[];
  industries: string[];
  timings: string[];
  /** Survey choice ids from OPENING_OPTIONS (expanded to operator types on submit). */
  openings: string[];
  /** Service style ids. */
  formats: string[];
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
  const [selectedOpenings, setSelectedOpenings] = useState<string[]>([]);
  const [selectedFormats, setSelectedFormats] = useState<string[]>([]);
  const [hasActiveAccess, setHasActiveAccess] = useState(false);
  const [isDirectCheckout, setIsDirectCheckout] = useState(false);
  const [isDemoTrial, setIsDemoTrial] = useState(false);
  // Local / Regional / National pick metros instead of typing ZIPs.
  const [metroPlan, setMetroPlan] = useState<MetroPlanTier | null>(null);
  const [metroPick, setMetroPick] = useState<MetroPickerValue>({ metroIds: [], zipcodes: [] });
  // Admins replay the survey as a dry run: no redirects, nothing saved.
  const [isPreview, setIsPreview] = useState(false);
  const [previewPlan, setPreviewPlan] = useState<PreviewPlanValue>("local");

  const typedZips = useMemo(() => parseZipCodes(zipCodes), [zipCodes]);
  // National covers every ZIP by plan: no territory to pick, none saved.
  const coversEveryZip = metroPlan === "national";

  const parsedZips = coversEveryZip ? [] : metroPlan ? metroPick.zipcodes : typedZips;
  const hasTerritoryAnswer = coversEveryZip || parsedZips.length > 0;
  const currentStep = STEPS[stepIndex];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === STEPS.length - 1;
  const progress = ((stepIndex + 1) / STEPS.length) * 100;
  const isEmailValid = EMAIL_REGEX.test(email.trim());

  const canSubmit =
    (session ? true : isEmailValid) &&
    fullName.trim().length > 1 &&
    jobPosition.trim().length > 1 &&
    companyName.trim().length > 1 &&
    hasTerritoryAnswer &&
    selectedIndustries.length > 0 &&
    selectedOpenings.length > 0 &&
    selectedFormats.length > 0 &&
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
      return (
        (session ? true : isEmailValid) &&
        fullName.trim().length > 1 &&
        jobPosition.trim().length > 1
      );
    }

    if (currentStep.id === "company") return companyName.trim().length > 1;

    if (currentStep.id === "territory") return hasTerritoryAnswer;

    if (currentStep.id === "industry") return selectedIndustries.length > 0;

    if (currentStep.id === "openings") return selectedOpenings.length > 0;

    if (currentStep.id === "formats") return selectedFormats.length > 0;

    if (currentStep.id === "timing") return selectedTimings.length > 0;

    return true;
  })();

  // Saves the survey to the API and continues to plan choice (or the app for
  // users who already have access). Used by both the signed-in submit button
  // and the automatic resume after a pre-signup visitor creates an account.
  const submitAnswers = async (
    activeSession: Session,
    answers: SurveyAnswers,
    options: {
      directCheckout: boolean;
    },
  ) => {
    const operatorTypesWanted = operatorTypesForChoices(answers.openings);
    const serviceStylesWanted = normalizeServiceStyles(answers.formats);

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
        operator_types_wanted: operatorTypesWanted,
        service_styles_wanted: serviceStylesWanted,
        zipcodes: answers.zipcodes,
        metroIds: answers.metroIds,
        source: options.directCheckout
          ? "direct_checkout_survey"
          : "pre_checkout_survey",
        survey_responses: {
          full_name: answers.fullName,
          job_position: answers.jobPosition,
          company_name: answers.companyName,
          industry: answers.industries,
          lead_timing: answers.timings,
          operator_types_wanted: operatorTypesWanted,
          service_styles_wanted: serviceStylesWanted,
          zipcodes: answers.zipcodes,
        },
      }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload?.error || "Failed to save survey");
    }

    const payload = await response.json();
    clearSurveyDraft();

    trackEvent("Pre Checkout Survey Completed", {
      zip_count: answers.zipcodes.length,
      industry_count: answers.industries.length,
      timing_count: answers.timings.length,
      operator_type_count: operatorTypesWanted.length,
      format_count: serviceStylesWanted.length,
    });

    router.push(payload.redirect);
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
        setSelectedTimings(normalizeLeadTiming(draft.timings));
      }

      if (draft.openings?.length) {
        setSelectedOpenings(parseStringArray(draft.openings));
      }

      if (draft.formats?.length) {
        setSelectedFormats(normalizeServiceStyles(draft.formats));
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
        router.replace("/sign-in?next=%2Fonboarding%2Fsurvey");

        return;
      }

      setSession(session);

      const [{ data: profile }, { data: responseProfile }, { data: leadFitProfile }] =
        await Promise.all([
          supabase
            .from("profiles")
            .select(
              `${ONBOARDING_PROFILE_SELECT}, company_name, lead_timing, unlimited_zipcodes`,
            )
            .eq("user_id", session.user.id)
            .maybeSingle(),
          supabase
            .from("profiles")
            .select("onboarding_survey_responses")
            .eq("user_id", session.user.id)
            .maybeSingle(),
          // Separate read: these columns arrive with the newsletter-readiness
          // migration; before it, this query errors and the steps start empty.
          supabase
            .from("profiles")
            .select("operator_types_wanted, service_styles_wanted")
            .eq("user_id", session.user.id)
            .maybeSingle(),
        ]);

      const profileComplete = hasCompletedTrialProfile(profile);
      const paidAccess = hasPaidAccess(profile);

      setHasActiveAccess(paidAccess);
      setIsDirectCheckout(profile?.unlimited_zipcodes === true);
      setIsDemoTrial(skipsNewsletterGate(profile));

      const zipTier = resolveZipLimitTier({
        tier: profile?.tier,
        hasTeam: Boolean(profile?.team_id),
        subscriptionStatus: profile?.subscription_status,
      });

      setMetroPlan(isMetroPlanTier(zipTier) ? zipTier : null);

      if (isOnboardingPreviewer(profile?.tier)) {
        setIsPreview(true);
        setMetroPlan(previewMetroPlan("local"));
        setFullName(
          parseResponseString(parseResponseObject(session.user.user_metadata).full_name),
        );
        setCompanyName(
          typeof profile?.company_name === "string" ? profile.company_name : "",
        );
        setIsCheckingSession(false);

        return;
      }

      if (!paidAccess && getPostAuthRedirect(profile) === "/pricing") {
        router.replace("/pricing");

        return;
      }

      if (isAccountMigrationProfile(profile)) {
        router.replace(getPostAuthRedirect(profile));

        return;
      }

      if (profileComplete) {
        // Never let a leftover pre-signup draft overwrite answers a user
        // already finished. Survey is done — send them to plan choice or the app.
        clearSurveyDraft();
        router.replace(getPostAuthRedirect(profile));

        return;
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
      // Older accounts stored the legacy timing words (prelaunch, systems...).
      setSelectedTimings(normalizeLeadTiming(profile?.lead_timing));
      setSelectedOpenings(
        choicesForOperatorTypes(
          leadFitProfile?.operator_types_wanted ?? savedResponses.operator_types_wanted,
        ),
      );
      setSelectedFormats(
        normalizeServiceStyles(
          leadFitProfile?.service_styles_wanted ?? savedResponses.service_styles_wanted,
        ),
      );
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
          }),
        }).catch(() => {});
      }

      // A complete pre-signup draft means the visitor already answered
      // everything before creating this account — submit it for them and
      // continue to plan choice instead of replaying the survey.
      if (draft) {
        const draftZips = parseZipCodes(draft.zipCodes ?? "");
        const draftIndustries = parseStringArray(draft.industries);
        const draftTimings = normalizeLeadTiming(draft.timings);

        const draftComplete =
          (draft.fullName ?? "").trim().length > 1 &&
          (draft.jobPosition ?? "").trim().length > 1 &&
          (draft.companyName ?? "").trim().length > 1 &&
          draftZips.length > 0 &&
          draftIndustries.length > 0 &&
          draftTimings.length > 0;

        if (draftComplete && !autoResumeRef.current) {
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
                // Drafts saved before these steps existed have none; the
                // user can add them later in Settings.
                openings: parseStringArray(draft.openings),
                formats: normalizeServiceStyles(draft.formats),
              },
              {
                directCheckout: profile?.unlimited_zipcodes === true,
              },
            );
          } catch (error) {
            setIsResuming(false);
            setStepIndex(STEPS.length - 1);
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
  }, [router]);

  const buildDraft = (): SurveyDraft => ({
    email: email.trim(),
    fullName: fullName.trim(),
    jobPosition: jobPosition.trim(),
    companyName: companyName.trim(),
    zipCodes: zipCodes,
    industries: selectedIndustries,
    timings: selectedTimings,
    openings: selectedOpenings,
    formats: selectedFormats,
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
          metadata: { job_position: jobPosition.trim(), pre_signup: true },
        });
      }
    }

    setStepIndex((value) => Math.min(value + 1, STEPS.length - 1));
  };

  const handleBack = () => {
    setStepIndex((value) => Math.max(value - 1, 0));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canSubmit) return;

    if (isPreview) {
      toast.success({
        title: "Preview finished",
        description: previewSubmitSummary({
          plan: metroPlan,
          metroCount: metroPick.metroIds.length,
          zipCount: parsedZips.length,
        }),
      });
      setStepIndex(0);

      return;
    }

    if (!session) {
      saveSurveyDraft(buildDraft());
      captureWarmLeadEvent({
        eventType: "trial.survey_completed",
        source: "pre_signup_survey",
        email: email.trim(),
        name: fullName.trim(),
        companyName: companyName.trim(),
        metadata: {
          job_position: jobPosition.trim(),
          zipcodes: parsedZips,
          industry: selectedIndustries,
          lead_timing: selectedTimings,
          operator_types_wanted: operatorTypesForChoices(selectedOpenings),
          service_styles_wanted: selectedFormats,
          pre_signup: true,
        },
      });
      trackEvent("Pre Signup Survey Completed", {
        zip_count: parsedZips.length,
        industry_count: selectedIndustries.length,
        timing_count: selectedTimings.length,
      });
      router.push("/sign-in");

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
          metroIds: metroPlan && !coversEveryZip ? metroPick.metroIds : undefined,
          industries: selectedIndustries,
          timings: selectedTimings,
          openings: selectedOpenings,
          formats: selectedFormats,
        },
        {
          directCheckout: isDirectCheckout,
        },
      );
    } catch (error) {
      toast.error({
        title: "Could not continue",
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
        if (coversEveryZip) {
          return (
            <p className="rounded-[0.9rem] border border-[#ded7ca] bg-[#fbf8f2] px-4 py-3 text-center text-sm text-[#38423b]">
              National covers every metro. You will see leads in every ZIP we cover.
            </p>
          );
        }

        if (metroPlan) {
          return (
            <MetroPicker
              key={metroPlan}
              plan={metroPlan}
              initialValue={
                metroPick.metroIds.length > 0
                  ? metroPick
                  : { metroIds: [], zipcodes: typedZips }
              }
              disabled={isSubmitting}
              onChange={setMetroPick}
            />
          );
        }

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
      case "openings":
        return (
          <OptionGrid
            options={OPENING_OPTIONS}
            selected={selectedOpenings}
            onToggle={(id) => toggleSelected(setSelectedOpenings, id)}
          />
        );
      case "formats": {
        const allFormatsSelected = FORMAT_OPTIONS.every((option) =>
          selectedFormats.includes(option.id),
        );

        return (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setSelectedFormats(toggleAllChoices(selectedFormats, FORMAT_OPTIONS))}
              className="text-sm font-semibold text-[#116548] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] focus-visible:ring-offset-2"
            >
              {allFormatsSelected ? "Clear all" : "I sell into every format"}
            </button>
            <OptionGrid
              options={FORMAT_OPTIONS}
              selected={selectedFormats}
              onToggle={(id) => toggleSelected(setSelectedFormats, id)}
              variant="square"
            />
          </div>
        );
      }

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
          className="mx-auto w-full max-w-[44rem] rounded-[1.25rem] border border-[#ded7ca] bg-[#fffdf8] p-4 shadow-[0_20px_58px_rgba(36,42,38,0.1)] sm:p-5"
        >
          <div className="flex items-center justify-end gap-3">
            {isPreview ? (
              <div className="mr-auto flex flex-wrap items-center gap-2 text-xs font-semibold text-[#7a7368]">
                <span>Admin preview, nothing saved</span>
                <select
                  aria-label="Preview plan"
                  value={previewPlan}
                  onChange={(event) => {
                    const choice = PREVIEW_PLAN_OPTIONS.find(
                      (option) => option.value === event.target.value,
                    );

                    if (!choice) return;

                    setPreviewPlan(choice.value);
                    setMetroPlan(previewMetroPlan(choice.value));
                    setMetroPick({ metroIds: [], zipcodes: [] });
                  }}
                  className="rounded-md border border-[#ded7ca] bg-white px-2 py-1 text-xs text-[#17211c]"
                >
                  {PREVIEW_PLAN_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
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
              {currentStep.id !== "territory" || !metroPlan
                ? currentStep.title
                : coversEveryZip
                  ? "Your territory"
                  : "Which metros do you want us to monitor?"}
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
                ) : !session ? (
                  <>
                    Sign in
                    <ArrowRight className="h-4 w-4" />
                  </>
                ) : hasActiveAccess ? (
                  isDirectCheckout || isDemoTrial ? (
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
                    Choose a plan
                    <ArrowRight className="h-4 w-4" />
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
