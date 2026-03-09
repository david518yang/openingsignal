"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase-client";
import { useTransition } from "@/components/TransitionProvider";
import { trackEvent } from "@/lib/mixpanel";
import { hasPaidAccess } from "@/lib/onboarding-routing";
import { FaLinkedin, FaYelp } from "react-icons/fa";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  ChefHat,
  ClipboardList,
  Clock3,
  Coffee,
  Compass,
  DollarSign,
  Ghost,
  Landmark,
  Loader2,
  LogOut,
  MapPin,
  Package,
  Plus,
  Recycle,
  Search,
  Settings,
  Shield,
  Smartphone,
  Sparkles,
  Store,
  Target,
  TrendingUp,
  Truck,
  Users,
  UtensilsCrossed,
  Wifi,
  Wine,
} from "lucide-react";

type SelectionOption = {
  id: string;
  label: string;
  description: string;
  icon?: LucideIcon;
  emoji?: string;
  sourceIcon?:
    | "google"
    | "yelp"
    | "google-maps"
    | "instagram"
    | "facebook"
    | "linkedin"
    | "eater"
    | "infatuation"
    | "whatnow";
};

const ZIP_LIMITS: Record<string, number> = {
  basic: 10,
  pro: 30,
  trial: 10,
  team: Infinity,
};

type BillingTier = "basic" | "pro" | "trial" | "team" | "free";
type ZipLimitTier = Exclude<BillingTier, "free">;

function normalizeBillingTier(value: unknown): BillingTier | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (
    normalized === "basic" ||
    normalized === "pro" ||
    normalized === "trial" ||
    normalized === "team" ||
    normalized === "free"
  ) {
    return normalized;
  }
  return null;
}

function resolveZipLimitTier(tier: unknown, hasTeam: boolean): ZipLimitTier {
  if (hasTeam) return "team";
  const normalized = normalizeBillingTier(tier);
  if (normalized === "pro") return "pro";
  if (normalized === "trial") return "trial";
  if (normalized === "team") return "team";
  return "basic";
}

const INDUSTRY_OPTIONS: SelectionOption[] = [
  {
    id: "point-of-sale",
    label: "Point of Sale",
    description: "POS hardware and software.",
    icon: Store,
  },
  {
    id: "payment-tech",
    label: "Payment Tech",
    description: "Merchant processing and fintech.",
    icon: Landmark,
  },
  {
    id: "food-distribution",
    label: "Food Distribution",
    description: "Ingredient and supply distribution.",
    icon: Truck,
  },
  {
    id: "beverage-alcohol",
    label: "Beverage: Alcohol",
    description: "Wine, spirits, and beer programs.",
    icon: Wine,
  },
  {
    id: "beverage-non-alc",
    label: "Beverage: Non-Alcoholic",
    description: "Coffee, tea, juice, and soft drinks.",
    icon: Coffee,
  },
  {
    id: "commercial-kitchen-equipment",
    label: "Commercial Kitchen Equipment",
    description: "Heavy kitchen systems and installs.",
    icon: ChefHat,
  },
  {
    id: "foodservice-equipment",
    label: "Foodservice Equipment",
    description: "Day-to-day back-of-house gear.",
    icon: UtensilsCrossed,
  },
  {
    id: "smallwares-supplies",
    label: "Smallwares & Supplies",
    description: "Tools, disposables, and essentials.",
    icon: Package,
  },
  {
    id: "furniture-decor",
    label: "Furniture & Decor",
    description: "FF&E, seating, and ambiance.",
    icon: Building2,
  },
  {
    id: "marketing-loyalty",
    label: "Marketing & Loyalty",
    description: "CRM, retention, and growth tools.",
    icon: TrendingUp,
  },
  {
    id: "professional-services",
    label: "Professional Services",
    description: "Consulting, legal, and advisory.",
    icon: Briefcase,
  },
  {
    id: "uniforms-linen",
    label: "Uniforms & Linen",
    description: "Staff apparel and linen programs.",
    icon: Users,
  },
  {
    id: "inventory-cost-control",
    label: "Inventory/Cost Control",
    description: "COGS optimization and controls.",
    icon: BarChart3,
  },
  {
    id: "online-ordering-delivery",
    label: "Online Ordering & Delivery",
    description: "Ordering channels and logistics.",
    icon: Smartphone,
  },
  {
    id: "waste-pest-management",
    label: "Waste & Pest Management",
    description: "Compliance and sanitation services.",
    icon: Recycle,
  },
  {
    id: "security",
    label: "Security",
    description: "Physical and digital safety tools.",
    icon: Shield,
  },
  {
    id: "internet",
    label: "Internet",
    description: "Connectivity and networking services.",
    icon: Wifi,
  },
];

const TIMING_OPTIONS: SelectionOption[] = [
  {
    id: "concept",
    label: "Concept & Incorporation",
    description: "12+ months before opening.",
    icon: Sparkles,
  },
  {
    id: "permitting",
    label: "Planning & Permitting",
    description: "9-12 months before opening.",
    icon: ClipboardList,
  },
  {
    id: "buildout",
    label: "Active Buildout",
    description: "6-9 months before opening.",
    icon: Building2,
  },
  {
    id: "systems",
    label: "Systems & Setup",
    description: "3-6 months before opening.",
    icon: Compass,
  },
  {
    id: "prelaunch",
    label: "Pre-Launch Prep",
    description: "1-3 months before opening.",
    icon: Clock3,
  },
  {
    id: "newly-opened",
    label: "Newly Opened",
    description: "0-3 months after opening.",
    icon: Target,
  },
];

