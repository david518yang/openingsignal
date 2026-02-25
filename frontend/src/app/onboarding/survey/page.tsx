"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase-client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Check, Plus, X, Star, Settings, LogOut } from "lucide-react";
import { FaGoogle, FaYelp, FaLinkedin, FaInstagram } from "react-icons/fa";
import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/mixpanel";

// Industry options for Q2 (multi-select)
const INDUSTRY_OPTIONS = [
  { id: "point-of-sale", label: "💳 Point of Sale" },
  { id: "payment-tech", label: "💰 Payment Tech" },
  { id: "food-distribution", label: "🥬 Food Distribution" },
  { id: "beverage-alcohol", label: "🍷 Beverage: Alcohol" },
  { id: "beverage-non-alc", label: "🥤 Beverage: Non-Alcoholic" },
  {
    id: "commercial-kitchen-equipment",
    label: "🗄️ Commercial Kitchen Equipment",
  },
  { id: "foodservice-equipment", label: "🍳 Foodservice Equipment" },
  { id: "smallwares-supplies", label: "🍴 Smallwares & Supplies" },
  { id: "furniture-decor", label: "🪑 Furniture & Decor" },
  { id: "marketing-loyalty", label: "📣 Marketing & Loyalty" },
  { id: "professional-services", label: "💼 Professional Services" },
  { id: "uniforms-linen", label: "👔 Uniforms & Linen" },
  { id: "inventory-cost-control", label: "📊 Inventory/Cost Control" },
  { id: "online-ordering-delivery", label: "📱 Online Ordering & Delivery" },
  { id: "waste-pest-management", label: "♻️ Waste & Pest Management" },
  { id: "security", label: "🔒 Security" },
  { id: "internet", label: "📶 Internet" },
];

// Lead timing options for Q3 - duration is for proportional spacing
const LEAD_TIMING_OPTIONS = [
  {
    id: "concept",
    label: "📝 Concept & Incorporation",
    timing: "12+ months before opening",
    duration: 2,
    startMonth: 12,
  },
  {
    id: "permitting",
    label: "📋 Planning & Permitting",
    timing: "9-12 months before opening",
    duration: 2,
    startMonth: 9,
  },
  {
    id: "buildout",
    label: "🛠️ Active Build Out",
    timing: "6-9 months before opening",
    duration: 2,
    startMonth: 6,
  },
  {
    id: "systems",
    label: "⚙️ Systems & Setup",
    timing: "3-6 months before opening",
    duration: 1.5,
    startMonth: 3,
  },
  {
    id: "prelaunch",
    label: "🔜 Pre-Launch Prep",
    timing: "1-3 months before opening",
    duration: 1.5,
    startMonth: 1,
  },
  {
    id: "newly-opened",
    label: "🆕 Newly Opened",
    timing: "0-3 months after opening",
    duration: 2.5,
    startMonth: 0,
  },
];

// Total duration units for timeline layout
const TOTAL_TIMELINE_MONTHS = 11.5;

// Target venue types for Q4
const TARGET_TYPES_OPTIONS = [
  "🍔 QSR",
  "🥗 Fast Casual",
  "🍽️ Casual Dining",
  "🥂 Fine Dining",
  "🍸 Bar/Nightclub/Lounge",
  "☕ Cafe/Bakery/Dessert",
  "👻 Ghost Kitchen",
  "🚚 Food Truck",
  "🎉 Catering/Event Venue",
  "🏨 Hotel/Resort",
];

