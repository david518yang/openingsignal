import { redirect } from "next/navigation";

// The territory setup flow was consolidated into /onboarding/survey, which
// collects the same profile, ZIP, industry, and timing answers. This shim
// keeps old emails and bookmarks working.
export default function TerritoryOnboardingRedirect() {
  redirect("/onboarding/survey");
}
