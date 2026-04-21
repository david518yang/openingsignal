"use client";

import { cn } from "@/lib/utils";
import { Restaurant } from "@/lib/api";
import { FileText, HardHat, Calendar, Store, Clock, Wine, HeartPulse, Gavel, MapPin } from "lucide-react";

interface TimelineEvent {
  id: string;
  label: string;
  date: string;
  detail?: string;
  icon: React.ComponentType<{ className?: string }>;
  status: "completed" | "upcoming" | "recent" | "pending";
}

interface RestaurantTimelineProps {
  restaurant: Restaurant;
  className?: string;
}

// Canonical milestone sequence for next-step logic
const MILESTONE_SEQUENCE: Array<{
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "filing", label: "Business Filed", icon: FileText },
  { id: "zoning", label: "Zoning Filing", icon: Gavel },
  { id: "permit", label: "Building Permit", icon: HardHat },
  { id: "alcohol", label: "ABC License", icon: Wine },
  { id: "health", label: "Health Inspection", icon: HeartPulse },
  { id: "operational", label: "Google Maps Listing", icon: MapPin },
  { id: "opening", label: "Grand Opening", icon: Store },
];

function formatTimelineDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function getTimelineEvents(restaurant: Restaurant): TimelineEvent[] {
  const now = Date.now();
  const events: TimelineEvent[] = [];
  const evidenceSos = (restaurant.evidence as any)?.ca_sos;
  const sosFilingDate = evidenceSos?.initial_filing_date;
  const sosStatus = evidenceSos?.status;

  // SOS Filing - only if date exists
  if (sosFilingDate) {
    const filingTs = new Date(sosFilingDate).getTime();
    events.push({
      id: "filing",
      label: "Business Filed",
      date: formatTimelineDate(sosFilingDate),
      detail: sosStatus ? `Status: ${sosStatus}` : undefined,
      icon: FileText,
      status: filingTs <= now ? "completed" : "upcoming",
    });
  }

  // CUB/Zoning Filing
  const cubEntitlement = (restaurant.evidence as any)?.cub_entitlement;
  if (cubEntitlement?.filing_date) {
    const filingTs = new Date(cubEntitlement.filing_date).getTime();
    events.push({
      id: "zoning",
      label: cubEntitlement.case_type
        ? `Zoning: ${cubEntitlement.case_type}`
        : "Zoning Filing",
      date: formatTimelineDate(cubEntitlement.filing_date),
      detail: cubEntitlement.case_determination
        ? `${cubEntitlement.case_determination}`
        : "Pending",
      icon: Gavel,
      status: filingTs <= now ? "completed" : "upcoming",
    });
  }

  // Building Permits - only if date exists
  const permits = (restaurant.evidence as any)?.building_permits;
  if (restaurant.latest_permit_date || (permits && permits.length > 0)) {
    const permitDate = restaurant.latest_permit_date || permits?.[0]?.permit_issue_date || permits?.[0]?.issue_date;
    const permitType = restaurant.latest_permit_type || permits?.[0]?.permit_type;

    if (permitDate) {
      const permitTs = new Date(permitDate).getTime();
      const isRecent = (now - permitTs) < (90 * 24 * 60 * 60 * 1000);

      events.push({
        id: "permit",
        label: permitType ? `Permit: ${permitType}` : "Building Permit",
        date: formatTimelineDate(permitDate),
        detail: permits?.length > 1 ? `${permits.length} permits total` : undefined,
        icon: HardHat,
        status: permitTs <= now ? (isRecent ? "recent" : "completed") : "upcoming",
      });
    }
  }

  // ABC License - only if exists
  const abc = (restaurant.evidence as any)?.abc_licenses ?? restaurant.alcohol_license_details;
  if (abc && Array.isArray(abc) && abc.length > 0) {
    const license = abc[0];
    const licenseDate = license.issue_date || license.issued_date;
    const licenseStatus = license.status || license.license_status;

    if (licenseDate) {
      events.push({
        id: "alcohol",
        label: "Alcohol License",
        date: formatTimelineDate(licenseDate),
        detail: licenseStatus ? `Status: ${licenseStatus}` : undefined,
        icon: Wine,
        status: licenseStatus?.toLowerCase().includes("active") ? "completed" : "upcoming",
      });
    }
  }

  // Health Inspection - show first inspection chronologically
  const health = (restaurant.evidence as any)?.health_inspection?.inspections;
  if (health && Array.isArray(health) && health.length > 0) {
    const sortedHealth = [...health].sort((a: any, b: any) => {
      const dateA = new Date(a.inspection_date || a.date || 0).getTime();
      const dateB = new Date(b.inspection_date || b.date || 0).getTime();
      return dateA - dateB;
    });
    const firstInspection = sortedHealth[0];
    const inspectionDate = firstInspection.inspection_date || firstInspection.date;
    const grade = firstInspection.grade || firstInspection.result;
    const rawDesc: string =
      (typeof firstInspection.description === "string" && firstInspection.description.trim()) ||
      (typeof firstInspection.inspection_type === "string" && firstInspection.inspection_type.trim()) ||
      "";
    const descU = rawDesc.toUpperCase();
    const label = /PLAN REVIEW|PLAN CHECK|FP0?9|FP10/.test(descU)
      ? "Health Plan Review"
      : /\bCOMMISSARY\b/.test(descU)
        ? "Commissary Permit"
        : /\bMOBILE\b|FOOD TRUCK/.test(descU)
          ? "Mobile Food Permit"
          : /RE0?\d|RE1\d|ROUTINE/.test(descU)
            ? "Health Permit"
            : "Health Inspection";
    const status: string | undefined =
      typeof firstInspection.status === "string" ? firstInspection.status : undefined;
    const tagMatch = rawDesc.match(/\[([^\]]+)\]/);
    const projectTag = tagMatch ? tagMatch[1] : null;
    const detailParts: string[] = [];
    if (projectTag) detailParts.push(projectTag);
    if (status) detailParts.push(status);
    if (grade) detailParts.push(`Grade: ${grade}`);

    if (inspectionDate) {
      events.push({
        id: "health",
        label,
        date: formatTimelineDate(inspectionDate),
        detail: detailParts.length ? detailParts.join(" · ") : undefined,
        icon: HeartPulse,
        status: "completed",
      });
    }
  }

  // Google Maps Listing — completed whenever we have a real listing.
  // Serper-sourced records have found=true + cid but no business_status,
  // so keying on business_status alone drops most valid matches. Treat the
  // listing as a completed milestone when we've identified it and it isn't
  // flagged permanently closed.
  const gmaps = (restaurant.evidence as any)?.google_maps;
  const gmapsStatus = gmaps?.business_status?.toUpperCase?.();
  const hasListing = !!(gmaps?.place_id || gmaps?.cid || gmaps?.google_maps_url || gmaps?.url);
  if (
    gmaps?.found === true
    && hasListing
    && gmapsStatus !== "CLOSED_PERMANENTLY"
    && gmaps?.city_mismatch !== true
  ) {
    const reviewCount = gmaps.user_rating_count ?? gmaps.review_count;
    const detailBits: string[] = [];
    if (gmaps.rating) {
      detailBits.push(`★ ${gmaps.rating}${reviewCount ? ` (${reviewCount} reviews)` : ''}`);
    } else if (reviewCount) {
      detailBits.push(`${reviewCount} reviews`);
    }
    if (gmapsStatus && gmapsStatus !== "OPERATIONAL") {
      detailBits.push(gmapsStatus.toLowerCase().replace(/_/g, " "));
    }
    const firstReview = gmaps.first_review_date || gmaps.earliest_review_date;
    events.push({
      id: "operational",
      label: gmapsStatus === "OPERATIONAL" || !gmapsStatus ? "Now Open" : "Listed on Google Maps",
      date: firstReview ? formatTimelineDate(firstReview) : "Currently operational",
      detail: detailBits.length ? detailBits.join(" · ") : undefined,
      icon: Store,
      status: "completed",
    });
  }

  // Estimated Opening - only if exists
  if (restaurant.estimated_opening_start || restaurant.estimated_opening_end) {
    const openingDate = restaurant.estimated_opening_start || restaurant.estimated_opening_end;
    const openingTs = new Date(openingDate!).getTime();

    let dateDisplay = formatTimelineDate(openingDate!);
    if (restaurant.estimated_opening_start && restaurant.estimated_opening_end &&
        restaurant.estimated_opening_start !== restaurant.estimated_opening_end) {
      dateDisplay = `${formatTimelineDate(restaurant.estimated_opening_start)} - ${formatTimelineDate(restaurant.estimated_opening_end)}`;
    }

    events.push({
      id: "opening",
      label: "Est. Opening",
      date: dateDisplay,
      detail: restaurant.opening_estimate_method
        ? `Based on ${restaurant.opening_estimate_method.replace(/_/g, " ")}`
        : undefined,
      icon: Calendar,
      status: openingTs <= now ? "completed" : "upcoming",
    });
  } else if (restaurant.location_start_date) {
    const openingTs = new Date(restaurant.location_start_date).getTime();
    events.push({
      id: "opening",
      label: "Intended Opening",
      date: formatTimelineDate(restaurant.location_start_date),
      detail: "From registration",
      icon: Calendar,
      status: openingTs <= now ? "completed" : "upcoming",
    });
  }

  // Sort events by date (completed first, then by actual date)
  events.sort((a, b) => {
    if (a.id === "operational") return 1;
    if (b.id === "operational") return -1;

    try {
      const dateA = a.date.includes("operational") ? Infinity : new Date(a.date).getTime();
      const dateB = b.date.includes("operational") ? Infinity : new Date(b.date).getTime();
      return dateA - dateB;
    } catch {
      return 0;
    }
  });

  // Add pending next-step milestones
  const completedIds = new Set(events.map((e) => e.id));
  let lastCompletedIndex = -1;
  for (let i = MILESTONE_SEQUENCE.length - 1; i >= 0; i--) {
    if (completedIds.has(MILESTONE_SEQUENCE[i].id)) {
      lastCompletedIndex = i;
      break;
    }
  }

  // Only add pending steps that come AFTER the last completed step
  if (lastCompletedIndex >= 0) {
    for (let i = lastCompletedIndex + 1; i < MILESTONE_SEQUENCE.length; i++) {
      const milestone = MILESTONE_SEQUENCE[i];
      if (!completedIds.has(milestone.id)) {
        events.push({
          id: milestone.id,
          label: milestone.label,
          date: "",
          icon: milestone.icon,
          status: "pending",
        });
      }
    }
  }

  return events;
}

