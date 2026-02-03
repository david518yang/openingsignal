"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase-client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Check } from "lucide-react";
import { cn } from "@/lib/utils";

// Industry options for Q2 (multi-select)
const INDUSTRY_OPTIONS = [
  { id: "point-of-sale", label: "Point of Sale" },
  { id: "payment-tech", label: "Payment Tech" },
  { id: "food-distribution", label: "Food Distribution" },
  { id: "beverage-alcohol", label: "Beverage: Alcohol" },
  { id: "beverage-non-alc", label: "Beverage: Non-Alcoholic" },
  { id: "foodservice-equipment", label: "Foodservice Equipment" },
  { id: "smallwares-supplies", label: "Smallwares & Supplies" },
  { id: "furniture-decor", label: "Furniture & Decor" },
  { id: "marketing-loyalty", label: "Marketing & Loyalty" },
  { id: "professional-services", label: "Professional Services" },
  { id: "uniforms-linen", label: "Uniforms & Linen" },
  { id: "inventory-cost-control", label: "Inventory/Cost Control" },
  { id: "online-ordering-delivery", label: "Online Ordering & Delivery" },
  { id: "waste-pest-management", label: "Waste & Pest Management" },
  { id: "security", label: "Security" },
  { id: "internet", label: "Internet" },
];

// Lead timing options for Q3
const LEAD_TIMING_OPTIONS = [
  { id: "concept", label: "Lease Signed / Concept", timing: "9–12+ Months" },
  { id: "permitting", label: "Permitting & Planning", timing: "6–9 Months" },
  { id: "construction", label: "Construction / Build-out", timing: "3–6 Months" },
  { id: "interiors", label: "Interiors & Install", timing: "1–3 Months" },
  { id: "hiring", label: "Hiring & Stocking", timing: "1 Month" },
  { id: "operational", label: "Just Opened / Operational", timing: "0–3 Months Post-Open" },
];

// Target venue types for Q4
const TARGET_TYPES_OPTIONS = [
  "QSR",
  "Fast Casual",
  "Casual Dining",
  "Fine Dining",
  "Bar/Nightclub/Lounge",
  "Cafe/Bakery/Dessert",
  "Ghost Kitchen",
  "Food Truck",
  "Catering/Event Venue",
  "Hotel/Resort",
];

// Current sourcing options for Q6
const SOURCING_OPTIONS = [
  "Cold walk-ins",
  "Referrals",
  "Google / Yelp",
  "Permit filings",
  "Purchased lead lists / paid solution",
  "Don't have a reliable method",
];

// What matters most options for Q7
const LEAD_PRIORITIES_OPTIONS = [
  { id: "early", label: "Being early" },
  { id: "accuracy", label: "Contact accuracy" },
  { id: "volume", label: "Volume" },
  { id: "exclusivity", label: "Exclusivity" },
  { id: "location", label: "Location targeting" },
];

