/**
 * Card colour themes for the evidence feed.
 *
 * Split out of EvidenceFeed.tsx so the resolution rules can be unit-tested --
 * the component file contains JSX, which node --test cannot import under
 * type-stripping.
 */
import { bucketForSource, type EvidenceBucket } from "@/components/detail-panel/evidenceSourceBuckets";

export interface EvidenceTheme {
  accent: string;
  surface: string;
  iconBg: string;
  iconColor: string;
}

export const FALLBACK_EVIDENCE_THEME: EvidenceTheme = {
  accent: "border-l-slate-300",
  surface: "border-slate-200 bg-white",
  iconBg: "#f1f5f9",
  iconColor: "#475569",
};

const evidenceThemes: Record<string, EvidenceTheme> = {
  ca_sos: {
    accent: "border-l-blue-400",
    surface: "border-blue-100 bg-gradient-to-br from-white to-blue-50/35",
    iconBg: "#dbeafe",
    iconColor: "#1d4ed8",
  },
  abc_license: {
    accent: "border-l-amber-400",
    surface: "border-amber-100 bg-gradient-to-br from-white to-amber-50/40",
    iconBg: "#fef3c7",
    iconColor: "#b45309",
  },
  building_permit: {
    accent: "border-l-sky-400",
    surface: "border-sky-100 bg-gradient-to-br from-white to-sky-50/40",
    iconBg: "#e0f2fe",
    iconColor: "#0369a1",
  },
  health_inspection: {
    accent: "border-l-rose-400",
    surface: "border-rose-100 bg-gradient-to-br from-white to-rose-50/35",
    iconBg: "#ffe4e6",
    iconColor: "#be123c",
  },
  cub_entitlement: {
    accent: "border-l-violet-400",
    surface: "border-violet-100 bg-gradient-to-br from-white to-violet-50/35",
    iconBg: "#ede9fe",
    iconColor: "#6d28d9",
  },
  la_city_planning_case: {
    accent: "border-l-violet-500",
    surface: "border-violet-100 bg-gradient-to-br from-white to-violet-50/35",
    iconBg: "#ede9fe",
    iconColor: "#6d28d9",
  },
  la_city_planning_hearing: {
    accent: "border-l-violet-500",
    surface: "border-violet-100 bg-gradient-to-br from-white to-violet-50/35",
    iconBg: "#ede9fe",
    iconColor: "#6d28d9",
  },
  sd_county_deh_aca: {
    accent: "border-l-rose-500",
    surface: "border-rose-100 bg-gradient-to-br from-white to-rose-50/35",
    iconBg: "#ffe4e6",
    iconColor: "#be123c",
  },
  sd_deh_permit: {
    accent: "border-l-rose-500",
    surface: "border-rose-100 bg-gradient-to-br from-white to-rose-50/35",
    iconBg: "#ffe4e6",
    iconColor: "#be123c",
  },
  sb_county_official: {
    accent: "border-l-rose-400",
    surface: "border-rose-100 bg-gradient-to-br from-white to-rose-50/35",
    iconBg: "#ffe4e6",
    iconColor: "#be123c",
  },
  sd_city_dev_permit: {
    accent: "border-l-sky-500",
    surface: "border-sky-100 bg-gradient-to-br from-white to-sky-50/40",
    iconBg: "#e0f2fe",
    iconColor: "#0369a1",
  },
  chula_vista_building: {
    accent: "border-l-sky-400",
    surface: "border-sky-100 bg-gradient-to-br from-white to-sky-50/40",
    iconBg: "#e0f2fe",
    iconColor: "#0369a1",
  },
  chula_vista_planning: {
    accent: "border-l-violet-400",
    surface: "border-violet-100 bg-gradient-to-br from-white to-violet-50/35",
    iconBg: "#ede9fe",
    iconColor: "#6d28d9",
  },
  anaheim_planning: {
    accent: "border-l-violet-400",
    surface: "border-violet-100 bg-gradient-to-br from-white to-violet-50/35",
    iconBg: "#ede9fe",
    iconColor: "#6d28d9",
  },
  business_license: {
    accent: "border-l-teal-400",
    surface: "border-teal-100 bg-gradient-to-br from-white to-teal-50/35",
    iconBg: "#ccfbf1",
    iconColor: "#0f766e",
  },
  business_entity: {
    accent: "border-l-teal-400",
    surface: "border-teal-100 bg-gradient-to-br from-white to-teal-50/35",
    iconBg: "#ccfbf1",
    iconColor: "#0f766e",
  },
  google_maps: {
    accent: "border-l-green-400",
    surface: "border-green-100 bg-gradient-to-br from-white to-green-50/35",
    iconBg: "#dcfce7",
    iconColor: "#15803d",
  },
  web_research: {
    accent: "border-l-orange-400",
    surface: "border-orange-100 bg-gradient-to-br from-white to-orange-50/30",
    iconBg: "#ffedd5",
    iconColor: "#c2410c",
  },
  restaurant_info: {
    accent: "border-l-slate-400",
    surface: "border-slate-200 bg-gradient-to-br from-white to-slate-50/60",
    iconBg: "#e2e8f0",
    iconColor: "#334155",
  },
  fbn_filing: {
    accent: "border-l-indigo-400",
    surface: "border-indigo-100 bg-gradient-to-br from-white to-indigo-50/35",
    iconBg: "#e0e7ff",
    iconColor: "#4338ca",
  },
  instagram: {
    accent: "border-l-pink-400",
    surface: "border-pink-100 bg-gradient-to-br from-white to-pink-50/35",
    iconBg: "#fce7f3",
    iconColor: "#be185d",
  },
  instagram_analysis: {
    accent: "border-l-fuchsia-400",
    surface: "border-fuchsia-100 bg-gradient-to-br from-white to-fuchsia-50/35",
    iconBg: "#fae8ff",
    iconColor: "#a21caf",
  },
  instagram_community_feed: {
    accent: "border-l-pink-500",
    surface: "border-pink-100 bg-gradient-to-br from-white to-pink-50/35",
    iconBg: "#fce7f3",
    iconColor: "#be185d",
  },
  press_article: {
    accent: "border-l-emerald-400",
    surface: "border-emerald-100 bg-gradient-to-br from-white to-emerald-50/35",
    iconBg: "#d1fae5",
    iconColor: "#047857",
  },
  press_coverage: {
    accent: "border-l-emerald-500",
    surface: "border-emerald-100 bg-gradient-to-br from-white to-emerald-50/35",
    iconBg: "#d1fae5",
    iconColor: "#047857",
  },
  whatnow_press: {
    accent: "border-l-emerald-500",
    surface: "border-emerald-100 bg-gradient-to-br from-white to-emerald-50/35",
    iconBg: "#d1fae5",
    iconColor: "#047857",
  },
  instagram_press_post: {
    accent: "border-l-pink-500",
    surface: "border-pink-100 bg-gradient-to-br from-white to-pink-50/35",
    iconBg: "#fce7f3",
    iconColor: "#be185d",
  },
  ceqanet_pdf: {
    accent: "border-l-purple-500",
    surface: "border-purple-100 bg-gradient-to-br from-white to-purple-50/35",
    iconBg: "#f3e8ff",
    iconColor: "#7e22ce",
  },
  ceqa_cup: {
    accent: "border-l-purple-500",
    surface: "border-purple-100 bg-gradient-to-br from-white to-purple-50/35",
    iconBg: "#f3e8ff",
    iconColor: "#7e22ce",
  },
  planning_entitlement: {
    accent: "border-l-violet-400",
    surface: "border-violet-100 bg-gradient-to-br from-white to-violet-50/35",
    iconBg: "#ede9fe",
    iconColor: "#6d28d9",
  },
  gov_decision_letter: {
    accent: "border-l-violet-500",
    surface: "border-violet-100 bg-gradient-to-br from-white to-violet-50/35",
    iconBg: "#ede9fe",
    iconColor: "#6d28d9",
  },
  yelp_predecessor: {
    accent: "border-l-rose-400",
    surface: "border-rose-100 bg-gradient-to-br from-white to-rose-50/35",
    iconBg: "#ffe4e6",
    iconColor: "#be123c",
  },
  manual_context: {
    accent: "border-l-slate-400",
    surface: "border-slate-200 bg-gradient-to-br from-white to-slate-50/60",
    iconBg: "#e2e8f0",
    iconColor: "#334155",
  },
  website: {
    accent: "border-l-cyan-400",
    surface: "border-cyan-100 bg-gradient-to-br from-white to-cyan-50/35",
    iconBg: "#cffafe",
    iconColor: "#0e7490",
  },
  web_presence: {
    accent: "border-l-emerald-400",
    surface: "border-emerald-100 bg-gradient-to-br from-white to-emerald-50/35",
    iconBg: "#d1fae5",
    iconColor: "#047857",
  },
  plan_check: {
    accent: "border-l-lime-400",
    surface: "border-lime-100 bg-gradient-to-br from-white to-lime-50/35",
    iconBg: "#ecfccb",
    iconColor: "#4d7c0f",
  },
  opening_analysis: {
    accent: "border-l-yellow-400",
    surface: "border-yellow-100 bg-gradient-to-br from-white to-yellow-50/35",
    iconBg: "#fef9c3",
    iconColor: "#a16207",
  },
  manual_audit: {
    accent: "border-l-red-400",
    surface: "border-red-100 bg-gradient-to-br from-white to-red-50/35",
    iconBg: "#fee2e2",
    iconColor: "#b91c1c",
  },
  media_feed: {
    accent: "border-l-rose-400",
    surface: "border-rose-100 bg-gradient-to-br from-white to-rose-50/35",
    iconBg: "#ffe4e6",
    iconColor: "#be123c",
  },
  job_postings: {
    accent: "border-l-purple-400",
    surface: "border-purple-100 bg-gradient-to-br from-white to-purple-50/35",
    iconBg: "#f3e8ff",
    iconColor: "#7e22ce",
  },
  yelp_listing: {
    accent: "border-l-red-500",
    surface: "border-red-100 bg-gradient-to-br from-white to-red-50/30",
    iconBg: "#fee2e2",
    iconColor: "#b91c1c",
  },
  burbank_econdev: {
    accent: "border-l-teal-400",
    surface: "border-teal-100 bg-gradient-to-br from-white to-teal-50/35",
    iconBg: "#ccfbf1",
    iconColor: "#0f766e",
  },
  pv_blogs: {
    accent: "border-l-emerald-400",
    surface: "border-emerald-100 bg-gradient-to-br from-white to-emerald-50/35",
    iconBg: "#d1fae5",
    iconColor: "#047857",
  },
};

