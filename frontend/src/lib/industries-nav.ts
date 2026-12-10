/** Lightweight nav/footer metadata for industry pages.
 *  Keeps the full 25 KB `industries.ts` copy & FAQs out of shared client chunks. */
export interface IndustryNavItem {
  slug: string;
  label: string;
}

export const INDUSTRY_NAV_ITEMS: readonly IndustryNavItem[] = [
  { slug: "food-distributors", label: "Food Distribution" },
  { slug: "alcohol-distribution", label: "Alcohol Distribution" },
  { slug: "equipment", label: "Equipment & Supplies" },
  { slug: "point-of-sale", label: "Point of Sale" },
  { slug: "online-ordering", label: "Online Ordering" },
  { slug: "payroll", label: "Payroll" },
  { slug: "loyalty", label: "Loyalty & Marketing" },
] as const;

export function industryPath(slug: string): string {
  return `/industry/${slug}`;
}

export function industryIcon(slug: string): string {
  return `/icons/industries/${slug}.webp`;
}
