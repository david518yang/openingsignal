import { z } from "zod";

const jobPostingSchema = z.object({
  title: z.string().catch(""),
  employment_type: z.string().catch(""),
  posted_days_ago: z.number().nonnegative().nullable().catch(null),
  posted_text: z.string().catch(""),
});

export type JobPosting = z.infer<typeof jobPostingSchema>;

export const parseJobPostings = z.array(jobPostingSchema.catch({
  title: "", employment_type: "", posted_days_ago: null, posted_text: "",
})).catch([]).parse;

const DAY_MS = 86_400_000;

/** "Posted 3 days ago": true only on the day that we read the page. */
const PAST_WORDS = /\b(?:ago|today|yesterday|just|new)\b/i;

/** "Expires in 5 days": true for a day at most. */
const COUNTDOWN_WORDS = /\b(?:in|within|left|tomorrow|tonight|soon)\b/i;

/** Whole days since we read the job page, or null when the row does not say when. */
export function daysSinceRead(readAt: string | null | undefined, now: number): number | null {
  const read = Date.parse(readAt ?? "");

  return Number.isNaN(read) ? null : Math.max(0, Math.floor((now - read) / DAY_MS));
}

/** The age of the post today: its age on the read day plus the days since then. */
export function jobPostingDays(job: JobPosting, sinceRead: number | null): number | null {
  return job.posted_days_ago === null || sinceRead === null ? null : job.posted_days_ago + sinceRead;
}

/** "3d ago", else the job site's own words while they are still true, else nothing. */
export function jobPostingAge(job: JobPosting, sinceRead: number | null): string {
  const days = jobPostingDays(job, sinceRead);

  if (days !== null) return sinceRead === 0 ? `${days}d ago` : `about ${days}d ago`;

  const words = job.posted_text.trim();
  const countdownPassed = COUNTDOWN_WORDS.test(words) && (sinceRead === null || sinceRead > 1);

  return PAST_WORDS.test(words) || countdownPassed ? "" : words;
}

/** Job sites write "Part Time", our older rows "part_time". */
export function isPartTime(job: JobPosting): boolean {
  return /^part[\s_-]?time$/i.test(job.employment_type.trim());
}
