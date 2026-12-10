"use client";

import React, { memo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Restaurant,
  enrichContact,
  ContactEnrichmentResult,
  LookupLimitError,
  ContactEnrichmentUpgradeRequiredError,
  ContactEnrichmentTimeoutError,
  ContactEnrichmentUnavailableError,
} from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";
import { trackEvent } from "@/lib/mixpanel";
import {
  enrichmentNamesLikelyMatch,
  hasSavedDirectContact,
  normalizeEnrichmentName,
  normalizeEnrichmentSources,
  savedContactLists,
  type UserContactEnrichment,
} from "@/lib/contact-enrichment-access";
import { hasVerifiedGoogleMapsPlace } from "@/lib/location-quality";
import { faviconUrlForHost } from "@/lib/article-source";
import { contactRolePresentation, contactSourceLabel, plainContactSource, sourceWord } from "@/lib/contact-presentation";
import { attributeContacts, contactKey, type ContactSource } from "@/lib/contact-attribution";
import { orderBestPhoneFirst, savedPhoneNotes } from "@/lib/best-phone";
import { customerSourceUrl, linkableUrl, personDisplaySources } from "@/lib/customer-source-links";
import { cardSourceLine, type CardSourceLine } from "@/lib/contact-card-facts";
import { contactLineParts, type ContactLineParts } from "@/lib/contact-type";
import type { ContactFrom } from "@/lib/contact-roles";
import { contactQuality, leadContactStatus } from "@/lib/contact-quality";
import { isOrganizationContact } from "@/lib/person-contacts";
import { getContactCardPresentation } from "@/lib/contact-card-presentation";
import { resolveVerifiedLeadWebsites } from "@/lib/web-presence-resolved";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/sonner";
import {
  Person,
  getPrimaryPhone,
  getPrimaryEmail,
  formatPhoneForDisplay,
  formatPhoneForTel,
  formatDate,
  getInitials,
  getAvatarColor,
  getConfidenceLabel,
  type ProviderStatus,
  type ProviderIndicator,
} from "./helpers";
import {
  businessLineDisplay,
  getBusinessLines,
  heldPeopleRows,
  personFrom,
  personRoleDisplay,
  type BusinessLine,
  type HeldPersonRow,
} from "./contactPanelModel";
import { Phone, Mail, Loader2, Users, Building2, Check, Minus, ShieldCheck, SearchX, ChevronDown } from "lucide-react";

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
            status:
              sources.has("searchbug") || sources.has("searchbug_unverified")
                ? "found"
                : "not_found",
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

/**
 * Collapse an explicitly named public channel whose every citation is already
 * visible on its person card, so one number never renders twice under two
 * different labels. A channel with no citation of its own carries only the
 * person's provenance, which that card already shows.
 */
function isNamedLineAlreadyVisible(line: BusinessLine, visiblePeople: Person[]): boolean {
  if (line.companies?.length) return false;

  if (!line.names.length) return false;
  const channelKey = (kind: string, value: string) => kind === "phone" ? formatPhoneForTel(value) : value.toLowerCase().trim();
  const sameSource = (a: ContactSource, b: ContactSource) => a.url ? b.url === a.url : !b.url && b.label.trim().toLowerCase() === a.label.trim().toLowerCase();

  return visiblePeople.some(person => {
    if (hasProviderEnrichment(person) || !line.names.some(name => normalizeEnrichmentName(name) === normalizeEnrichmentName(person.name))) return false;
    const contacts = attributeContacts({phone_numbers: person.phone_numbers || [], emails: person.emails || []});

    return contacts.some(contact => contact.kind === line.kind && channelKey(contact.kind, contact.value) === channelKey(line.kind, line.value)
      && line.sources.every(source => contact.sources.some(candidate => sameSource(source, candidate))));
  });
}

function SourceFavicon({ url }: { url: string }) {
  let host: string | null = null;

  try { host = new URL(url).hostname; } catch { /* unlinked */ }

  const icon = host ? faviconUrlForHost(host) : null;

  if (!icon) return null;

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={icon} alt="" className="mr-1 inline-block h-3 w-3 flex-shrink-0 rounded-[2px] object-contain align-[-2px]" />;
}

