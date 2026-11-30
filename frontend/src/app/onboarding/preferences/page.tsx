"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BellRing,
  BookmarkCheck,
  CalendarDays,
  Loader2,
  MailCheck,
  Radio,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { getSupabaseClient } from "@/lib/supabase-client";
import { trackEvent } from "@/lib/mixpanel";
import type { Session, SupabaseClient } from "@supabase/supabase-js";

type CadenceKey =
  | "morning_lead_brief"
  | "high_intent_alerts"
  | "weekly_territory_digest"
  | "contact_found_alerts"
  | "saved_lead_updates";

type CadenceState = Record<CadenceKey, boolean>;

type PreferencesResponse = {
  cadences?: Partial<CadenceState>;
  limits?: Partial<Record<CadenceKey | "mode", string>>;
  is_trial?: boolean;
  subscription_status?: string | null;
};

const DEFAULT_CADENCES: CadenceState = {
  morning_lead_brief: true,
  high_intent_alerts: true,
  weekly_territory_digest: true,
  contact_found_alerts: true,
  saved_lead_updates: true,
};

const TRIAL_LOCKED = new Set<CadenceKey>([
  "contact_found_alerts",
  "saved_lead_updates",
]);

const NEXT_ROUTES = new Set([
  "/onboarding/team",
  "/onboarding/survey",
  "/restaurantmap",
]);

const cadenceGroups: Array<{
  title: string;
  items: Array<{
    key: CadenceKey;
    title: string;
    description: string;
    Icon: typeof Radio;
    iconClassName: string;
  }>;
}> = [
  {
    title: "Stay informed",
    items: [
      {
        key: "morning_lead_brief",
        title: "Morning Lead Brief",
        description: "Pre-open and newly opened leads before outreach starts.",
        Icon: MailCheck,
        iconClassName: "bg-[#315748] text-[#e8f6ee]",
      },
      {
        key: "weekly_territory_digest",
        title: "Weekly Territory Digest",
        description: "A concise market recap for your saved ZIP coverage.",
        Icon: CalendarDays,
        iconClassName: "bg-[#6c5b2a] text-[#fff4c9]",
      },
    ],
  },
  {
    title: "Act sooner",
    items: [
      {
        key: "high_intent_alerts",
        title: "High-Intent Alerts",
        description: "Permits, licenses, inspections, and social launches.",
        Icon: Radio,
        iconClassName: "bg-[#73521d] text-[#fff1cf]",
      },
      {
        key: "contact_found_alerts",
        title: "Contact Found Alerts",
        description: "Owner, operator, phone, or email enrichment updates.",
        Icon: BellRing,
        iconClassName: "bg-[#38506f] text-[#e8f0ff]",
      },
    ],
  },
  {
    title: "Follow up",
    items: [
      {
        key: "saved_lead_updates",
        title: "Saved Lead Updates",
        description: "Changes on restaurants you saved or revisited.",
        Icon: BookmarkCheck,
        iconClassName: "bg-[#5a3f69] text-[#f7eaff]",
      },
    ],
  },
];

function safeNextRoute(value: string | null) {
  if (value && NEXT_ROUTES.has(value)) return value;

  return "/onboarding/survey";
}

function normalizeCadences(input: PreferencesResponse["cadences"]): CadenceState {
  return {
    ...DEFAULT_CADENCES,
    ...Object.fromEntries(
      Object.entries(input ?? {}).filter(([, value]) => typeof value === "boolean")
    ),
  } as CadenceState;
}

async function getCurrentSession(
  supabase: SupabaseClient
): Promise<Session | null> {
  const timeout = new Promise<null>((resolve) => {
    window.setTimeout(() => resolve(null), 3500);
  });

  return Promise.race([
    supabase.auth.getSession().then(({ data }) => data.session),
    timeout,
  ]);
}

function PreferenceSetupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const nextRoute = useMemo(
    () => safeNextRoute(searchParams.get("next")),
    [searchParams]
  );

  const [cadences, setCadences] = useState<CadenceState>(DEFAULT_CADENCES);
  const [limits, setLimits] = useState<PreferencesResponse["limits"]>({});
  const [isTrial, setIsTrial] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadPreferences = async () => {
      const supabase = getSupabaseClient();

      if (!supabase) {
        router.push("/sign-in");

        return;
      }

      const session = await getCurrentSession(supabase);

      if (!session) {
        setIsLoading(false);
        router.replace("/sign-in");

        return;
      }

      try {
        const response = await fetch("/api/users/notification-preferences", {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          throw new Error(payload?.error || "Failed to load preferences");
        }

        const payload = (await response.json()) as PreferencesResponse;
        const loadedCadences = normalizeCadences(payload.cadences);

        if (payload.is_trial) {
          loadedCadences.contact_found_alerts = false;
          loadedCadences.saved_lead_updates = false;
        }

        setCadences(loadedCadences);
        setLimits(payload.limits ?? {});
        setIsTrial(Boolean(payload.is_trial));
        trackEvent("Notification Preferences Started", {
          is_trial: Boolean(payload.is_trial),
          next: nextRoute,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load preferences");
      } finally {
        setIsLoading(false);
      }
    };

    loadPreferences();
  }, [nextRoute, router]);

  const saveAndContinue = async (skipped = false) => {
    setIsSaving(true);
    setError(null);

    const supabase = getSupabaseClient();

    if (!supabase) {
      router.push("/sign-in");

      return;
    }

    const session = await getCurrentSession(supabase);

    if (!session) {
      setIsSaving(false);
      router.replace("/sign-in");

      return;
    }

    try {
      const response = await fetch("/api/users/notification-preferences", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ cadences, skipped }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.error || "Failed to save preferences");
      }

      trackEvent("Notification Preferences Completed", {
        is_trial: isTrial,
        skipped,
        enabled_count: Object.values(cadences).filter(Boolean).length,
        next: nextRoute,
      });
      router.push(nextRoute);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save preferences");
      setIsSaving(false);
    }
  };

  const toggleCadence = (key: CadenceKey, checked: boolean) => {
    if (isTrial && TRIAL_LOCKED.has(key)) return;
    setCadences((current) => ({ ...current, [key]: checked }));
  };

  return (
    <main className="min-h-screen bg-[#11140f] text-[#f7f4ec]">
      <div className="mx-auto grid min-h-screen w-full max-w-6xl gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[0.78fr_1.22fr] lg:items-center lg:px-10">
        <aside className="flex flex-col justify-between gap-8 lg:min-h-[38rem]">
          <div className="space-y-5">
            <Badge className="w-fit border border-[#2f352d] bg-[#1b211a] px-3 py-1 text-[#aab4a5] hover:bg-[#1b211a]">
              Post-checkout setup
            </Badge>
            <div className="space-y-4">
              <h1 className="max-w-sm text-4xl font-semibold leading-[1.08] tracking-normal text-[#f7f4ec] sm:text-5xl">
                Choose your sales cadence
              </h1>
              <p className="max-w-md text-base leading-7 text-[#a6aaa0]">
                Start with the signals that help reps act on pre-open and newly
                opened restaurant opportunities.
              </p>
            </div>
          </div>
          <p className="hidden max-w-xs text-sm leading-6 text-[#8c9288] lg:block">
            {isTrial
              ? "Trial notifications are bundled so you can evaluate signal quality without noisy alerts."
              : "Full subscriptions can use faster lead, contact, and saved-account updates."}
          </p>
        </aside>

        <section className="mx-auto flex w-full max-w-[45rem] flex-col overflow-hidden rounded-[1.75rem] border border-[#2a3028] bg-[#171a15] shadow-[0_30px_80px_rgba(0,0,0,0.28)]">
          <div className="flex items-center justify-between border-b border-[#272d25] px-5 py-4 sm:px-7">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#697166]" />
              <span className="h-2 w-2 rounded-full bg-[#3d453a]" />
              <span className="h-2 w-2 rounded-full bg-[#3d453a]" />
            </div>
            <Badge className="border border-[#314336] bg-[#1e2d22] text-[#b9dec4] hover:bg-[#1e2d22]">
              {isTrial ? "Trial limits on" : "Full cadence"}
            </Badge>
          </div>

          <div className="max-h-none space-y-7 overflow-y-auto px-5 py-6 sm:px-7 sm:py-7">
            <div className="space-y-2">
              <h2 className="text-2xl font-semibold tracking-normal text-[#f3f0e8]">
                Lead updates to start with
              </h2>
              <p className="text-sm leading-6 text-[#9ba197]">
                Toggle what should reach your inbox. You can change this later
                from settings.
              </p>
            </div>

            {error ? (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-100">
                {error}
              </div>
            ) : null}

            {isLoading ? (
              <div className="flex min-h-[18rem] items-center justify-center">
                <div className="space-y-3 text-center">
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#72b98b]" />
                  <p className="text-sm text-[#9ba197]">Loading preferences...</p>
                </div>
              </div>
            ) : (
              <div className="space-y-7">
                {cadenceGroups.map((group) => (
                  <div className="space-y-3" key={group.title}>
                    <h3 className="text-sm font-medium tracking-normal text-[#858b81]">
                      {group.title}
                    </h3>
                    <div className="space-y-3">
                      {group.items.map((item) => {
                        const locked = isTrial && TRIAL_LOCKED.has(item.key);
                        const Icon = item.Icon;

                        return (
                          <div
                            key={item.key}
                            className="grid grid-cols-[auto_1fr_auto] items-center gap-4 rounded-[1.25rem] bg-[#20231d] px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.025)] sm:px-5"
                          >
                            <div
                              className={`flex h-12 w-12 items-center justify-center rounded-[0.8rem] ${item.iconClassName}`}
                            >
                              <Icon className="h-5 w-5" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-[1.02rem] font-semibold leading-6 text-[#e7e4dd]">
                                  {item.title}
                                </p>
                                {locked ? (
                                  <Badge className="border border-[#3b3223] bg-[#2a2419] px-2 py-0 text-[0.66rem] text-[#d9bd80] hover:bg-[#2a2419]">
                                    Full plan
                                  </Badge>
                                ) : null}
                              </div>
                              <p className="mt-0.5 text-sm leading-5 text-[#8f948b]">
                                {locked
                                  ? limits?.[item.key] || "Available after trial"
                                  : item.description}
                              </p>
                            </div>
                            <Switch
                              checked={cadences[item.key]}
                              disabled={locked || isSaving}
                              onCheckedChange={(checked) =>
                                toggleCadence(item.key, checked)
                              }
                              className={
                                cadences[item.key]
                                  ? "bg-[#72b98b]"
                                  : "bg-[#343a32]"
                              }
                              aria-label={`${item.title} notifications`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-[#272d25] bg-[#151813] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <p className="text-xs leading-5 text-[#858b81]">
              {isTrial
                ? "Trial: briefs and high-intent alerts stay capped."
                : "Paid: faster contact and saved-lead notifications are available."}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                className="h-auto rounded-xl px-4 py-2.5 text-[#9ba197] hover:bg-[#20231d] hover:text-[#f3f0e8]"
                disabled={isSaving}
                onClick={() => saveAndContinue(true)}
              >
                Skip
              </Button>
              <Button
                type="button"
                className="h-auto rounded-xl bg-[#f7f4ec] px-5 py-2.5 font-semibold text-[#171a15] shadow-none hover:bg-white"
                disabled={isLoading || isSaving}
                onClick={() => saveAndContinue(false)}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving
                  </>
                ) : (
                  <>
                    Continue
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function NotificationPreferencesPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#11140f] text-[#f7f4ec]">
          <Loader2 className="h-7 w-7 animate-spin text-[#72b98b]" />
        </main>
      }
    >
      <PreferenceSetupContent />
    </Suspense>
  );
}
