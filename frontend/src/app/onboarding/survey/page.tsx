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
  Building2,
  Check,
  Loader2,
  MapPin,
  Search,
} from "lucide-react";
import Header from "@/components/landing/Header";
import Footer from "@/components/landing/Footer";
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
};

type StepId =
  | "company"
  | "territory"
  | "industry"
  | "timing"
  | "targets"
  | "sourcing"
  | "priorities"
  | "review";

type Step = {
  id: StepId;
  eyebrow: string;
  title: string;
  help: string;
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
  { id: "concept", label: "Concept" },
  { id: "permitting", label: "Permitting" },
  { id: "buildout", label: "Buildout" },
  { id: "systems", label: "Systems" },
  { id: "prelaunch", label: "Pre-launch" },
  { id: "newly-opened", label: "Newly opened" },
];

const TARGET_OPTIONS: Option[] = [
  { id: "qsr", label: "QSR" },
  { id: "fast-casual", label: "Fast casual" },
  { id: "casual-dining", label: "Casual dining" },
  { id: "fine-dining", label: "Fine dining" },
  { id: "bar-nightclub-lounge", label: "Bars/nightlife" },
  { id: "cafe-bakery-dessert", label: "Cafe/bakery" },
];

const SOURCING_OPTIONS: Option[] = [
  { id: "manual-research", label: "Manual research" },
  { id: "google", label: "Google" },
  { id: "google-maps", label: "Google Maps" },
  { id: "instagram", label: "Instagram" },
  { id: "permit-filings", label: "Permit filings" },
  { id: "paid-list", label: "Paid lists" },
];

const PRIORITY_OPTIONS: Option[] = [
  { id: "early", label: "Being early" },
  { id: "accuracy", label: "Contact accuracy" },
  { id: "volume", label: "Lead volume" },
  { id: "exclusivity", label: "Exclusivity" },
  { id: "location", label: "Location targeting" },
];

const STEPS: Step[] = [
  {
    id: "company",
    eyebrow: "Step 1",
    title: "What company do you work at?",
    help: "We'll use this to label your trial.",
  },
  {
    id: "territory",
    eyebrow: "Step 2",
    title: "Which ZIPs should we watch?",
    help: "Add the first sales area you care about.",
  },
  {
    id: "industry",
    eyebrow: "Step 3",
    title: "What do you sell?",
    help: "Pick one or more so we can tune the lead examples.",
  },
  {
    id: "timing",
    eyebrow: "Step 4",
    title: "When do you want leads?",
    help: "Optional. Choose the stages that matter most.",
  },
  {
    id: "targets",
    eyebrow: "Step 5",
    title: "Who do you sell to?",
    help: "Pick the restaurant types that fit best.",
  },
  {
    id: "sourcing",
    eyebrow: "Step 6",
    title: "How do you find leads now?",
    help: "A quick sense of your current workflow.",
  },
  {
    id: "priorities",
    eyebrow: "Step 7",
    title: "What matters most?",
    help: "Pick what makes a lead useful to your team.",
  },
  {
    id: "review",
    eyebrow: "Final step",
    title: "Looks good?",
    help: "We'll save this before checkout so your trial starts ready.",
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
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean);
}

function selectedLabels(options: Option[], selected: string[]) {
  const labels = selected
    .map((id) => options.find((option) => option.id === id)?.label)
    .filter((label): label is string => Boolean(label));

  return labels.length > 0 ? labels.join(", ") : "Not selected";
}