/**
 * "Source: Health permit", linked to the record when one was stored. The same
 * word the line captions and the status line use for "where did this come from".
 */
function FromSource({ from }: { from: ContactFrom }) {
  return (
    <>
      {"Source: "}
      {linkableUrl(from.url) ? (
        <a href={from.url!} target="_blank" rel="noopener noreferrer"
          className="underline decoration-gray-300 underline-offset-2 hover:text-gray-700"><SourceFavicon url={from.url!} />{from.label}</a>
      ) : from.label}
    </>
  );
}

/**
 * "Owner phone · Source: Business filing": what the line reaches and where it
 * came from, with the source word linked to its record when one was stored.
 * A caption on a person card whose source line already cites the channel's
 * page keeps only the title.
 */
function ContactLineCaption({ parts, from, className, showSource = true }: {
  parts: ContactLineParts; from?: ContactFrom | null; className?: string; showSource?: boolean;
}) {
  return (
    <span className={className}>
      {parts.title}
      {showSource && (from || parts.source) && (
        <span className="font-normal text-gray-500">
          {parts.title ? " · " : ""}
          {from ? <FromSource from={from} /> : `Source: ${sourceWord(String(parts.source), parts.sourceUrl)}`}
        </span>
      )}
    </span>
  );
}

/**
 * The card's one citation line: each source page once, with its favicon and
 * site name. Label-only provenance shows as plain text.
 */
function SourceLine({ line, className }: { line: CardSourceLine; className?: string }) {
  if (!line.sources.length) return null;

  return (
    <p className={cn("min-w-0 text-[10.5px] text-gray-500", className)}>
      {line.sources.length > 1 ? "Sources: " : "Source: "}
      {line.sources.map((source, index) => (
        <React.Fragment key={`${source.url || source.label}-${index}`}>
          {index > 0 && <span className="mx-1 text-gray-300">|</span>}
          {linkableUrl(source.url) ? (
            <a href={source.url!} target="_blank" rel="noopener noreferrer"
              className="underline decoration-gray-300 underline-offset-2 hover:text-gray-700"><SourceFavicon url={source.url!} />{source.label}</a>
          ) : <span>{source.label}</span>}
        </React.Fragment>
      ))}
    </p>
  );
}

/** One held person: who they are, their listed role, and the source. No Enrich. */
function HeldPersonCard({ row }: { row: HeldPersonRow }) {
  return (
    <div className={cn("rounded-lg border border-gray-200 px-2.5 py-2", row.thirdParty ? "bg-gray-50" : "bg-white")}>
      <div className="flex min-w-0 items-center gap-1.5">
        {row.isOrganization && <Building2 className="h-3 w-3 flex-shrink-0 text-slate-500" aria-label="Organization contact" />}
        <span className="truncate text-xs text-gray-900">{row.name}</span>
      </div>
      {row.role.label && <div className={cn("mt-0.5 text-[11px] font-medium", row.role.external ? "text-amber-800" : "text-gray-700")}>{row.role.label}</div>}
      {row.role.listedAs && <p className="text-[10.5px] text-gray-500">Listed as: {row.role.listedAs}</p>}
      {row.role.note && <p className="text-[10.5px] text-amber-800">{row.role.note}</p>}
      {row.from && <p className="mt-0.5 truncate text-[10.5px] text-gray-500"><FromSource from={row.from} /></p>}
    </div>
  );
}

/**
 * A small phone or envelope mark before a contact value. The best phone of a
 * lookup gets a filled emerald disc instead of the plain gray mark.
 */
function ChannelIcon({ kind, best = false }: { kind: "phone" | "email"; best?: boolean }) {
  const Icon = kind === "phone" ? Phone : Mail;

  if (best) {
    return (
      <span className="inline-flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-emerald-600"
        role="img" aria-label="Best number" title="Best number" data-best-phone="true">
        <Phone className="h-2.5 w-2.5 text-white" aria-hidden="true" />
      </span>
    );
  }

  return <Icon className="h-3 w-3 flex-shrink-0 text-gray-400" aria-hidden="true" />;
}