const TARGET_TYPE_OPTIONS: SelectionOption[] = [
  {
    id: "qsr",
    label: "QSR",
    description: "Fast service brands and chains.",
    icon: Store,
  },
  {
    id: "fast-casual",
    label: "Fast Casual",
    description: "Counter service with premium positioning.",
    icon: UtensilsCrossed,
  },
  {
    id: "casual-dining",
    label: "Casual Dining",
    description: "Table-service, mid-priced concepts.",
    icon: Users,
  },
  {
    id: "fine-dining",
    label: "Fine Dining",
    description: "Premium hospitality and tasting concepts.",
    icon: Wine,
  },
  {
    id: "bar-nightclub-lounge",
    label: "Bar/Nightclub/Lounge",
    description: "Alcohol-forward and nightlife formats.",
    emoji: "🍻",
  },
  {
    id: "cafe-bakery-dessert",
    label: "Cafe/Bakery/Dessert",
    description: "Morning, snack, and dessert traffic.",
    icon: Coffee,
  },
  {
    id: "ghost-kitchen",
    label: "Ghost Kitchen",
    description: "Delivery-only and virtual brands.",
    icon: Ghost,
  },
  {
    id: "food-truck",
    label: "Food Truck",
    description: "Mobile operations and pop-up formats.",
    icon: Truck,
  },
  {
    id: "catering-event-venue",
    label: "Catering/Event Venue",
    description: "Event-focused food service concepts.",
    icon: ClipboardList,
  },
  {
    id: "hotel-resort",
    label: "Hotel/Resort",
    description: "Hospitality-integrated F&B programs.",
    icon: Building2,
  },
];

const SOURCING_OPTIONS: SelectionOption[] = [
  {
    id: "cold-walk-ins",
    label: "Cold Walk-ins",
    description: "In-person prospecting and outreach.",
    emoji: "🚶",
  },
  {
    id: "referrals",
    label: "Referrals",
    description: "Partner and customer intros.",
    emoji: "🤝",
  },
  {
    id: "google",
    label: "Google",
    description: "Manual web search workflows.",
    sourceIcon: "google",
  },
  {
    id: "yelp",
    label: "Yelp",
    description: "Local listing discovery.",
    sourceIcon: "yelp",
  },
  {
    id: "google-maps",
    label: "Google Maps",
    description: "Map/listing based lead hunting.",
    sourceIcon: "google-maps",
  },
  {
    id: "instagram",
    label: "Instagram",
    description: "Pre-open social signal tracking.",
    sourceIcon: "instagram",
  },
  {
    id: "facebook",
    label: "Facebook",
    description: "Local community and page signals.",
    sourceIcon: "facebook",
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    description: "Decision-maker lookup and outreach.",
    sourceIcon: "linkedin",
  },
  {
    id: "permit-filings",
    label: "Permit Filings",
    description: "Public records based prospecting.",
    emoji: "📜",
  },
  {
    id: "manual-research",
    label: "Manual Research",
    description: "Ad-hoc, analyst-style workflows.",
    emoji: "🔍",
  },
  {
    id: "eater",
    label: "Eater",
    description: "Editorial opening coverage.",
    sourceIcon: "eater",
  },
  {
    id: "infatuation",
    label: "Infatuation",
    description: "Editorial trend and opening signal.",
    sourceIcon: "infatuation",
  },
  {
    id: "whatnow",
    label: "WhatNow",
    description: "Opening pipeline media tracking.",
    sourceIcon: "whatnow",
  },
  {
    id: "local-food-blogs",
    label: "Local Food Blogs",
    description: "Neighborhood-level signal sources.",
    emoji: "📰",
  },
  {
    id: "restaurantdata",
    label: "RestaurantData.com",
    description: "Paid third-party lead lists.",
    icon: Package,
  },
  {
    id: "restaurant-activity-report",
    label: "Restaurant Activity Report",
    description: "Industry reporting subscriptions.",
    icon: BarChart3,
  },
  {
    id: "other-paid-list",
    label: "Other Paid List",
    description: "Custom purchased databases.",
    icon: DollarSign,
  },
  {
    id: "no-reliable-method",
    label: "No Reliable Method",
    description: "Need a repeatable way to source leads.",
    emoji: "❌",
  },
];

const PRIORITY_OPTIONS: SelectionOption[] = [
  {
    id: "early",
    label: "Being Early",
    description: "Get in before competitors.",
    icon: Clock3,
  },
  {
    id: "accuracy",
    label: "Contact Accuracy",
    description: "High-confidence people + evidence.",
    icon: Target,
  },
  {
    id: "volume",
    label: "Lead Volume",
    description: "Larger top-of-funnel each week.",
    icon: TrendingUp,
  },
  {
    id: "exclusivity",
    label: "Exclusivity",
    description: "Less crowded opportunities.",
    icon: Sparkles,
  },
  {
    id: "location",
    label: "Location Targeting",
    description: "Territory precision and fit.",
    icon: MapPin,
  },
];

const STEP_ORDER = [
  "zip",
  "company",
  "industry",
  "timing",
  "target",
  "sourcing",
  "priority",
] as const;

type StepId = (typeof STEP_ORDER)[number];

type StepMeta = {
  title: string;
  subtitle: string;
  icon: LucideIcon;
};

const STEP_META: Record<StepId, StepMeta> = {
  zip: {
    title: "Where do you sell?",
    subtitle: "Enter the ZIP codes in your territory.",
    icon: MapPin,
  },
  company: {
    title: "What is your company name?",
    subtitle: "",
    icon: Building2,
  },
  industry: {
    title: "What do you sell into restaurants?",
    subtitle: "Select all that apply.",
    icon: Store,
  },
  timing: {
    title: "When do you want to catch leads?",
    subtitle: "Pick your ideal buying windows.",
    icon: Clock3,
  },
  target: {
    title: "Which restaurant types matter most?",
    subtitle: "Choose the concepts that fit your ICP.",
    icon: UtensilsCrossed,
  },
  sourcing: {
    title: "How do you source leads today?",
    subtitle: "This helps benchmark your current workflow.",
    icon: Search,
  },
  priority: {
    title: "What matters most in lead quality?",
    subtitle: "Choose the outcomes you optimize for.",
    icon: Target,
  },
};

type OptionGridProps = {
  options: SelectionOption[];
  selected: string[];
  onToggle: (id: string) => void;
  disabled: boolean;
  compact?: boolean;
  dense?: boolean;
  columnsClassName?: string;
};

