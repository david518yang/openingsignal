import { getPostAuthRedirectResult } from "@/lib/onboarding-routing";
import { initializeUserProfile } from "@/hooks/useInitializeUserProfile";
import { getSupabaseClient } from "@/lib/supabase-client";

export async function linkCheckoutSession(
  accessToken: string,
  sessionId: string
) {
  const response = await fetch("/api/stripe/link-checkout-session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ session_id: sessionId }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Failed to activate subscription");
  }

  return data as { confirmed?: boolean; tier?: string | null };
}

export async function linkCheckoutAndRedirect(
  session: { user: { id: string; email?: string | null }; access_token: string },
  sessionId: string,
  router: { replace: (path: string) => void }
) {
  await initializeUserProfile(
    session.user.id,
    session.user.email ?? undefined,
    session.access_token
  );

  const linkResult = await linkCheckoutSession(session.access_token, sessionId);
  if (!linkResult.confirmed) {
    throw new Error("Subscription is not active yet. Try again shortly.");
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    router.replace("/onboarding/territory");
    return linkResult;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "tier, team_id, zipcodes, industry, subscription_status, map_access_granted_at"
    )
    .eq("user_id", session.user.id)
    .maybeSingle();

  const { destination } = getPostAuthRedirectResult(profile);
  router.replace(destination);
  return linkResult;
}