// Current sourcing options for Q5
const SOURCING_OPTIONS = [
  { id: "cold-walk-ins", label: "Cold walk-ins", emoji: "🚶" },
  { id: "referrals", label: "Referrals", emoji: "🤝" },
  { id: "google", label: "Google", icon: "google" },
  { id: "yelp", label: "Yelp", icon: "yelp" },
  { id: "google-maps", label: "Google Maps", icon: "google-maps" },
  { id: "instagram", label: "Instagram", icon: "instagram" },
  { id: "facebook", label: "Facebook", icon: "facebook" },
  { id: "linkedin", label: "LinkedIn", icon: "linkedin" },
  { id: "permit-filings", label: "Permit filings", emoji: "📜" },
  { id: "manual-research", label: "Manual research", emoji: "🔍" },
  { id: "eater", label: "Eater", icon: "eater" },
  { id: "infatuation", label: "Infatuation", icon: "infatuation" },
  { id: "whatnow", label: "WhatNow", icon: "whatnow" },
  { id: "local-food-blogs", label: "Local food blogs", emoji: "📰" },
  { id: "restaurantdata", label: "RestaurantData.com" },
  { id: "restaurant-activity-report", label: "Restaurant Activity Report" },
  { id: "onesauce", label: "OneSauce" },
  { id: "other-paid-list", label: "Other paid lead list" },
  { id: "no-reliable-method", label: "No reliable method", emoji: "❌" },
];

// What matters most options for Q6
const LEAD_PRIORITIES_OPTIONS = [
  { id: "early", label: "⏰ Being early" },
  { id: "accuracy", label: "🎯 Contact accuracy" },
  { id: "volume", label: "📈 Volume" },
  { id: "exclusivity", label: "🔐 Exclusivity" },
  { id: "location", label: "📍 Location targeting" },
];