/** A phone or email as a tel:/mailto: link with its channel mark. */
function ContactLink({ kind, value, best }: { kind: "phone" | "email"; value: string; best: boolean }) {
  return (
    <a href={kind === "phone" ? `tel:${formatPhoneForTel(value)}` : `mailto:${value}`}
      className="flex min-w-0 items-center gap-1 text-blue-600 hover:underline">
      <ChannelIcon kind={kind} best={best} />
      <span className="truncate">{kind === "phone" ? formatPhoneForDisplay(value) : value}</span>
    </a>
  );
}

function BusinessLineRow({ line, website, ownerNames }: { line: BusinessLine; website?: string | string[] | null; ownerNames: string[] }) {
  const display = businessLineDisplay(line, { website, ownerNames });
  const parts = display.parts;

  const sources = cardSourceLine(line.sources.map(source => ({
    label: contactSourceLabel(source), url: source.url,
  })));

  // The caption's source word links to the record; only further distinct pages need their own line.
  const fromUrl = customerSourceUrl(display.from?.url);

  const from = display.from && !display.from.url && sources.linked
    ? { ...display.from, url: sources.sources[0].url }
    : display.from;

  const more = { ...sources, sources: sources.sources.filter(source => source.url && source.url !== (from?.url ?? fromUrl)) };

  return (
    <div className="rounded-lg border border-gray-200 bg-white px-2.5 py-2">
      {line.names.length > 0 && (
        <p className="mb-0.5 text-xs text-gray-900">{line.names.join(" · ")}</p>
      )}
      {!!line.companies?.length && (
        <p className="mb-0.5 text-xs text-gray-900">{line.companies.join(" · ")}</p>
      )}
      <ContactLineCaption parts={parts} from={from}
        className={cn("mb-1 block text-[11px] font-medium", display.external ? "text-amber-800" : "text-gray-700")} />
      {display.note && <p className="mb-1 text-[10.5px] text-amber-800">{display.note}</p>}
      <a href={line.href} className={cn(
        "flex min-w-0 items-center gap-1 text-xs text-blue-600 hover:underline",
        line.kind === "phone" && "tabular-nums"
      )}>
        <ChannelIcon kind={line.kind} />
        <span className="truncate">{line.value}</span>
      </a>
      {more.sources.length > 0 && <SourceLine line={more} className="mt-1" />}
    </div>
  );
}

interface DetailPanelContactsProps {
  restaurant: Restaurant;
  allPeople: Person[];
  lookupLimitReached?: boolean;
  onLookupComplete?: (lookupCount: number) => void;
  onEnrichmentResult?: (personName: string, result: ContactEnrichmentResult) => void;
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
    unverified_possible_match:
      savedAccess.unverified_possible_match ?? person.unverified_possible_match,
    ...withSavedLists(person, savedAccess),
  };
}

/** Adds every phone and email of an unlocked lookup to the person's lists. */
function withSavedLists(person: Person, saved: { phones?: unknown; emails?: unknown; sources?: unknown }) {
  const lists = savedContactLists(saved);

  return {
    phone_numbers: [...(person.phone_numbers || []), ...lists.phone_numbers],
    emails: [...(person.emails || []), ...lists.emails],
  };
}

// Markers that mean a contact's phone/email came from a paid provider lookup
// (possibly performed by ANOTHER user and cached on the restaurant record).
// Those must never render for free — the current user unlocks them with an
// enrichment credit, which then loads the cached value instead of re-querying
// SearchBug/PDL.
const PROVIDER_SOURCE_MARKERS = new Set([
  "pdl",
  "searchbug",
  "trestle_verified",
  "provider_lookup",
  "peopledatalabs",
]);

function hasProviderEnrichment(person: Person): boolean {
  if (person.retrieved_at) return true;
  const markers = [...(person.sources ?? []), ...(person.contact_sources ?? [])];

  return markers.some((source) =>
    PROVIDER_SOURCE_MARKERS.has(String(source).toLowerCase())
  );
}

