"use client";

import type { MetroPlanTier } from "@/lib/plan-limits";

// Answers from an anonymous (pre-signup) onboarding survey run, stashed
// locally so we can prefill the signup form and submit the survey
// automatically once the visitor creates an account.
const SURVEY_DRAFT_KEY = "os_pending_survey";

export type SurveyDraft = {
  email?: string;
  fullName?: string;
  jobPosition?: string;
  companyName?: string;
  zipCodes?: string;
  industries?: string[];
  timings?: string[];
  /** "Which openings do you sell into?" choice ids. */
  openings?: string[];
  /** Service style ids. */
  formats?: string[];
  intent?: string;
  plan?: "pro" | "max" | "team" | MetroPlanTier;
  billingCycle?: "monthly" | "annual";
  seats?: number;
  chosePlan?: boolean;
  savedAt?: number;
};

// A draft much older than the visit that created it is more likely to be
// stale (plans changed, territory changed) than helpful — drop it rather
// than silently submitting outdated answers.
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function readSurveyDraft(): SurveyDraft | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(SURVEY_DRAFT_KEY);

    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const draft = parsed as SurveyDraft;

    if (
      typeof draft.savedAt === "number" &&
      Date.now() - draft.savedAt > DRAFT_TTL_MS
    ) {
      clearSurveyDraft();

      return null;
    }

    return draft;
  } catch {
    return null;
  }
}

export function saveSurveyDraft(draft: SurveyDraft) {
  try {
    window.localStorage.setItem(
      SURVEY_DRAFT_KEY,
      JSON.stringify({ ...draft, savedAt: Date.now() }),
    );
  } catch {
    // Storage unavailable (private mode/quota); the visitor just re-enters answers.
  }
}

export function clearSurveyDraft() {
  try {
    window.localStorage.removeItem(SURVEY_DRAFT_KEY);
  } catch {
    // ignore
  }
}
