"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Restaurant,
  enrichContact,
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
} from "./helpers";
import { Phone, Mail, Loader2, Users } from "lucide-react";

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

  if (allPeople.length === 0) {
    return (
      <div className="px-3 md:px-4">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-2">
          <Users className="w-3.5 h-3.5" />
          Contacts
        </h3>
        <p className="text-xs text-muted-foreground/70 italic">
          No contacts found yet.
        </p>
      </div>
    );
  }

  const handleContactEnrichment = async (personIndex: number) => {
    const person = allPeople[personIndex];
    if (!person || !restaurant || searchingContacts.has(personIndex)) return;
    if (lookupLimitReached) return;
    if (contactEnrichmentTier === "basic" || contactEnrichmentTier === "free") {
      toast({
        title: "This is a Pro feature",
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
        });
        return next;
      });
      onLookupComplete?.(result.lookupCount ?? 0);
    } catch (err) {
      console.error("Contact enrichment error:", err);
      if (err instanceof ContactEnrichmentUpgradeRequiredError) {
        toast({
          title: "This is a Pro feature",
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
          const confidenceLabel = getConfidenceLabel(confidence);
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
                          contactEnrichmentTier === "basic" ||
                          contactEnrichmentTier === "free"
                            ? "Upgrade to Pro to reveal contact info"
                            : lookupLimitReached
                              ? "Phone lookup limit reached"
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
                    {mergedPerson.address && ` · ${mergedPerson.address}`}
                  </div>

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
                          <div className="min-w-0">
                            {isLoading ? (
                              <div className="h-3.5 w-24 animate-pulse rounded bg-gray-200" />
                            ) : (
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                  getConfidenceClasses(confidence || 0)
                                )}
                              >
                                {`${confidencePercent}% ${confidenceLabel}`}
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                  )}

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
                  {!searchErrors.has(idx) && isLoading && (
                    <p className="mt-1 text-[11px] text-gray-500">
                      {statusText}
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