/**
 * One theme per department bucket, so a source nobody has hand-themed still
 * renders in its department's colour instead of anonymous grey.
 *
 * Colours deliberately match the hand-written entry that source family already
 * uses above -- alcohol_license is abc_license's amber, health_permit is
 * health_inspection's rose -- so bucket-themed and source-themed cards for the
 * same department are indistinguishable.
 */
const BUCKET_THEME: Record<EvidenceBucket, EvidenceTheme> = {
  plan_check: {
    accent: "border-l-lime-400",
    surface: "border-lime-100 bg-gradient-to-br from-white to-lime-50/35",
    iconBg: "#ecfccb",
    iconColor: "#4d7c0f",
  },
  alcohol_license: {
    accent: "border-l-amber-400",
    surface: "border-amber-100 bg-gradient-to-br from-white to-amber-50/35",
    iconBg: "#fef3c7",
    iconColor: "#b45309",
  },
  health_permit: {
    accent: "border-l-rose-400",
    surface: "border-rose-100 bg-gradient-to-br from-white to-rose-50/35",
    iconBg: "#ffe4e6",
    iconColor: "#be123c",
  },
  building_permit: {
    accent: "border-l-sky-400",
    surface: "border-sky-100 bg-gradient-to-br from-white to-sky-50/35",
    iconBg: "#e0f2fe",
    iconColor: "#0369a1",
  },
  planning: {
    accent: "border-l-violet-500",
    surface: "border-violet-100 bg-gradient-to-br from-white to-violet-50/35",
    iconBg: "#ede9fe",
    iconColor: "#6d28d9",
  },
  business_license: {
    accent: "border-l-teal-400",
    surface: "border-teal-100 bg-gradient-to-br from-white to-teal-50/35",
    iconBg: "#ccfbf1",
    iconColor: "#0f766e",
  },
  business_entity: {
    accent: "border-l-blue-400",
    surface: "border-blue-100 bg-gradient-to-br from-white to-blue-50/35",
    iconBg: "#dbeafe",
    iconColor: "#1d4ed8",
  },
  economic_program: {
    accent: "border-l-cyan-400",
    surface: "border-cyan-100 bg-gradient-to-br from-white to-cyan-50/35",
    iconBg: "#cffafe",
    iconColor: "#0e7490",
  },
  tenant_directory: {
    accent: "border-l-indigo-400",
    surface: "border-indigo-100 bg-gradient-to-br from-white to-indigo-50/35",
    iconBg: "#e0e7ff",
    iconColor: "#4338ca",
  },
  press_media: {
    accent: "border-l-emerald-500",
    surface: "border-emerald-100 bg-gradient-to-br from-white to-emerald-50/35",
    iconBg: "#d1fae5",
    iconColor: "#047857",
  },
  social: {
    accent: "border-l-fuchsia-400",
    surface: "border-fuchsia-100 bg-gradient-to-br from-white to-fuchsia-50/35",
    iconBg: "#fae8ff",
    iconColor: "#a21caf",
  },
  web_presence: {
    accent: "border-l-orange-400",
    surface: "border-orange-100 bg-gradient-to-br from-white to-orange-50/35",
    iconBg: "#ffedd5",
    iconColor: "#c2410c",
  },
  government_record: {
    accent: "border-l-slate-500",
    surface: "border-slate-200 bg-gradient-to-br from-white to-slate-50/60",
    iconBg: "#e2e8f0",
    iconColor: "#334155",
  },
  other: FALLBACK_EVIDENCE_THEME,
};

