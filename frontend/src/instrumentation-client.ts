import * as Sentry from "@sentry/nextjs";
import { getSentryClientInitOptions } from "./lib/sentry-config";

const options = getSentryClientInitOptions();
if (options.dsn) {
  Sentry.init({
    ...options,
    integrations: [
      // Record DOM changes + network + console for sessions with errors.
      // Privacy defaults: text and inputs are masked.
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
      }),
    ],
  });
}

// Next.js 15+ hook: propagates client-side navigation performance to Sentry.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
