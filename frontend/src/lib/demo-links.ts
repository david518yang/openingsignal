import { absoluteUrl } from "./site-metadata";
import {
  DEMO_SIGNUP_UTM_CAMPAIGN,
  DEMO_SIGNUP_UTM_MEDIUM,
  DEMO_SIGNUP_UTM_SOURCE,
} from "./signup-access";

/** Fallback when our own booking modal cannot reach Matt's calendar. */
export const CALENDLY_DEMO_URL =
  "https://calendly.com/matt-openingsignal/openingsignal-demo-remote";

/** Our booking page, as a full URL for emails and other places off the site. */
export const DEMO_URL = absoluteUrl("/demo");

/** Demo link from a pricing card, tagged with the plan the prospect clicked. */
export function buildPricingDemoUrl(plan: string): string {
  return `/demo?${new URLSearchParams({ plan: plan.toLowerCase() })}`;
}

/**
 * Demo link for referral invites. The referral token rides along as
 * utm_content so a booking can be tied back to the referral that produced it
 * (the referred person no longer lands on /sign-up?ref=…).
 */
export function buildReferralDemoUrl(referralToken: string): string {
  const url = new URL(DEMO_URL);
  url.searchParams.set("utm_source", "referral");
  url.searchParams.set("utm_medium", "email");
  url.searchParams.set("utm_campaign", "referral_invite");
  url.searchParams.set("utm_content", referralToken);

  return url.toString();
}

/**
 * Controlled post-demo account creation link for Matt to share after a call.
 * One reusable URL for every prospect — no per-user token.
 *
 * https://www.openingsignal.com/sign-up?utm_source=demo&utm_medium=sales&utm_campaign=matt_demo
 */
export function buildDemoSignupUrl(options?: {
  medium?: string;
  campaign?: string;
  content?: string;
}): string {
  const url = new URL(absoluteUrl("/sign-up"));
  url.searchParams.set("utm_source", DEMO_SIGNUP_UTM_SOURCE);
  url.searchParams.set("utm_medium", options?.medium ?? DEMO_SIGNUP_UTM_MEDIUM);
  url.searchParams.set("utm_campaign", options?.campaign ?? DEMO_SIGNUP_UTM_CAMPAIGN);

  if (options?.content) {
    url.searchParams.set("utm_content", options.content);
  }

  return url.toString();
}

/** Matt's reusable post-demo signup link. Send this to every prospect. */
export const MATT_DEMO_SIGNUP_URL = buildDemoSignupUrl();

/**
 * Toast account-migration signup. One reusable URL for Matt.
 * https://www.openingsignal.com/migrate
 */
export function buildMigrationSignupUrl(): string {
  return absoluteUrl("/migrate");
}

export const ACCOUNT_MIGRATION_SIGNUP_URL = buildMigrationSignupUrl();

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
