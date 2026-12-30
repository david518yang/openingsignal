/**
 * When each kind of vendor usually gets picked, in weeks from opening day
 * (negative is before). The full copy lives in lib/industries.ts, which is too
 * heavy for this page; vendorWindows.test.ts fails if the two drift apart.
 */
export type VendorWindow = {
  slug: string;
  label: string;
  timing: string;
  startWeek: number;
  endWeek: number;
};

export const WEEKS_PER_MONTH = 52 / 12;

function months(count: number) {
  return Math.round(count * WEEKS_PER_MONTH);
}

export const VENDOR_WINDOWS: VendorWindow[] = [
  { slug: "equipment", label: "Equipment", timing: "3-5 months before opening", startWeek: -months(5), endWeek: -months(3) },
  { slug: "alcohol-distribution", label: "Alcohol", timing: "2-5 months before opening", startWeek: -months(5), endWeek: -months(2) },
  { slug: "food-distributors", label: "Food distribution", timing: "2-4 months before opening", startWeek: -months(4), endWeek: -months(2) },
  { slug: "point-of-sale", label: "Point of sale", timing: "6-10 weeks before opening", startWeek: -10, endWeek: -6 },
  { slug: "payroll", label: "Payroll", timing: "4-8 weeks before opening", startWeek: -8, endWeek: -4 },
  { slug: "online-ordering", label: "Online ordering", timing: "Pre-opening to 3 months after", startWeek: -4, endWeek: months(3) },
  { slug: "loyalty", label: "Loyalty", timing: "2-6 months after opening", startWeek: months(2), endWeek: months(6) },
];
