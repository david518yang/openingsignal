import { absoluteUrl } from "./site-metadata";
import { DEMO_SIGNUP_UTM_SOURCE } from "./signup-access";
import { isDemoAccessToken } from "./checkout-eligibility";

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

/**
 * Controlled post-demo account creation link.
 * Requires the unguessable token from POST /api/admin/demo-completed.
 * `utm_source=demo` is attribution only and does not unlock signup.
 */
export function buildDemoSignupUrl(options: {
  token: string;
  medium?: string;
  campaign?: string;
  content?: string;
}): string {
  if (!isDemoAccessToken(options.token)) {
    throw new Error("A server-issued demo token is required");
  }
  const url = new URL(absoluteUrl("/sign-up"));
  url.searchParams.set("demo", options.token);
  url.searchParams.set("utm_source", DEMO_SIGNUP_UTM_SOURCE);
  url.searchParams.set("utm_medium", options.medium ?? "sales");
  url.searchParams.set("utm_campaign", options.campaign ?? "matt_demo");
  if (options.content) {
    url.searchParams.set("utm_content", options.content);
  }
  return url.toString();
}

/**
 * Optional: email a specific prospect a referral-gated signup after the demo.
 * Prefer buildDemoSignupUrl for Matt's reusable link; use this when attribution
 * should tie back to a referral row.
 */
export function buildReferralSignupUrl(referralToken: string): string {
  const url = new URL(absoluteUrl("/sign-up"));
  url.searchParams.set("ref", referralToken);
  url.searchParams.set("utm_source", "referral");
  url.searchParams.set("utm_medium", "email");
  url.searchParams.set("utm_campaign", "referral_signup");
  return url.toString();
}
