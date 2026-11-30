import {
  Bike,
  Cpu,
  Dumbbell,
  Gift,
  GraduationCap,
  PawPrint,
  ShoppingBasket,
  Shirt,
  Sofa,
  Sparkles,
  Store,
  Tag,
  Ticket,
  Wine,
  type LucideIcon,
} from "lucide-react";
import type { Restaurant } from "@/lib/api";

export type RetailCategory = { key: string; label: string; icon: LucideIcon };

/** Short header labels for the retail analysis categories. */
const RETAIL_CATEGORIES: Record<string, { label: string; icon: LucideIcon }> = {
  grocery_market: { label: "Grocery", icon: ShoppingBasket },
  liquor_store: { label: "Liquor", icon: Wine },
  health_beauty: { label: "Health & beauty", icon: Sparkles },
  apparel_accessories: { label: "Apparel", icon: Shirt },
  home_furniture: { label: "Home", icon: Sofa },
  hobby_gifts: { label: "Gifts & hobby", icon: Gift },
  fitness: { label: "Fitness", icon: Dumbbell },
  entertainment: { label: "Entertainment", icon: Ticket },
  pet: { label: "Pet", icon: PawPrint },
  sporting_outdoor: { label: "Sporting goods", icon: Bike },
  electronics: { label: "Electronics", icon: Cpu },
  education_childcare: { label: "Education", icon: GraduationCap },
  general_merchandise: { label: "General store", icon: Store },
  specialty_retail: { label: "Specialty", icon: Tag },
};

function token(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/**
 * The retail category for the header chip. The analysis JSON carries it on
 * every analysed row; the `retail_category` column is a fallback. "other" and
 * unknown values return null so the header keeps the plain Retail badge.
 */
export function retailCategoryOf(restaurant: Restaurant): RetailCategory | null {
  const analysis = restaurant.lead_analysis_json as Record<string, unknown> | null | undefined;
  const fromAnalysis = token(analysis?.retail_category);
  const fromColumn = token((restaurant as { retail_category?: unknown }).retail_category);
  const key = RETAIL_CATEGORIES[fromAnalysis] ? fromAnalysis : fromColumn;
  const entry = RETAIL_CATEGORIES[key];

  return entry ? { key, ...entry } : null;
}
