import { sessionExpired } from "./analytics-core";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type SessionState = { id: string; lastActivity: number };

/** A tab session survives reloads and ends after 30 minutes without a tracked action. */
export function createSessionTracker(
  storage: () => StorageLike,
  randomId: () => string,
) {
  let fallback: SessionState | null = null;

  return {
    touch(now = Date.now()) {
      let current = fallback;

      try {
        const parsed = JSON.parse(storage().getItem("os_session_v2") || "null");

        if (
          parsed &&
          typeof parsed.id === "string" &&
          typeof parsed.lastActivity === "number"
        )
          current = parsed;
      } catch {
        /* Storage may be blocked. Keep one in-memory identity. */
      }

      const isNew = !current || sessionExpired(current.lastActivity, now);
      const next = { id: isNew ? randomId() : current!.id, lastActivity: now };
      fallback = next;

      try {
        storage().setItem("os_session_v2", JSON.stringify(next));
      } catch {
        /* optional */
      }

      return { id: next.id, isNew };
    },
    reset() {
      fallback = null;

      try {
        storage().removeItem("os_session_v2");
      } catch {
        /* optional */
      }
    },
  };
}