export default function SurveyPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Form state
  const [companyName, setCompanyName] = useState("");
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [customIndustries, setCustomIndustries] = useState<string[]>([]);
  const [otherIndustryInput, setOtherIndustryInput] = useState("");
  const [showOtherIndustryInput, setShowOtherIndustryInput] = useState(false);
  const [selectedTimings, setSelectedTimings] = useState<string[]>([]);
  const [hoveredTiming, setHoveredTiming] = useState<string | null>(null);
  const [openingDaySelected, setOpeningDaySelected] = useState(false);
  const [selectedTargetTypes, setSelectedTargetTypes] = useState<string[]>([]);
  const [customTargetTypes, setCustomTargetTypes] = useState<string[]>([]);
  const [otherTargetTypeInput, setOtherTargetTypeInput] = useState("");
  const [showOtherTargetTypeInput, setShowOtherTargetTypeInput] =
    useState(false);
  const [selectedSourcing, setSelectedSourcing] = useState<string[]>([]);
  const [customSourcing, setCustomSourcing] = useState<string[]>([]);
  const [otherSourcingInput, setOtherSourcingInput] = useState("");
  const [showOtherSourcingInput, setShowOtherSourcingInput] = useState(false);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);
  const [customPriorities, setCustomPriorities] = useState<string[]>([]);
  const [otherPriorityInput, setOtherPriorityInput] = useState("");
  const [showOtherPriorityInput, setShowOtherPriorityInput] = useState(false);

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

      // Store user info for profile display
      setUserEmail(session.user.email || null);
      setUserAvatar(session.user.user_metadata?.avatar_url || null);

      // Check if user has paid tier or is a team member
      const { data: profile } = await supabase
        .from("profiles")
        .select("tier, team_id")
        .eq("user_id", session.user.id)
        .maybeSingle();

      const effectiveTier = profile?.tier || (profile?.team_id ? "team" : null);
      if (
        !effectiveTier ||
        !["basic", "pro", "trial", "team"].includes(effectiveTier)
      ) {
        router.push("/pricing");
        return;
      }

      setIsLoading(false);
      trackEvent("Onboarding Started");
    };

    checkAuth();
  }, [router]);

  const toggleIndustry = (id: string) => {
    setSelectedIndustries((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  const addCustomIndustry = () => {
    const trimmed = otherIndustryInput.trim();
    if (trimmed && !customIndustries.includes(trimmed)) {
      setCustomIndustries((prev) => [...prev, trimmed]);
      setOtherIndustryInput("");
      // Keep input open for adding more
    }
  };

  const removeCustomIndustry = (industry: string) => {
    setCustomIndustries((prev) => prev.filter((i) => i !== industry));
  };

  const handleOtherKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    addFn: () => void,
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addFn();
    }
  };

  const addCustomTargetType = () => {
    const trimmed = otherTargetTypeInput.trim();
    if (trimmed && !customTargetTypes.includes(trimmed)) {
      setCustomTargetTypes((prev) => [...prev, trimmed]);
      setOtherTargetTypeInput("");
    }
  };

  const removeCustomTargetType = (type: string) => {
    setCustomTargetTypes((prev) => prev.filter((t) => t !== type));
  };

  const addCustomSourcing = () => {
    const trimmed = otherSourcingInput.trim();
    if (trimmed && !customSourcing.includes(trimmed)) {
      setCustomSourcing((prev) => [...prev, trimmed]);
      setOtherSourcingInput("");
    }
  };

  const removeCustomSourcing = (source: string) => {
    setCustomSourcing((prev) => prev.filter((s) => s !== source));
  };

  const addCustomPriority = () => {
    const trimmed = otherPriorityInput.trim();
    if (trimmed && !customPriorities.includes(trimmed)) {
      setCustomPriorities((prev) => [...prev, trimmed]);
      setOtherPriorityInput("");
    }
  };

  const removeCustomPriority = (priority: string) => {
    setCustomPriorities((prev) => prev.filter((p) => p !== priority));
  };

  const toggleTiming = (id: string) => {
    setSelectedTimings((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id],
    );
  };

  const toggleTargetType = (type: string) => {
    setSelectedTargetTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );
  };

  const toggleSourcing = (source: string) => {
    setSelectedSourcing((prev) =>
      prev.includes(source)
        ? prev.filter((s) => s !== source)
        : [...prev, source],
    );
  };

  const togglePriority = (id: string) => {
    setSelectedPriorities((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    localStorage.removeItem("os_ref");
    await supabase.auth.signOut();
    router.push("/");
  };

  const getInitials = (email: string) => {
    return email.charAt(0).toUpperCase();
  };

  const handleSubmit = async () => {
    if (!companyName.trim()) {
      setError("Please enter your company name");
      return;
    }

    if (selectedIndustries.length === 0 && customIndustries.length === 0) {
      setError("Please select what you sell");
      return;
    }

    if (selectedTimings.length === 0) {
      setError("Please select at least one lead timing");
      return;
    }

    if (selectedTargetTypes.length === 0 && customTargetTypes.length === 0) {
      setError("Please select at least one restaurant type");
      return;
    }

    if (selectedSourcing.length === 0 && customSourcing.length === 0) {
      setError("Please select how you currently source leads");
      return;
    }

    if (selectedPriorities.length === 0 && customPriorities.length === 0) {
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
          industry: [
            ...selectedIndustries,
            ...customIndustries.map((c) => `other:${c}`),
          ],
          lead_timing: selectedTimings,
          target_types: [
            ...selectedTargetTypes,
            ...customTargetTypes.map((c) => `other:${c}`),
          ],
          current_sourcing: [
            ...selectedSourcing,
            ...customSourcing.map((c) => `other:${c}`),
          ],
          lead_priorities: [
            ...selectedPriorities,
            ...customPriorities.map((c) => `other:${c}`),
          ],
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to save survey");
      }

      trackEvent("Onboarding Survey Completed", {
        industry_count: selectedIndustries.length + customIndustries.length,
        timing_count: selectedTimings.length,
        target_types_count: selectedTargetTypes.length + customTargetTypes.length,
        sourcing_count: selectedSourcing.length + customSourcing.length,
        priority_count: selectedPriorities.length + customPriorities.length,
      });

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
    (selectedIndustries.length > 0 || customIndustries.length > 0) &&
    selectedTimings.length > 0 &&
    (selectedTargetTypes.length > 0 || customTargetTypes.length > 0) &&
    (selectedSourcing.length > 0 || customSourcing.length > 0) &&
    (selectedPriorities.length > 0 || customPriorities.length > 0);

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
            Tell us about your business so we can surface the most relevant
            restaurant opportunities.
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
            <Label
              htmlFor="company-name"
              className="text-base font-semibold text-slate-700 whitespace-nowrap"
            >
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
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                  )}
                >
                  {industry.label}
                </button>
              ))}
              {/* Custom industry bubbles */}
              {customIndustries.map((industry) => (
                <button
                  key={`custom-${industry}`}
                  onClick={() => removeCustomIndustry(industry)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center bg-blue-500 text-white shadow-md shadow-blue-500/25 flex items-center gap-1.5"
                >
                  {industry}
                  <X className="w-3 h-3" />
                </button>
              ))}
              {/* Other input */}
              {showOtherIndustryInput ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={otherIndustryInput}
                    onChange={(e) => setOtherIndustryInput(e.target.value)}
                    onKeyDown={(e) => handleOtherKeyDown(e, addCustomIndustry)}
                    placeholder="..."
                    autoFocus
                    style={{
                      width: `${Math.max(2.5, otherIndustryInput.length * 0.52 + 1.2)}rem`,
                    }}
                    className="px-2 py-1.5 rounded-full text-xs font-medium bg-white border border-slate-300 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 transition-all duration-150 min-w-[2.5rem] max-w-[12rem] text-center"
                  />
                  <button
                    onClick={addCustomIndustry}
                    disabled={!otherIndustryInput.trim()}
                    className="p-1.5 rounded-full bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-600 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowOtherIndustryInput(true)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center bg-slate-100 text-slate-600 hover:bg-slate-200 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Other
                </button>
              )}
            </div>
          </div>

          {/* Q3: Lead Timing - Visual Timeline */}
          <div className="space-y-3">
            <Label className="text-base font-semibold text-slate-700 block text-center">
              Ideal Lead Timing
            </Label>

            {/* Desktop: Horizontal Timeline */}
            <div className="hidden md:block relative py-20 w-screen -ml-[calc(50vw-50%)] px-[10vw]">
              <div className="w-full relative h-[6px]">
                {/* Timeline segments - proportional widths, clickable */}
                <div className="absolute inset-0 flex rounded-full overflow-hidden">
                  {LEAD_TIMING_OPTIONS.map((timing) => (
                    <div
                      key={`segment-${timing.id}`}
                      style={{ flex: timing.duration }}
                      onClick={() => toggleTiming(timing.id)}
                      onMouseEnter={() => setHoveredTiming(timing.id)}
                      onMouseLeave={() => setHoveredTiming(null)}
                      className={cn(
                        "h-full transition-all duration-300 relative cursor-pointer",
                        selectedTimings.includes(timing.id)
                          ? "bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.7)]"
                          : hoveredTiming === timing.id
                            ? "bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.4)]"
                            : "bg-slate-300 hover:bg-slate-400",
                      )}
                    />
                  ))}
                </div>

                {/* Month marker dots with labels */}
                {[
                  {
                    position: 0,
                    label: "12+ months before",
                    isFirst: true,
                    leftSegment: null,
                    rightSegment: "concept",
                  },
                  {
                    position: 2,
                    label: "9-12 months before",
                    leftSegment: "concept",
                    rightSegment: "permitting",
                  },
                  {
                    position: 4,
                    label: "6-9 months before",
                    leftSegment: "permitting",
                    rightSegment: "buildout",
                  },
                  {
                    position: 6,
                    label: "3-6 months before",
                    leftSegment: "buildout",
                    rightSegment: "systems",
                  },
                  {
                    position: 7.5,
                    label: "1-3 months before",
                    leftSegment: "systems",
                    rightSegment: "prelaunch",
                  },
                  {
                    position: 9,
                    label: "🎉 Opening Day",
                    isOpening: true,
                    leftSegment: "prelaunch",
                    rightSegment: "newly-opened",
                  },
                  {
                    position: 11.5,
                    label: "0-3 months after",
                    isLast: true,
                    leftSegment: "newly-opened",
                    rightSegment: null,
                  },
                ].map((marker) => {
                  // Dot turns green if both adjacent segments are selected (or single segment for edges)
                  const isDotGreen = marker.isOpening
                    ? openingDaySelected ||
                      (selectedTimings.includes(marker.leftSegment!) &&
                        selectedTimings.includes(marker.rightSegment!))
                    : (marker.leftSegment === null &&
                        selectedTimings.includes(marker.rightSegment!)) ||
                      (marker.rightSegment === null &&
                        selectedTimings.includes(marker.leftSegment!)) ||
                      (marker.leftSegment &&
                        marker.rightSegment &&
                        selectedTimings.includes(marker.leftSegment) &&
                        selectedTimings.includes(marker.rightSegment));

                  return (
                    <div
                      key={marker.label}
                      className={cn(
                        "absolute top-1/2 -translate-y-1/2",
                        marker.isOpening && "group",
                      )}
                      style={{
                        left: `${(marker.position / TOTAL_TIMELINE_MONTHS) * 100}%`,
                      }}
                    >
                      {/* Dot marker - bigger and centered */}
                      <div
                        className={cn(
                          "w-5 h-5 rounded-full border-[3px] border-white z-20 transition-all duration-200 -translate-x-1/2",
                          isDotGreen
                            ? "bg-emerald-500"
                            : marker.isOpening
                              ? "bg-slate-400 group-hover:bg-emerald-400 group-hover:shadow-[0_0_8px_rgba(16,185,129,0.5)]"
                              : "bg-slate-400",
                        )}
                      />
                      {/* Label or button below */}
                      {marker.isOpening ? (
                        <button
                          onClick={() =>
                            setOpeningDaySelected(!openingDaySelected)
                          }
                          className={cn(
                            "absolute top-full mt-4 left-0 -translate-x-1/2 px-4 py-2.5 rounded-xl text-xs font-medium transition-all duration-200 hover:scale-105 cursor-pointer whitespace-nowrap",
                            openingDaySelected
                              ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/30"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:shadow-md",
                          )}
                        >
                          {marker.label}
                        </button>
                      ) : (
                        <span
                          className={cn(
                            "absolute text-[10px] font-medium whitespace-nowrap top-full mt-4 -translate-x-1/2",
                            isDotGreen ? "text-emerald-600" : "text-slate-400",
                          )}
                        >
                          {marker.label}
                        </span>
                      )}
                    </div>
                  );
                })}

                {/* Cards positioned at segment midpoints */}
                {LEAD_TIMING_OPTIONS.map((timing, idx) => {
                  const precedingDuration = LEAD_TIMING_OPTIONS.slice(
                    0,
                    idx,
                  ).reduce((sum, t) => sum + t.duration, 0);
                  const segmentMidpoint =
                    precedingDuration + timing.duration / 2;
                  const position =
                    (segmentMidpoint / TOTAL_TIMELINE_MONTHS) * 100;

                  return (
                    <div
                      key={timing.id}
                      className="absolute flex flex-col items-center"
                      style={{
                        left: `${position}%`,
                        transform: "translateX(-50%)",
                      }}
                    >
                      {/* Card above timeline */}
                      <button
                        onClick={() => toggleTiming(timing.id)}
                        onMouseEnter={() => setHoveredTiming(timing.id)}
                        onMouseLeave={() => setHoveredTiming(null)}
                        className={cn(
                          "absolute bottom-full mb-4 px-4 py-2.5 rounded-xl text-xs font-medium transition-all duration-200 hover:scale-105 cursor-pointer whitespace-nowrap",
                          selectedTimings.includes(timing.id)
                            ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/30"
                            : hoveredTiming === timing.id
                              ? "bg-emerald-100 text-emerald-700 shadow-md shadow-emerald-500/20"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:shadow-md",
                        )}
                      >
                        {timing.label}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Mobile: Vertical Timeline */}
            <div className="md:hidden relative pl-6">
              {/* Vertical line */}
              <div className="absolute left-[9px] top-0 bottom-0 w-[2px] bg-slate-400" />

              <div className="space-y-2">
                {LEAD_TIMING_OPTIONS.map((timing) => (
                  <div key={timing.id} className="relative flex items-center">
                    {/* Connector dot */}
                    <div
                      className={cn(
                        "absolute left-[-16px] w-2.5 h-2.5 rounded-full transition-all duration-200 z-10",
                        selectedTimings.includes(timing.id)
                          ? "bg-blue-500 scale-125"
                          : "bg-slate-400",
                      )}
                    />

                    {/* Card */}
                    <button
                      onClick={() => toggleTiming(timing.id)}
                      className={cn(
                        "flex-1 px-2.5 py-2 rounded-lg text-[11px] font-medium transition-all duration-200 text-left flex items-center justify-between cursor-pointer",
                        selectedTimings.includes(timing.id)
                          ? "bg-blue-500 text-white shadow-sm shadow-blue-500/25"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                      )}
                    >
                      <span>{timing.label}</span>
                      <span
                        className={cn(
                          "text-[9px] ml-2",
                          selectedTimings.includes(timing.id)
                            ? "text-blue-100"
                            : "text-slate-400",
                        )}
                      >
                        {timing.timing}
                      </span>
                    </button>
                  </div>
                ))}

                {/* Opening Day marker */}
                <div className="relative flex items-center pt-1">
                  <div className="absolute left-[-16px] w-3 h-3 rounded-full bg-emerald-500 flex items-center justify-center">
                    <Star className="w-2 h-2 text-white fill-white" />
                  </div>
                  <span className="text-[10px] font-semibold text-emerald-600">
                    Opening Day
                  </span>
                </div>
              </div>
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
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                  )}
                >
                  {type}
                </button>
              ))}
              {/* Custom target type bubbles */}
              {customTargetTypes.map((type) => (
                <button
                  key={`custom-${type}`}
                  onClick={() => removeCustomTargetType(type)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center bg-blue-500 text-white shadow-md shadow-blue-500/25 flex items-center gap-1.5"
                >
                  {type}
                  <X className="w-3 h-3" />
                </button>
              ))}
              {/* Other input */}
              {showOtherTargetTypeInput ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={otherTargetTypeInput}
                    onChange={(e) => setOtherTargetTypeInput(e.target.value)}
                    onKeyDown={(e) =>
                      handleOtherKeyDown(e, addCustomTargetType)
                    }
                    placeholder="..."
                    autoFocus
                    style={{
                      width: `${Math.max(2.5, otherTargetTypeInput.length * 0.52 + 1.2)}rem`,
                    }}
                    className="px-2 py-1.5 rounded-full text-xs font-medium bg-white border border-slate-300 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 transition-all duration-150 min-w-[2.5rem] max-w-[12rem] text-center"
                  />
                  <button
                    onClick={addCustomTargetType}
                    disabled={!otherTargetTypeInput.trim()}
                    className="p-1.5 rounded-full bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-600 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowOtherTargetTypeInput(true)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center bg-slate-100 text-slate-600 hover:bg-slate-200 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Other
                </button>
              )}
            </div>
          </div>

          {/* Q5: Current Sourcing (multi-select buttons) */}
          <div className="space-y-3">
            <Label className="text-base font-semibold text-slate-700 block text-center">
              How do you currently source leads?
            </Label>
            <div className="flex flex-wrap gap-2 justify-center">
              {SOURCING_OPTIONS.map((source) => (
                <button
                  key={source.id}
                  onClick={() => toggleSourcing(source.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center flex items-center gap-1.5",
                    selectedSourcing.includes(source.id)
                      ? "bg-blue-500 text-white shadow-md shadow-blue-500/25"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                  )}
                >
                  {source.icon === "google" && (
                    <img src="/icons/google.webp" alt="" className="w-3 h-3" />
                  )}
                  {source.icon === "yelp" && (
                    <FaYelp className="w-3 h-3 text-red-500" />
                  )}
                  {source.icon === "eater" && (
                    <img src="/icons/eater.svg" alt="" className="w-3 h-3" />
                  )}
                  {source.icon === "infatuation" && (
                    <img
                      src="/icons/infatuation.png"
                      alt=""
                      className="w-3 h-3"
                    />
                  )}
                  {source.icon === "whatnow" && (
                    <img src="/icons/whatnow.png" alt="" className="w-3 h-3" />
                  )}
                  {source.icon === "linkedin" && (
                    <FaLinkedin
                      className="w-3 h-3"
                      style={{
                        color: selectedSourcing.includes(source.id)
                          ? "white"
                          : "#0077B5",
                      }}
                    />
                  )}
                  {source.icon === "instagram" && (
                    <img
                      src="/icons/Instagram_icon.png"
                      alt=""
                      className="w-3 h-3"
                    />
                  )}
                  {source.icon === "facebook" && (
                    <img src="/icons/facebook.png" alt="" className="w-3 h-3" />
                  )}
                  {source.icon === "google-maps" && (
                    <img
                      src="/google-maps-icon.png"
                      alt=""
                      className="w-3 h-3 object-contain"
                    />
                  )}
                  {source.emoji && <span>{source.emoji}</span>}
                  {source.label}
                </button>
              ))}
              {/* Custom sourcing bubbles */}
              {customSourcing.map((source) => (
                <button
                  key={`custom-${source}`}
                  onClick={() => removeCustomSourcing(source)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center bg-blue-500 text-white shadow-md shadow-blue-500/25 flex items-center gap-1.5"
                >
                  {source}
                  <X className="w-3 h-3" />
                </button>
              ))}
              {/* Other input */}
              {showOtherSourcingInput ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={otherSourcingInput}
                    onChange={(e) => setOtherSourcingInput(e.target.value)}
                    onKeyDown={(e) => handleOtherKeyDown(e, addCustomSourcing)}
                    placeholder="..."
                    autoFocus
                    style={{
                      width: `${Math.max(2.5, otherSourcingInput.length * 0.52 + 1.2)}rem`,
                    }}
                    className="px-2 py-1.5 rounded-full text-xs font-medium bg-white border border-slate-300 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 transition-all duration-150 min-w-[2.5rem] max-w-[12rem] text-center"
                  />
                  <button
                    onClick={addCustomSourcing}
                    disabled={!otherSourcingInput.trim()}
                    className="p-1.5 rounded-full bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-600 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowOtherSourcingInput(true)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center bg-slate-100 text-slate-600 hover:bg-slate-200 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Other
                </button>
              )}
            </div>
          </div>

          {/* Q6: What matters most */}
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
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                  )}
                >
                  {priority.label}
                </button>
              ))}
              {/* Custom priority bubbles */}
              {customPriorities.map((priority) => (
                <button
                  key={`custom-${priority}`}
                  onClick={() => removeCustomPriority(priority)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center bg-blue-500 text-white shadow-md shadow-blue-500/25 flex items-center gap-1.5"
                >
                  {priority}
                  <X className="w-3 h-3" />
                </button>
              ))}
              {/* Other input */}
              {showOtherPriorityInput ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={otherPriorityInput}
                    onChange={(e) => setOtherPriorityInput(e.target.value)}
                    onKeyDown={(e) => handleOtherKeyDown(e, addCustomPriority)}
                    placeholder="..."
                    autoFocus
                    style={{
                      width: `${Math.max(2.5, otherPriorityInput.length * 0.52 + 1.2)}rem`,
                    }}
                    className="px-2 py-1.5 rounded-full text-xs font-medium bg-white border border-slate-300 text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 transition-all duration-150 min-w-[2.5rem] max-w-[12rem] text-center"
                  />
                  <button
                    onClick={addCustomPriority}
                    disabled={!otherPriorityInput.trim()}
                    className="p-1.5 rounded-full bg-blue-500 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-600 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowOtherPriorityInput(true)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 text-center bg-slate-100 text-slate-600 hover:bg-slate-200 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Other
                </button>
              )}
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

      {/* Profile menu - bottom right */}
      <div className="fixed bottom-6 right-6 z-50">
        <div className="relative">
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="w-10 h-10 rounded-full bg-slate-700 text-white flex items-center justify-center text-sm font-medium shadow-lg hover:bg-slate-600 transition-colors overflow-hidden"
          >
            {userAvatar ? (
              <img
                src={userAvatar}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : userEmail ? (
              getInitials(userEmail)
            ) : (
              "?"
            )}
          </button>

          {/* Dropdown menu */}
          {showProfileMenu && (
            <div className="absolute bottom-12 right-0 bg-white rounded-lg shadow-lg border border-slate-200 py-1 min-w-[160px]">
              {userEmail && (
                <div className="px-3 py-2 text-xs text-slate-500 border-b border-slate-100 truncate">
                  {userEmail}
                </div>
              )}
              <Link
                href="/settings"
                className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                onClick={() => setShowProfileMenu(false)}
              >
                <Settings className="w-4 h-4" />
                Settings
              </Link>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors w-full text-left"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
