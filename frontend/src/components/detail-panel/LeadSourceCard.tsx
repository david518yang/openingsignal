"use client";

import { Restaurant } from "@/lib/api";
import {
  FileText,
  Building2,
  Wine,
  HeartPulse,
  Hammer,
  Newspaper,
  Instagram,
  Map,
  Calendar,
  Sprout,
  Landmark,
  Ship,
  Megaphone,
  Search,
  type LucideIcon,
} from "lucide-react";

/**
 * LeadSourceCard — surfaces "where did this lead come from?" in one terse row.
 *
 * Reads two signals off the restaurant row:
 *   1. The first `pipeline:*` tag — that's the discovery agent
 *   2. `created_at` — when the agent first surfaced this lead
 *
 * Plus an optional lead-rescue indicator if a `_user_overlay_` or
 * `_resolver_overlay_` tag is present (means a human or the resolver agent
 * applied a corrective overlay).
 */

interface SourceMeta {
  label: string;
  icon: LucideIcon;
  tone: string; // tailwind utility classes for the icon container
}

const PIPELINE_SOURCES: Record<string, SourceMeta> = {
  ceqanet:                  { label: "CEQA filing",          icon: Landmark,  tone: "bg-purple-50 text-purple-700 border-purple-200" },
  "ca-sos":                 { label: "CA Secretary of State", icon: FileText,  tone: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  ca_sos:                   { label: "CA Secretary of State", icon: FileText,  tone: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  "glendale-energov":       { label: "Glendale building permit", icon: Hammer, tone: "bg-amber-50 text-amber-700 border-amber-200" },
  "weho-energov":           { label: "West Hollywood permit",  icon: Hammer, tone: "bg-amber-50 text-amber-700 border-amber-200" },
  "burbank-energov":        { label: "Burbank building permit", icon: Hammer, tone: "bg-amber-50 text-amber-700 border-amber-200" },
  "burbank-econdev":        { label: "Burbank econ-dev",      icon: Building2, tone: "bg-blue-50 text-blue-700 border-blue-200" },
  "burbank-planning":       { label: "Burbank planning case", icon: Landmark, tone: "bg-purple-50 text-purple-700 border-purple-200" },
  "burbank-ccpa":           { label: "Burbank ConCertify",    icon: FileText, tone: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  "santa-monica-bizlic":    { label: "Santa Monica biz license", icon: Building2, tone: "bg-blue-50 text-blue-700 border-blue-200" },
  "beverly-hills-hdl":      { label: "Beverly Hills HdL",     icon: Building2, tone: "bg-blue-50 text-blue-700 border-blue-200" },
  hdl_business_licenses:    { label: "HdL business license",   icon: Building2, tone: "bg-blue-50 text-blue-700 border-blue-200" },
  "sd_deh_permits":         { label: "SD County health permit", icon: HeartPulse, tone: "bg-rose-50 text-rose-700 border-rose-200" },
  "sd-deh":                 { label: "SD County health permit", icon: HeartPulse, tone: "bg-rose-50 text-rose-700 border-rose-200" },
  "kern_county_eh":         { label: "Kern County health",     icon: HeartPulse, tone: "bg-rose-50 text-rose-700 border-rose-200" },
  "kern_county_building":   { label: "Kern County building",   icon: Hammer,    tone: "bg-amber-50 text-amber-700 border-amber-200" },
  "epicla":                 { label: "EPICLA planning",        icon: Landmark,  tone: "bg-purple-50 text-purple-700 border-purple-200" },
  "ladbs":                  { label: "LADBS permit",           icon: Hammer,    tone: "bg-amber-50 text-amber-700 border-amber-200" },
  "anaheim":                { label: "Anaheim discovery",      icon: Building2, tone: "bg-blue-50 text-blue-700 border-blue-200" },
  "garden-grove-bizlic":    { label: "Garden Grove biz license", icon: Building2, tone: "bg-blue-50 text-blue-700 border-blue-200" },
  "abc-license":            { label: "ABC license",            icon: Wine,      tone: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200" },
  abc:                      { label: "ABC license",            icon: Wine,      tone: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200" },
  "instagram-monitor":      { label: "Instagram aggregator",   icon: Instagram, tone: "bg-pink-50 text-pink-700 border-pink-200" },
  instagram:                { label: "Instagram",              icon: Instagram, tone: "bg-pink-50 text-pink-700 border-pink-200" },
  "media-feed":             { label: "Press / media feed",     icon: Newspaper, tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  whatnow:                  { label: "WhatNow press",          icon: Newspaper, tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  "google-maps":            { label: "Google Maps",            icon: Map,       tone: "bg-blue-50 text-blue-700 border-blue-200" },
  ground_truth:             { label: "Ground-truth audit",     icon: Search,    tone: "bg-slate-50 text-slate-700 border-slate-200" },
};

const FALLBACK_SOURCE: SourceMeta = {
  label: "Pipeline discovery",
  icon: Sprout,
  tone: "bg-slate-50 text-slate-700 border-slate-200",
};

function findPipelineTag(tags: string[]): string | null {
  for (const t of tags) {
    if (typeof t === "string" && t.startsWith("pipeline:")) return t.slice("pipeline:".length);
  }
  return null;
}

function findRescueTag(tags: string[]): { label: string; tone: string } | null {
  if (tags.some((t) => typeof t === "string" && t.includes("user_overlay"))) {
    return { label: "Human-rescued", tone: "bg-violet-50 text-violet-700 border-violet-200" };
  }
  if (tags.some((t) => typeof t === "string" && t.includes("resolver_overlay"))) {
    return { label: "Auto-resolved", tone: "bg-violet-50 text-violet-700 border-violet-200" };
  }
  return null;
}

function findPressTag(tags: string[]): { label: string; icon: LucideIcon } | null {
  if (tags.some((t) => t === "press_coverage_whatnow")) {
    return { label: "WhatNow coverage", icon: Newspaper };
  }
  if (tags.some((t) => typeof t === "string" && t.startsWith("name_resolved_via_press"))) {
    return { label: "Resolved via press", icon: Newspaper };
  }
  if (tags.some((t) => typeof t === "string" && t.startsWith("name_resolved_via_instagram"))) {
    return { label: "Resolved via Instagram", icon: Instagram };
  }
  return null;
}

function formatRelativeAge(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  const days = Math.floor((Date.now() - t) / 86_400_000);
  if (days < 1) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days}d ago`;
  if (days < 60) return "1mo ago";
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export function LeadSourceCard({ restaurant }: { restaurant: Restaurant }) {
  const tags = (restaurant.tags as string[] | null) || [];
  const pipelineTag = findPipelineTag(tags);
  const rescue = findRescueTag(tags);
  const press = findPressTag(tags);

  // If we have nothing to surface, skip — don't render an empty card
  if (!pipelineTag && !rescue && !press && !restaurant.created_at) return null;

  const meta = pipelineTag
    ? PIPELINE_SOURCES[pipelineTag] ?? FALLBACK_SOURCE
    : FALLBACK_SOURCE;
  const Icon = meta.icon;
  const detected = formatRelativeAge(restaurant.created_at);

  return (
    <div className="px-3 md:px-4">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500 mb-1.5">
        <Search className="w-3 h-3" />
        Source
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {pipelineTag && (
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-[11px] font-medium ${meta.tone}`}
            title={`Discovered via ${meta.label}`}
          >
            <Icon className="w-3 h-3 shrink-0" />
            <span className="truncate max-w-[180px]">{meta.label}</span>
          </span>
        )}
        {detected && (
          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] text-slate-600">
            <Calendar className="w-3 h-3 shrink-0" />
            <span>Detected {detected}</span>
          </span>
        )}
        {press && (
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-[11px] font-medium text-emerald-700">
            <press.icon className="w-3 h-3 shrink-0" />
            <span>{press.label}</span>
          </span>
        )}
        {rescue && (
          <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-1 text-[11px] font-medium ${rescue.tone}`}>
            <Megaphone className="w-3 h-3 shrink-0" />
            <span>{rescue.label}</span>
          </span>
        )}
      </div>
    </div>
  );
}