export function RestaurantTimeline({ restaurant, className }: RestaurantTimelineProps) {
  const events = getTimelineEvents(restaurant);

  if (events.length === 0) {
    return (
      <div className={cn("text-sm text-gray-400 italic py-4 text-center", className)}>
        No timeline events available yet
      </div>
    );
  }

  return (
    <div className={cn("relative", className)}>
      {/* Timeline connector line */}
      {events.length > 1 && (
        <div className="absolute left-4 top-6 bottom-6 w-0.5 bg-gray-200" />
      )}

      <div className="space-y-4">
        {events.map((event) => {
          const Icon = event.icon;
          const statusColors = {
            completed: {
              border: "border-emerald-500",
              icon: "text-emerald-500",
              text: "text-gray-900",
              dateText: "text-emerald-600",
              detailText: "text-gray-500",
              bg: "bg-white",
            },
            recent: {
              border: "border-blue-500",
              icon: "text-blue-500",
              text: "text-gray-900",
              dateText: "text-blue-600",
              detailText: "text-gray-500",
              bg: "bg-white",
            },
            upcoming: {
              border: "border-amber-500",
              icon: "text-amber-500",
              text: "text-gray-700",
              dateText: "text-amber-600",
              detailText: "text-gray-400",
              bg: "bg-white",
            },
            pending: {
              border: "border-gray-300 border-dashed",
              icon: "text-gray-300",
              text: "text-gray-400",
              dateText: "text-gray-300",
              detailText: "text-gray-300",
              bg: "bg-gray-50",
            },
          };
          const colors = statusColors[event.status];

          return (
            <div key={event.id} className="relative flex items-start gap-4">
              {/* Icon circle */}
              <div
                className={cn(
                  "relative z-10 flex items-center justify-center w-8 h-8 rounded-full border-2",
                  colors.border,
                  colors.bg
                )}
              >
                <Icon className={cn("w-4 h-4", colors.icon)} />
              </div>

              {/* Content */}
              <div className="flex-1 pt-0.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className={cn("font-medium text-sm", colors.text)}>
                      {event.label}
                    </span>
                    {event.detail && (
                      <p className={cn("text-xs mt-0.5", colors.detailText)}>
                        {event.detail}
                      </p>
                    )}
                  </div>
                  {event.date && (
                    <span className={cn("text-sm whitespace-nowrap", colors.dateText)}>
                      {event.date}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Compact horizontal timeline for cards
interface RestaurantTimelineCompactProps {
  restaurant: Restaurant;
  className?: string;
}

export function RestaurantTimelineCompact({
  restaurant,
  className,
}: RestaurantTimelineCompactProps) {
  const events = getTimelineEvents(restaurant).filter(
    (e) => e.status !== "pending"
  );

  if (events.length === 0) {
    return null;
  }

  return (
    <div className={cn("flex items-center gap-1", className)}>
      {events.slice(0, 4).map((event, index) => {
        const Icon = event.icon;
        const isLast = index === Math.min(events.length, 4) - 1;

        return (
          <div key={event.id} className="flex items-center">
            <div
              className={cn(
                "flex items-center justify-center w-5 h-5 rounded-full",
                event.status === "completed" && "bg-emerald-100",
                event.status === "recent" && "bg-blue-100",
                event.status === "upcoming" && "bg-amber-100"
              )}
              title={`${event.label}: ${event.date}${event.detail ? ` - ${event.detail}` : ""}`}
            >
              <Icon
                className={cn(
                  "w-3 h-3",
                  event.status === "completed" && "text-emerald-600",
                  event.status === "recent" && "text-blue-600",
                  event.status === "upcoming" && "text-amber-600"
                )}
              />
            </div>
            {!isLast && (
              <div
                className={cn(
                  "w-3 h-0.5",
                  event.status === "completed" ? "bg-emerald-300" :
                  event.status === "recent" ? "bg-blue-300" : "bg-gray-200"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
