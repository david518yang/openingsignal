import { z } from "zod";
import { bookedDemoSchema, type BookedDemo } from "./contract";

export const DEMO_PATH = "/demo";
export const DEMO_SCHEDULED_PATH = "/demo/scheduled";

const BOOKED_KEY = "os_booked_demo";
const historySchema = z.object({ demoFrom: z.string() });

/** Opens the modal over the current page: only the URL changes. */
export function openDemoModal(href: string): void {
  const { pathname, search } = window.location;
  window.history.pushState({ demoFrom: `${pathname}${search}` }, "", href);
}

/** The page the modal was opened from, or null on a direct visit to /demo. */
export function demoOpenedFrom(): string | null {
  const state = historySchema.safeParse(window.history.state);

  return state.success ? state.data.demoFrom : null;
}

/** Marks the open modal as booked: only the URL changes, and closing still returns to the same page. */
export function showDemoScheduled(): void {
  window.history.replaceState({ demoFrom: demoOpenedFrom() ?? undefined }, "", DEMO_SCHEDULED_PATH);
}

/** Where a booking came from, with the plan or campaign on the /demo link. */
export function bookingSource(): string {
  const url = new URL(demoOpenedFrom() ?? DEMO_PATH, window.location.origin);

  new URLSearchParams(window.location.search).forEach((value, key) => {
    if (key !== "email") url.searchParams.set(key, value);
  });

  return `${url.pathname}${url.search}`.slice(0, 500);
}

/** Kept per tab, so the confirmation survives a refresh and the URL holds no email. */
export function saveBookedDemo(demo: BookedDemo): void {
  try {
    window.sessionStorage.setItem(BOOKED_KEY, JSON.stringify(demo));
  } catch {
    // Private mode can refuse storage; a refresh then shows the short form.
  }
}

export function readBookedDemo(): BookedDemo | null {
  try {
    return bookedDemoSchema.parse(JSON.parse(window.sessionStorage.getItem(BOOKED_KEY) ?? ""));
  } catch {
    return null;
  }
}