function OptionGrid({
  options,
  selected,
  onToggle,
  disabled,
  compact = false,
  dense = false,
  columnsClassName,
}: OptionGridProps) {
  const gridColumns = columnsClassName ?? (compact ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2");
  const maxWidthClass = dense ? "max-w-2xl" : "max-w-3xl";
  const gapClass = dense ? "gap-1.5" : "gap-2";

  return (
    <div
      className={[
        "grid w-full",
        maxWidthClass,
        gridColumns,
        gapClass,
      ].join(" ")}
    >
      {options.map((option) => {
        const isSelected = selected.includes(option.id);
        const Icon = option.icon;
        const isBrandSource = Boolean(option.sourceIcon);
        let optionVisual: React.ReactNode = null;

        if (option.sourceIcon === "google") {
          optionVisual = (
            <Image src="/icons/google.webp" alt="" width={18} height={18} className="h-[18px] w-[18px] object-contain" />
          );
        } else if (option.sourceIcon === "yelp") {
          optionVisual = <FaYelp className="h-[18px] w-[18px] text-red-500" />;
        } else if (option.sourceIcon === "google-maps") {
          optionVisual = (
            <Image
              src="/google-maps-icon.png"
              alt=""
              width={18}
              height={18}
              className="h-[18px] w-[18px] object-contain"
            />
          );
        } else if (option.sourceIcon === "instagram") {
          optionVisual = (
            <Image
              src="/icons/Instagram_icon.png"
              alt=""
              width={18}
              height={18}
              className="h-[18px] w-[18px] object-contain"
            />
          );
        } else if (option.sourceIcon === "facebook") {
          optionVisual = (
            <Image src="/icons/facebook.png" alt="" width={18} height={18} className="h-[18px] w-[18px] object-contain" />
          );
        } else if (option.sourceIcon === "linkedin") {
          optionVisual = (
            <FaLinkedin
              className="h-[18px] w-[18px]"
              style={{ color: isSelected ? "#ffffff" : "#0077B5" }}
            />
          );
        } else if (option.sourceIcon === "eater") {
          optionVisual = (
            <Image src="/icons/eater.svg" alt="" width={18} height={18} className="h-[18px] w-[18px] object-contain" />
          );
        } else if (option.sourceIcon === "infatuation") {
          optionVisual = (
            <Image
              src="/icons/infatuation.png"
              alt=""
              width={18}
              height={18}
              className="h-[18px] w-[18px] object-contain"
            />
          );
        } else if (option.sourceIcon === "whatnow") {
          optionVisual = (
            <Image src="/icons/whatnow.png" alt="" width={18} height={18} className="h-[18px] w-[18px] object-contain" />
          );
        } else if (option.emoji) {
          optionVisual = (
            <span aria-hidden className={compact ? "text-base" : "text-lg"}>
              {option.emoji}
            </span>
          );
        } else if (Icon) {
          optionVisual = <Icon className={compact ? "h-[18px] w-[18px]" : "h-[22px] w-[22px]"} />;
        }

        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onToggle(option.id)}
            disabled={disabled}
            data-option-card="true"
            className={[
              dense
                ? "min-h-[64px] rounded-lg border px-2 py-1.5 text-center transition-all duration-200"
                : compact
                ? "min-h-[70px] rounded-lg border px-2 py-1.5 text-center transition-all duration-200"
                : "min-h-[82px] rounded-lg border px-2.5 py-2 text-center transition-all duration-200",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
              isSelected
                ? "border-blue-300 bg-gradient-to-br from-blue-50 to-cyan-50 shadow-[0_10px_24px_-18px_rgba(59,130,246,0.85)]"
                : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/30",
              disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
            ].join(" ")}
          >
            {optionVisual && (
              <div
                className={[
                  "mx-auto inline-flex items-center justify-center text-blue-700",
                  dense ? "mb-0.5 h-7 w-7" : compact ? "mb-0.5 h-8 w-8" : "mb-1 h-9 w-9",
                  isBrandSource
                    ? "rounded-none bg-transparent shadow-none"
                    : "rounded-lg bg-white shadow-sm",
                ].join(" ")}
              >
                {optionVisual}
              </div>
            )}
            <p
              className={
                dense
                  ? "text-[11px] font-semibold leading-tight text-foreground"
                  : compact
                    ? "text-[12px] font-semibold leading-tight text-foreground"
                    : "text-[13px] font-semibold leading-tight text-foreground"
              }
            >
              {option.label}
            </p>
            {!compact && !dense && <p className="mt-0.5 text-[11px] text-muted-foreground">{option.description}</p>}
          </button>
        );
      })}
    </div>
  );
}

