import {
  getPostAuthRedirectResult,
  hasCompletedTrialProfile,
  isAccountMigrationProfile,
} from "@/lib/onboarding-routing";
import { initializeUserProfile } from "@/hooks/useInitializeUserProfile";
import { getSupabaseClient } from "@/lib/supabase-client";

function buildCheckoutActivationDestination(
  profile: {
    tier?: string | null;
    team_id?: string | null;
    industry?: unknown;
    zipcodes?: unknown;
    subscription_status?: string | null;
    map_access_granted_at?: string | null;
    unlimited_zipcodes?: boolean | null;
    utm_source?: string | null;
  } | null,
  tier: string | null | undefined
) {
  if (isAccountMigrationProfile(profile)) {
    return getPostAuthRedirectResult(profile).destination;
  }

  const isDirectCheckout = profile?.unlimited_zipcodes === true;

  if (!hasCompletedTrialProfile(profile)) {
    const params = new URLSearchParams({
      intent: "paid",
      plan: tier || profile?.tier || "max",
    });

    return `/onboarding/survey?${params.toString()}`;
  }

  if (isDirectCheckout) {
    return "/restaurantmap";
  }

  return getPostAuthRedirectResult(profile).destination;
}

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
    router.replace(
      buildCheckoutActivationDestination(null, linkResult.tier ?? "max")
    );

    return linkResult;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "tier, team_id, zipcodes, industry, subscription_status, map_access_granted_at, unlimited_zipcodes, utm_source"
    )
    .eq("user_id", session.user.id)
    .maybeSingle();

  router.replace(
    buildCheckoutActivationDestination(profile, linkResult.tier ?? profile?.tier)
  );

  return linkResult;
}