const BUCKET_TYPE_PREFIX = "bucket:";

/**
 * Resolve a card's theme, widest-match-last:
 *
 *   1. a hand-written per-source theme, if one exists
 *   2. the department bucket -- either carried explicitly on a `bucket:<name>`
 *      card type, or derived from the raw source name
 *   3. grey
 *
 * Step 2 is what stops most cards being grey. `buildBucketedCard` emits
 * `type: "bucket:<bucket>"`, and no such key exists in `evidenceThemes`, so
 * EVERY generically-bucketed card used to land on the fallback. Separately,
 * several hand-written keys never matched real data at all -- `abc_license`
 * and `building_permit` are singular while the sources are `abc_licenses` and
 * `building_permits`, which alone covers 1,422 and 696 customer-visible leads.
 *
 * Measured against prod 2026-08-04 over the 23,231 evidence rows attached to
 * display-eligible leads: keying on the raw source name themed 75.8% of them,
 * while resolving through the bucket themes 99.0% (only 238 rows, 14 source
 * names, fall through to `other`).
 */
export function getEvidenceTheme(type: string): EvidenceTheme {
  const direct = evidenceThemes[type];

  if (direct) return direct;

  const bucket = type.startsWith(BUCKET_TYPE_PREFIX)
    ? (type.slice(BUCKET_TYPE_PREFIX.length) as EvidenceBucket)
    : bucketForSource(type);

  return BUCKET_THEME[bucket] ?? FALLBACK_EVIDENCE_THEME;
}