function OptionGrid({
  options,
  selected,
  onToggle,
}: {
  options: Option[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {options.map((option) => {
        const isSelected = selected.includes(option.id);
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onToggle(option.id)}
            className={[
              "flex min-h-[3.25rem] w-full items-center justify-between gap-3 rounded-[0.95rem] border px-4 py-3 text-left text-sm font-semibold leading-5 transition-all",
              "whitespace-normal break-words focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] focus-visible:ring-offset-2",
              isSelected
                ? "border-[#10B981] bg-[#e8f8f1] text-[#116548] shadow-[inset_0_0_0_1px_rgba(16,185,129,0.16)]"
                : "border-[#ded7ca] bg-white text-[#4f594f] hover:border-[#c7bdad] hover:bg-[#fffdf8]",
            ].join(" ")}
            aria-pressed={isSelected}
          >
            <span className="min-w-0">{option.label}</span>
            <span
              className={[
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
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

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[0.9rem] border border-[#e3dbcf] bg-white px-4 py-3">
      <p className="text-[0.72rem] font-semibold uppercase tracking-normal text-[#7b7469]">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-semibold leading-6 text-[#17211c]">
        {value || "Not selected"}
      </p>
    </div>
  );
}

function SurveyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const intent = searchParams.get("intent") || "trial";
  const plan = searchParams.get("plan") || "pro";
  const captureStartedRef = useRef(false);

  const [session, setSession] = useState<Session | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [companyName, setCompanyName] = useState("");
  const [zipCodes, setZipCodes] = useState("");
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [selectedTimings, setSelectedTimings] = useState<string[]>([]);
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);
  const [selectedSourcing, setSelectedSourcing] = useState<string[]>([]);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);
  const [hasActiveAccess, setHasActiveAccess] = useState(false);

  const parsedZips = useMemo(() => parseZipCodes(zipCodes), [zipCodes]);
  const currentStep = STEPS[stepIndex];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === STEPS.length - 1;
  const progress = ((stepIndex + 1) / STEPS.length) * 100;
  const canSubmit =
    companyName.trim().length > 1 &&
    parsedZips.length > 0 &&
    selectedIndustries.length > 0;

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
    if (currentStep.id === "company") return companyName.trim().length > 1;
    if (currentStep.id === "territory") return parsedZips.length > 0;
    if (currentStep.id === "industry") return selectedIndustries.length > 0;
    if (currentStep.id === "review") return canSubmit;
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
        router.replace(
          `/sign-up?intent=${encodeURIComponent(intent)}&plan=${encodeURIComponent(plan)}`,
        );
        return;
      }

      setSession(session);

      const { data: profile } = await supabase
        .from("profiles")
        .select(
          "tier, team_id, subscription_status, company_name, industry, lead_timing, target_types, current_sourcing, lead_priorities, zipcodes",
        )
        .eq("user_id", session.user.id)
        .maybeSingle();

      setHasActiveAccess(hasPaidAccess(profile));
      setCompanyName(
        typeof profile?.company_name === "string" ? profile.company_name : "",
      );
      setSelectedIndustries(parseStringArray(profile?.industry));
      setSelectedTimings(parseStringArray(profile?.lead_timing));
      setSelectedTargets(parseStringArray(profile?.target_types));
      setSelectedSourcing(parseStringArray(profile?.current_sourcing));
      setSelectedPriorities(parseStringArray(profile?.lead_priorities));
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
  }, [intent, plan, router]);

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
          company_name: companyName.trim(),
          industry: selectedIndustries,
          lead_timing: selectedTimings,
          target_types: selectedTargets,
          current_sourcing: selectedSourcing,
          lead_priorities: selectedPriorities,
          zipcodes: parsedZips,
          intent,
          plan,
          source: "pre_checkout_survey",
        }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.error || "Failed to save survey");
      }

      trackEvent("Pre Checkout Survey Completed", {
        zip_count: parsedZips.length,
        industry_count: selectedIndustries.length,
        plan,
        intent,
      });

      router.push(
        hasActiveAccess
          ? "/onboarding/territory"
          : `/pricing?profiled=true&plan=${plan}`,
      );
    } catch (error) {
      toast.error({
        title: "Could not save profile",
        description:
          error instanceof Error ? error.message : "Please try again in a moment.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStep = () => {
    switch (currentStep.id) {
      case "company":
        return (
          <div className="grid gap-2">
            <Label htmlFor="company-name" className="font-semibold">
              Company name
            </Label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a9188]" />
              <Input
                id="company-name"
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                placeholder="Company name"
                className="h-12 rounded-[0.9rem] border-[#d8d0c3] bg-white pl-11 text-base"
                disabled={isSubmitting}
                required
              />
            </div>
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
            <p className="min-h-5 text-sm text-[#60675c]">
              {parsedZips.length > 0
                ? `${parsedZips.length} ZIP${parsedZips.length === 1 ? "" : "s"} detected`
                : "Commas, spaces, or new lines all work."}
            </p>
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
          />
        );
      case "targets":
        return (
          <OptionGrid
            options={TARGET_OPTIONS}
            selected={selectedTargets}
            onToggle={(id) => toggleSelected(setSelectedTargets, id)}
          />
        );
      case "sourcing":
        return (
          <OptionGrid
            options={SOURCING_OPTIONS}
            selected={selectedSourcing}
            onToggle={(id) => toggleSelected(setSelectedSourcing, id)}
          />
        );
      case "priorities":
        return (
          <OptionGrid
            options={PRIORITY_OPTIONS}
            selected={selectedPriorities}
            onToggle={(id) => toggleSelected(setSelectedPriorities, id)}
          />
        );
      case "review":
        return (
          <div className="grid gap-3 sm:grid-cols-2">
            <ReviewRow label="Company" value={companyName.trim()} />
            <ReviewRow label="ZIPs" value={parsedZips.join(", ")} />
            <ReviewRow
              label="Industry"
              value={selectedLabels(INDUSTRY_OPTIONS, selectedIndustries)}
            />
            <ReviewRow
              label="Timing"
              value={selectedLabels(TIMING_OPTIONS, selectedTimings)}
            />
            <ReviewRow
              label="Targets"
              value={selectedLabels(TARGET_OPTIONS, selectedTargets)}
            />
            <ReviewRow
              label="Priority"
              value={selectedLabels(PRIORITY_OPTIONS, selectedPriorities)}
            />
          </div>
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
              <span className="truncate">Quick trial setup</span>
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
            <p className="mx-auto mt-2 max-w-[30rem] text-sm leading-6 text-[#60675c] sm:text-[0.95rem]">
              {currentStep.help}
            </p>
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
                  <ArrowRight className="h-4 w-4" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                {hasActiveAccess ? "Save and continue" : "Continue to checkout"}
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
