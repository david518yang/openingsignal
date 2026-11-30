import { getClient, replayIntegration } from "@sentry/nextjs";
import { isInternalDevice } from "./internal-users";

/**
 * Attach Sentry Session Replay after the page is idle.
 *
 * Replay's DOM recorder is large and CPU-heavy. Importing `replayIntegration`
 * only from this module (loaded via a dynamic `import()`) lets the bundler
 * code-split the recorder out of the hydration-critical First Load JS that
 * every page pays for. Error + performance monitoring stay synchronous in
 * `instrumentation-client.ts`; replay attaches a few seconds later.
 */
export function addReplay(): void {
  const client = getClient();

  if (!client || isInternalDevice()) return; // no replays of staff sessions

  if (client.getIntegrationByName?.("Replay")) return; // already attached
  client.addIntegration(
    replayIntegration({ maskAllText: true, blockAllMedia: true })
  );
}
