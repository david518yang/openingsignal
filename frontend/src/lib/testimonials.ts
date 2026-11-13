/**
 * Customer quotes for marketing pages. Add an entry only with the customer's
 * written OK to publish their name, role and company. Pages hide the section
 * when no entry matches, so an empty list is safe.
 */

export interface Testimonial {
  quote: string;
  name: string;
  role: string;
  company: string;
  /** Industry slugs where the quote appears. Empty means every industry page. */
  industries: string[];
  /** Optional measured result, e.g. "7 restaurants won in Q3". */
  result?: string;
  /** YYYY-MM-DD the customer approved this text. */
  approvedOn: string;
}

export const TESTIMONIALS: Testimonial[] = [];

export function testimonialsFor(slug: string): Testimonial[] {
  return TESTIMONIALS.filter(
    (item) => item.industries.length === 0 || item.industries.includes(slug),
  );
}
