import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Public app base URL used for absolute redirects (OAuth/email links, etc).
 *
 * Prefers NEXT_PUBLIC_APP_URL (recommended for production), otherwise falls back
 * to the browser origin when running client-side.
 *
 * Note: returns "" if neither is available.
 */
export function getPublicAppUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");

  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }

  return "";
}

/**
 * Format ISO date string to MM/DD/YYYY
 * @param dateString - ISO date string (e.g., "2025-05-31T00:00:00+00:00")
 * @returns Formatted date string (e.g., "5/31/2025") or the original string if invalid
 */
export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return "Unknown";

  try {
    const date = new Date(dateString);

    // Check if date is valid
    if (isNaN(date.getTime())) {
      return dateString;
    }

    const month = date.getMonth() + 1; // getMonth() is 0-indexed
    const day = date.getDate();
    const year = date.getFullYear();

    return `${month}/${day}/${year}`;
  } catch (error) {
    return dateString;
  }
}
