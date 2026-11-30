import type { ErrorEvent, TransactionEvent } from "@sentry/core";
import { omitSalesforceTelemetry } from "./salesforce-telemetry";
import { isInternalDevice, isInternalUser } from "./internal-users";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Vercel sets VERCEL_ENV to "production" | "preview" | "development".
 * Fall back to NODE_ENV for local dev so Sentry events are tagged correctly.
 */
function getEnvironment(): string {
  const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV;

  if (vercelEnv) return vercelEnv;

  return process.env.NODE_ENV || "development";
}

/**
 * Use the Vercel commit SHA as the release so Sentry groups errors by deploy
 * and can show which deploy introduced a regression.
 */
function getRelease(): string | undefined {
  const sha =
    process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ||
    process.env.VERCEL_GIT_COMMIT_SHA;

  return sha ? sha.slice(0, 12) : undefined;
}

/**
 * Noise filter — skip events we know aren't actionable.
 * Matched against top-level error message OR exception values' message.
 */
const IGNORE_ERROR_PATTERNS: Array<string | RegExp> = [
  // Browser extensions / external scripts
  /ResizeObserver loop /i,
  /Non-Error promise rejection captured/i,
  /Script error\.?$/i,
  "Load failed", // generic Safari fetch error
  // Cloudflare beacon blocked by CSP (not an app bug; tracked separately)
  /cloudflareinsights/i,
  // Network hiccups that aren't our fault
  /NetworkError when attempting to fetch resource/i,
  /Failed to fetch$/i,
  // User aborted navigation — not an error
  "AbortError: The user aborted a request.",
];

function messageMatchesIgnore(msg: string | undefined): boolean {
  if (!msg) return false;

  return IGNORE_ERROR_PATTERNS.some((p) =>
    typeof p === "string" ? msg.includes(p) : p.test(msg)
  );
}

/** Staff sessions (David, Matt) are not customer errors. The device flag covers signed-out staff browsers. */
function isInternalEvent(event: { user?: { id?: string | number } }): boolean {
  return isInternalDevice() || isInternalUser(event.user?.id);
}

function commonBeforeTransaction(event: TransactionEvent): TransactionEvent | null {
  if (isInternalEvent(event)) return null;

  return omitSalesforceTelemetry(event);
}

function commonBeforeSend(event: ErrorEvent): ErrorEvent | null {
  if (isInternalEvent(event)) return null;

  if (!omitSalesforceTelemetry(event)) return null;

  // Drop noisy events in production. In dev we want to see everything.
  if (!isProduction) return event;

  const topMessage = event.message;

  const exceptionMessages = (event.exception?.values || [])
    .map((v) => v.value)
    .filter(Boolean) as string[];

  if (
    messageMatchesIgnore(topMessage) ||
    exceptionMessages.some(messageMatchesIgnore)
  ) {
    return null;
  }

  return event;
}

function tracesSampleRate(): number {
  return isProduction ? 0.15 : 1;
}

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

export function getSentryServerInitOptions() {
  return {
    dsn: getSentryServerDsn(),
    environment: getEnvironment(),
    release: getRelease(),
    tracesSampleRate: tracesSampleRate(),
    // Capture request headers + IP for better debugging. No bodies are sent.
    sendDefaultPii: true,
    beforeSend: commonBeforeSend,
    beforeSendTransaction: commonBeforeTransaction,
    beforeBreadcrumb: omitSalesforceTelemetry,
    debug: false,
  };
}

export function getSentryClientInitOptions() {
  return {
    dsn: getSentryClientDsn(),
    environment: getEnvironment(),
    release: getRelease(),
    tracesSampleRate: tracesSampleRate(),
    // Session Replay: buffer 10% of sessions, flush to Sentry only when an error
    // occurs, and flush 100% of sessions that had an error.
    replaysSessionSampleRate: isProduction ? 0.1 : 0,
    replaysOnErrorSampleRate: 1.0,
    sendDefaultPii: true,
    beforeSend: commonBeforeSend,
    beforeSendTransaction: commonBeforeTransaction,
    beforeBreadcrumb: omitSalesforceTelemetry,
    debug: false,
  };
}
