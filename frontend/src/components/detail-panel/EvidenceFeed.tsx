"use client";

import { useState } from "react";
import { Restaurant } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Badge } from "../ui/badge";
import { WebPresenceSection } from "../WebPresenceSection";
import { RestaurantEmails } from "../RestaurantEmails";
import { normalizeEmails } from "@/lib/restaurant-contacts";
import {
  formatDate,
  formatSnakeCaseLabel,
  getCaseTypeLabel,
  getCaseDeterminationStyle,
  getSourceIconAndDomain,
} from "./helpers";
import {
  FileText,
  Gavel,
  HardHat,
  Wine,
  HeartPulse,
  Store,
  Search,
  Globe,
  ExternalLink,
  Phone,
  Copy,
  Check,
  Building2,
} from "lucide-react";

interface EvidenceFeedProps {
  restaurant: Restaurant;
}

interface EvidenceCard {
  type: string;
  date: string | null; // ISO or parseable date for sorting
  sortOrder: number; // secondary sort for same date
  render: () => React.ReactNode;
}

const typeAccentColors: Record<string, string> = {
  ca_sos: "border-l-blue-400",
  abc_license: "border-l-amber-400",
  building_permit: "border-l-sky-400",
  health_inspection: "border-l-rose-400",
  cub_entitlement: "border-l-violet-400",
  business_license: "border-l-teal-400",
  google_maps: "border-l-green-400",
  web_presence: "border-l-purple-400",
  web_research: "border-l-orange-400",
  restaurant_info: "border-l-slate-400",
};

function CardHeader({
  icon: Icon,
  title,
  date,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  date?: string | null;
}) {
  return (
    <div className="flex items-center justify-between gap-2 mb-1.5">
      <div className="flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5 text-gray-500" />
        <span className="text-xs font-semibold text-gray-800">{title}</span>
      </div>
      {date && (
        <span className="text-[11px] text-gray-400 whitespace-nowrap">
          {formatDate(date)}
        </span>
      )}
    </div>
  );
}

function StatusBadge({
  status,
  positiveValues = [],
  warningValues = [],
}: {
  status: string;
  positiveValues?: string[];
  warningValues?: string[];
}) {
  const lower = status.toLowerCase();
  const isPositive = positiveValues.some((v) => lower.includes(v));
  const isWarning = warningValues.some((v) => lower.includes(v));
  return (
    <span
      className={cn(
        "inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border",
        isPositive
          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
          : isWarning
            ? "bg-amber-50 text-amber-700 border-amber-200"
            : "bg-gray-100 text-gray-700 border-gray-200"
      )}
    >
      {status}
    </span>
  );
}

function ExpandableDescription({ text }: { text: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const maxChars = 120;
  const needsTruncation = text.length > maxChars;

  return (
    <p className="text-[11px] text-gray-600 mt-1">
      {isExpanded ? text : needsTruncation ? text.slice(0, maxChars) : text}
      {needsTruncation && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-blue-500 hover:text-blue-600 ml-0.5"
        >
          {isExpanded ? " less" : "...more"}
        </button>
      )}
    </p>
  );
}

