import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { normalizePlanValue } from "@/lib/plan-access";
import { serverFailure } from "@/lib/server-failure";

const PREFERENCE_KEYS = [
  "morning_lead_brief",
  "high_intent_alerts",
  "weekly_territory_digest",
  "contact_found_alerts",
  "saved_lead_updates",
] as const;

type PreferenceKey = (typeof PREFERENCE_KEYS)[number];

type CadenceMap = Record<PreferenceKey, boolean>;

const DEFAULT_CADENCES: CadenceMap = {
  morning_lead_brief: true,
  high_intent_alerts: true,
  weekly_territory_digest: true,
  contact_found_alerts: true,
  saved_lead_updates: true,
};

const TRIAL_CADENCES: CadenceMap = {
  morning_lead_brief: true,
  high_intent_alerts: true,
  weekly_territory_digest: true,
  contact_found_alerts: false,
  saved_lead_updates: false,
};

function isTrialingStatus(value: unknown) {
  return normalizePlanValue(value) === "trialing";
}

function coerceCadences(input: unknown, isTrialing: boolean): CadenceMap {
  const source =
    input && typeof input === "object"
      ? (input as Record<string, unknown>)
      : {};

  const defaults = isTrialing ? TRIAL_CADENCES : DEFAULT_CADENCES;
  const next = { ...defaults };

  for (const key of PREFERENCE_KEYS) {
    if (typeof source[key] === "boolean") {
      next[key] = source[key];
    }
  }

  if (isTrialing) {
    next.contact_found_alerts = false;
    next.saved_lead_updates = false;
  }

  return next;
}

function deliveryLimits(isTrialing: boolean) {
  if (isTrialing) {
    return {
      mode: "trial",
      morning_lead_brief: "Up to 3 per week",
      high_intent_alerts: "Bundled daily, capped",
      weekly_territory_digest: "Weekly",
      contact_found_alerts: "Available after trial",
      saved_lead_updates: "Available after trial",
    };
  }

  return {
    mode: "paid",
    morning_lead_brief: "Daily",
    high_intent_alerts: "Near real-time",
    weekly_territory_digest: "Weekly",
    contact_found_alerts: "As contacts are found",
    saved_lead_updates: "As saved leads change",
  };
}

async function getAuthedProfile(req: NextRequest) {
  const authHeader = req.headers.get("authorization");

  if (!authHeader) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const token = authHeader.replace("Bearer ", "");
  const supabase = createServerClient(token);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token);

  if (authError || !user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(
      "tier, team_id, subscription_status, notification_preferences, notification_preferences_completed_at"
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    return {
      error: serverFailure("users/notification-preferences:", profileError, "We could not load your settings. Please try again."),
    };
  }

  return { user, profile };
}

export async function GET(req: NextRequest) {
  const result = await getAuthedProfile(req);

  if (result.error) return result.error;

  const isTrialing = isTrialingStatus(result.profile?.subscription_status);

  const savedPreferences =
    result.profile?.notification_preferences &&
    typeof result.profile.notification_preferences === "object"
      ? (result.profile.notification_preferences as Record<string, unknown>)
      : {};

  const cadences = coerceCadences(savedPreferences.cadences, isTrialing);

  return NextResponse.json({
    cadences,
    limits: deliveryLimits(isTrialing),
    is_trial: isTrialing,
    completed_at: result.profile?.notification_preferences_completed_at ?? null,
    tier: result.profile?.team_id ? "team" : result.profile?.tier ?? null,
    subscription_status: result.profile?.subscription_status ?? null,
  });
}

export async function POST(req: NextRequest) {
  const result = await getAuthedProfile(req);

  if (result.error) return result.error;

  const body = await req.json().catch(() => ({}));
  const isTrialing = isTrialingStatus(result.profile?.subscription_status);
  const cadences = coerceCadences(body?.cadences, isTrialing);
  const completedAt = new Date().toISOString();

  const notificationPreferences = {
    cadences,
    limits: deliveryLimits(isTrialing),
    completed_at: completedAt,
    source: body?.skipped ? "skipped" : "post_checkout",
    version: 1,
  };

  // User tokens cannot write profiles; the user is checked above.
  const { data, error } = await createServiceRoleClient()
    .from("profiles")
    .upsert(
      {
        user_id: result.user.id,
        email: result.user.email,
        notification_preferences: notificationPreferences,
        notification_preferences_completed_at: completedAt,
      },
      { onConflict: "user_id" }
    )
    .select("notification_preferences, notification_preferences_completed_at")
    .single();

  if (error) {
    return serverFailure("users/notification-preferences:", error, "We could not save your settings. Please try again.");
  }

  return NextResponse.json({
    success: true,
    preferences: data?.notification_preferences ?? notificationPreferences,
    completed_at: data?.notification_preferences_completed_at ?? completedAt,
  });
}