export default function SurveyPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [companyName, setCompanyName] = useState("");
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [selectedTimings, setSelectedTimings] = useState<string[]>([]);
  const [selectedTargetTypes, setSelectedTargetTypes] = useState<string[]>([]);
  const [weeklyLeadGoal, setWeeklyLeadGoal] = useState<string>("");
  const [selectedSourcing, setSelectedSourcing] = useState<string[]>([]);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);

  // Check authentication
  useEffect(() => {
    const checkAuth = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        router.push("/sign-in");
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.push("/sign-in");
        return;
      }

      // Check if user has paid tier
      const { data: profile } = await supabase
        .from("profiles")
        .select("tier")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (!profile?.tier || (profile.tier !== "pro" && profile.tier !== "trial" && profile.tier !== "team")) {
        router.push("/pricing");
        return;
      }

      setIsLoading(false);
    };

    checkAuth();
  }, [router]);

  const toggleIndustry = (id: string) => {
    setSelectedIndustries((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleTiming = (id: string) => {
    setSelectedTimings((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const toggleTargetType = (type: string) => {
    setSelectedTargetTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  const toggleSourcing = (source: string) => {
    setSelectedSourcing((prev) =>
      prev.includes(source) ? prev.filter((s) => s !== source) : [...prev, source]
    );
  };

  const togglePriority = (id: string) => {
    setSelectedPriorities((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSubmit = async () => {
    if (!companyName.trim()) {
      setError("Please enter your company name");
      return;
    }

    if (selectedIndustries.length === 0) {
      setError("Please select what you sell");
      return;
    }

    if (selectedTimings.length === 0) {
      setError("Please select at least one lead timing");
      return;
    }

    if (selectedTargetTypes.length === 0) {
      setError("Please select at least one restaurant type");
      return;
    }

    if (!weeklyLeadGoal) {
      setError("Please enter your weekly lead goal");
      return;
    }

    if (selectedSourcing.length === 0) {
      setError("Please select how you currently source leads");
      return;
    }

    if (selectedPriorities.length === 0) {
      setError("Please select what matters most to you");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        throw new Error("Supabase not configured");
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.push("/sign-in");
        return;
      }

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
          target_types: selectedTargetTypes,
          weekly_lead_goal: weeklyLeadGoal ? parseInt(weeklyLeadGoal, 10) : undefined,
          current_sourcing: selectedSourcing,
          lead_priorities: selectedPriorities,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to save survey");
      }

      // Redirect to territory onboarding
      router.push("/onboarding/territory");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save survey");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid =
    companyName.trim() &&
    selectedIndustries.length > 0 &&
    selectedTimings.length > 0 &&
    selectedTargetTypes.length > 0 &&
    weeklyLeadGoal &&
    selectedSourcing.length > 0 &&
    selectedPriorities.length > 0;

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#d4d7dd]">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#d4d7dd]">
      {/* Header - matching homepage positioning */}
      <header className="pt-6 pb-6 px-6 sm:px-12">
        <div className="w-full max-w-7xl mx-auto">
          <Link
            href="/"
            className="text-2xl font-bold tracking-tight text-slate-900 transition-all duration-300 hover:opacity-80"
          >
            OpeningSignal
          </Link>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-6 space-y-10">
        {/* Hero */}
        <div className="text-center space-y-3">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
            Customize how we find your leads
          </h1>
          <p className="text-lg text-slate-600 max-w-lg mx-auto">
            Tell us about your business so we can surface the most relevant restaurant opportunities.
          </p>
        </div>

        {/* Error display */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-600 text-sm text-center">
            {error}
          </div>
        )}

        {/* Form sections */}
        <div className="space-y-8">
          {/* Q1: Company Name - inline layout */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-center gap-3">
            <Label htmlFor="company-name" className="text-base font-semibold text-slate-700 whitespace-nowrap">
              What&apos;s your company name?
            </Label>
            <Input
              id="company-name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="text-sm h-9 w-full sm:w-52 bg-white border-slate-200 focus:border-emerald-500 focus:ring-emerald-500"
            />
          </div>

          {/* Q2: Industry (multi-select) */}
          <div className="space-y-3">
            <Label className="text-base font-semibold text-slate-700 block text-center">
              What do you primarily sell into restaurants?
            </Label>
            <div className="flex flex-wrap gap-2 justify-center">
              {INDUSTRY_OPTIONS.map((industry) => (
                <button
                  key={industry.id}
                  onClick={() => toggleIndustry(industry.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center",
                    selectedIndustries.includes(industry.id)
                      ? "bg-blue-500 text-white shadow-md shadow-blue-500/25"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  )}
                >
                  {industry.label}
                </button>
              ))}
            </div>
          </div>

          {/* Q3: Lead Timing */}
          <div className="space-y-3">
            <Label className="text-base font-semibold text-slate-700 block text-center">
              Ideal Lead Timing
            </Label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {LEAD_TIMING_OPTIONS.map((timing) => (
                <button
                  key={timing.id}
                  onClick={() => toggleTiming(timing.id)}
                  className={cn(
                    "px-2 py-2.5 rounded-xl text-xs font-medium transition-all duration-200 flex flex-col items-center justify-center text-center",
                    selectedTimings.includes(timing.id)
                      ? "bg-blue-500 text-white shadow-md shadow-blue-500/25"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  )}
                >
                  <span>{timing.label}</span>
                  <span className={cn(
                    "text-[10px] mt-0.5",
                    selectedTimings.includes(timing.id)
                      ? "text-blue-100"
                      : "text-slate-400"
                  )}>
                    {timing.timing}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Q4: Target Restaurant Types */}
          <div className="space-y-3">
            <Label className="text-base font-semibold text-slate-700 block text-center">
              Target Restaurant Types
            </Label>
            <div className="flex flex-wrap gap-2 justify-center">
              {TARGET_TYPES_OPTIONS.map((type) => (
                <button
                  key={type}
                  onClick={() => toggleTargetType(type)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center",
                    selectedTargetTypes.includes(type)
                      ? "bg-blue-500 text-white shadow-md shadow-blue-500/25"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  )}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {/* Q5: Weekly Lead Goal */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-center gap-3">
            <Label htmlFor="weekly-goal" className="text-base font-semibold text-slate-700 whitespace-nowrap">
              Weekly Lead Goal
            </Label>
            <Input
              id="weekly-goal"
              type="number"
              min="1"
              value={weeklyLeadGoal}
              onChange={(e) => setWeeklyLeadGoal(e.target.value)}
              className="text-sm h-9 w-full sm:w-24 bg-white border-slate-200 focus:border-emerald-500 focus:ring-emerald-500"
            />
          </div>

          {/* Q6: Current Sourcing (multi-select buttons) */}
          <div className="space-y-3">
            <Label className="text-base font-semibold text-slate-700 block text-center">
              How do you currently source leads?
            </Label>
            <div className="flex flex-wrap gap-2 justify-center">
              {SOURCING_OPTIONS.map((source) => (
                <button
                  key={source}
                  onClick={() => toggleSourcing(source)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center",
                    selectedSourcing.includes(source)
                      ? "bg-blue-500 text-white shadow-md shadow-blue-500/25"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  )}
                >
                  {source}
                </button>
              ))}
            </div>
          </div>

          {/* Q7: What matters most */}
          <div className="space-y-3">
            <Label className="text-base font-semibold text-slate-700 block text-center">
              What matters most to you in a lead?
            </Label>
            <div className="flex flex-wrap gap-2 justify-center">
              {LEAD_PRIORITIES_OPTIONS.map((priority) => (
                <button
                  key={priority.id}
                  onClick={() => togglePriority(priority.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center",
                    selectedPriorities.includes(priority.id)
                      ? "bg-blue-500 text-white shadow-md shadow-blue-500/25"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  )}
                >
                  {priority.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="pt-4 pb-8">
          <Button
            size="lg"
            className="w-full max-w-sm mx-auto flex h-14 text-base font-semibold bg-emerald-500 hover:bg-emerald-600 shadow-lg shadow-emerald-500/25 transition-all duration-200 hover:-translate-y-0.5"
            onClick={handleSubmit}
            disabled={!isFormValid || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Setting up...
              </>
            ) : (
              "Start Finding New Restaurants"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
