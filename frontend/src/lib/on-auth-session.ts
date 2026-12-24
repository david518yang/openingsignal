import type { AuthChangeEvent, Session, SupabaseClient } from "@supabase/supabase-js";

/**
 * Subscribes to auth changes with a handler that may call Supabase.
 *
 * supabase-js holds its auth lock while it runs an `onAuthStateChange` callback.
 * A callback that awaits another Supabase call waits for that same lock, so
 * neither finishes and every later call hangs too. This runs the handler after
 * the lock is released. Returns the unsubscribe function.
 */
export function onAuthSession(
  supabase: Pick<SupabaseClient, "auth">,
  handler: (session: Session | null, event: AuthChangeEvent) => void
): () => void {
  let active = true;

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
    setTimeout(() => {
      if (active) handler(session, event);
    }, 0);
  });

  return () => {
    active = false;
    subscription.unsubscribe();
  };
}
