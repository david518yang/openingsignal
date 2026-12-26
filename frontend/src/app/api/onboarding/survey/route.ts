import { NextRequest, NextResponse } from "next/server";
import {
  createServerClient,
  createServiceRoleClient,
} from "@/lib/supabase-server";
import { recordMarketingLeadEvent } from "@/lib/marketing-events";
import { checkMetroCap, metroCapMessage } from "@/lib/metro-limits";
import { isMetroId, zipsForMetros } from "@/lib/metros";
import { isMetroPlanTier } from "@/lib/plan-limits";
import { isEnterpriseTeam } from "@/lib/plan-lead-scope";
import {
  hasUnlimitedZipcodes,
  resolveZipLimitOverride,
  resolveZipLimitPolicy,
} from "@/lib/zip-limits";
import { getPostAuthRedirect, hasPaidAccess, ONBOARDING_PROFILE_SELECT, skipsNewsletterGate } from "@/lib/onboarding-routing";
import { withTeamAccess } from "@/lib/plan-access";
import { isDemoSignupUtm } from "@/lib/signup-access";
import {
  isMissingColumnError,
  normalizeLeadTiming,
  normalizeOperatorTypes,
  normalizeServiceStyles,
} from "@/lib/lead-preferences";
import { serverFailure } from "@/lib/server-failure";

interface SurveyData {
  full_name?: string;
  job_position?: string;
  company_name?: string;
  industry?: string | string[];
  lead_timing?: string[];
  operator_types_wanted?: string[];
  service_styles_wanted?: string[];
  target_types?: string[];
  current_sourcing?: string[];
  lead_priorities?: string[];
  zipcodes?: string[] | string;
  /** Metro plans: the metros picked on the territory step (metros.ts ids). */
  metroIds?: string[];
  intent?: string;
  plan?: string;
  source?: string;
  survey_responses?: Record<string, unknown>;
}

const BLOCKED_RESPONSE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function normalizeSurveyResponseValue(
  input: unknown,
  depth = 0,
): unknown | undefined {
  if (input === null || typeof input === "boolean") {
    return input;
  }

  if (typeof input === "string") return input.slice(0, 5000);

  if (typeof input === "number") {
    return Number.isFinite(input) ? input : undefined;
  }

  if (depth >= 4) return undefined;

  if (Array.isArray(input)) {
    return input
      .slice(0, 100)
      .map((value) => normalizeSurveyResponseValue(value, depth + 1))
      .filter((value) => value !== undefined);
  }

  if (typeof input === "object") {
    return normalizeSurveyResponseObject(input, depth + 1);
  }

  return undefined;
}

function normalizeSurveyResponseObject(
  input: unknown,
  depth = 0,
): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input) || depth > 4) {
    return {};
  }

  const normalized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(input).slice(0, 100)) {
    if (
      BLOCKED_RESPONSE_KEYS.has(key) ||
      key.length === 0 ||
      key.length > 100
    ) {
      continue;
    }

    const normalizedValue = normalizeSurveyResponseValue(value, depth);

    if (normalizedValue !== undefined) {
      normalized[key] = normalizedValue;
    }
  }

  return normalized;
}

function normalizeStringArray(input: unknown): string[] {
  if (!Array.isArray(input)) return [];

  return input
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean);
}

function normalizeZipcodes(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input.map((entry) => String(entry ?? ""))
    : typeof input === "string"
      ? input.match(/(?<!\d)\d{5}(?!\d)/g) ?? []
      : [];

  const seen = new Set<string>();
  const zips: string[] = [];

  for (const entry of raw) {
    const zip = entry.trim();

    if (!/^\d{5}$/.test(zip) || seen.has(zip)) continue;
    seen.add(zip);
    zips.push(zip);
  }

  return zips;
}

