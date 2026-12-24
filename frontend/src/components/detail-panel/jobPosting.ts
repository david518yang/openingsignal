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

/** "3d ago", else the job site's own words ("Expires in 5 days"), else nothing. */
export function jobPostingAge(job: JobPosting): string {
  return job.posted_days_ago === null ? job.posted_text.trim() : `${job.posted_days_ago}d ago`;
}

/** Job sites write "Part Time", our older rows "part_time". */
export function isPartTime(job: JobPosting): boolean {
  return /^part[\s_-]?time$/i.test(job.employment_type.trim());
}
