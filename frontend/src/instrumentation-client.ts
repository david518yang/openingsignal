import * as Sentry from "@sentry/nextjs";
import { getSentryClientInitOptions } from "./lib/sentry-config";

const options = getSentryClientInitOptions();
if (options.dsn) {
  Sentry.init(options);
}