function TerritoryEntryContent() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const { navigateWithTransition } = useTransition();

  const [zipCodes, setZipCodes] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [customIndustries, setCustomIndustries] = useState<string[]>([]);
  const [otherIndustryInput, setOtherIndustryInput] = useState("");
  const [showOtherIndustryInput, setShowOtherIndustryInput] = useState(false);
  const [selectedTimings, setSelectedTimings] = useState<string[]>([]);
  const [selectedTargetTypes, setSelectedTargetTypes] = useState<string[]>([]);
  const [selectedSourcing, setSelectedSourcing] = useState<string[]>([]);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);
  const [customPriorities, setCustomPriorities] = useState<string[]>([]);
  const [otherPriorityInput, setOtherPriorityInput] = useState("");
  const [showOtherPriorityInput, setShowOtherPriorityInput] = useState(false);

  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [furthestStepIndex, setFurthestStepIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [userTier, setUserTier] = useState<ZipLimitTier | null>(null);

  const [leadPreviewCount, setLeadPreviewCount] = useState<number | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const effectiveZipTier = resolveZipLimitTier(userTier, false);
  const maxZips = ZIP_LIMITS[effectiveZipTier];
  const hasZipLimit = Number.isFinite(maxZips);

  const openSettings = () => {
    setShowProfileMenu(false);
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("settings", "1");
    const nextQuery = nextParams.toString();
    router.push(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
      scroll: false,
    });
  };

  const parseZipCodes = (input: string): string[] => {
    const parts = input.match(/(?<!\d)\d{5}(?!\d)/g) ?? [];
    const seen = new Set<string>();
    const zips: string[] = [];

    for (const zip of parts) {
      if (seen.has(zip)) continue;
      seen.add(zip);
      zips.push(zip);
    }

    return zips;
  };

  const parseStringArray = (value: unknown): string[] => {
    if (!Array.isArray(value)) return [];
    return value
      .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
      .filter(Boolean);
  };

  const parsedZips = useMemo(() => parseZipCodes(zipCodes), [zipCodes]);

  const completionMap = useMemo(
    () => ({
      zip: parsedZips.length > 0 && parsedZips.length <= maxZips,
      company: companyName.trim().length > 0,
      industry: selectedIndustries.length > 0 || customIndustries.length > 0,
      timing: selectedTimings.length > 0,
      target: selectedTargetTypes.length > 0,
      sourcing: selectedSourcing.length > 0,
      priority: selectedPriorities.length > 0 || customPriorities.length > 0,
    }),
    [
      companyName,
      customIndustries.length,
      customPriorities.length,
      maxZips,
      parsedZips.length,
      selectedIndustries.length,
      selectedPriorities.length,
      selectedSourcing.length,
      selectedTargetTypes.length,
      selectedTimings.length,
    ]
  );

  const firstIncompleteIndex = useMemo(
    () => STEP_ORDER.findIndex((step) => !completionMap[step]),
    [completionMap]
  );

  const canSubmit = firstIncompleteIndex === -1;
  const currentStepId: StepId | null =
    activeStepIndex < STEP_ORDER.length ? STEP_ORDER[activeStepIndex] : null;

  const currentStepComplete = currentStepId ? completionMap[currentStepId] : canSubmit;
  const answeredFutureSteps = useMemo(
    () =>
      STEP_ORDER.map((step, idx) => ({ step, idx })).filter(
        ({ step, idx }) =>
          idx > activeStepIndex &&
          idx <= furthestStepIndex &&
          completionMap[step]
      ),
    [activeStepIndex, completionMap, furthestStepIndex]
  );

  const getOptionLabel = (options: SelectionOption[], id: string) =>
    options.find((option) => option.id === id)?.label ?? id;

  const getSummaryForStep = (step: StepId): string => {
    if (step === "zip") return `${parsedZips.length} ZIP${parsedZips.length === 1 ? "" : "s"}`;
    if (step === "company") return companyName.trim();
    if (step === "industry") {
      const labels = [
        ...selectedIndustries.map((id) => getOptionLabel(INDUSTRY_OPTIONS, id)),
        ...customIndustries,
      ];
      return labels.length > 2 ? `${labels.slice(0, 2).join(", ")} +${labels.length - 2}` : labels.join(", ");
    }
    if (step === "timing") {
      const labels = selectedTimings.map((id) => getOptionLabel(TIMING_OPTIONS, id));
      return labels.length > 2 ? `${labels.slice(0, 2).join(", ")} +${labels.length - 2}` : labels.join(", ");
    }
    if (step === "target") {
      const labels = selectedTargetTypes.map((id) => getOptionLabel(TARGET_TYPE_OPTIONS, id));
      return labels.length > 2 ? `${labels.slice(0, 2).join(", ")} +${labels.length - 2}` : labels.join(", ");
    }
    if (step === "sourcing") {
      const labels = selectedSourcing.map((id) => getOptionLabel(SOURCING_OPTIONS, id));
      return labels.length > 2 ? `${labels.slice(0, 2).join(", ")} +${labels.length - 2}` : labels.join(", ");
    }
    const labels = [
      ...selectedPriorities.map((id) => getOptionLabel(PRIORITY_OPTIONS, id)),
      ...customPriorities,
    ];
    return labels.length > 2 ? `${labels.slice(0, 2).join(", ")} +${labels.length - 2}` : labels.join(", ");
  };

  const toggleSelection = (
    id: string,
    setState: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setState((prev) =>
      prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id]
    );
  };

  const addCustomIndustry = useCallback(() => {
    const trimmed = otherIndustryInput.trim();
    if (!trimmed) return;

    setCustomIndustries((prev) => {
      if (prev.some((entry) => entry.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      return [...prev, trimmed];
    });
    setOtherIndustryInput("");
  }, [otherIndustryInput]);

  const addCustomPriority = useCallback(() => {
    const trimmed = otherPriorityInput.trim();
    if (!trimmed) return;

    setCustomPriorities((prev) => {
      if (prev.some((entry) => entry.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      return [...prev, trimmed];
    });
    setOtherPriorityInput("");
  }, [otherPriorityInput]);

  useEffect(() => {
    if (firstIncompleteIndex !== -1 && activeStepIndex > firstIncompleteIndex) {
      setActiveStepIndex(firstIncompleteIndex);
    }
  }, [activeStepIndex, firstIncompleteIndex]);

  useEffect(() => {
    setFurthestStepIndex((prev) => Math.max(prev, activeStepIndex));
  }, [activeStepIndex]);

  useEffect(() => {
    const currentZips = parsedZips.slice(0, maxZips);
    if (currentZips.length === 0) {
      setLeadPreviewCount(null);
      setIsPreviewLoading(false);
      setPreviewError(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        setIsPreviewLoading(true);
        setPreviewError(null);

        const params = new URLSearchParams({
          page: "1",
          per_page: "1",
        });
        currentZips.forEach((zip) => params.append("zip_code", zip));

        const response = await fetch(`/api/restaurants?${params.toString()}`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Failed to load lead estimate");
        }

        const payload = await response.json();
        setLeadPreviewCount(typeof payload?.total === "number" ? payload.total : null);
      } catch (err) {
        if (controller.signal.aborted) return;
        setLeadPreviewCount(null);
        setPreviewError(err instanceof Error ? err.message : "Preview unavailable");
      } finally {
        if (!controller.signal.aborted) {
          setIsPreviewLoading(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [maxZips, parsedZips]);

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

      const { data: profile } = await supabase
        .from("profiles")
        .select(
          "tier, team_id, company_name, industry, lead_timing, target_types, current_sourcing, lead_priorities, zipcodes, subscription_status"
        )
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (!hasPaidAccess(profile)) {
        router.push("/pricing");
        return;
      }

      const effectiveTier = resolveZipLimitTier(profile?.tier, !!profile?.team_id);
      const tierMaxZips = ZIP_LIMITS[effectiveTier];

      const initialCompanyName =
        typeof profile?.company_name === "string" ? profile.company_name : "";
      const initialIndustries = parseStringArray(profile?.industry);
      const initialTimings = parseStringArray(profile?.lead_timing);
      const initialTargetTypes = parseStringArray(profile?.target_types);
      const initialSourcing = parseStringArray(profile?.current_sourcing);
      const initialPriorities = parseStringArray(profile?.lead_priorities);
      const initialZips = parseStringArray(profile?.zipcodes).filter((zip) =>
        /^\d{5}$/.test(zip)
      );
      const industryOptionIds = new Set(INDUSTRY_OPTIONS.map((option) => option.id));
      const priorityOptionIds = new Set(PRIORITY_OPTIONS.map((option) => option.id));
      const initialSelectedIndustries: string[] = [];
      const initialCustomIndustries: string[] = [];
      const initialSelectedPriorities: string[] = [];
      const initialCustomPriorities: string[] = [];

      for (const industry of initialIndustries) {
        if (industry.startsWith("other:")) {
          const value = industry.slice("other:".length).trim();
          if (value) initialCustomIndustries.push(value);
          continue;
        }
        if (industryOptionIds.has(industry)) {
          initialSelectedIndustries.push(industry);
          continue;
        }
        initialCustomIndustries.push(industry);
      }

      for (const priority of initialPriorities) {
        if (priority.startsWith("other:")) {
          const value = priority.slice("other:".length).trim();
          if (value) initialCustomPriorities.push(value);
          continue;
        }
        if (priorityOptionIds.has(priority)) {
          initialSelectedPriorities.push(priority);
          continue;
        }
        initialCustomPriorities.push(priority);
      }

      const dedupe = (values: string[]) => {
        const seen = new Set<string>();
        const output: string[] = [];
        for (const value of values) {
          const normalized = value.trim();
          const key = normalized.toLowerCase();
          if (!normalized || seen.has(key)) continue;
          seen.add(key);
          output.push(normalized);
        }
        return output;
      };

      const normalizedSelectedIndustries = dedupe(initialSelectedIndustries);
      const normalizedCustomIndustries = dedupe(initialCustomIndustries);
      const normalizedSelectedPriorities = dedupe(initialSelectedPriorities);
      const normalizedCustomPriorities = dedupe(initialCustomPriorities);

      setUserTier(effectiveTier);
      setUserEmail(session.user.email || null);
      setUserAvatar(session.user.user_metadata?.avatar_url || null);

      setCompanyName(initialCompanyName);
      setSelectedIndustries(normalizedSelectedIndustries);
      setCustomIndustries(normalizedCustomIndustries);
      setSelectedTimings(initialTimings);
      setSelectedTargetTypes(initialTargetTypes);
      setSelectedSourcing(initialSourcing);
      setSelectedPriorities(normalizedSelectedPriorities);
      setCustomPriorities(normalizedCustomPriorities);
      setZipCodes(initialZips.join(", "));

      const initialCompletion = {
        zip: initialZips.length > 0 && initialZips.length <= tierMaxZips,
        company: initialCompanyName.trim().length > 0,
        industry:
          normalizedSelectedIndustries.length > 0 ||
          normalizedCustomIndustries.length > 0,
        timing: initialTimings.length > 0,
        target: initialTargetTypes.length > 0,
        sourcing: initialSourcing.length > 0,
        priority:
          normalizedSelectedPriorities.length > 0 ||
          normalizedCustomPriorities.length > 0,
      };

      const firstIncomplete = STEP_ORDER.findIndex(
        (step) => !initialCompletion[step]
      );
      const initialStepIndex = firstIncomplete === -1 ? STEP_ORDER.length : firstIncomplete;
      setActiveStepIndex(initialStepIndex);
      setFurthestStepIndex(initialStepIndex);

      setIsAuthorized(true);
      trackEvent("Territory Setup Started");
    };

    checkAuth();
  }, [router]);

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    localStorage.removeItem("os_ref");
    await supabase.auth.signOut();
    router.push("/");
  };

  const handleContinue = useCallback(() => {
    if (isLoading) return;
    if (!currentStepComplete) return;
    setActiveStepIndex((prev) => Math.min(STEP_ORDER.length, prev + 1));
  }, [currentStepComplete, isLoading]);

  const handleBack = () => {
    if (isLoading) return;
    setActiveStepIndex((prev) => Math.max(0, prev - 1));
  };

  const handleStepKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Enter") return;
    if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
    if (isLoading) return;

    const target = event.target as HTMLElement;
    const tag = target.tagName;

    if (activeStepIndex >= STEP_ORDER.length) {
      if (canSubmit) {
        event.preventDefault();
        void handleSubmit();
      }
      return;
    }

    if (!currentStepComplete) return;

    if (tag === "BUTTON") {
      if (target.getAttribute("data-option-card") === "true") {
        event.preventDefault();
        handleContinue();
      }
      return;
    }

    if (tag === "TEXTAREA" || tag === "INPUT") {
      event.preventDefault();
      handleContinue();
      return;
    }

    event.preventDefault();
    handleContinue();
  };

  const handleSubmit = async () => {
    if (!canSubmit || isLoading) return;

    setIsLoading(true);
    setError(null);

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

    try {
      const surveyResponse = await fetch("/api/onboarding/survey", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          company_name: companyName.trim(),
          industry: [
            ...selectedIndustries,
            ...customIndustries.map((industry) => `other:${industry}`),
          ],
          lead_timing: selectedTimings,
          target_types: selectedTargetTypes,
          current_sourcing: selectedSourcing,
          lead_priorities: [
            ...selectedPriorities,
            ...customPriorities.map((priority) => `other:${priority}`),
          ],
        }),
      });

      if (!surveyResponse.ok) {
        const payload = await surveyResponse.json().catch(() => ({}));
        throw new Error(payload?.error || "Failed to save onboarding survey");
      }

      const zipResponse = await fetch("/api/users/update-zipcodes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ zipcodes: parsedZips }),
      });

      if (!zipResponse.ok) {
        const payload = await zipResponse.json().catch(() => ({}));
        throw new Error(payload?.error || "Failed to save ZIP codes");
      }

      trackEvent("Onboarding Survey Completed", {
        industry_count: selectedIndustries.length + customIndustries.length,
        timing_count: selectedTimings.length,
        target_types_count: selectedTargetTypes.length,
        sourcing_count: selectedSourcing.length,
        priority_count: selectedPriorities.length + customPriorities.length,
      });
      trackEvent("Onboarding Completed", { zip_count: parsedZips.length });
      trackEvent("Onboarding Ended At Map", { zip_count: parsedZips.length });

      navigateWithTransition("/restaurantmap");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save onboarding");
      setIsLoading(false);
    }
  };

  const renderStepContent = (step: StepId | null) => {
    if (!step) {
      return (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm font-medium text-slate-700">
              {parsedZips.length} ZIP{parsedZips.length === 1 ? "" : "s"} selected
            </p>
            <p className="mt-1 text-sm text-slate-700">{companyName.trim()}</p>
          </div>
          <p className="text-sm text-muted-foreground">
            All questions are complete. Continue to load your map.
          </p>
        </div>
      );
    }

    if (step === "zip") {
      return (
        <div className="w-full max-w-md space-y-3 text-left">
          <textarea
            value={zipCodes}
            onChange={(e) => setZipCodes(e.target.value)}
            rows={3}
            disabled={isLoading}
            placeholder="Enter the ZIP codes in your territory (e.g. 90025, 90401)"
            className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground/60 focus:border-blue-400 focus:ring-2 focus:ring-blue-200"
            onKeyDown={handleStepKeyDown}
          />

          <div className="flex w-full flex-wrap justify-start gap-2">
            {(hasZipLimit ? parsedZips.slice(0, maxZips) : parsedZips).map((zip) => (
              <span
                key={zip}
                className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-[10px] font-semibold text-emerald-700"
              >
                {zip}
              </span>
            ))}
            {(hasZipLimit ? parsedZips.slice(maxZips) : []).map((zip) => (
              <span
                key={zip}
                className="inline-flex items-center rounded-full border border-destructive/40 bg-destructive/10 px-3 py-1 text-[10px] font-semibold text-destructive"
              >
                {zip}
              </span>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            {hasZipLimit
              ? `${parsedZips.length} / ${maxZips} ZIPs on your ${effectiveZipTier} plan`
              : `${parsedZips.length} ZIPs on your ${effectiveZipTier} plan (unlimited)`}
            {hasZipLimit && parsedZips.length > maxZips && (
              <span className="ml-1 text-destructive">(over plan limit)</span>
            )}
          </p>

          {zipCodes.length > 0 && parsedZips.length === 0 && (
            <p className="text-xs text-amber-600">No valid 5-digit ZIPs detected yet.</p>
          )}

          {parsedZips.length > 0 && (
            <div className="w-full px-1 text-xs text-muted-foreground">
              {isPreviewLoading && "Checking available enriched leads in these ZIPs..."}
              {!isPreviewLoading && leadPreviewCount !== null && (
                <>
                  <span className="font-semibold text-foreground">
                    {leadPreviewCount.toLocaleString()}
                  </span>{" "}
                  leads are already available for this territory.
                </>
              )}
              {!isPreviewLoading && leadPreviewCount === null && !previewError && (
                <>Lead estimate unavailable right now, but you can still continue.</>
              )}
              {!isPreviewLoading && previewError && (
                <>Couldn&apos;t fetch estimate right now. You can still continue.</>
              )}
            </div>
          )}
        </div>
      );
    }

    if (step === "company") {
      return (
        <input
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          disabled={isLoading}
          placeholder="Your company"
          onKeyDown={handleStepKeyDown}
          className="block h-12 w-full max-w-sm rounded-xl border border-slate-200 bg-white px-4 text-left text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground/60 focus:border-blue-400 focus:ring-2 focus:ring-blue-200"
        />
      );
    }

    if (step === "industry") {
      const isOtherSelected = showOtherIndustryInput || customIndustries.length > 0;
      const otherSummary =
        customIndustries.length === 0
          ? ""
          : customIndustries.length === 1
            ? customIndustries[0]
            : `${customIndustries[0]} +${customIndustries.length - 1}`;

      return (
        <div className="w-full max-w-3xl">
          <div className="grid w-full max-w-2xl grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
            {INDUSTRY_OPTIONS.map((option) => {
              const isSelected = selectedIndustries.includes(option.id);
              const Icon = option.icon;

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => toggleSelection(option.id, setSelectedIndustries)}
                  disabled={isLoading}
                  data-option-card="true"
                  className={[
                    "min-h-[64px] rounded-lg border px-2 py-1.5 text-center transition-all duration-200",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
                    isSelected
                      ? "border-blue-300 bg-gradient-to-br from-blue-50 to-cyan-50 shadow-[0_10px_24px_-18px_rgba(59,130,246,0.85)]"
                      : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/30",
                    isLoading ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                  ].join(" ")}
                >
                  {Icon && (
                    <div className="mx-auto mb-0.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white text-blue-700 shadow-sm">
                      <Icon className="h-4 w-4" />
                    </div>
                  )}
                  <p className="text-[11px] font-semibold leading-tight text-foreground">
                    {option.label}
                  </p>
                </button>
              );
            })}

            {showOtherIndustryInput ? (
              <div className="min-h-[102px] rounded-lg border border-blue-300 bg-gradient-to-br from-blue-50 to-cyan-50 px-2 py-1.5 text-center shadow-[0_10px_24px_-18px_rgba(59,130,246,0.85)]">
                <div className="mx-auto mb-0.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white text-blue-700 shadow-sm">
                  <Plus className="h-4 w-4" />
                </div>
                <p className="text-[11px] font-semibold leading-tight text-foreground">
                  Other
                </p>
                <input
                  type="text"
                  value={otherIndustryInput}
                  onChange={(event) => setOtherIndustryInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      event.stopPropagation();
                      addCustomIndustry();
                    }
                  }}
                  disabled={isLoading}
                  placeholder="Type..."
                  className="mt-1 h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-center text-[11px] text-foreground outline-none transition-all placeholder:text-muted-foreground/60 focus:border-blue-400 focus:ring-2 focus:ring-blue-200"
                />
                <div className="mt-1 flex items-center justify-center gap-1">
                  <button
                    type="button"
                    onClick={addCustomIndustry}
                    disabled={isLoading || !otherIndustryInput.trim()}
                    className="rounded-md bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOtherIndustryInput(false);
                      setOtherIndustryInput("");
                    }}
                    disabled={isLoading}
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Done
                  </button>
                  {customIndustries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCustomIndustries([])}
                      disabled={isLoading}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowOtherIndustryInput(true)}
                disabled={isLoading}
                data-option-card="true"
                className={[
                  "min-h-[64px] rounded-lg border px-2 py-1.5 text-center transition-all duration-200",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
                  isOtherSelected
                    ? "border-blue-300 bg-gradient-to-br from-blue-50 to-cyan-50 shadow-[0_10px_24px_-18px_rgba(59,130,246,0.85)]"
                    : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/30",
                  isLoading ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                ].join(" ")}
              >
                <div className="mx-auto mb-0.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white text-blue-700 shadow-sm">
                  <Plus className="h-4 w-4" />
                </div>
                <p className="text-[11px] font-semibold leading-tight text-foreground">
                  Other
                </p>
                {otherSummary && (
                  <p className="mt-0.5 truncate text-[10px] text-slate-600" title={customIndustries.join(", ")}>
                    {otherSummary}
                  </p>
                )}
              </button>
            )}
          </div>
        </div>
      );
    }

    if (step === "timing") {
      return (
        <OptionGrid
          options={TIMING_OPTIONS}
          selected={selectedTimings}
          onToggle={(id) => toggleSelection(id, setSelectedTimings)}
          disabled={isLoading}
        />
      );
    }

    if (step === "target") {
      return (
        <OptionGrid
          options={TARGET_TYPE_OPTIONS}
          selected={selectedTargetTypes}
          onToggle={(id) => toggleSelection(id, setSelectedTargetTypes)}
          disabled={isLoading}
          compact
          columnsClassName="grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
        />
      );
    }

    if (step === "sourcing") {
      return (
        <div className="w-full max-w-3xl">
          <div className="grid w-full grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {SOURCING_OPTIONS.map((option) => {
              const isSelected = selectedSourcing.includes(option.id);
              let optionVisual: React.ReactNode = null;

              if (option.sourceIcon === "google") {
                optionVisual = (
                  <Image src="/icons/google.webp" alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain" />
                );
              } else if (option.sourceIcon === "yelp") {
                optionVisual = <FaYelp className="h-3.5 w-3.5 text-red-500" />;
              } else if (option.sourceIcon === "google-maps") {
                optionVisual = (
                  <Image
                    src="/google-maps-icon.png"
                    alt=""
                    width={14}
                    height={14}
                    className="h-3.5 w-3.5 object-contain"
                  />
                );
              } else if (option.sourceIcon === "instagram") {
                optionVisual = (
                  <Image
                    src="/icons/Instagram_icon.png"
                    alt=""
                    width={14}
                    height={14}
                    className="h-3.5 w-3.5 object-contain"
                  />
                );
              } else if (option.sourceIcon === "facebook") {
                optionVisual = (
                  <Image src="/icons/facebook.png" alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain" />
                );
              } else if (option.sourceIcon === "linkedin") {
                optionVisual = (
                  <FaLinkedin
                    className="h-3.5 w-3.5"
                    style={{ color: isSelected ? "#ffffff" : "#0077B5" }}
                  />
                );
              } else if (option.sourceIcon === "eater") {
                optionVisual = (
                  <Image src="/icons/eater.svg" alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain" />
                );
              } else if (option.sourceIcon === "infatuation") {
                optionVisual = (
                  <Image
                    src="/icons/infatuation.png"
                    alt=""
                    width={14}
                    height={14}
                    className="h-3.5 w-3.5 object-contain"
                  />
                );
              } else if (option.sourceIcon === "whatnow") {
                optionVisual = (
                  <Image src="/icons/whatnow.png" alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain" />
                );
              } else if (option.emoji) {
                optionVisual = <span aria-hidden className="text-xs leading-none">{option.emoji}</span>;
              } else if (option.icon) {
                const Icon = option.icon;
                optionVisual = <Icon className="h-3.5 w-3.5" />;
              }

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => toggleSelection(option.id, setSelectedSourcing)}
                  disabled={isLoading}
                  data-option-card="true"
                  className={[
                    "min-h-[58px] rounded-lg border px-2 py-1.5 text-center transition-all duration-150",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
                    isSelected
                      ? "border-blue-300 bg-gradient-to-br from-blue-50 to-cyan-50 text-blue-800 shadow-[0_6px_18px_-14px_rgba(59,130,246,0.85)]"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50/40",
                    isLoading ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                  ].join(" ")}
                >
                  <span className="flex h-full w-full flex-col items-center justify-center gap-1">
                    {optionVisual && (
                      <span className="inline-flex h-4 w-4 items-center justify-center">
                        {optionVisual}
                      </span>
                    )}
                    <span className="text-[10px] font-semibold leading-tight">{option.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (step === "priority") {
      const isOtherSelected = showOtherPriorityInput || customPriorities.length > 0;
      const otherSummary =
        customPriorities.length === 0
          ? ""
          : customPriorities.length === 1
            ? customPriorities[0]
            : `${customPriorities[0]} +${customPriorities.length - 1}`;

      return (
        <div className="w-full max-w-2xl">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PRIORITY_OPTIONS.map((option) => {
              const isSelected = selectedPriorities.includes(option.id);
              const Icon = option.icon;

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => toggleSelection(option.id, setSelectedPriorities)}
                  disabled={isLoading}
                  data-option-card="true"
                  className={[
                    "min-h-[66px] rounded-xl border px-2 py-1.5 text-center transition-all duration-150",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
                    isSelected
                      ? "border-blue-300 bg-gradient-to-br from-blue-50 to-cyan-50 shadow-[0_8px_20px_-16px_rgba(59,130,246,0.85)]"
                      : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/30",
                    isLoading ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                  ].join(" ")}
                >
                  {Icon && (
                    <div className="mx-auto mb-0.5 inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white text-blue-700 shadow-sm">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                  )}
                  <p className="text-sm font-semibold leading-tight text-foreground">
                    {option.label}
                  </p>
                </button>
              );
            })}

            {showOtherPriorityInput ? (
              <div className="min-h-[92px] rounded-xl border border-blue-300 bg-gradient-to-br from-blue-50 to-cyan-50 px-2 py-1.5 text-center shadow-[0_8px_20px_-16px_rgba(59,130,246,0.85)]">
                <div className="mx-auto mb-0.5 inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white text-blue-700 shadow-sm">
                  <Plus className="h-3.5 w-3.5" />
                </div>
                <p className="text-sm font-semibold leading-tight text-foreground">
                  Other
                </p>
                <input
                  type="text"
                  value={otherPriorityInput}
                  onChange={(event) => setOtherPriorityInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      event.stopPropagation();
                      addCustomPriority();
                    }
                  }}
                  disabled={isLoading}
                  placeholder="Type..."
                  className="mt-1 h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-center text-[11px] text-foreground outline-none transition-all placeholder:text-muted-foreground/60 focus:border-blue-400 focus:ring-2 focus:ring-blue-200"
                />
                <div className="mt-1 flex items-center justify-center gap-1">
                  <button
                    type="button"
                    onClick={addCustomPriority}
                    disabled={isLoading || !otherPriorityInput.trim()}
                    className="rounded-md bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOtherPriorityInput(false);
                      setOtherPriorityInput("");
                    }}
                    disabled={isLoading}
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Done
                  </button>
                  {customPriorities.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCustomPriorities([])}
                      disabled={isLoading}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowOtherPriorityInput(true)}
                disabled={isLoading}
                data-option-card="true"
                className={[
                  "min-h-[66px] rounded-xl border px-2 py-1.5 text-center transition-all duration-150",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300",
                  isOtherSelected
                    ? "border-blue-300 bg-gradient-to-br from-blue-50 to-cyan-50 shadow-[0_8px_20px_-16px_rgba(59,130,246,0.85)]"
                    : "border-slate-200 bg-white hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50/30",
                  isLoading ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                ].join(" ")}
              >
                <div className="mx-auto mb-0.5 inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white text-blue-700 shadow-sm">
                  <Plus className="h-3.5 w-3.5" />
                </div>
                <p className="text-sm font-semibold leading-tight text-foreground">
                  Other
                </p>
                {otherSummary && (
                  <p className="mt-0.5 truncate text-[10px] text-slate-600" title={customPriorities.join(", ")}>
                    {otherSummary}
                  </p>
                )}
              </button>
            )}
          </div>
        </div>
      );
    }

    return null;
  };

  const getInitials = (email: string) => email.charAt(0).toUpperCase();

  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const stepLabel =
    currentStepId && STEP_META[currentStepId]
      ? STEP_META[currentStepId]
      : {
          title: "Ready to view your map",
          subtitle: "Everything is complete.",
          icon: Sparkles,
        };

  const StepIcon = stepLabel.icon;
  const actionRowMaxWidthClass =
    currentStepId === "zip"
      ? "max-w-md"
      : currentStepId === "company"
        ? "max-w-sm"
        : currentStepId === "industry" || currentStepId === "priority"
          ? "max-w-2xl"
          : "max-w-3xl";
  const actionRowClass = [
    "mt-6 mr-auto flex w-full items-center gap-2",
    actionRowMaxWidthClass,
  ].join(" ");

  return (
    <div className="min-h-screen bg-white">
      <header className="px-4 pb-2 pt-4 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <Link
            href="/"
            className="text-2xl font-bold tracking-tight text-foreground transition-all duration-300 hover:opacity-80"
          >
            OpeningSignal
          </Link>
        </div>
      </header>

      <main className="px-3 pb-8 pt-2 sm:px-4">
        <div className="mx-auto flex min-h-[calc(100vh-88px)] w-full max-w-5xl flex-col">
          <div className="mb-4 space-y-2">
            {STEP_ORDER.map((step, idx) => {
              const isCompleted = completionMap[step] && idx < activeStepIndex;
              if (!isCompleted) return null;

              return (
                <div key={step} className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveStepIndex(idx)}
                    disabled={isLoading}
                    className="w-fit max-w-md rounded-xl bg-slate-50/80 px-3 py-2 text-right transition-colors hover:bg-slate-100"
                  >
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                      {STEP_META[step].title}
                    </p>
                    <p className="text-sm font-medium text-slate-700">{getSummaryForStep(step)}</p>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex flex-1 items-start justify-start">
            <div
              className="w-full max-w-3xl rounded-2xl p-2 sm:p-3"
              onKeyDown={handleStepKeyDown}
            >
              <div className="mb-5 flex flex-col items-start text-left">
                <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
                  <StepIcon className="h-3.5 w-3.5" />
                  {activeStepIndex < STEP_ORDER.length
                    ? `Question ${activeStepIndex + 1} of ${STEP_ORDER.length}`
                    : "Final Step"}
                </div>
                <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">
                  {stepLabel.title}
                </h2>
                {stepLabel.subtitle && (
                  <p className="mt-1 text-sm text-slate-600">{stepLabel.subtitle}</p>
                )}
              </div>

              <div>{renderStepContent(currentStepId)}</div>

              {error && (
                <div className="mt-4 rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              <div className={actionRowClass}>
                {activeStepIndex > 0 && (
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={isLoading}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Back
                  </button>
                )}

                {activeStepIndex < STEP_ORDER.length ? (
                  <button
                    type="button"
                    onClick={handleContinue}
                    disabled={isLoading || !currentStepComplete}
                    className="ml-auto inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isLoading || !canSubmit}
                    className="ml-auto inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving onboarding...
                      </>
                    ) : (
                      <>
                        View Restaurant Map
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                )}
              </div>

              {activeStepIndex < furthestStepIndex && answeredFutureSteps.length > 0 && (
                <div className={["mt-3 mr-auto w-full space-y-1.5", actionRowMaxWidthClass].join(" ")}>
                  {answeredFutureSteps.map(({ step, idx }) => (
                    <div key={step} className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setActiveStepIndex(idx)}
                        disabled={isLoading}
                        className="w-fit max-w-md rounded-xl bg-slate-50/80 px-3 py-2 text-right transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                          {STEP_META[step].title}
                        </p>
                        <p className="text-sm font-medium text-slate-700">{getSummaryForStep(step)}</p>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <div className="fixed bottom-6 right-6 z-50">
        <div className="relative">
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-slate-700 text-sm font-medium text-white shadow-lg transition-colors hover:bg-slate-600"
          >
            {userAvatar ? (
              <img src={userAvatar} alt="" className="h-full w-full object-cover" />
            ) : userEmail ? (
              getInitials(userEmail)
            ) : (
              "?"
            )}
          </button>

          {showProfileMenu && (
            <div className="absolute bottom-12 right-0 min-w-[160px] rounded-lg border border-border bg-card py-1 shadow-lg">
              {userEmail && (
                <div className="truncate border-b border-border px-3 py-2 text-xs text-muted-foreground">
                  {userEmail}
                </div>
              )}
              <button
                type="button"
                onClick={openSettings}
                className="flex items-center gap-2 px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted"
              >
                <Settings className="h-4 w-4" />
                Settings
              </button>
              <button
                onClick={handleSignOut}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-muted"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TerritoryEntryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      }
    >
      <TerritoryEntryContent />
    </Suspense>
  );
}
