"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Restaurant,
  enrichContact,
  ContactEnrichmentResult,
  LookupLimitError,
  ContactEnrichmentUpgradeRequiredError,
} from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/sonner";
import {
  Person,
  getPrimaryPhone,
  getPrimaryEmail,
  formatPhoneForDisplay,
  formatPhoneForTel,
  formatDate,
  normalizePersonRole,
  getInitials,
  getAvatarColor,
  getConfidenceClasses,
  getConfidenceLabel,
  getVerificationClasses,
  type ProviderStatus,
  type ProviderIndicator,
} from "./helpers";
import {
  Phone,
  Mail,
  Users,
  Check,
  Minus,
  ShieldCheck,
  Radar,
  Sparkles,
} from "lucide-react";

/* ── Provider progress indicator ── */

const PROVIDER_DEFS: { id: string; label: string }[] = [
  { id: "pdl", label: "Identity" },
  { id: "searchbug", label: "Records" },
  { id: "verify", label: "Verify" },
];

function ProviderDot({ status }: { status: ProviderStatus }) {
  if (status === "found") {
    return (
      <span className="flex h-3 w-3 items-center justify-center rounded-full bg-emerald-500 shadow-sm transition-colors duration-300">
        <Check className="h-2 w-2 text-white" strokeWidth={3} />
      </span>
    );
  }
  if (status === "not_found") {
    return (
      <span className="flex h-3 w-3 items-center justify-center rounded-full bg-slate-200 transition-colors duration-300">
        <Minus className="h-2 w-2 text-slate-500" strokeWidth={3} />
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="h-3 w-3 rounded-full bg-red-400 transition-colors duration-300" />
    );
  }
  if (status === "checking") {
    return (
      <span className="relative flex h-3 w-3 items-center justify-center">
        <span className="absolute h-3 w-3 animate-ping rounded-full bg-blue-300/60" />
        <span className="relative h-2 w-2 rounded-full bg-blue-600 shadow-[0_0_0_3px_rgba(191,219,254,0.9)]" />
      </span>
    );
  }
  return (
    <span className="h-3 w-3 rounded-full border border-slate-300 bg-white transition-colors duration-300" />
  );
}

function ProviderProgressRow({
  providers,
  visible,
}: {
  providers: ProviderIndicator[];
  visible: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1.5 transition-opacity duration-500",
        visible ? "opacity-100" : "opacity-0"
      )}
    >
      {providers.map((p) => (
        <span
          key={p.id}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-medium transition-colors duration-300",
            p.status === "checking"
              ? "border-blue-200 bg-blue-50 text-blue-700"
              : p.status === "found"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : p.status === "not_found"
                  ? "border-slate-200 bg-white text-slate-500"
                  : "border-slate-200 bg-white/80 text-slate-400"
          )}
        >
          <ProviderDot status={p.status} />
          <span className="select-none">{p.label}</span>
        </span>
      ))}
    </div>
  );
}

function useProviderProgress(isLoading: boolean, result: ContactEnrichmentResult | null) {
  const [providers, setProviders] = useState<ProviderIndicator[]>(
    PROVIDER_DEFS.map((d) => ({ ...d, status: "pending" as ProviderStatus }))
  );
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      if (result) {
        // Resolve based on actual result
        const sources = new Set(result.sources || []);
        setProviders([
          {
            id: "pdl",
            label: "Identity",
            status: sources.has("pdl") ? "found" : "not_found",
          },
          {
            id: "searchbug",
            label: "Records",
            status: sources.has("searchbug") ? "found" : "not_found",
          },
          {
            id: "verify",
            label: "Verify",
            status:
              result.verified
                ? "found"
                : result.verification_grade === "F"
                ? "not_found"
                : sources.has("trestle_verified")
                ? "found"
                : "not_found",
          },
        ]);
        // Fade out after 2s
        const timer = setTimeout(() => setVisible(false), 2000);
        return () => clearTimeout(timer);
      } else {
        setVisible(false);
      }
      return;
    }

    // Loading — stagger animation
    setVisible(true);
    setProviders(
      PROVIDER_DEFS.map((d) => ({ ...d, status: "pending" as ProviderStatus }))
    );

    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(
      setTimeout(
        () =>
          setProviders((prev) =>
            prev.map((p) =>
              p.id === "pdl" ? { ...p, status: "checking" } : p
            )
          ),
        100
      )
    );
    timers.push(
      setTimeout(
        () =>
          setProviders((prev) =>
            prev.map((p) =>
              p.id === "searchbug" ? { ...p, status: "checking" } : p
            )
          ),
        300
      )
    );
    timers.push(
      setTimeout(
        () =>
          setProviders((prev) =>
            prev.map((p) =>
              p.id === "verify" ? { ...p, status: "checking" } : p
            )
          ),
        600
      )
    );

    return () => timers.forEach(clearTimeout);
  }, [isLoading, result]);

  return { providers, visible };
}

