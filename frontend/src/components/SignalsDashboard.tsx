"use client";

import { useState } from "react";
import { SignalSource } from "@/lib/signal-strength";
import { cn } from "@/lib/utils";
import {
  MapPin,
  Building2,
  Wine,
  HeartPulse,
  HardHat,
  Star,
  ChevronDown,
  ChevronUp,
  Store,
  ExternalLink,
} from "lucide-react";

interface SignalsDashboardProps {
  signals: SignalSource[];
  compact?: boolean;
  className?: string;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  MapPin,
  Building2,
  Wine,
  HeartPulse,
  HardHat,
};

function formatLicenseType(type: string | undefined): string {
  if (!type) return "License";
  // Common CA ABC license types
  const typeMap: Record<string, string> = {
    "20": "Off-Sale Beer & Wine",
    "21": "Off-Sale General",
    "40": "On-Sale Beer",
    "41": "On-Sale Beer & Wine (Eating)",
    "42": "On-Sale Beer & Wine (Public)",
    "47": "On-Sale General (Eating)",
    "48": "On-Sale General (Public)",
    "58": "Caterer",
    "61": "On-Sale Beer (Public Golf)",
    "75": "Brewpub",
  };
  return typeMap[type] || type;
}

export function SignalsDashboard({
  signals,
  compact = false,
  className,
}: SignalsDashboardProps) {
  const [expandedSignals, setExpandedSignals] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string) => {
    setExpandedSignals((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div className={cn("space-y-2", className)}>
      {signals.map((signal) => {
        const Icon = ICON_MAP[signal.icon] || MapPin;
        const statusColor = signal.present
          ? signal.score >= 70
            ? "bg-emerald-500"
            : signal.score >= 40
              ? "bg-amber-500"
              : "bg-rose-500"
          : "bg-gray-300";

        const isExpandable = (signal.id === "abcLicense" || signal.id === "healthInspection" || signal.id === "buildingPermit" || signal.id === "caSos" || signal.id === "googleMaps") && (signal.rawData?.length ?? 0) > 0;
        const isExpanded = expandedSignals.has(signal.id);

        return (
          <div key={signal.id}>
            <div
              onClick={isExpandable ? () => toggleExpand(signal.id) : undefined}
              onKeyDown={isExpandable ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleExpand(signal.id); } } : undefined}
              role={isExpandable ? "button" : undefined}
              tabIndex={isExpandable ? 0 : undefined}
              aria-expanded={isExpandable ? isExpanded : undefined}
              className={cn(
                "flex items-center gap-3",
                compact ? "py-1" : "py-2 px-3 rounded-lg bg-gray-50",
                isExpandable && "cursor-pointer hover:bg-gray-100 transition-colors"
              )}
            >
              <div className="flex items-center gap-2 min-w-[120px]">
                {signal.id === "buildingPermit" ? (
                  <img
                    src="/icons/tools-icon.png"
                    alt="Building permit"
                    className="w-4 h-4 flex-shrink-0"
                    style={{
                      filter: signal.present
                        ? "invert(55%) sepia(98%) saturate(456%) hue-rotate(360deg) brightness(103%) contrast(101%)"
                        : "grayscale(100%) opacity(0.5)"
                    }}
                  />
                ) : (
                  <Icon className="w-4 h-4 text-gray-500 flex-shrink-0" />
                )}
                <span className="text-sm font-medium text-gray-700">
                  {signal.name}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-1">
                {/* Google Maps - large clickable button */}
                {signal.id === "googleMaps" && signal.present ? (
                  (() => {
                    const hasPriorClosure = signal.rawData?.some((d: any) => d.type === 'closed_businesses');
                    const closedBizName = hasPriorClosure
                      ? signal.rawData?.find((d: any) => d.type === 'closed_businesses')?.businesses?.[0]?.name
                      : null;

                    // Use amber styling for prior closure, blue for regular
                    const containerClass = hasPriorClosure
                      ? "flex-1 flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 hover:border-amber-400 transition-colors cursor-pointer"
                      : "flex-1 flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 hover:border-blue-300 transition-colors cursor-pointer";

                    return signal.url ? (
                      <a
                        href={signal.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className={containerClass}
                      >
                        {/* Left side - Status info */}
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          {hasPriorClosure ? (
                            <>
                              <Store className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                              <span className="w-2 h-2 rounded-full flex-shrink-0 bg-amber-500" />
                              <span className="text-xs font-medium text-amber-700">
                                {closedBizName ? `${closedBizName} closed here` : 'Prior closure'}
                              </span>
                            </>
                          ) : (
                            <>
                              <img src="/icons/google-maps.png" alt="Google Maps" className="w-3.5 h-3.5 flex-shrink-0" />
                              <span className={cn("w-2 h-2 rounded-full flex-shrink-0", statusColor)} />
                              <span className="text-xs font-medium text-gray-900">{signal.status}</span>
                              {(signal.rating !== undefined && signal.rating !== null) && (
                                <>
                                  <span className="text-gray-300">|</span>
                                  <span className="flex items-center gap-0.5">
                                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                                    <span className="text-xs font-semibold text-gray-900">{signal.rating}</span>
                                  </span>
                                  {(signal.reviewCount !== undefined && signal.reviewCount !== null) && (
                                    <span className="text-gray-500 text-xs">({signal.reviewCount})</span>
                                  )}
                                </>
                              )}
                            </>
                          )}
                        </div>
                        {/* Right side - link indicator */}
                        <div className={cn(
                          "flex items-center gap-1 font-medium text-xs whitespace-nowrap",
                          hasPriorClosure ? "text-amber-700" : "text-blue-600"
                        )}>
                          <span>{hasPriorClosure ? "View" : "Maps"}</span>
                          <ExternalLink className="w-3 h-3" />
                        </div>
                      </a>
                    ) : (
                      <div className={cn(
                        "flex-1 flex items-center gap-1.5 px-2 py-1.5 rounded-lg border whitespace-nowrap",
                        hasPriorClosure ? "border-amber-300 bg-amber-50" : "border-gray-200 bg-gray-50"
                      )}>
                        {hasPriorClosure ? (
                          <>
                            <Store className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                            <span className="w-2 h-2 rounded-full flex-shrink-0 bg-amber-500" />
                            <span className="text-xs font-medium text-amber-700">
                              {closedBizName ? `${closedBizName} closed here` : 'Prior closure'}
                            </span>
                          </>
                        ) : (
                          <>
                            <img src="/icons/google-maps.png" alt="Google Maps" className="w-3.5 h-3.5 flex-shrink-0" />
                            <span className={cn("w-2 h-2 rounded-full flex-shrink-0", statusColor)} />
                            <span className="text-xs font-medium text-gray-900">{signal.status}</span>
                            {(signal.rating !== undefined && signal.rating !== null) && (
                              <>
                                <span className="text-gray-300">|</span>
                                <span className="flex items-center gap-0.5">
                                  <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                                  <span className="text-xs font-semibold text-gray-900">{signal.rating}</span>
                                </span>
                                {(signal.reviewCount !== undefined && signal.reviewCount !== null) && (
                                  <span className="text-gray-500 text-xs">({signal.reviewCount})</span>
                                )}
                              </>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })()
                ) : signal.id === "googleMaps" ? (
                  <span className="text-sm text-gray-400">{signal.status || "N/A"}</span>
                ) : (
                  <span
                    className={cn(
                      "w-2 h-2 rounded-full flex-shrink-0",
                      statusColor
                    )}
                  />
                )}

                {/* Non-Google Maps signals */}
                {signal.id !== "googleMaps" && (
                  <span
                    className={cn(
                      "text-sm",
                      signal.present ? "text-gray-900" : "text-gray-400"
                    )}
                  >
                    {signal.status || "N/A"}
                  </span>
                )}

                {/* Show details for non-Google Maps signals */}
                {signal.id !== "googleMaps" && signal.details && (
                  <>
                    <span className="text-gray-300">|</span>
                    <span className="text-sm text-gray-500">{signal.details}</span>
                  </>
                )}
              </div>

              {/* Expand/collapse indicator */}
              {isExpandable && (
                <div className="flex-shrink-0 text-gray-400">
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </div>
              )}
            </div>

            {/* Expanded details for CA SOS */}
            {isExpanded && signal.id === "caSos" && signal.rawData && (
              <div className="ml-6 mt-1 space-y-1 border-l-2 border-gray-200 pl-4 py-2">
                {signal.rawData.map((sos: any, idx: number) => (
                  <div key={idx} className="text-sm bg-white rounded border border-gray-100 p-2 space-y-1">
                    {sos.entity_name && (
                      <div className="font-medium text-gray-900">{sos.entity_name}</div>
                    )}
                    {sos.entity_number && (
                      <div className="text-xs text-gray-500">Entity #: {sos.entity_number}</div>
                    )}
                    {sos.initial_filing_date && (
                      <div className="text-xs text-gray-500">
                        Filed: {new Date(sos.initial_filing_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </div>
                    )}
                    {sos.filing_agent && (
                      <div className="text-xs text-gray-500">Agent: {sos.filing_agent}</div>
                    )}
                    {sos.principal_address && (
                      <div className="text-xs text-gray-600 mt-1 bg-gray-50 p-1.5 rounded">
                        <span className="font-medium">Address: </span>
                        {sos.principal_address}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Expanded details for Google Maps - closed businesses */}
            {isExpanded && signal.id === "googleMaps" && signal.rawData && (
              <div className="ml-6 mt-1 space-y-1 border-l-2 border-amber-200 pl-4 py-2">
                {signal.rawData.map((data: any, idx: number) => {
                  if (data.type !== 'closed_businesses') return null;
                  return (
                    <div key={idx} className="text-sm bg-amber-50 rounded border border-amber-200 p-3 space-y-2">
                      <div className="flex items-center gap-2 text-amber-700 font-semibold">
                        <Store className="w-4 h-4" />
                        Previous Restaurant at this Address
                      </div>
                      {Array.isArray(data.businesses) && data.businesses.map((business: any, bizIdx: number) => (
                        <div key={bizIdx} className="space-y-1.5 bg-white rounded p-2 border border-amber-100">
                          <div className="font-medium text-gray-900">{business.name}</div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-medium">
                              {business.business_status?.replace(/_/g, ' ') || 'CLOSED'}
                            </span>
                          </div>
                          {/* Show last review date as estimated close date if no explicit close date */}
                          {(business.estimated_close_date || business.last_review_date) && (
                            <div className="text-xs text-gray-600">
                              {business.estimated_close_date
                                ? `Closed: ${new Date(business.estimated_close_date).toLocaleDateString("en-US", { month: "short", year: "numeric" })}`
                                : business.last_review_date
                                ? `Last activity: ${new Date(business.last_review_date).toLocaleDateString("en-US", { month: "short", year: "numeric" })}`
                                : null
                              }
                            </div>
                          )}
                          {(business.rating !== undefined || business.user_rating_count) && (
                            <div className="flex items-center gap-1.5 text-xs text-gray-500">
                              {business.rating !== undefined && (
                                <span className="flex items-center gap-0.5">
                                  <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                                  <span className="font-medium text-gray-700">{business.rating}</span>
                                </span>
                              )}
                              {business.user_rating_count && (
                                <span>({business.user_rating_count} reviews)</span>
                              )}
                            </div>
                          )}
                          {business.types && business.types.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {business.types.slice(0, 3).map((type: string, typeIdx: number) => (
                                <span key={typeIdx} className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded">
                                  {type.replace(/_/g, ' ')}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                      {data.signal_interpretation && (
                        <p className="text-xs text-amber-700 bg-amber-100 rounded p-2 mt-2">
                          <span className="font-medium">Signal: </span>
                          {data.signal_interpretation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Expanded details for licenses */}
            {isExpanded && signal.id === "abcLicense" && signal.rawData && (
              <div className="ml-6 mt-1 space-y-1 border-l-2 border-gray-200 pl-4 py-2">
                {signal.rawData.map((license: any, idx: number) => {
                  // Parse license type - could be "47" or "47 - Full description"
                  const typeStr = license.license_type || license.type || "";
                  const typeNumber = typeStr.split(" ")[0]?.replace(/[^0-9]/g, "");
                  const typeDescription = typeStr.includes(" - ") ? typeStr : formatLicenseType(typeNumber);

                  return (
                    <div key={idx} className="text-sm bg-white rounded border border-gray-100 p-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-gray-900 text-xs">
                          {typeDescription}
                        </span>
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-xs font-medium flex-shrink-0",
                          (license.status || license.license_status)?.toLowerCase().includes("active")
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                        )}>
                          {license.status || license.license_status || "Unknown"}
                        </span>
                      </div>
                      {license.license_number && (
                        <div className="text-xs text-gray-500 mt-1">
                          License #: {license.license_number}
                        </div>
                      )}
                      {(license.issue_date || license.issued_date) && (
                        <div className="text-xs text-gray-500">
                          Issued: {new Date(license.issue_date || license.issued_date).toLocaleDateString()}
                        </div>
                      )}
                      {(license.expiration_date || license.expires) && (
                        <div className="text-xs text-gray-500">
                          Expires: {new Date(license.expiration_date || license.expires).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Expanded details for health inspections */}
            {isExpanded && signal.id === "healthInspection" && signal.rawData && Array.isArray(signal.rawData) && (() => {
              // Sort by date descending (most recent first)
              const sorted = [...signal.rawData].sort((a: any, b: any) => {
                const dateA = new Date(a.inspection_date || a.date || 0).getTime();
                const dateB = new Date(b.inspection_date || b.date || 0).getTime();
                return dateB - dateA;
              });

              // Get latest 2, and first one chronologically (last in sorted array)
              const latest2 = sorted.slice(0, 2);
              const firstChronologically = sorted.length > 2 ? sorted[sorted.length - 1] : null;
              const middleCount = sorted.length - 3;

              const renderInspection = (inspection: any, idx: number, label?: string) => (
                <div key={idx} className="text-sm bg-white rounded border border-gray-100 p-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-gray-900">
                      {inspection.inspection_date || inspection.date
                        ? new Date(inspection.inspection_date || inspection.date).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric"
                          })
                        : "Inspection"
                      }
                      {label && <span className="text-xs text-gray-500 ml-2">({label})</span>}
                    </span>
                    <span className={cn(
                      "px-2 py-0.5 rounded-full text-xs font-medium",
                      (() => {
                        const grade = (inspection.grade || inspection.result || "").toString().toUpperCase();
                        if (grade.startsWith("A") || grade.includes("PASS")) return "bg-emerald-100 text-emerald-700";
                        if (grade.startsWith("B")) return "bg-lime-100 text-lime-700";
                        if (grade.startsWith("C")) return "bg-amber-100 text-amber-700";
                        return "bg-gray-100 text-gray-700";
                      })()
                    )}>
                      {inspection.grade || inspection.result || inspection.status || "Inspected"}
                    </span>
                  </div>
                  {(inspection.inspection_type || inspection.type) && (
                    <div className="text-xs text-gray-500 mt-1">
                      {inspection.inspection_type || inspection.type}
                    </div>
                  )}
                  {(inspection.score || inspection.inspection_score) && (
                    <div className="text-xs text-gray-500">
                      Score: {inspection.score || inspection.inspection_score}
                    </div>
                  )}
                  {(inspection.violations !== undefined && inspection.violations !== null && inspection.violations !== '' &&
                    (Array.isArray(inspection.violations) ? inspection.violations.length > 0 : true)) && (
                    <div className="text-xs text-gray-500">
                      Violations: {Array.isArray(inspection.violations) ? inspection.violations.length : inspection.violations}
                    </div>
                  )}
                </div>
              );

              return (
                <div className="ml-6 mt-1 space-y-1 border-l-2 border-gray-200 pl-4 py-2">
                  {latest2.map((inspection: any, idx: number) =>
                    renderInspection(inspection, idx, idx === 0 ? "Most recent" : undefined)
                  )}
                  {middleCount > 0 && (
                    <div className="text-xs text-gray-400 italic py-1">
                      ... {middleCount} more inspection{middleCount > 1 ? 's' : ''} ...
                    </div>
                  )}
                  {firstChronologically && renderInspection(firstChronologically, sorted.length - 1, "First routine inspection")}
                </div>
              );
            })()}

            {/* Expanded details for building permits */}
            {isExpanded && signal.id === "buildingPermit" && signal.rawData && (
              <div className="ml-6 mt-1 space-y-1 border-l-2 border-gray-200 pl-4 py-2">
                {signal.rawData.map((permit: any, idx: number) => (
                  <div key={idx} className="text-sm bg-white rounded border border-gray-100 p-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-gray-900">
                        {permit.permit_type || permit.type || "Permit"}
                      </span>
                      <span className={cn(
                        "px-2 py-0.5 rounded-full text-xs font-medium",
                        permit.status?.toLowerCase().includes("final") || permit.status?.toLowerCase().includes("complete")
                          ? "bg-emerald-100 text-emerald-700"
                          : permit.status?.toLowerCase().includes("issued")
                          ? "bg-blue-100 text-blue-700"
                          : "bg-amber-100 text-amber-700"
                      )}>
                        {permit.status || "Issued"}
                      </span>
                    </div>
                    {permit.permit_number && (
                      <div className="text-xs text-gray-500 mt-1">
                        Permit #: {permit.permit_number}
                      </div>
                    )}
                    {(permit.permit_issue_date || permit.issue_date) && (
                      <div className="text-xs text-gray-500">
                        Issued: {new Date(permit.permit_issue_date || permit.issue_date).toLocaleDateString()}
                      </div>
                    )}
                    {(permit.valuation || permit.project_valuation || permit.estimated_value) && (
                      <div className="text-xs text-gray-500">
                        Valuation: ${Number(String(permit.valuation || permit.project_valuation || permit.estimated_value).replace(/[$,]/g, '')).toLocaleString()}
                      </div>
                    )}
                    {(permit.work_description || permit.description) && (
                      <div className="text-xs text-gray-600 mt-1 bg-gray-50 p-1.5 rounded">
                        <span className="font-medium">Work: </span>
                        {permit.work_description || permit.description}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface SignalsDashboardCompactProps {
  signals: SignalSource[];
  className?: string;
}

export function SignalsDashboardCompact({
  signals,
  className,
}: SignalsDashboardCompactProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      {signals.map((signal) => {
        const Icon = ICON_MAP[signal.icon] || MapPin;
        const statusColor = signal.present
          ? signal.score >= 70
            ? "text-emerald-600"
            : signal.score >= 40
              ? "text-amber-600"
              : "text-rose-600"
          : "text-gray-300";

        // Special tooltip for Google Maps with star
        const tooltip = signal.id === "googleMaps" && signal.present && signal.rating
          ? `${signal.name}: ${signal.status} | ★ ${signal.rating} (${signal.reviewCount || 0} reviews)`
          : `${signal.name}: ${signal.status || "N/A"}${signal.details ? ` | ${signal.details}` : ""}`;

        return (
          <div
            key={signal.id}
            className="flex items-center gap-0.5"
            title={tooltip}
          >
            <Icon className={cn("w-3.5 h-3.5", statusColor)} />
            {/* Show small star for Google Maps if has rating */}
            {signal.id === "googleMaps" && signal.present && signal.rating && (
              <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400" />
            )}
          </div>
        );
      })}
    </div>
  );
}
