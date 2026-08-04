export const CALENDLY_DEMO_URL =
  "https://calendly.com/matt-openingsignal/openingsignal-demo-remote";

/**
 * Demo link for referral invites. The referral token rides along as
 * utm_content so a booking can be tied back to the referral that produced it
 * (the referred person no longer lands on /sign-up?ref=…).
 */
export function buildReferralDemoUrl(referralToken: string): string {
  const url = new URL(CALENDLY_DEMO_URL);
  url.searchParams.set("utm_source", "referral");
  url.searchParams.set("utm_medium", "email");
  url.searchParams.set("utm_campaign", "referral_invite");
  url.searchParams.set("utm_content", referralToken);
  return url.toString();
}
