import { firstDateValue } from '@/components/detail-panel/evidenceDates';

/** Date and meaning travel together; equal dates do not imply equal events. */
function permitMilestone(p: Record<string, unknown>): { date: string; registration: boolean } | null {
  const candidates: Array<[unknown, boolean]> = [
    [p.source_event_date, String(p.source_event_date_type ?? p.event_type ?? '').toLowerCase() === 'registration'],
    [p.issue_date, false], [p.permit_issue_date, false], [p.issued, false],
    [p.registration_date, true], [p.application_date, false], [p.filed_date, false],
  ];

  for (const [value, registration] of candidates) {
    const date = firstDateValue(value);

    if (date) return { date, registration };
  }

  return null;
}

/** Use the permit's own milestone, never collection time or a bundle date. */
export function permitTimelineDate(p: Record<string, unknown>): string | null {
  return permitMilestone(p)?.date ?? null;
}

export function permitTimelineLabel(p: Record<string, unknown>, fallback: string): string {
  return permitMilestone(p)?.registration ? 'Project registered' : fallback;
}

/** Official calendar dates must not move back a day in a US browser. */
export function formatOfficialCalendarDate(value: string): string {
  const day = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const date = new Date(day ? `${day}T12:00:00Z` : value);

  if (!Number.isFinite(date.getTime())) return value;

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
