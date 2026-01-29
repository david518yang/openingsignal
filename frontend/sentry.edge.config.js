// This file configures the initialization of Sentry for edge features.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://9315e7f82a8f496403beb157934e5d7f@o4510791710932992.ingest.us.sentry.io/4510791714996224",
  tracesSampleRate: 1,
  debug: false,
});
