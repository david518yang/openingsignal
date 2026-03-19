import * as Sentry from "@sentry/nextjs";
import { getSentryServerInitOptions } from "./lib/sentry-config";

export async function register() {
  const options = getSentryServerInitOptions();
  if (!options.dsn) return;
  Sentry.init(options);
}
