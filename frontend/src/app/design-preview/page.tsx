"use client";

/**
 * Dev-only before/after gallery for the redesigned lead card. Not linked from
 * the app and returns 404 in production — exists so card states can be
 * reviewed without an authed session against live data.
 */

import { notFound } from "next/navigation";
import { RestaurantCardCompact } from "@/components/RestaurantCardCompact";
import { RestaurantCardCompactLegacy } from "./RestaurantCardCompactLegacy";
import type { Restaurant } from "@/lib/api";

const mockLeads = [
  {
    id: "preview-1",
    restaurant_name: "Konbi Echo Park",
    address: "1463 Sunset Blvd, Los Angeles, CA 90026",
    zip_code: "90026",
    restaurant_type: "Japanese Cafe",
    operational_status: "pre-open",
    opening_estimate_json: { lead_status: "active" },
    estimated_opening_start: "2026-07-01",
    estimated_opening_end: "2026-08-15",
    has_alcohol_license: true,
    pipeline_stage: "new",
    people: [
      { name: "Maria Torres", role: "Owner", phone: "3105550182", confidence: 0.82 },
    ],
    lead_analysis_json: {
      development_stage: "active_development",
      establishment_type_label: "Fast Casual",
    },
    industry_opportunities_json: { total_strong: 2, total_moderate: 1 },
    display_badges: [
      { key: "tier", label: "Coming Up (1-3 mo)", icon: "CalendarClock", tone: "orange", kind: "primary" },
      { key: "coverage", label: "Verified", icon: "BadgeCheck", tone: "green", kind: "coverage" },
      { key: "sig-permit", label: "Permit Activity", icon: "Hammer", tone: "amber", kind: "signal" },
      { key: "sig-turnover", label: "Turnover Signal", icon: "RefreshCw", tone: "blue", kind: "signal" },
    ],
    evidence: {
      ca_sos: {
        status: "ACTIVE",
        entity_name: "Konbi Echo Park LLC",
        registration_date: "2026-01-15",
      },
      building_permits: [
        {
          permit_number: "B26-0142",
          status: "Issued",
          issue_date: "2026-03-02",
          description: "Commercial kitchen build-out",
        },
      ],
      abc_licenses: [
        { license_type: "47", status: "PENDING", issue_date: "2026-04-21" },
      ],
    },
    tags: ["New ABC License"],
  },
  {
    id: "preview-2",
    restaurant_name: "Toro Negro Birrieria",
    address: "884 S Western Ave, Los Angeles, CA 90005",
    zip_code: "90005",
    restaurant_type: "Mexican",
    operational_status: "detected",
    pipeline_stage: "new",
    people: [],
    phone_numbers: [],
    display_badges: [
      { key: "tier", label: "Early Stage", icon: "Radar", tone: "slate", kind: "primary" },
      { key: "sig-permit", label: "Permit Activity", icon: "Hammer", tone: "amber", kind: "signal" },
    ],
    evidence: {
      building_permits: [
        {
          permit_number: "B26-0901",
          status: "Filed",
          issue_date: "2026-05-28",
          description: "Tenant improvement, restaurant",
        },
      ],
    },
    tags: [],
  },
  {
    id: "preview-3",
    restaurant_name: "Lúa Coffee & Wine Bar — Willow Glen Neighborhood",
    address: "2210 Park Ave, San Jose, CA 95126",
    zip_code: "95126",
    restaurant_type: "Cafe",
    operational_status: "newly-operational",
    opening_estimate_json: { lead_status: "active" },
    estimated_opening_start: "2026-05-01",
    estimated_opening_end: "2026-05-01",
    has_alcohol_license: true,
    pipeline_stage: "contacted",
    people: [
      { name: "Daniel Vu", role: "Operator", phone: "4085550144", confidence: 0.64 },
    ],
    lead_analysis_json: {
      development_stage: "pre_open",
      establishment_type_label: "Cafe & Wine Bar",
    },
    display_badges: [
      { key: "tier", label: "Opening This Month", icon: "Flame", tone: "red", kind: "primary" },
      { key: "coverage", label: "Verified", icon: "BadgeCheck", tone: "green", kind: "coverage" },
      { key: "sig-health", label: "Health Pass", icon: "ClipboardCheck", tone: "emerald", kind: "signal" },
    ],
    evidence: {
      ca_sos: { status: "ACTIVE", entity_name: "Lua Hospitality LLC" },
      health_inspection: {
        inspections: [{ date: "2026-05-20", result: "Pass" }],
      },
      abc_licenses: [
        { license_type: "42", status: "ACTIVE", issue_date: "2026-04-12" },
      ],
    },
    tags: [],
  },
  {
    id: "preview-4",
    restaurant_name: "Sunset Dumpling Haus",
    address: "Seattle, WA",
    zip_code: "98103,98107",
    restaurant_type: "unknown",
    operational_status: "unknown",
    pipeline_stage: "new",
    emails: [{ address: "hello@sunsetdumpling.com" }],
    people: [],
    evidence: {},
    tags: [],
  },
] as unknown as Restaurant[];

export default function DesignPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="min-h-screen bg-gray-100 px-6 py-10">
      <div className="mx-auto max-w-[920px]">
        <p className="mb-1 text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-gray-400">
          Design preview
        </p>
        <h1 className="mb-6 text-lg font-semibold text-gray-900">
          Lead card — before / after
        </h1>
        <div className="grid grid-cols-2 gap-x-8">
          <p className="mb-3 text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-gray-500">
            Before
          </p>
          <p className="mb-3 text-[0.75rem] font-semibold uppercase tracking-[0.1em] text-gray-500">
            After
          </p>
        </div>
        <div className="space-y-6">
          {mockLeads.map((lead) => (
            <div className="grid grid-cols-2 items-start gap-x-8" key={lead.id}>
              <RestaurantCardCompactLegacy
                restaurant={lead}
                isSaved={lead.id === "preview-3"}
                onToggleSaved={() => {}}
              />
              <RestaurantCardCompact
                restaurant={lead}
                isSaved={lead.id === "preview-3"}
                onToggleSaved={() => {}}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
