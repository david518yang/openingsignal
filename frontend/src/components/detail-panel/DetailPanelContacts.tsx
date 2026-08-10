"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Restaurant,
  enrichContact,
  ContactEnrichmentResult,
  LookupLimitError,
  ContactEnrichmentUpgradeRequiredError,
  ContactEnrichmentTimeoutError,
} from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  enrichmentNamesLikelyMatch,
  hasSavedDirectContact,
  normalizeEnrichmentName,
  normalizeEnrichmentSources,
  type UserContactEnrichment,
} from "@/lib/contact-enrichment-access";
import { hasVerifiedGoogleMapsPlace } from "@/lib/location-quality";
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
  type ProviderStatus,
  type ProviderIndicator,
} from "./helpers";
import { Phone, Mail, Loader2, Users, Check, Minus, ShieldCheck, SearchX } from "lucide-react";

/* ── Provider progress indicator ── */

const PROVIDER_DEFS: { id: string; label: string }[] = [
  { id: "pdl", label: "PDL" },
  { id: "searchbug", label: "SearchBug" },
  { id: "verify", label: "Verify" },
];

function ProviderDot({ status }: { status: ProviderStatus }) {
  if (status === "found") {
    return (
      <span className="flex h-[6px] w-[6px] items-center justify-center rounded-full bg-emerald-400 transition-colors duration-300">
        <Check className="h-[4px] w-[4px] text-white" strokeWidth={3} />
      </span>
    );
  }
  if (status === "not_found") {
    return (
      <span className="flex h-[6px] w-[6px] items-center justify-center rounded-full bg-gray-300 transition-colors duration-300">
        <Minus className="h-[4px] w-[4px] text-gray-500" strokeWidth={3} />
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="h-[6px] w-[6px] rounded-full bg-red-400 transition-colors duration-300" />
    );
  }
  // pending or checking
  return (
    <span
      className={cn(
        "h-[6px] w-[6px] rounded-full border border-gray-300 transition-colors duration-300",
        status === "checking" && "animate-pulse border-blue-300 bg-blue-50"
      )}
    />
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
        "flex items-center gap-3 mt-1.5 transition-opacity duration-500",
        visible ? "opacity-100" : "opacity-0"
      )}
    >
      {providers.map((p) => (
        <span key={p.id} className="flex items-center gap-1">
          <ProviderDot status={p.status} />
          <span className="text-[10px] text-gray-400 select-none">{p.label}</span>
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
            label: "PDL",
            status: sources.has("pdl") ? "found" : "not_found",
          },
          {
            id: "searchbug",
            label: "SearchBug",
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
  personKey,
  isLoading,
  enrichmentResults,
}: {
  personKey: string;
  isLoading: boolean;
  enrichmentResults: Map<string, ContactEnrichmentResult>;
}) {
  const result = enrichmentResults.get(personKey) ?? null;
  const { providers, visible } = useProviderProgress(isLoading, result);
  return <ProviderProgressRow providers={providers} visible={visible} />;
}

interface DetailPanelContactsProps {
  restaurant: Restaurant;
  allPeople: Person[];
  lookupLimitReached?: boolean;
  onLookupComplete?: (lookupCount: number) => void;
  userContactEnrichments: Map<string, UserContactEnrichment>;
  contactEnrichmentTier?: "basic" | "pro" | "max" | "team" | "trial" | "admin" | "free" | null;
}

function getPersonKey(restaurantId: string | number, person: Person, index: number): string {
  const normalizedName = normalizeEnrichmentName(person.name);
  return `${restaurantId}:${normalizedName || `person-${index}`}:${index}`;
}

function mergeSavedAccess(person: Person, savedAccess?: UserContactEnrichment): Person {
  if (!savedAccess || !hasSavedDirectContact(savedAccess)) return person;
  const confidence =
    typeof savedAccess.confidence === "number"
      ? savedAccess.confidence
      : typeof savedAccess.confidence === "string"
        ? Number(savedAccess.confidence)
        : undefined;

  return {
    ...person,
    phone: savedAccess.phone ?? person.phone ?? null,
    email: savedAccess.email ?? person.email ?? null,
    phone_type: savedAccess.phone_type ?? person.phone_type ?? null,
    carrier: savedAccess.carrier ?? person.carrier ?? null,
    carrier_type: savedAccess.carrier_type ?? person.carrier_type ?? null,
    sources: normalizeEnrichmentSources(savedAccess.sources),
    confidence: Number.isFinite(confidence) ? confidence : person.confidence,
    retrieved_at: savedAccess.retrieved_at ?? person.retrieved_at ?? null,
    verification_grade: savedAccess.verification_grade ?? person.verification_grade ?? null,
    provider_agreement: savedAccess.provider_agreement ?? person.provider_agreement,
  };
}

function hasProviderEnrichment(person: Person): boolean {
  if (person.retrieved_at) return true;
  return Boolean(
    person.sources?.some((source) =>
      ["pdl", "searchbug", "trestle_verified"].includes(String(source).toLowerCase())
    )
  );
}

function hideProviderContact(person: Person): Person {
  return {
    ...person,
    phone: null,
    email: null,
    phone_type: null,
    carrier: null,
    carrier_type: null,
    sources: [],
    confidence: undefined,
    retrieved_at: null,
    verification_grade: null,
    provider_agreement: undefined,
  };
}

function isRenderablePhone(value: unknown): boolean {
  if (typeof value === "string") return Boolean(value.trim());
  if (value && typeof value === "object") {
    const number = (value as { number?: unknown }).number;
    return typeof number === "string" && Boolean(number.trim());
  }
  return false;
}

// Mirrors the two places EvidenceFeed renders a business phone below this
// section: the Business Details card (restaurant.phone_numbers) and the
// verified Google Maps card. "Try the business phone below" must only appear
// when one of those will actually be on the page.
function restaurantHasBusinessPhone(restaurant: Restaurant): boolean {
  if (
    Array.isArray(restaurant.phone_numbers) &&
    restaurant.phone_numbers.some(isRenderablePhone)
  ) {
    return true;
  }
  const evidence =
    restaurant.evidence && typeof restaurant.evidence === "object"
      ? (restaurant.evidence as Record<string, unknown>)
      : null;
  const gmaps =
    evidence?.google_maps && typeof evidence.google_maps === "object"
      ? (evidence.google_maps as Record<string, unknown>)
      : null;
  if (!gmaps || !hasVerifiedGoogleMapsPlace(gmaps)) return false;
  return isRenderablePhone(
    gmaps.phone_number ?? gmaps.formatted_phone_number ?? gmaps.phone
  );
}

function findSavedAccessForPerson(
  person: Person,
  userContactEnrichments: Map<string, UserContactEnrichment>
): UserContactEnrichment | undefined {
  const exact = userContactEnrichments.get(normalizeEnrichmentName(person.name));
  if (exact) return exact;

  for (const row of Array.from(userContactEnrichments.values())) {
    if (enrichmentNamesLikelyMatch(row.person_name, person.name)) {
      return row;
    }
  }

  return undefined;
}

export function DetailPanelContacts({
  restaurant,
  allPeople,
  lookupLimitReached,
  onLookupComplete,
  userContactEnrichments,
  contactEnrichmentTier,
}: DetailPanelContactsProps) {
  const router = useRouter();
  const [searchingContacts, setSearchingContacts] = useState<Set<string>>(
    new Set()
  );
  const [searchErrors, setSearchErrors] = useState<Map<string, string>>(
    new Map()
  );
  const [contactOverrides, setContactOverrides] = useState<
    Map<string, Partial<Person>>
  >(new Map());
  const [enrichmentResults, setEnrichmentResults] = useState<
    Map<string, ContactEnrichmentResult>
  >(new Map());
  const hasBusinessPhone = restaurantHasBusinessPhone(restaurant);

  if (allPeople.length === 0) {
    // Hide the section entirely when there are no contacts — the empty
    // state was reading as a failure to users on every pre-open lead.
    return null;
  }

  const handleContactEnrichment = async (personIndex: number, personKey: string) => {
    const person = allPeople[personIndex];
    if (!person || !restaurant || searchingContacts.has(personKey)) return;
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

    setSearchingContacts((prev) => new Set(prev).add(personKey));
    setSearchErrors((prev) => {
      const next = new Map(prev);
      next.delete(personKey);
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
        next.set(personKey, result);
        return next;
      });
      setContactOverrides((prev) => {
        const next = new Map(prev);
        next.set(personKey, {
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
      const foundDirectContact = Boolean(result.has_direct_contact || result.phone || result.email);
      if (foundDirectContact) {
        toast.success({
          title: "Contact details found",
          description: `${person.name} now has unlocked phone or email details.`,
        });
      }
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
      const isTimeout = err instanceof ContactEnrichmentTimeoutError;
      setSearchErrors((prev) => {
        const next = new Map(prev);
        next.set(
          personKey,
          isLimitReached
            ? "Phone lookup limit reached"
            : isTimeout
              ? "Enrichment is taking too long. Try again."
              : "Enrichment failed - try again later."
        );
        return next;
      });
      if (isLimitReached) {
        onLookupComplete?.((err as LookupLimitError).lookupCount);
      }
    } finally {
      setSearchingContacts((prev) => {
        const next = new Set(prev);
        next.delete(personKey);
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
          const personKey = getPersonKey(restaurant.id, person, idx);
          const savedAccess = findSavedAccessForPerson(person, userContactEnrichments);
          const hasSavedAccess = Boolean(savedAccess && hasSavedDirectContact(savedAccess));
          const overrides = contactOverrides.get(personKey);
          const hasSessionAccess = Boolean(overrides);
          const accessMergedPerson = mergeSavedAccess(person, savedAccess);
          const mergedPerson =
            hasProviderEnrichment(person) && !hasSavedAccess && !hasSessionAccess
              ? hideProviderContact(accessMergedPerson)
              : overrides
                ? { ...accessMergedPerson, ...overrides }
                : accessMergedPerson;
          const primaryPhone = getPrimaryPhone(mergedPerson);
          const phoneDisplay = formatPhoneForDisplay(primaryPhone);
          const phoneHref = formatPhoneForTel(primaryPhone);
          const primaryEmail = getPrimaryEmail(mergedPerson);
          const confidence = typeof mergedPerson.confidence === "number" ? mergedPerson.confidence : undefined;
          const confidencePercent =
            confidence !== undefined ? Math.round(confidence * 100) : null;
          const isLoading = searchingContacts.has(personKey);
          const vGrade = mergedPerson.verification_grade ?? null;
          const confidenceLabel = getConfidenceLabel(confidence, vGrade);
          const isVerified = vGrade === "A" || vGrade === "B";
          const lastEnrichedAt = mergedPerson.retrieved_at
            ? formatDate(mergedPerson.retrieved_at)
            : null;
          const hasBeenEnriched = Boolean(mergedPerson.retrieved_at);
          const isUserEnriched = hasSavedAccess || hasSessionAccess;
          const hasDirectContact = Boolean(phoneDisplay || primaryEmail);
          const isEnriched = isUserEnriched && (hasBeenEnriched || hasDirectContact);
          const noDirectContactFound = isEnriched && !hasDirectContact && !isLoading;
          const hasConfidenceValue =
            confidencePercent !== null &&
            (confidencePercent > 0 || hasDirectContact);
          const personSourceUrl =
            typeof mergedPerson.source_url === "string" &&
            /^https?:\/\//i.test(mergedPerson.source_url)
              ? mergedPerson.source_url
              : null;
          const personSourceTitle = mergedPerson.source_title?.trim() || null;
          const statusText = isLoading
            ? "Finding contact details..."
            : hasDirectContact
              ? "Direct contact available"
              : isEnriched && !primaryPhone && !primaryEmail
                ? "No direct contact details found."
                : "Not enriched yet.";

          return (
            <div
              key={personKey}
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
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-xs font-medium text-gray-900">
                        {person.name}
                      </span>
                      {noDirectContactFound && (
                        <span
                          className="flex-shrink-0 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-500"
                          title={
                            lastEnrichedAt
                              ? `Searched on ${lastEnrichedAt}. No phone or email was published for this person.`
                              : "Searched. No phone or email was published for this person."
                          }
                        >
                          <SearchX className="h-2.5 w-2.5" />
                          Searched — none published
                        </span>
                      )}
                    </div>
                    {!isEnriched && (
                      <button
                        onClick={() => handleContactEnrichment(idx, personKey)}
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
                          <Loader2 className="h-3 w-3 animate-spin" />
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
                    {typeof (mergedPerson as { contact_role_note?: unknown }).contact_role_note === "string" &&
                      (mergedPerson as { contact_role_note?: string }).contact_role_note ? (
                        <span className="block text-[10px] text-gray-400">
                          {String((mergedPerson as { contact_role_note?: string }).contact_role_note)
                            .replace(/_/g, " ")}
                        </span>
                      ) : null}
                    {mergedPerson.address && ` · ${mergedPerson.address}`}
                  </div>
                  {personSourceUrl && personSourceTitle ? (
                    <a
                      href={personSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 block truncate text-[11px] text-blue-600 hover:underline"
                      title={`Open source page: ${personSourceUrl}`}
                    >
                      {personSourceTitle}
                    </a>
                  ) : null}

                  {/* Contact grid — only when loading or actual contact found */}
                  {(isLoading || hasDirectContact) && (
                  <div className="mt-1.5 rounded-md border border-gray-200 bg-gray-50 px-2 py-1.5">
                    <div className="grid grid-cols-[70px_1fr] gap-x-2 gap-y-1 text-[11px]">
                      {(isLoading || phoneDisplay) && (
                        <>
                          <span className="text-gray-500">Phone</span>
                          <div className="min-w-0">
                            {isLoading ? (
                              <div className="h-3.5 w-32 animate-pulse rounded bg-gray-200" />
                            ) : phoneDisplay && phoneHref ? (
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

                      {(isLoading || primaryEmail) && (
                        <>
                          <span className="text-gray-500">Email</span>
                          <div className="min-w-0">
                            {isLoading ? (
                              <div className="h-3.5 w-40 animate-pulse rounded bg-gray-200" />
                            ) : primaryEmail ? (
                              <a
                                href={`mailto:${primaryEmail}`}
                                className="truncate text-blue-700 hover:underline"
                              >
                                {primaryEmail}
                              </a>
                            ) : null}
                          </div>
                        </>
                      )}

                      {(isLoading || hasConfidenceValue) && (
                        <>
                          <span className="text-gray-500">Confidence</span>
                          <div className="min-w-0 flex items-center gap-1.5">
                            {isLoading ? (
                              <div className="h-3.5 w-24 animate-pulse rounded bg-gray-200" />
                            ) : (
                              <>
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
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                  )}

                  {/* Enriched but no contact. "Checked <date>" on its own read
                      as a bare fact with no verdict; say what the check
                      concluded. Only point at the business phone when one is
                      actually rendered further down the panel. */}
                  {noDirectContactFound && (
                    <p className="mt-1.5 text-[11px] text-gray-400">
                      No phone or email published for this person
                      {lastEnrichedAt ? ` as of ${lastEnrichedAt}` : ""}.
                      {hasBusinessPhone
                        ? " Try the business phone below."
                        : " This check did not use an enrichment credit."}
                    </p>
                  )}

                  {searchErrors.has(personKey) && (
                    <p className="mt-1 text-[11px] text-red-600">
                      {searchErrors.get(personKey)}
                    </p>
                  )}
                  {!searchErrors.has(personKey) && isLoading && (
                    <>
                      <p className="mt-1 text-[11px] text-gray-500">
                        {statusText}
                      </p>
                      <ContactProviderProgress
                        personKey={personKey}
                        isLoading={isLoading}
                        enrichmentResults={enrichmentResults}
                      />
                    </>
                  )}
                  {!searchErrors.has(personKey) && isEnriched && hasDirectContact && !isLoading && lastEnrichedAt && (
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
