import * as Sentry from "@sentry/nextjs";
import { getSentryClientInitOptions } from "./lib/sentry-config";

const options = getSentryClientInitOptions();

if (options.dsn) {
  // Initialize error + performance monitoring immediately, but WITHOUT the
  // Session Replay recorder — its large DOM-recording bundle is code-split into
  // a lazy chunk and attached on idle so it doesn't compete with hydration/LCP.
  Sentry.init({ ...options });

  if (typeof window !== "undefined") {
    const attachReplay = () =>
      import("./lib/sentry-lazy-replay")
        .then((m) => m.addReplay())
        .catch(() => {});

    const ric = (
      window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
      }
    ).requestIdleCallback;

    if (ric) {
      ric(attachReplay, { timeout: 4000 });
    } else {
      window.addEventListener("load", () => setTimeout(attachReplay, 2000));
    }
  }
}

// Next.js 15+ hook: propagates client-side navigation performance to Sentry.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
