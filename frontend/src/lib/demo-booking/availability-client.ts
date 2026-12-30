import { availabilitySchema } from "./contract";

/** Older times are read again when the modal opens. Until then they still show. */
const FRESH_MS = 60_000;

/** Past this age, old times could mislead, so the modal waits for new ones. */
const USABLE_MS = 10 * 60_000;

/** A calendar that does not answer counts as a failure, so the modal can move on to Calendly. */
const REQUEST_TIMEOUT_MS = 8_000;

type Loaded = { slots: Date[]; at: number };

export interface AvailabilityStore {
  /** Times to show at once, or null if there are none recent enough. */
  recent(): Date[] | null;
  /** Shares one request between callers. `force` skips every cache. */
  load(force?: boolean): Promise<Date[]>;
}

export function createAvailabilityStore(
  request: typeof fetch,
  clock: () => number = Date.now,
): AvailabilityStore {
  let loaded: Loaded | null = null;
  let pending: Promise<Date[]> | null = null;

  async function read(force: boolean): Promise<Date[]> {
    const url = force ? `/api/demo/availability?at=${clock()}` : "/api/demo/availability";

    const response = await request(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) throw new Error(`availability ${response.status}`);

    const body = availabilitySchema.parse(await response.json());

    return body.slots.map((start) => new Date(start));
  }

  return {
    recent: () => (loaded && clock() - loaded.at < USABLE_MS ? loaded.slots : null),

    load(force = false) {
      if (!force && loaded && clock() - loaded.at < FRESH_MS) return Promise.resolve(loaded.slots);

      if (!force && pending) return pending;

      const current = read(force)
        .then((slots) => {
          // A slower, older request must not replace a forced one.
          if (pending === current) loaded = { slots, at: clock() };

          return slots;
        })
        .finally(() => {
          if (pending === current) pending = null;
        });

      pending = current;

      return current;
    },
  };
}

export const demoAvailability = createAvailabilityStore((input, init) => fetch(input, init));

let isScheduled = false;

/** Loads the modal and Matt's open times once the page has finished and the browser is idle. */
export function preloadDemoWhenIdle(): void {
  if (isScheduled) return;

  isScheduled = true;

  const preload = () => {
    // The modal tries again and shows its own error.
    demoAvailability.load().catch(() => undefined);
    import("@/components/demo/DemoBookingDialog").catch(() => undefined);
  };

  const whenIdle = () => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(preload, { timeout: 5_000 });
    else setTimeout(preload, 1_500);
  };

  if (document.readyState === "complete") whenIdle();
  else window.addEventListener("load", whenIdle, { once: true });
}
