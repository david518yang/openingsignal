import type { Options } from "@sentry/core";

const isProduction = process.env.NODE_ENV === "production";

/** Server / Node: prefer non-public env so the DSN is not required in the client bundle. */
export function getSentryServerDsn(): string | undefined {
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
  return dsn?.trim() || undefined;
}

/** Browser: only `NEXT_PUBLIC_*` is available in the client bundle. */
export function getSentryClientDsn(): string | undefined {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  return dsn?.trim() || undefined;
}

function tracesSampleRate(): number {
  return isProduction ? 0.15 : 1;
}

export function getSentryServerInitOptions(): Options {
  return {
    dsn: getSentryServerDsn(),
    tracesSampleRate: tracesSampleRate(),
    debug: false,
  };
}

export function getSentryClientInitOptions(): Options {
  return {
    dsn: getSentryClientDsn(),
    tracesSampleRate: tracesSampleRate(),
    debug: false,
  };
}