function ContactProviderProgress({
  personIndex,
  isLoading,
  enrichmentResults,
}: {
  personIndex: number;
  isLoading: boolean;
  enrichmentResults: Map<number, ContactEnrichmentResult>;
}) {
  const result = enrichmentResults.get(personIndex) ?? null;
  const { providers, visible } = useProviderProgress(isLoading, result);
  return <ProviderProgressRow providers={providers} visible={visible} />;
}

function EnrichmentSkeletonLine({
  className,
  delay = "0ms",
}: {
  className: string;
  delay?: string;
}) {
  return (
    <span
      className={cn(
        "relative block h-2.5 overflow-hidden rounded-full bg-slate-200/80",
        className
      )}
    >
      <span
        className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(37,99,235,0.22),transparent)] bg-[length:220px_100%] animate-[shimmer_1.8s_linear_infinite]"
        style={{ animationDelay: delay }}
      />
    </span>
  );
}

function EnrichmentLoadingGlyph() {
  return (
    <span className="relative inline-flex h-3.5 w-5 items-center justify-center">
      <span className="absolute left-0 h-1.5 w-1.5 rounded-full bg-blue-500 animate-[pulse-subtle_1.2s_ease-in-out_infinite]" />
      <span className="absolute left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-indigo-500 animate-[pulse-subtle_1.2s_ease-in-out_infinite_150ms]" />
      <span className="absolute right-0 h-1.5 w-1.5 rounded-full bg-cyan-500 animate-[pulse-subtle_1.2s_ease-in-out_infinite_300ms]" />
    </span>
  );
}