export function buildEvidenceFeed(restaurant: Restaurant): EvidenceCard[] {
  const evidence = restaurant.evidence as any;
  const cards: EvidenceCard[] = [];

  // --- CA SOS ---
  const evidenceSos = evidence?.ca_sos;
  const sosFilingDate =
    restaurant.sos_filing_date ?? evidenceSos?.initial_filing_date;
  const sosStatus = restaurant.sos_status ?? evidenceSos?.status;
  const entityName =
    restaurant.business_entity_name ??
    restaurant.llc_name ??
    evidenceSos?.entity_name;

  if (sosFilingDate || sosStatus || entityName) {
    cards.push({
      type: "ca_sos",
      date: sosFilingDate || null,
      sortOrder: 0,
      render: () => (
        <div key="ca_sos">
          <CardHeader icon={FileText} title="CA SOS Filing" date={sosFilingDate} />
          {entityName && (
            <p className="text-sm font-medium text-gray-900 mb-1">
              {entityName}
            </p>
          )}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {sosStatus && (
              <StatusBadge
                status={sosStatus}
                positiveValues={["active"]}
                warningValues={["suspended", "dissolved"]}
              />
            )}
            {evidenceSos?.filing_date && evidenceSos.filing_date !== sosFilingDate && (
              <span className="text-gray-500">
                Filed: {formatDate(evidenceSos.filing_date)}
              </span>
            )}
          </div>
          {evidenceSos?.principal_address && (
            <p className="text-[11px] text-gray-500 mt-1">
              {evidenceSos.principal_address}
            </p>
          )}
          {evidenceSos?.filing_agent &&
            evidenceSos.filing_agent !== "Good" && (
              <p className="text-[11px] text-gray-500 mt-0.5">
                Filing Agent: {evidenceSos.filing_agent}
              </p>
            )}
        </div>
      ),
    });
  }

  // --- ABC Licenses ---
  const abcLicenses: any[] = Array.isArray(evidence?.abc_licenses)
    ? evidence.abc_licenses
    : Array.isArray(restaurant.alcohol_license_details)
      ? restaurant.alcohol_license_details
      : [];

  abcLicenses.slice(0, 3).forEach((lic: any, idx: number) => {
    const licenseNum = lic.license_number || lic.license_no || lic.number;
    const licenseType = lic.type || lic.license_type;
    const licenseStatus = lic.status || lic.license_status;
    const filedDate = lic.filed_date || lic.file_date || lic.filing_date;
    const issueDate = lic.issue_date || lic.issued_date;
    const decisionDate = lic.status_date || lic.decision_date;
    const bestDate = filedDate || issueDate || decisionDate;

    cards.push({
      type: "abc_license",
      date: bestDate || null,
      sortOrder: idx,
      render: () => (
        <div key={`abc-${idx}`}>
          <CardHeader icon={Wine} title="ABC License" date={bestDate} />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {licenseNum && (
              <span className="text-gray-900 font-medium font-mono">
                {licenseNum}
              </span>
            )}
            {licenseType && (
              <span className="text-gray-600">Type {licenseType}</span>
            )}
            {licenseStatus && (
              <StatusBadge
                status={licenseStatus}
                positiveValues={["active"]}
                warningValues={["pending"]}
              />
            )}
          </div>
          {issueDate && filedDate && (
            <p className="text-[11px] text-gray-500 mt-1">
              Issued: {formatDate(issueDate)}
            </p>
          )}
        </div>
      ),
    });
  });

  // --- Building Permits ---
  const buildingPermits: any[] = Array.isArray(evidence?.building_permits)
    ? evidence.building_permits
    : [];

  buildingPermits.slice(0, 5).forEach((p: any, idx: number) => {
    const permitNum = p.permit_number || p.number || "Permit";
    const status = p.permit_status || p.status || p.status_desc;
    const permitType = p.type || p.permit_type;
    const workDesc = p.work_description || p.description || p.work_desc;
    const issueDate =
      p.permit_issue_date || p.issue_date || p.date || p.issued_at || p.issueDate;
    const valuation = p.valuation;

    cards.push({
      type: "building_permit",
      date: issueDate || null,
      sortOrder: idx,
      render: () => (
        <div key={`permit-${idx}`}>
          <CardHeader icon={HardHat} title="Building Permit" date={issueDate} />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="text-gray-900 font-medium font-mono">
              {permitNum}
            </span>
            {status && (
              <StatusBadge
                status={status}
                positiveValues={["issued", "completed", "finaled"]}
                warningValues={["pending", "plan check"]}
              />
            )}
            {permitType && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border bg-gray-100 text-gray-600 border-gray-200">
                {permitType}
              </span>
            )}
            {valuation != null && valuation > 0 && (
              <span className="text-gray-500">
                ${Number(valuation).toLocaleString()}
              </span>
            )}
          </div>
          {workDesc && <ExpandableDescription text={workDesc} />}
        </div>
      ),
    });
  });

  // --- Health Inspection ---
  const health = evidence?.health_inspection?.inspections;
  if (health && Array.isArray(health) && health.length > 0) {
    const sortedHealth = [...health].sort((a: any, b: any) => {
      const dateA = new Date(a.inspection_date || a.date || 0).getTime();
      const dateB = new Date(b.inspection_date || b.date || 0).getTime();
      return dateB - dateA; // newest first
    });

    sortedHealth.slice(0, 3).forEach((inspection: any, idx: number) => {
      const inspectionDate =
        inspection.inspection_date || inspection.date;
      const grade = inspection.grade || inspection.result;

      cards.push({
        type: "health_inspection",
        date: inspectionDate || null,
        sortOrder: idx,
        render: () => (
          <div key={`health-${idx}`}>
            <CardHeader
              icon={HeartPulse}
              title="Health Inspection"
              date={inspectionDate}
            />
            <div className="flex items-center gap-2 text-xs">
              {grade && (
                <span
                  className={cn(
                    "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border",
                    grade === "A"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : grade === "B"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-gray-100 text-gray-700 border-gray-200"
                  )}
                >
                  Grade: {grade}
                </span>
              )}
            </div>
          </div>
        ),
      });
    });
  }

  // --- CUB/Zoning Entitlement ---
  const cubEntitlement = evidence?.cub_entitlement;
  if (cubEntitlement) {
    cards.push({
      type: "cub_entitlement",
      date: cubEntitlement.filing_date || null,
      sortOrder: 0,
      render: () => (
        <div key="cub">
          <CardHeader
            icon={Gavel}
            title="Zoning / Entitlement"
            date={cubEntitlement.filing_date}
          />
          <div className="flex items-center gap-2 flex-wrap text-xs mb-1">
            {cubEntitlement.case_number && (
              <span className="text-gray-900 font-medium font-mono">
                {cubEntitlement.case_number}
              </span>
            )}
            {cubEntitlement.case_type && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-violet-100 text-violet-700 border border-violet-200">
                {cubEntitlement.case_type}
              </span>
            )}
            {cubEntitlement.case_determination ? (
              <span
                className={cn(
                  "inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border",
                  getCaseDeterminationStyle(cubEntitlement.case_determination).bg,
                  getCaseDeterminationStyle(cubEntitlement.case_determination)
                    .text,
                  getCaseDeterminationStyle(cubEntitlement.case_determination)
                    .border
                )}
              >
                {cubEntitlement.case_determination}
              </span>
            ) : (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-700 border border-gray-200">
                Pending
              </span>
            )}
          </div>
          {cubEntitlement.case_type && (
            <p className="text-[11px] text-gray-600">
              {getCaseTypeLabel(cubEntitlement.case_type)}
            </p>
          )}
          {cubEntitlement.short_description && (
            <ExpandableDescription text={cubEntitlement.short_description} />
          )}
        </div>
      ),
    });
  }

  // --- Business License ---
  if (evidence?.business_license) {
    const bl = evidence.business_license;
    cards.push({
      type: "business_license",
      date: null,
      sortOrder: 0,
      render: () => (
        <div key="biz-lic">
          <CardHeader icon={Building2} title="Business License" />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {bl.license_number && (
              <span className="text-gray-900 font-medium font-mono">
                {bl.license_number}
              </span>
            )}
            {bl.status && (
              <StatusBadge
                status={bl.status}
                positiveValues={["active", "issued"]}
                warningValues={["intake", "pending"]}
              />
            )}
            {bl.has_alcohol !== undefined && (
              <span
                className={
                  bl.has_alcohol
                    ? "text-purple-700 font-medium"
                    : "text-gray-500"
                }
              >
                Alcohol: {bl.has_alcohol ? "Yes" : "No"}
              </span>
            )}
          </div>
        </div>
      ),
    });
  }

  // --- Google Maps ---
  const gmaps = evidence?.google_maps;
  if (gmaps) {
    cards.push({
      type: "google_maps",
      date: null,
      sortOrder: 0,
      render: () => (
        <div key="gmaps">
          <CardHeader icon={Store} title="Google Maps" />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {gmaps.business_status && (
              <StatusBadge
                status={gmaps.business_status}
                positiveValues={["operational"]}
                warningValues={["closed"]}
              />
            )}
            {gmaps.rating && (
              <span className="text-gray-700">
                ★ {gmaps.rating}
                {gmaps.user_rating_count && (
                  <span className="text-gray-500">
                    {" "}
                    ({gmaps.user_rating_count} reviews)
                  </span>
                )}
              </span>
            )}
          </div>
        </div>
      ),
    });
  }

  // --- Web Presence ---
  // Will be rendered conditionally; only include if data exists
  const webPresenceData = evidence?.web_presence;
  if (webPresenceData) {
    cards.push({
      type: "web_presence",
      date: null,
      sortOrder: 0,
      render: () => (
        <div key="web-presence">
          <CardHeader icon={Globe} title="Web Presence" />
          <WebPresenceSection evidence={restaurant.evidence} />
        </div>
      ),
    });
  }

  // --- Web Research ---
  const webResearch = evidence?.web_research;
  if (webResearch) {
    const webResearchSources: any[] = Array.isArray(webResearch.sources)
      ? webResearch.sources
      : [];
    const pressCoverageUrls = new Set(
      (evidence?.web_presence?.news_articles ?? []).map((a: any) => a.url)
    );
    const filteredSources = webResearchSources.filter(
      (source: any) => !pressCoverageUrls.has(source.url)
    );
    const webResearchOpening = webResearch.opening_date ?? null;
    const webResearchOpeningText = (() => {
      if (!webResearchOpening) return null;
      if (webResearchOpening.exact_date)
        return formatDate(webResearchOpening.exact_date);
      const start = webResearchOpening.date_range_start
        ? formatDate(webResearchOpening.date_range_start)
        : null;
      const end = webResearchOpening.date_range_end
        ? formatDate(webResearchOpening.date_range_end)
        : null;
      if (start && end) return `${start} – ${end}`;
      return start || end || null;
    })();

    const hasContent =
      Boolean(webResearch.summary) ||
      Boolean(webResearchOpeningText) ||
      filteredSources.length > 0;

    if (hasContent) {
      cards.push({
        type: "web_research",
        date: null,
        sortOrder: 0,
        render: () => (
          <div key="web-research">
            <CardHeader icon={Search} title="Web Research" />
            {webResearch.summary && (
              <p className="text-xs text-gray-700 mb-1.5">
                {webResearch.summary}
              </p>
            )}
            {webResearchOpeningText && (
              <p className="text-xs text-gray-600 mb-1.5">
                <span className="font-medium text-gray-700">
                  Opening date:
                </span>{" "}
                {webResearchOpeningText}
              </p>
            )}
            {filteredSources.length > 0 && (
              <div className="space-y-1">
                {filteredSources.slice(0, 3).map((source: any, idx: number) => {
                  const { icon, domain } = getSourceIconAndDomain(source.url);
                  return (
                    <a
                      key={idx}
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 p-1.5 bg-gray-50 border border-gray-200 rounded hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex items-center gap-1 px-1.5 py-0.5 bg-white border border-gray-200 rounded-full">
                        {icon && (
                          <img
                            src={icon}
                            alt=""
                            className="w-3 h-3 object-contain"
                          />
                        )}
                        <span className="text-[10px] font-medium text-gray-700">
                          {domain}
                        </span>
                      </div>
                      {source.title && (
                        <span className="text-[11px] text-gray-600 truncate flex-1">
                          {source.title}
                        </span>
                      )}
                      <ExternalLink className="w-3 h-3 text-gray-400 flex-shrink-0" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        ),
      });
    }
  }

  // --- Restaurant Info (phones, emails, description, tags) ---
  const restaurantEmails = normalizeEmails(restaurant.emails);
  const hasPhones =
    Array.isArray(restaurant.phone_numbers) &&
    restaurant.phone_numbers.length > 0;
  const hasBizDesc = Boolean(restaurant.business_description);
  const hasTags =
    Array.isArray(restaurant.tags) && restaurant.tags.length > 0;
  const hasRestType =
    restaurant.restaurant_type && restaurant.restaurant_type !== "unknown";

  if (hasPhones || restaurantEmails.length > 0 || hasBizDesc || hasTags || hasRestType) {
    cards.push({
      type: "restaurant_info",
      date: null,
      sortOrder: 99,
      render: () => (
        <div key="restaurant-info" className="space-y-2">
          <CardHeader icon={Building2} title="Business Details" />

          {hasPhones && (
            <div className="space-y-1">
              {(restaurant.phone_numbers as any[]).map(
                (phone: any, idx: number) => {
                  const phoneStr =
                    typeof phone === "string"
                      ? phone
                      : typeof phone === "object" && phone?.number
                        ? String(phone.number)
                        : "";
                  if (!phoneStr) return null;
                  const digits = phoneStr.replace(/\D/g, "");
                  const display =
                    digits.length === 10
                      ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
                      : digits.length === 11 && digits.startsWith("1")
                        ? `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`
                        : phoneStr;
                  return (
                    <a
                      key={idx}
                      href={`tel:${digits}`}
                      className="flex items-center gap-1.5 text-xs text-blue-700 hover:underline"
                    >
                      <Phone className="w-3 h-3" />
                      {display}
                    </a>
                  );
                }
              )}
            </div>
          )}

          {restaurantEmails.length > 0 && (
            <RestaurantEmails
              value={restaurant.emails}
              className="space-y-1"
            />
          )}

          {hasBizDesc && (
            <p className="text-xs text-gray-700">
              {restaurant.business_description}
            </p>
          )}

          <div className="flex items-center gap-1.5 flex-wrap">
            {hasRestType && (
              <Badge variant="outline" className="text-[11px]">
                {restaurant.restaurant_type}
              </Badge>
            )}
            {restaurant.concept_type &&
              restaurant.concept_type !== restaurant.restaurant_type && (
                <Badge variant="outline" className="text-[11px]">
                  {restaurant.concept_type}
                </Badge>
              )}
            {hasTags &&
              (restaurant.tags as string[]).map((tag, idx) => (
                <Badge
                  key={idx}
                  variant="outline"
                  className="text-[11px] bg-blue-50 text-blue-700 border-blue-200"
                >
                  {tag}
                </Badge>
              ))}
          </div>
        </div>
      ),
    });
  }

  // Sort: newest first, null dates last
  cards.sort((a, b) => {
    const dateA = a.date ? new Date(a.date).getTime() : 0;
    const dateB = b.date ? new Date(b.date).getTime() : 0;
    if (dateA && dateB) return dateB - dateA;
    if (dateA && !dateB) return -1;
    if (!dateA && dateB) return 1;
    return a.sortOrder - b.sortOrder;
  });

  return cards;
}

export function EvidenceFeed({ restaurant }: EvidenceFeedProps) {
  const cards = buildEvidenceFeed(restaurant);

  if (cards.length === 0) {
    return (
      <div className="px-3 md:px-4">
        <p className="text-xs text-gray-400 italic text-center py-4">
          No evidence available yet
        </p>
      </div>
    );
  }

  return (
    <div className="px-3 md:px-4 space-y-2">
      <h3 className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
        <FileText className="w-3.5 h-3.5" />
        Evidence
      </h3>

      <div className="space-y-2">
        {cards.map((card, idx) => (
          <div
            key={idx}
            className={cn(
              "rounded-lg border border-gray-200 bg-white p-2.5 border-l-4",
              typeAccentColors[card.type] || "border-l-gray-300"
            )}
          >
            {card.render()}
          </div>
        ))}
      </div>
    </div>
  );
}
