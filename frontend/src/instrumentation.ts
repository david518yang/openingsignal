import * as Sentry from "@sentry/nextjs";
import { getSentryServerInitOptions } from "./lib/sentry-config";

export async function register() {
  const options = getSentryServerInitOptions();

  if (!options.dsn) return;
  Sentry.init(options);
}

// Next.js 15+ hook: any error thrown in a server component, route handler,
// middleware, or server action is forwarded here and captured by Sentry.
// This is a safety net — catch blocks should still call captureException explicitly
// so we attach route tags and context.
export const onRequestError = Sentry.captureRequestError;
