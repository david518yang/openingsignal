import type Mixpanel from "mixpanel";
import { isInternalUser } from "@/lib/internal-users";

/** Wait for delivery before a serverless route returns; analytics cannot hang a checkout. */
export function trackServerEvent(
  client: ReturnType<typeof Mixpanel.init>,
  name: string,
  properties: Record<string, unknown>,
): Promise<void> {
  // Staff accounts (David, Matt) are not customers.
  if (isInternalUser(properties.distinct_id)) return Promise.resolve();

  return new Promise((resolve) => {
    const timeout = setTimeout(resolve, 1500);

    const done = () => {
      clearTimeout(timeout);
      resolve();
    };

    try {
      client.track(
        name,
        {
          ...properties,
          environment: process.env.VERCEL_ENV || process.env.NODE_ENV,
          analytics_version: 2,
        },
        done,
      );
    } catch {
      done();
    }
  });
}
