'use client';

import {
  Building2,
  CalendarClock,
  ChefHat,
  CircleDashed,
  DoorOpen,
  GitBranch,
  Globe,
  Hammer,
  HelpCircle,
  Newspaper,
  PartyPopper,
  Repeat,
  Repeat2,
  Rocket,
  Search,
  ShieldCheck,
  ShieldHalf,
  Sparkles,
  Sprout,
  Store,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isLifecycleStatusLabel } from '@/lib/lead-status-style';

/**
 * LeadStageBadge — renders a single computed badge from `display_badges`.
 * Icon is resolved by lucide-react component name string from the DB jsonb.
 */
export type LeadBadge = {
  key: string;
  label: string;
  icon: string; // lucide-react component name
  tone: 'red' | 'orange' | 'amber' | 'green' | 'emerald' | 'blue' | 'purple' | 'slate' | string;
  kind: 'primary' | 'coverage' | 'signal' | string;
};

const TONE_CLASSES: Record<string, string> = {
  red:     'bg-rose-50 text-rose-700 border-rose-200',
  orange:  'bg-orange-50 text-orange-700 border-orange-200',
  amber:   'bg-amber-50 text-amber-700 border-amber-200',
  green:   'bg-green-50 text-green-700 border-green-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  blue:    'bg-blue-50 text-blue-700 border-blue-200',
  purple:  'bg-purple-50 text-purple-700 border-purple-200',
  slate:   'bg-slate-50 text-slate-700 border-slate-200',
};

const KIND_SIZE: Record<string, string> = {
  primary:  'text-[11px] font-semibold px-2 py-0.5',
  coverage: 'text-[10px] font-medium px-1.5 py-0.5',
  signal:   'text-[10px] font-medium px-1.5 py-0.5',
};

const KIND_ICON_SIZE: Record<string, string> = {
  primary:  'w-3 h-3',
  coverage: 'w-2.5 h-2.5',
  signal:   'w-2.5 h-2.5',
};

const LEAD_BADGE_ICONS: Record<string, LucideIcon> = {
  Hammer,
  DoorOpen,
  ShieldHalf,
  HelpCircle,
  ShieldCheck,
  Sparkles,
  PartyPopper,
  Building2,
  Store,
  Search,
  CircleDashed,
  Globe,
  Rocket,
  Repeat2,
  ChefHat,
  Repeat,
  CalendarClock,
  GitBranch,
  Newspaper,
  Sprout,
};

export function LeadStageBadge({
  badge,
  className,
}: {
  badge: LeadBadge;
  className?: string;
}) {
  const Icon = LEAD_BADGE_ICONS[badge.icon] || Tag;
  const tone = TONE_CLASSES[badge.tone] || TONE_CLASSES.slate;
  const size = KIND_SIZE[badge.kind] || KIND_SIZE.signal;
  const iconSize = KIND_ICON_SIZE[badge.kind] || KIND_ICON_SIZE.signal;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border whitespace-nowrap',
        tone,
        size,
        className,
      )}
      title={badge.label}
    >
      <Icon className={iconSize} />
      <span>{badge.label}</span>
    </span>
  );
}

// Internal-quality labels we never want to expose to end users. These come
// from server-side display_badges enrichment but read as negative or as
// internal jargon.
//
// Kept "Turnover Signal" (fires on sig_yelp_predecessor_closed_at_address —
// previous tenant closed, this is the incoming concept) and
// "Address Corrected" (we proactively fixed bad address data) — both are
// useful sales intel.
const HIDDEN_BADGE_LABELS = new Set([
  // coverage
  'Pending',
  'Partial',
  'Thin',
  // primary
  'Status Unknown',
]);

const WINDOW_BADGE_TOKEN = 'window';
const STALE_TIMING_TOKENS = new Set(['past', 'passed']);

function normalizeBadgeToken(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function isStaleWindowBadgeToken(token: string): boolean {
  const parts = token.split('_').filter(Boolean);

  return parts.includes(WINDOW_BADGE_TOKEN) && parts.some((part) => STALE_TIMING_TOKENS.has(part));
}

function isUserFacingBadge(badge: LeadBadge): boolean {
  // display_badges is DB jsonb — a null entry or non-string field must be
  // dropped, not crash the card list.
  if (!badge || typeof badge !== "object") return false;
  const label = typeof badge.label === "string" ? badge.label : "";
  const key = typeof badge.key === "string" ? badge.key : "";
  const labelToken = normalizeBadgeToken(label);
  const keyToken = normalizeBadgeToken(key);

  if (HIDDEN_BADGE_LABELS.has(label)) return false;

  if (isLifecycleStatusLabel(label)) return false;

  if (isStaleWindowBadgeToken(labelToken) || isStaleWindowBadgeToken(keyToken)) return false;

  return true;
}

/** True when LeadStageBadgeRow would render at least one chip for these
 *  badges. Gates that decide whether to render a section around the row must
 *  use this, not `badges.length` — the row filters internal-quality labels,
 *  stale window badges and primary-kind badges, so a non-empty array can
 *  still render nothing. */
export function hasVisibleLeadStageBadges(badges?: LeadBadge[] | null): boolean {
  if (!badges || badges.length === 0) return false;
  const visible = badges.filter(isUserFacingBadge);

  return visible.some((b) => b.kind === 'coverage' || b.kind === 'signal');
}

/** Render coverage and source-signal chips. Primary timing badges stay out of lead cards. */
export function LeadStageBadgeRow({
  badges,
  className,
  maxSignals = 3,
}: {
  badges?: LeadBadge[] | null;
  className?: string;
  maxSignals?: number;
}) {
  if (!badges || badges.length === 0) return null;

  const visible = badges.filter(isUserFacingBadge);
  const coverage = visible.find((b) => b.kind === 'coverage');
  const signals = visible.filter((b) => b.kind === 'signal').slice(0, maxSignals);

  if (!coverage && signals.length === 0) return null;

  return (
    <div className={cn('flex flex-wrap items-center gap-1', className)}>
      {coverage && <LeadStageBadge badge={coverage} />}
      {signals.map((s) => (
        <LeadStageBadge key={s.key} badge={s} />
      ))}
    </div>
  );
}

/** Tier → left-bar accent color (used on the card's selection rail). */
export const TIER_ACCENT: Record<string, string> = {
  urgent:       'bg-rose-500',
  soon:         'bg-orange-500',
  in_progress:  'bg-blue-500',
  name_pending: 'bg-amber-500',
  early:        'bg-slate-400',
  radar:        'bg-slate-300',
};

/** Tier → human-readable label (used in filters / admin UIs). */
export const TIER_LABEL: Record<string, string> = {
  urgent:       'Opening This Month',
  soon:         'Coming Up (1-3 mo)',
  in_progress:  'In Progress',
  name_pending: 'Name Pending',
  early:        'Early Stage',
  radar:        'Radar / Watch',
};

/** Tier → display order in lists. */
export const TIER_ORDER: Record<string, number> = {
  urgent: 1,
  soon: 2,
  in_progress: 3,
  name_pending: 4,
  early: 5,
  radar: 6,
};
