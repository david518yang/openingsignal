import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Strip trailing slashes so `${origin}/path` never becomes `https://host//path`. */
export function normalizePublicOrigin(url: string | null | undefined): string {
  return (url ?? "").trim().replace(/\/+$/, "");
}

/**
 * Public app base URL used for absolute redirects (OAuth/email links, etc).
 *
 * ALWAYS prefers the browser origin on the client to ensure local dev and
 * staging environments work correctly without hardcoded production URLs.
 * For loopback dev URLs, normalize 127.0.0.1 / 0.0.0.0 to localhost because
 * OAuth providers commonly allowlist localhost callbacks but not every
 * numeric loopback host variant.
 * Only falls back to NEXT_PUBLIC_APP_URL for server-side rendering.
 */
export function getPublicAppUrl(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    const { hostname, port, protocol } = window.location;
    if (
      hostname === "127.0.0.1" ||
      hostname === "0.0.0.0" ||
      hostname === "[::1]" ||
      hostname === "::1"
    ) {
      return `${protocol}//localhost${port ? `:${port}` : ""}`;
    }

    return window.location.origin;
  }

  // Server-side fallback only
  return normalizePublicOrigin(process.env.NEXT_PUBLIC_APP_URL);
}

/**
 * Format ISO date string to MM/DD/YYYY
 * @param dateString - ISO date string (e.g., "2025-05-31T00:00:00+00:00")
 * @returns Formatted date string (e.g., "05/31/2025") or the original string if invalid
 */
export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return "Unknown";

  try {
    const date = new Date(dateString);

    // Check if date is valid
    if (isNaN(date.getTime())) {
      return dateString;
    }

    const month = String(date.getMonth() + 1).padStart(2, "0"); // getMonth() is 0-indexed, pad with leading zero
    const day = String(date.getDate()).padStart(2, "0"); // pad with leading zero
    const year = date.getFullYear();

    return `${month}/${day}/${year}`;
  } catch (error) {
    return dateString;
  }
}