function ContactEnrichmentLoadingPanel({
  personIndex,
  enrichmentResults,
  statusText,
}: {
  personIndex: number;
  enrichmentResults: Map<number, ContactEnrichmentResult>;
  statusText: string;
}) {
  return (
    <div className="relative mt-1.5 overflow-hidden rounded-md border border-blue-100 bg-gradient-to-br from-white via-blue-50/70 to-cyan-50/60 px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-300/80 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(110deg,transparent_0%,rgba(59,130,246,0.08)_42%,rgba(14,165,233,0.14)_50%,rgba(59,130,246,0.08)_58%,transparent_100%)] bg-[length:260px_100%] animate-[shimmer_2s_linear_infinite]" />

      <div className="relative flex items-start gap-2">
        <span className="relative mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-blue-200 bg-white text-blue-700 shadow-sm">
          <span className="absolute h-7 w-7 animate-ping rounded-full bg-blue-300/20" />
          <Radar className="relative h-3.5 w-3.5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <p className="truncate text-[11px] font-semibold text-slate-800">
              {statusText}
            </p>
            <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full border border-blue-100 bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
              <Sparkles className="h-2.5 w-2.5" />
              Live lookup
            </span>
          </div>

          <div className="mt-2 grid gap-1.5">
            <div className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-2">
              <span className="text-[10px] font-medium text-slate-400">Phone</span>
              <EnrichmentSkeletonLine className="w-32 max-w-full" />
            </div>
            <div className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-2">
              <span className="text-[10px] font-medium text-slate-400">Email</span>
              <EnrichmentSkeletonLine className="w-40 max-w-full" delay="120ms" />
            </div>
            <div className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-2">
              <span className="text-[10px] font-medium text-slate-400">Match</span>
              <EnrichmentSkeletonLine className="w-24 max-w-full" delay="240ms" />
            </div>
          </div>

          <div className="mt-2">
            <ContactProviderProgress
              personIndex={personIndex}
              isLoading
              enrichmentResults={enrichmentResults}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface DetailPanelContactsProps {
  restaurant: Restaurant;
  allPeople: Person[];
  lookupLimitReached?: boolean;
  onLookupComplete?: (lookupCount: number) => void;
  userEnrichedNames: Set<string>;
  contactEnrichmentTier?: "basic" | "pro" | "team" | "trial" | "free" | null;
}

export function DetailPanelContacts({
  restaurant,
  allPeople,
  lookupLimitReached,
  onLookupComplete,
  userEnrichedNames,
  contactEnrichmentTier,
}: DetailPanelContactsProps) {
  const router = useRouter();
  const [searchingContacts, setSearchingContacts] = useState<Set<number>>(
    new Set()
  );
  const [searchErrors, setSearchErrors] = useState<Map<number, string>>(
    new Map()
  );
  const [contactOverrides, setContactOverrides] = useState<
    Map<number, Partial<Person>>
  >(new Map());
  const [enrichmentResults, setEnrichmentResults] = useState<
    Map<number, ContactEnrichmentResult>
  >(new Map());

  if (allPeople.length === 0) {
    // Hide the section entirely when there are no contacts — the empty
    // state was reading as a failure to users on every pre-open lead.
    return null;
  }

  const handleContactEnrichment = async (personIndex: number) => {
    const person = allPeople[personIndex];
    if (!person || !restaurant || searchingContacts.has(personIndex)) return;
    if (lookupLimitReached) return;
    if (contactEnrichmentTier === "free" || !contactEnrichmentTier) {
      toast({
        title: "Upgrade required",
        description: "Contact enrichment is available on Pro and Team plans.",
        actionLabel: "Upgrade plan",
        onAction: () => router.push("/pricing"),
      });
      return;
    }

    setSearchingContacts((prev) => new Set(prev).add(personIndex));
    setSearchErrors((prev) => {
      const next = new Map(prev);
      next.delete(personIndex);
      return next;
    });

    try {
      const supabase = getSupabaseClient();
      const session = supabase
        ? (await supabase.auth.getSession()).data.session
        : null;
      const accessToken = session?.access_token;

      const result = await enrichContact(
        {
          restaurantId: restaurant.id,
          personName: person.name,
        },
        accessToken
      );

      setEnrichmentResults((prev) => {
        const next = new Map(prev);
        next.set(personIndex, result);
        return next;
      });
      setContactOverrides((prev) => {
        const next = new Map(prev);
        next.set(personIndex, {
          phone: result.phone,
          email: result.email,
          phone_type: result.phone_type,
          carrier: result.carrier,
          carrier_type: result.carrier_type,
          sources: result.sources,
          confidence: result.confidence,
          retrieved_at: result.retrieved_at,
          verification_grade: result.verification_grade ?? undefined,
          provider_agreement: result.provider_agreement,
        });
        return next;
      });
      onLookupComplete?.(result.lookupCount ?? 0);
    } catch (err) {
      console.error("Contact enrichment error:", err);
      if (err instanceof ContactEnrichmentUpgradeRequiredError) {
        toast({
          title: "Upgrade required",
          description: "Contact enrichment is available on Pro and Team plans.",
          actionLabel: "Upgrade plan",
          onAction: () => router.push("/pricing"),
        });
        return;
      }
      const isLimitReached = err instanceof LookupLimitError;
      setSearchErrors((prev) => {
        const next = new Map(prev);
        next.set(
          personIndex,
          isLimitReached
            ? "Phone lookup limit reached"
            : "Enrichment failed \u2014 try again later."
        );
        return next;
      });
      if (isLimitReached) {
        onLookupComplete?.((err as LookupLimitError).lookupCount);
      }
    } finally {
      setSearchingContacts((prev) => {
        const next = new Set(prev);
        next.delete(personIndex);
        return next;
      });
    }
  };

  return (
    <div className="px-3 md:px-4">
      <h3 className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 mb-2">
        <Users className="w-3.5 h-3.5" />
        Contacts ({allPeople.length})
      </h3>

      <div className="space-y-1.5">
        {allPeople.slice(0, 6).map((person, idx) => {
          const overrides = contactOverrides.get(idx);
          const mergedPerson = overrides
            ? { ...person, ...overrides }
            : person;
          const primaryPhone = getPrimaryPhone(mergedPerson);
          const phoneDisplay = formatPhoneForDisplay(primaryPhone);
          const phoneHref = formatPhoneForTel(primaryPhone);
          const primaryEmail = getPrimaryEmail(mergedPerson);
          const confidence = typeof mergedPerson.confidence === "number" ? mergedPerson.confidence : undefined;
          const confidencePercent =
            confidence !== undefined ? Math.round(confidence * 100) : null;
          const isLoading = searchingContacts.has(idx);
          const vGrade = mergedPerson.verification_grade ?? null;
          const confidenceLabel = getConfidenceLabel(confidence, vGrade);
          const isVerified = vGrade === "A" || vGrade === "B";
          const lastEnrichedAt = mergedPerson.retrieved_at
            ? formatDate(mergedPerson.retrieved_at)
            : null;
          const hasBeenEnriched = Boolean(mergedPerson.retrieved_at);
          const isUserEnriched = userEnrichedNames.has(person.name) || contactOverrides.has(idx);
          const isEnriched = hasBeenEnriched && isUserEnriched;
          const hasDirectContact = Boolean(phoneDisplay || primaryEmail);
          const hasConfidenceValue =
            confidencePercent !== null &&
            (confidencePercent > 0 || hasDirectContact);
          const statusText = isLoading
            ? "Finding contact details..."
            : hasDirectContact
              ? "Direct contact available"
              : isEnriched && !primaryPhone && !primaryEmail
                ? "No direct contact details found."
                : "Not enriched yet.";

          return (
            <div
              key={idx}
              className="rounded-lg border border-gray-200 bg-white px-2.5 py-2.5"
            >
              <div className="flex items-start gap-2.5">
                {/* Avatar */}
                <div
                  className={cn(
                    "mt-0.5 h-8 w-8 flex-shrink-0 rounded-full text-xs font-semibold text-white flex items-center justify-center",
                    getAvatarColor(person.name)
                  )}
                >
                  {getInitials(person.name)}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-medium text-xs text-gray-900 truncate">
                      {person.name}
                    </div>
                    {!isEnriched && (
                      <button
                        onClick={() => handleContactEnrichment(idx)}
                        disabled={isLoading || !!lookupLimitReached}
                        className="flex-shrink-0 inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 transition-all hover:from-blue-100 hover:to-indigo-100 disabled:opacity-50"
                        title={
                          contactEnrichmentTier === "free" ||
                          !contactEnrichmentTier
                            ? "Upgrade to reveal contact info"
                            : lookupLimitReached
                              ? "Monthly enrichment limit reached"
                              : "Find phone and email"
                        }
                      >
                        {isLoading ? (
                          <EnrichmentLoadingGlyph />
                        ) : (
                          <>
                            <Phone className="h-3 w-3" />
                            <Mail className="h-3 w-3" />
                          </>
                        )}
                        {isLoading ? "Enriching..." : "Enrich"}
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-500 truncate mt-0.5">
                    {normalizePersonRole(mergedPerson).join(", ")}
                    {mergedPerson.address && ` · ${mergedPerson.address}`}
                  </div>

                  {isLoading ? (
                    <ContactEnrichmentLoadingPanel
                      personIndex={idx}
                      enrichmentResults={enrichmentResults}
                      statusText={statusText}
                    />
                  ) : hasDirectContact ? (
                    <div className="mt-1.5 rounded-md border border-gray-200 bg-gray-50 px-2 py-1.5">
                      <div className="grid grid-cols-[70px_1fr] gap-x-2 gap-y-1 text-[11px]">
                        {phoneDisplay && (
                          <>
                            <span className="text-gray-500">Phone</span>
                            <div className="min-w-0">
                              {phoneHref ? (
                                <a
                                  href={`tel:${phoneHref}`}
                                  className="font-medium text-blue-700 hover:underline"
                                  title={`Call ${phoneDisplay}`}
                                >
                                  {phoneDisplay}
                                </a>
                              ) : null}
                            </div>
                          </>
                        )}

                        {primaryEmail && (
                          <>
                            <span className="text-gray-500">Email</span>
                            <div className="min-w-0">
                              <a
                                href={`mailto:${primaryEmail}`}
                                className="truncate text-blue-700 hover:underline"
                              >
                                {primaryEmail}
                              </a>
                            </div>
                          </>
                        )}

                        {hasConfidenceValue && (
                          <>
                            <span className="text-gray-500">Confidence</span>
                            <div className="min-w-0 flex items-center gap-1.5">
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                  isVerified
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : getConfidenceClasses(confidence || 0)
                                )}
                              >
                                {isVerified && (
                                  <ShieldCheck className="h-2.5 w-2.5 mr-0.5" />
                                )}
                                {`${confidencePercent}% ${confidenceLabel}`}
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  ) : null}

                  {/* Enriched but no contact — compact message */}
                  {isEnriched && !hasDirectContact && !isLoading && (
                    <p className="mt-1.5 text-[11px] text-gray-400 italic">
                      No direct contact found{lastEnrichedAt ? ` · ${lastEnrichedAt}` : ""}
                    </p>
                  )}

                  {searchErrors.has(idx) && (
                    <p className="mt-1 text-[11px] text-red-600">
                      {searchErrors.get(idx)}
                    </p>
                  )}
                  {!searchErrors.has(idx) && isEnriched && hasDirectContact && !isLoading && lastEnrichedAt && (
                    <p className="mt-1 text-[11px] text-gray-400">
                      Updated {lastEnrichedAt}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {allPeople.length > 6 && (
          <p className="text-[11px] text-gray-400 text-center">
            +{allPeople.length - 6} more
          </p>
        )}
      </div>
    </div>
  );
}