/**
 * Show a stored unverified people-search hit to a user who unlocked this
 * person, but only when the person has no corroborated contact of their own.
 * The caller labels the card as an unverified possible match.
 */
function withUnverifiedPossibleMatch(person: Person): { person: Person; isPossibleMatch: boolean } {
  const possible = person.unverified_possible_match;

  if (!possible || getPrimaryPhone(person) || getPrimaryEmail(person)) {
    return { person, isPossibleMatch: false };
  }

  return {
    person: {
      ...person,
      phone: possible.phone,
      email: possible.email,
      phone_type: possible.phone_type,
      carrier: possible.carrier,
      carrier_type: possible.carrier_type,
      sources: ["searchbug_unverified"],
      confidence: undefined,
      retrieved_at: possible.retrieved_at || person.retrieved_at,
      verification_grade: null,
    },
    isPossibleMatch: true,
  };
}

function hideProviderContact(person: Person): Person {
  return {
    ...person,
    unverified_possible_match: undefined,
    phone: null,
    email: null,
    phone_numbers: [],
    emails: [],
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

export const DetailPanelContacts = memo(function DetailPanelContacts({
  restaurant,
  allPeople,
  lookupLimitReached,
  onLookupComplete,
  onEnrichmentResult,
  userContactEnrichments,
  contactEnrichmentTier,
}: DetailPanelContactsProps) {
  const router = useRouter();
  const [showAllPeople, setShowAllPeople] = useState(false);
  // People whose other phones are expanded under their best number.
  const [expandedPhones, setExpandedPhones] = useState<Set<string>>(() => new Set());
  useEffect(() => setShowAllPeople(false), [restaurant.id]);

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
  const website = resolveVerifiedLeadWebsites(restaurant);

  const orderedPeople = allPeople.map((person, index) => ({person, index})).sort((a, b) =>
    Number(personRoleDisplay(a.person).external) - Number(personRoleDisplay(b.person).external));

  const heldPeople = heldPeopleRows(restaurant, allPeople);
  // Officers and agents on the record are listed with the other contacts;
  // only third parties (architect, consultant, landlord) stay collapsed.
  const filingPeople = heldPeople.filter(row => !row.thirdParty);
  const thirdParties = heldPeople.filter(row => row.thirdParty);
  const visiblePeople = (showAllPeople ? orderedPeople : orderedPeople.slice(0, 6)).map(({person}) => person);
  const allLines = getBusinessLines(restaurant);
  const businessLines = allLines.filter(line => !isNamedLineAlreadyVisible(line, visiblePeople));
  // A person's own phone / email carries the role the backend gave that value on the lead.
  const lineRoles = new Map(allLines.flatMap(line => line.contactRole ? [[`${line.kind}:${contactKey(line.kind, line.value)}`, line.contactRole] as const] : []));
  const quality = contactQuality(restaurant);
  const lineIsExternal = (line: BusinessLine) => businessLineDisplay(line, { website, ownerNames: quality.ownerNames }).external;
  const status = leadContactStatus(quality, allPeople.length + filingPeople.length);
  const contactCount = allPeople.length + businessLines.length + filingPeople.length;
  // One line on what is known about the owner and how to reach the lead, even
  // when nothing is reachable yet, so an empty section never reads as a failure.
  // An empty status (a reachable lead with no settled contact type) takes no line.

  // The owner's own card below already names them and cites the source, so the
  // "Owner listed: <name> · Source: …" line would say it twice.
  const ownerCardShown = Boolean(quality.owner) && visiblePeople.some(person =>
    normalizeEnrichmentName(person.name) === normalizeEnrichmentName(quality.owner?.name));

  const statusLine = status.text && !ownerCardShown ? <p className={cn("mb-2 text-[11px] font-medium", status.tone)}>{status.text}</p> : null;

  const header = (
    <h3 className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-gray-700">
      <Users className="h-3.5 w-3.5" />
      Contacts{contactCount > 0 ? ` (${contactCount})` : ""}
    </h3>
  );

  // Third parties are not ways to reach the owner, so they are not counted, but a
  // rep still sees who they are instead of the name vanishing from the card.
  const heldSection = thirdParties.length > 0 && (
    <details className="mt-2 rounded-lg border border-gray-200 bg-white px-2.5 py-2">
      <summary className="cursor-pointer text-[11px] font-semibold text-gray-600">
        Other people on file ({thirdParties.length})
      </summary>
      <div className="mt-1.5 space-y-1.5">
        {thirdParties.map((row, index) => <HeldPersonCard key={`${row.name}-${index}`} row={row} />)}
      </div>
    </details>
  );

  if (contactCount === 0) {
    return <div className="px-3.5 md:px-5">{header}{statusLine}{heldSection}</div>;
  }

  const handleContactEnrichment = async (personIndex: number, personKey: string) => {
    const person = allPeople[personIndex];

    if (!person || !restaurant || searchingContacts.has(personKey)) return;

    if (isOrganizationContact(person)) return;

    if (lookupLimitReached) return;

    if (contactEnrichmentTier === "free" || !contactEnrichmentTier) {
      toast({
        title: "Upgrade required",
        description: "Contact enrichment is available on Pro, Max and Team plans.",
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
          leadKind: restaurant.lead_kind ?? null,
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
          ...withSavedLists(person, result),
        });

        return next;
      });
      onLookupComplete?.(result.lookupCount ?? 0);
      onEnrichmentResult?.(person.name, result);
      trackEvent("Contact Lookup Completed", {
        restaurant_id: restaurant.id,
        restaurant_name: restaurant.dba_name || restaurant.llc_name || restaurant.restaurant_name,
        person_name: person.name,
        found_direct_contact: Boolean(result.has_direct_contact || result.phone || result.email),
        lookup_count: result.lookupCount ?? 0,
      });
      const foundDirectContact = Boolean(result.has_direct_contact || result.phone || result.email);

      if (result.match_status === "unverified_possible_match" && (result.phone || result.email)) {
        toast({
          title: "Possible match only",
          description: `Found a ${person.name} nearby, but it did not match this lead's records. Treat it as unverified.`,
        });
      } else if (foundDirectContact) {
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
          description: "Contact enrichment is available on Pro, Max and Team plans.",
          actionLabel: "Upgrade plan",
          onAction: () => router.push("/pricing"),
        });

        return;
      }

      const isLimitReached = err instanceof LookupLimitError;
      const isTimeout = err instanceof ContactEnrichmentTimeoutError;
      const isUnavailable = err instanceof ContactEnrichmentUnavailableError;
      setSearchErrors((prev) => {
        const next = new Map(prev);
        next.set(
          personKey,
          isLimitReached
            ? "Phone lookup limit reached"
            : isTimeout
              ? "Enrichment is taking too long. Try again."
              : isUnavailable
                ? "Lookup is unavailable right now. You were not charged."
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
    <div className="px-3.5 md:px-5">
      {header}
      {statusLine}

      <div className="space-y-1.5">
        {(showAllPeople ? orderedPeople : orderedPeople.slice(0, 6)).map(({person, index: idx}) => {
          const personKey = getPersonKey(restaurant.id, person, idx);
          const savedAccess = findSavedAccessForPerson(person, userContactEnrichments);
          const hasSavedAccess = Boolean(savedAccess && hasSavedDirectContact(savedAccess));
          const overrides = contactOverrides.get(personKey);
          const hasSessionAccess = Boolean(overrides);
          const accessMergedPerson = mergeSavedAccess(person, savedAccess);
          const hasAccess = hasSavedAccess || hasSessionAccess;

          const storedPossible = hasAccess && !overrides
            ? withUnverifiedPossibleMatch(accessMergedPerson)
            : { person: accessMergedPerson, isPossibleMatch: false };

          const mergedPerson =
            hasProviderEnrichment(person) && !hasAccess
              ? hideProviderContact(accessMergedPerson)
              : overrides
                ? { ...accessMergedPerson, ...overrides }
                : storedPossible.person;

          const isPossibleMatch =
            storedPossible.isPossibleMatch ||
            enrichmentResults.get(personKey)?.match_status === "unverified_possible_match";

          const contactPresentation = getContactCardPresentation(mergedPerson);
          const { isOrganization } = contactPresentation;
          const role = personRoleDisplay(mergedPerson);
          const from = personFrom(mergedPerson);
          const primaryPhone = getPrimaryPhone(mergedPerson);
          const primaryEmail = getPrimaryEmail(mergedPerson);

          const { contacts: personContacts, bestPhoneKey } = orderBestPhoneFirst(
            attributeContacts({
              phone_numbers: [...(mergedPerson.phone_numbers || []), ...(primaryPhone ? [{number: primaryPhone}] : [])],
              emails: [...(mergedPerson.emails || []), ...(primaryEmail ? [{address: primaryEmail}] : [])],
            }),
            primaryPhone
          );

          const phoneLines = personContacts.filter(contact => contact.kind === "phone");
          const phoneNotes = savedPhoneNotes(savedAccess?.phones);

          const personSources = personDisplaySources(
            (mergedPerson.attribution_sources || []).map(source => ({ label: contactSourceLabel(source), url: source.url })),
            personContacts.map(contact => ({
              kind: contact.kind,
              sources: contact.sources.map(source => ({ label: contactSourceLabel(source), url: source.url })),
            })),
            (mergedPerson.role_evidence || []).map(claim => ({
              field: `${contactRolePresentation(claim.roles).label || "Role"} role`,
              sources: claim.sources.map(source => ({ label: contactSourceLabel(source), url: source.url })),
            })),
          );

          // The backend's plain source word ("Health permit") names the cited page
          // when it links; without a link it stands in for label-only provenance.
          const fromUrl = customerSourceUrl(from?.url);

          const cited = fromUrl
            ? personSources.some(source => customerSourceUrl(source.url) === fromUrl)
              ? personSources.map(source => customerSourceUrl(source.url) === fromUrl ? { ...source, label: from!.label } : source)
              : [{ label: from!.label, url: fromUrl, fields: ["Name"] }, ...personSources]
            : personSources;

          const sourceLine = cardSourceLine(
            from && !fromUrl && !cited.some(source => customerSourceUrl(source.url))
              ? [{ label: from.label, url: null, fields: [] }]
              : cited,
          );

          const isLeadOwner = Boolean(quality.owner)
            && normalizeEnrichmentName(person.name) === normalizeEnrichmentName(quality.owner?.name);

          const ownerFallbackSource = isLeadOwner && !sourceLine.sources.length ? quality.owner?.source || null : null;

          // A bare number on the person record came with that record.
          const personOrigins = [...(mergedPerson.sources || []), ...(mergedPerson.contact_sources || [])];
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
          const hasDirectContact = personContacts.length > 0;
          const isEnriched = isUserEnriched && (hasBeenEnriched || hasDirectContact);
          const noDirectContactFound = isEnriched && !hasDirectContact && !isLoading;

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
              key={personKey}
              className="rounded-lg border border-gray-200 bg-white px-2.5 py-2.5"
            >
              <div className="flex items-start gap-2.5">
                {/* Avatar */}
                <div
                  className={cn(
                    "mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center text-[10px] font-semibold",
                    isOrganization
                      ? "rounded-md bg-slate-100 text-slate-600"
                      : `rounded-full text-white ${getAvatarColor(person.name)}`
                  )}
                  aria-label={isOrganization ? "Organization contact" : "Person contact"}
                >
                  {isOrganization ? <Building2 className="h-3.5 w-3.5" /> : getInitials(person.name)}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-xs text-gray-900">
                        {person.name}
                      </span>
                      {isOrganization && (
                        <span className="flex-shrink-0 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          Organization
                        </span>
                      )}
                      {isPossibleMatch && hasDirectContact && (
                        <span className="flex-shrink-0 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                          Unverified possible match
                        </span>
                      )}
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
                    {contactPresentation.mayEnrich && !isEnriched && (
                      <button
                        onClick={() => handleContactEnrichment(idx, personKey)}
                        disabled={isLoading || !!lookupLimitReached}
                        className="flex-shrink-0 inline-flex items-center gap-1.5 rounded-md border border-blue-100 bg-white px-2.5 py-1 text-[11px] font-medium text-blue-700 transition-colors hover:border-blue-200 hover:bg-blue-50 disabled:opacity-50"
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
                  {/* Keep evidence limits with the role; omit personal mailing addresses. */}
                  {role.label && (
                    <div className={cn("mt-0.5 text-[11px] font-medium", role.external ? "text-amber-800" : "text-gray-700")}>
                      {role.label}
                    </div>
                  )}
                  {role.listedAs && <p className="text-[10.5px] text-gray-500">Listed as: {role.listedAs}</p>}
                  {role.note && <p className="mt-0.5 text-[10.5px] text-amber-800">{role.note}</p>}

                  {/* Contact grid — only when loading or actual contact found */}
                  {(isLoading || hasDirectContact) && (
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]">
                      {isLoading ? (
                        <>
                          <div className="h-3.5 w-32 animate-pulse rounded bg-gray-200" />
                          <div className="h-3.5 w-40 animate-pulse rounded bg-gray-200" />
                        </>
                      ) : (
                        <>
                          {personContacts.map(contact => {
                            const isPhone = contact.kind === "phone";
                            const phoneIndex = isPhone ? phoneLines.indexOf(contact) : -1;

                            // Only the best phone shows; the others sit behind its arrow.
                            if (phoneIndex > 0) return null;

                            const parts = contactLineParts({
                              kind: contact.kind,
                              value: contact.value,
                              roles: [...(mergedPerson.roles || []), mergedPerson.role || "", ...contact.roles].filter(Boolean),
                              contactTypes: [mergedPerson.contact_type || "", ...(contact.contactTypes || [])].filter(Boolean),
                              contactRole: contact.contactRole ?? lineRoles.get(`${contact.kind}:${contactKey(contact.kind, contact.value)}`),
                              names: [person.name, ...contact.names],
                              sources: contact.sources,
                              origins: contact.sources.length || contact.origins?.length ? contact.origins : personOrigins,
                              ownerNames: quality.ownerNames,
                              website,
                            });

                            // The card's source line already cites every recorded page. The
                            // caption names a source only when the channel's own record differs
                            // from the person's: a labelled channel with its own provenance, or a
                            // bare origin that is not the person's.
                            const lineSourceUrl = customerSourceUrl(parts.sourceUrl);

                            const ownOrigin = lineSourceUrl
                              ? !sourceLine.sources.some(source => source.url === lineSourceUrl)
                              : !contact.sources.length && Boolean(contact.origins?.length)
                                && parts.source !== plainContactSource([], personOrigins, website);

                            const from = lineSourceUrl && parts.source ? { label: sourceWord(String(parts.source), lineSourceUrl), url: lineSourceUrl } : null;
                            // "Owner phone" under an Owner card repeats the role line.
                            const repeatsRole = Boolean(role.label) && parts.title.toLowerCase() === `${role.label} ${contact.kind}`.toLowerCase();
                            const caption = repeatsRole ? { ...parts, title: "" } : parts;
                            const showCaption = Boolean(caption.title) || (ownOrigin && Boolean(from || parts.source));
                            const otherPhones = phoneIndex === 0 ? phoneLines.slice(1) : [];
                            const expanded = expandedPhones.has(personKey);

                            return (
                              <div key={`${contact.kind}-${contact.value}`} className={cn("min-w-0", otherPhones.length > 0 && "basis-full")}>
                                <div className="flex min-w-0 items-center gap-1">
                                  <ContactLink kind={contact.kind} value={contact.value}
                                    best={isPhone && bestPhoneKey === contactKey("phone", contact.value)} />
                                  {otherPhones.length > 0 && (
                                    <button type="button"
                                      onClick={() => setExpandedPhones(prev => {
                                        const next = new Set(prev);

                                        if (next.has(personKey)) next.delete(personKey);
                                        else next.add(personKey);

                                        return next;
                                      })}
                                      aria-expanded={expanded}
                                      aria-label={expanded ? "Hide other numbers" : `Show ${otherPhones.length} other numbers`}
                                      title={expanded ? "Hide other numbers" : `${otherPhones.length} other numbers`}
                                      className="ml-auto flex-shrink-0 rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
                                      <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", expanded && "rotate-180")} aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                                {showCaption && (
                                  <ContactLineCaption className="block text-[10.5px] font-medium text-gray-600" showSource={ownOrigin} from={from} parts={caption} />
                                )}
                                {expanded && otherPhones.length > 0 && phoneNotes.get(contactKey("phone", contact.value)) && (
                                  <span className="block text-[10.5px] text-gray-500">{phoneNotes.get(contactKey("phone", contact.value))}</span>
                                )}
                                {expanded && otherPhones.length > 0 && (
                                  <ul className="mt-1.5 space-y-1.5 border-t border-gray-100 pt-1.5" data-other-phones="true">
                                    {otherPhones.map(other => {
                                      const otherParts = contactLineParts({
                                        kind: "phone",
                                        value: other.value,
                                        roles: [...(mergedPerson.roles || []), mergedPerson.role || "", ...other.roles].filter(Boolean),
                                        contactTypes: [mergedPerson.contact_type || "", ...(other.contactTypes || [])].filter(Boolean),
                                        contactRole: other.contactRole ?? lineRoles.get(`phone:${contactKey("phone", other.value)}`),
                                        names: [person.name, ...other.names],
                                        sources: other.sources,
                                        origins: other.sources.length || other.origins?.length ? other.origins : personOrigins,
                                        ownerNames: quality.ownerNames,
                                        website,
                                      });

                                      const note = phoneNotes.get(contactKey("phone", other.value));
                                      const otherRepeatsRole = Boolean(role.label) && otherParts.title.toLowerCase() === `${role.label} phone`.toLowerCase();

                                      return (
                                        <li key={other.value} className="min-w-0">
                                          <ContactLink kind="phone" value={other.value} best={false} />
                                          <span className="block text-[10.5px] text-gray-500">
                                            <ContactLineCaption parts={otherRepeatsRole ? { ...otherParts, title: "" } : otherParts} />
                                            {note ? ` · ${note}` : ""}
                                          </span>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                )}
                              </div>
                            );
                          })}
                          {hasConfidenceValue && (
                            <span
                              className={cn(
                                "inline-flex items-center gap-0.5 text-[10.5px] font-medium",
                                isVerified ? "text-emerald-700" : "text-gray-500"
                              )}
                              title={`${confidencePercent}% ${confidenceLabel}`}
                            >
                              {isVerified && <ShieldCheck className="h-2.5 w-2.5" />}
                              {`${confidencePercent}%`}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  <SourceLine line={sourceLine} className="mt-1" />
                  {/* The lead-level "Owner listed" line is dropped while this card shows, so
                      the owner's card carries that source when it has none of its own. */}
                  {ownerFallbackSource && (
                    <p className="mt-1 min-w-0 text-[10.5px] text-gray-500">Source: {ownerFallbackSource}</p>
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
          <button type="button" onClick={() => setShowAllPeople(value => !value)} className="w-full text-center text-[11px] text-blue-600 hover:underline">
            {showAllPeople ? "Show fewer contacts" : `Show all ${allPeople.length} contacts`}
          </button>
        )}
        {filingPeople.map((row, index) => <HeldPersonCard key={`filing-${row.name}-${index}`} row={row} />)}

        {businessLines.filter(line => !lineIsExternal(line)).map((line) => (
          <BusinessLineRow key={line.key} line={line} website={website} ownerNames={quality.ownerNames} />
        ))}
        {businessLines.some(lineIsExternal) && (
          <p className="pt-2 text-[11px] font-semibold text-amber-800">Project & filing contacts</p>
        )}
        {businessLines.filter(lineIsExternal).map((line) => (
          <BusinessLineRow key={line.key} line={line} website={website} ownerNames={quality.ownerNames} />
        ))}
      </div>
      {heldSection}
    </div>
  );
});