function cleanString(input: unknown, maxLength = 5000) {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();

  return trimmed.length > 0 ? trimmed.slice(0, maxLength) : null;
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");

    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const supabase = createServerClient(token);

    // Verify caller identity using the provided JWT
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body: SurveyData = await req.json();
    const fullName = cleanString(body.full_name, 120);
    const jobPosition = cleanString(body.job_position, 120);
    const companyName = String(body.company_name ?? "").trim();

    const industries = Array.isArray(body.industry)
      ? normalizeStringArray(body.industry)
      : typeof body.industry === "string" && body.industry.trim()
        ? [body.industry.trim()]
        : [];

    let zipcodes = normalizeZipcodes(body.zipcodes);
    const metroIds = Array.from(new Set(normalizeStringArray(body.metroIds)));

    // Validate required fields
    // ZIPs are checked after the plan is known: National may send none.
    if (!companyName || industries.length === 0) {
      return NextResponse.json(
        { error: "company_name, industry, and at least one ZIP code are required" },
        { status: 400 }
      );
    }

    const [{ data: ownProfile, error: profileError }, { data: responseProfile }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select(`email, unlimited_zipcodes, total_zips, ${ONBOARDING_PROFILE_SELECT}`)
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("onboarding_survey_responses")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);

    const existingProfile = await withTeamAccess(supabase, ownProfile);

    if (profileError || !existingProfile) {
      return NextResponse.json({ error: "Could not load your account" }, { status: 500 });
    }

    if (isDemoSignupUtm(existingProfile.utm_source) && !hasPaidAccess(existingProfile)) {
      return NextResponse.json({ error: "Choose a plan before completing onboarding" }, { status: 403 });
    }

    const accountEmail = user.email || existingProfile?.email;

    const { limit: zipLimit, tier: zipLimitTier } = resolveZipLimitPolicy({
      tier: existingProfile?.tier,
      hasTeam: Boolean(existingProfile?.team_id),
      subscriptionStatus: existingProfile?.subscription_status,
      email: accountEmail,
      unlimitedZipcodes: existingProfile?.unlimited_zipcodes,
    });

    let metroTotalZips: string[] | null = null;

    // Local, Regional and National pick metros. The server expands the metros
    // to ZIPs and counts metros itself; client ZIPs never set the cap.
    if (isMetroPlanTier(zipLimitTier)) {
      const capLifted =
        hasUnlimitedZipcodes(existingProfile?.unlimited_zipcodes) ||
        resolveZipLimitOverride(user.email) === Infinity ||
        (await isEnterpriseTeam(createServiceRoleClient(), existingProfile?.team_id));

      if (metroIds.length > 0) {
        if (!metroIds.every(isMetroId)) {
          return NextResponse.json(
            { error: "Choose your metros from the list.", code: "UNKNOWN_METRO" },
            { status: 400 }
          );
        }

        const metroZipSet = new Set(zipsForMetros(metroIds));
        const outsideZips = zipcodes.filter((zip) => !metroZipSet.has(zip));

        if (outsideZips.length > 0) {
          return NextResponse.json(
            {
              error: `These ZIP codes are not in the metros you picked: ${outsideZips.slice(0, 5).join(", ")}.`,
              code: "ZIP_OUTSIDE_METROS",
              outsideZips,
            },
            { status: 400 }
          );
        }

        // No ZIP list = every ZIP of the picked metros.
        if (zipcodes.length === 0) zipcodes = Array.from(metroZipSet);
      }

      const metroCap = checkMetroCap({
        tier: zipLimitTier,
        currentZips: normalizeZipcodes(existingProfile?.zipcodes),
        priorTotalZips: normalizeZipcodes(existingProfile?.total_zips),
        requestedZips: zipcodes,
        capLifted,
      });

      // Picking more metros than the plan allows is refused even when the
      // user unticked every ZIP of the extra ones.
      const pickedTooMany =
        !capLifted && metroIds.length > metroCap.metroLimit;

      if (!metroCap.allowed || pickedTooMany) {
        const code = metroCap.code ?? "METRO_LIMIT_REACHED";

        return NextResponse.json(
          {
            error: metroCap.allowed
              ? `Your plan covers ${metroCap.metroLimit} ${metroCap.metroLimit === 1 ? "metro" : "metros"}.`
              : metroCapMessage(metroCap),
            code,
            metroLimit: metroCap.metroLimit,
            outsideZips: metroCap.outsideZips,
          },
          { status: 400 }
        );
      }

      metroTotalZips = metroCap.totalZips;
    } else if (Number.isFinite(zipLimit) && zipcodes.length > zipLimit) {
      return NextResponse.json(
        { error: `Your account can save up to ${zipLimit} ZIP codes.` },
        { status: 400 }
      );
    }

    // National covers every ZIP by plan (hasAllZipAccess), so it needs none.
    if (zipcodes.length === 0 && zipLimitTier !== "national") {
      return NextResponse.json(
        { error: "company_name, industry, and at least one ZIP code are required" },
        { status: 400 }
      );
    }

    // Prepare update data
    const updateData: Record<string, unknown> = {
      user_id: user.id,
      company_name: companyName,
      industry: industries,
    };

    if (fullName) {
      updateData.full_name = fullName;
    }

    if (jobPosition) {
      updateData.job_position = jobPosition;
    }

    // Add optional array fields if provided. Timing is stored in the current
    // survey vocabulary only (legacy prelaunch/systems/... map onto it).
    const leadTiming = normalizeLeadTiming(body.lead_timing);

    if (leadTiming.length > 0) {
      updateData.lead_timing = leadTiming;
    }

    const targetTypes = normalizeStringArray(body.target_types);

    if (targetTypes.length > 0) {
      updateData.target_types = targetTypes;
    }

    const currentSourcing = normalizeStringArray(body.current_sourcing);

    if (currentSourcing.length > 0) {
      updateData.current_sourcing = currentSourcing;
    }

    const leadPriorities = normalizeStringArray(body.lead_priorities);

    if (leadPriorities.length > 0) {
      updateData.lead_priorities = leadPriorities;
    }

    updateData.zipcodes = zipcodes;

    if (metroTotalZips) updateData.total_zips = metroTotalZips;

    const surveyResponses: Record<string, unknown> = {
      ...normalizeSurveyResponseObject(
        normalizeSurveyResponseObject(user.user_metadata)
          .onboarding_survey_responses,
      ),
      ...normalizeSurveyResponseObject(
        responseProfile?.onboarding_survey_responses,
      ),
      ...normalizeSurveyResponseObject(body.survey_responses),
      company_name: companyName,
      industry: industries,
      zipcodes,
      submitted_at: new Date().toISOString(),
    };

    if (fullName) surveyResponses.full_name = fullName;

    if (metroIds.length > 0) surveyResponses.metro_ids = metroIds;

    if (jobPosition) surveyResponses.job_position = jobPosition;

    if (leadTiming.length > 0) surveyResponses.lead_timing = leadTiming;

    if (targetTypes.length > 0) surveyResponses.target_types = targetTypes;

    if (currentSourcing.length > 0) {
      surveyResponses.current_sourcing = currentSourcing;
    }

    if (leadPriorities.length > 0) {
      surveyResponses.lead_priorities = leadPriorities;
    }

    const operatorTypesWanted = normalizeOperatorTypes(body.operator_types_wanted);
    const serviceStylesWanted = normalizeServiceStyles(body.service_styles_wanted);

    if (operatorTypesWanted.length > 0) {
      surveyResponses.operator_types_wanted = operatorTypesWanted;
    }

    if (serviceStylesWanted.length > 0) {
      surveyResponses.service_styles_wanted = serviceStylesWanted;
    }

    // Preserve email if exists
    if (user.email) {
      updateData.email = user.email;
    }

    // Service role: the database refuses a user's own write of zipcodes and
    // total_zips. updateData holds only the checked fields above.
    const { data, error: upsertError } = await createServiceRoleClient()
      .from("profiles")
      .upsert(updateData, { onConflict: "user_id" })
      .select(
        "user_id, full_name, job_position, company_name, industry, lead_timing, target_types, current_sourcing, lead_priorities, zipcodes, map_access_granted_at"
      )
      .single();

    if (upsertError) {
      return serverFailure("onboarding/survey:", upsertError, "We could not save your answers. Please try again.");
    }

    // Direct-checkout customers, Pro, and Matt's Max trials get instant map
    // access. Other Max subscribers wait for their first newsletter.
    // map_access_granted_at is a billing column only the service role can set.
    if ((existingProfile.unlimited_zipcodes === true || skipsNewsletterGate(existingProfile)) && data) {
      const mapAccessGrantedAt = existingProfile.map_access_granted_at ?? new Date().toISOString();

      const { error: mapAccessError } = await createServiceRoleClient()
        .from("profiles")
        .update({ map_access_granted_at: mapAccessGrantedAt })
        .eq("user_id", user.id);

      if (mapAccessError) {
        return serverFailure("onboarding/survey:", mapAccessError, "We could not save your answers. Please try again.");
      }

      data.map_access_granted_at = mapAccessGrantedAt;
    }

    // What the user sells into, written apart from the main upsert: these
    // columns arrive with the newsletter-readiness migration, and a missing
    // column must never fail the survey. The answers are also kept in
    // onboarding_survey_responses below.
    let leadFitStorage: "profile" | "responses_only" | "not_provided" = "not_provided";

    if (operatorTypesWanted.length > 0 || serviceStylesWanted.length > 0) {
      const leadFitUpdate: Record<string, string[]> = {};

      if (operatorTypesWanted.length > 0) {
        leadFitUpdate.operator_types_wanted = operatorTypesWanted;
      }

      if (serviceStylesWanted.length > 0) {
        leadFitUpdate.service_styles_wanted = serviceStylesWanted;
      }

      const { error: leadFitError } = await createServiceRoleClient()
        .from("profiles")
        .update(leadFitUpdate)
        .eq("user_id", user.id);

      if (!leadFitError) {
        leadFitStorage = "profile";
      } else {
        leadFitStorage = "responses_only";

        if (!isMissingColumnError(leadFitError)) {
          console.warn("Survey lead preferences not saved to profile columns:", leadFitError.message);
        }
      }
    }

    let responseStorage: "profile" | "auth_metadata" = "profile";

    const { error: responseUpdateError } = await createServiceRoleClient()
      .from("profiles")
      .update({ onboarding_survey_responses: surveyResponses })
      .eq("user_id", user.id);

    if (responseUpdateError) {
      let metadataError: Error | null = null;

      try {
        const adminClient = createServiceRoleClient();

        const { error } = await adminClient.auth.admin.updateUserById(user.id, {
          user_metadata: { onboarding_survey_responses: surveyResponses },
        });

        metadataError = error;
      } catch (error) {
        metadataError = error instanceof Error ? error : new Error(String(error));
      }

      if (metadataError) {
        return NextResponse.json(
          {
            error: "Profile saved, but survey responses could not be saved",
          },
          { status: 500 },
        );
      }

      responseStorage = "auth_metadata";
      console.warn(
        "Survey response profile column unavailable; saved responses to auth metadata:",
        responseUpdateError.message,
      );
    }

    try {
      await recordMarketingLeadEvent({
        eventType: "trial.survey_completed",
        source: cleanString(body.source) ?? "onboarding_survey",
        email: user.email ?? null,
        name: fullName,
        companyName,
        pagePath: "/onboarding/survey",
        userId: user.id,
        plan: cleanString(existingProfile.tier) ?? cleanString(body.plan) ?? "pro",
        intent: cleanString(body.intent) ?? "trial",
        metadata: {
          survey_responses: surveyResponses,
          industry: industries,
          lead_timing: leadTiming,
          operator_types_wanted: operatorTypesWanted,
          service_styles_wanted: serviceStylesWanted,
          target_types: targetTypes,
          current_sourcing: currentSourcing,
          lead_priorities: leadPriorities,
          zipcodes,
        },
      });
    } catch (notificationError) {
      console.warn("Failed to record onboarding survey marketing event:", notificationError);
    }

    return NextResponse.json({
      success: true,
      profile: { ...data, onboarding_survey_responses: surveyResponses },
      response_storage: responseStorage,
      lead_fit_storage: leadFitStorage,
      redirect: getPostAuthRedirect({ ...existingProfile, ...data }),
    });
  } catch (e) {
    return serverFailure("onboarding/survey:", e, "We could not save your answers. Please try again.");
  }
}
