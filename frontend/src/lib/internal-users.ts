/**
 * OpeningSignal staff accounts (David and Matt). Their visits are product work
 * (newsletter previews from the admin map, QA, demos), not customer use, so
 * they are kept out of Mixpanel, the events table, GA4, Vercel and Sentry.
 */
const INTERNAL_USER_IDS = new Set([
  // David
  "8c887c1d-924c-4cf1-a1a8-a76eca4ccc56", // david518yang@gmail.com
  "3e7afed9-a8ac-4f6a-af4f-aebcf6881ae2", // davidkunheeyang@gmail.com
  "92bcc7c5-83ee-4fa6-8edf-8538833b73cf", // david@openingsignal.com
  // Matt
  "63c4587c-9599-4014-b1a6-ade23aa11597", // martelnationhd@gmail.com
  "a4f77477-ab2c-4dee-b498-d575ef648b24", // martelnationhd1@gmail.com
  "b96a9ee6-020d-49d6-bca7-43c08667c999", // martelnationhd2@gmail.com
  "76c41e12-c5fd-42b2-a56f-9eac1563c649", // martelnationhd3@gmail.com
  "f78777fb-43de-4ab5-bcbf-e4a567c30db8", // martelnationhd4@gmail.com
  "191e8ce5-1a30-46e4-bfc7-1534e5474835", // martelnationhd6@gmail.com
]);

const INTERNAL_DEVICE_KEY = "os_internal_device";

/** Staff by account id, or any admin-tier account. */
export function isInternalUser(userId: unknown, tier?: unknown): boolean {
  return (typeof userId === "string" && INTERNAL_USER_IDS.has(userId)) || tier === "admin";
}

/**
 * Remember that staff use this browser. The flag outlives sign-out, so a
 * signed-out newsletter preview from the same browser is not tracked either.
 */
export function markInternalDevice(): void {
  try { localStorage.setItem(INTERNAL_DEVICE_KEY, "1"); } catch { /* storage blocked */ }
}

export function isInternalDevice(): boolean {
  if (typeof window === "undefined") return false;

  try { return localStorage.getItem(INTERNAL_DEVICE_KEY) === "1"; } catch { return false; }
}
