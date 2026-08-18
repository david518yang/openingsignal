import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import {
  PERSISTED_EVENT_NAMES,
  hasCampaignAttribution,
  sanitizeEventProperties,
  shouldPersistEvent,
} from "@/lib/analytics-core";

export const runtime = "nodejs";

const MAX_EVENTS = 20;
const MAX_STRING = 500;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 80;

type IncomingEvent = {
  event_name?: unknown;
  event_time?: unknown;
  anonymous_id?: unknown;
  session_id?: unknown;
  page_path?: unknown;
  page_url?: unknown;
  restaurant_id?: unknown;
  restaurant_name?: unknown;
  properties?: unknown;
};

const rateBuckets = new Map<string, { startedAt: number; count: number }>();

function clean(value: unknown, max = MAX_STRING) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, max) : null;
}

function clientKey(req: NextRequest) {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

function allowRequest(key: string) {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.startedAt > RATE_WINDOW_MS) {
    rateBuckets.set(key, { startedAt: now, count: 1 });
    return true;
  }
  if (bucket.count >= RATE_LIMIT) return false;
  bucket.count += 1;
  return true;
}

async function getUser(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length);
  try {
    const supabase = createServerClient(token);
    const {
      data: { user },
    } = await supabase.auth.getUser(token);
    return user;
  } catch {
    return null;
  }
}

function attributionFrom(
  properties: Record<string, unknown>,
  pageUrl: string | null
) {
  const fromProps = {
    utm_source: clean(properties.utm_source, 120),
    utm_medium: clean(properties.utm_medium, 120),
    utm_campaign: clean(properties.utm_campaign, 120),
    utm_content: clean(properties.utm_content, 180),
    utm_term: clean(properties.utm_term, 180),
    referrer: clean(properties.referrer, 500),
  };
  if (fromProps.utm_source || !pageUrl) return fromProps;
  try {
    const url = new URL(pageUrl);
    return {
      utm_source: fromProps.utm_source ?? clean(url.searchParams.get("utm_source"), 120),
      utm_medium: fromProps.utm_medium ?? clean(url.searchParams.get("utm_medium"), 120),
      utm_campaign:
        fromProps.utm_campaign ?? clean(url.searchParams.get("utm_campaign"), 120),
      utm_content: fromProps.utm_content ?? clean(url.searchParams.get("utm_content"), 180),
      utm_term: fromProps.utm_term ?? clean(url.searchParams.get("utm_term"), 180),
      referrer: fromProps.referrer,
    };
  } catch {
    return fromProps;
  }
}

async function stampNewsletterClick(options: {
  supabase: ReturnType<typeof createServiceRoleClient>;
  email: string | null;
  eventTime: string;
}) {
  const email = options.email?.trim().toLowerCase();
  if (!email) return;
  const { data: recent } = await options.supabase
    .from("newsletter_sends")
    .select("id, first_clicked_at")
    .or(`user_email.eq."${email}",to_address.eq."${email}"`)
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!recent?.id || recent.first_clicked_at) return;

  await options.supabase
    .from("newsletter_sends")
    .update({
      first_clicked_at: options.eventTime,
      last_event: "app_link_clicked",
      last_event_at: options.eventTime,
    })
    .eq("id", recent.id)
    .is("first_clicked_at", null);
}

async function stampProfileAttribution(options: {
  supabase: ReturnType<typeof createServiceRoleClient>;
  userId: string;
  attribution: ReturnType<typeof attributionFrom>;
}) {
  const { utm_source, utm_medium, utm_campaign } = options.attribution;
  if (!utm_source && !utm_medium && !utm_campaign) return;

  const { data: profile } = await options.supabase
    .from("profiles")
    .select("utm_source, utm_medium, utm_campaign")
    .eq("user_id", options.userId)
    .maybeSingle();

  if (!profile) return;
  if (profile.utm_source || profile.utm_medium || profile.utm_campaign) return;

  await options.supabase
    .from("profiles")
    .update({
      utm_source: utm_source,
      utm_medium: utm_medium,
      utm_campaign: utm_campaign,
    })
    .eq("user_id", options.userId);
}

export async function POST(req: NextRequest) {
  if (!allowRequest(clientKey(req))) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  const body = (await req.json().catch(() => null)) as
    | { events?: IncomingEvent[] }
    | IncomingEvent
    | null;

  const incoming = Array.isArray((body as { events?: IncomingEvent[] } | null)?.events)
    ? ((body as { events: IncomingEvent[] }).events ?? [])
    : body
      ? [body as IncomingEvent]
      : [];

  if (incoming.length === 0) {
    return NextResponse.json({ stored: 0 });
  }

  const user = await getUser(req);
  let supabase: ReturnType<typeof createServiceRoleClient>;
  try {
    supabase = createServiceRoleClient();
  } catch (error) {
    console.error("Engagement persist missing service role:", error);
    return NextResponse.json({ stored: 0, error: "storage_unavailable" }, { status: 503 });
  }

  const rows = [];
  for (const event of incoming.slice(0, MAX_EVENTS)) {
    const eventName = clean(event.event_name, 80);
    if (!eventName) continue;

    const properties =
      event.properties && typeof event.properties === "object" && !Array.isArray(event.properties)
        ? sanitizeEventProperties(event.properties as Record<string, unknown>)
        : {};

    if (
      !shouldPersistEvent(eventName, properties) &&
      !PERSISTED_EVENT_NAMES.has(eventName) &&
      !(eventName === "Page Viewed" && hasCampaignAttribution(properties))
    ) {
      continue;
    }

    const pageUrl = clean(event.page_url, 1000);
    const attribution = attributionFrom(properties, pageUrl);
    const eventTime =
      clean(event.event_time, 40) && !Number.isNaN(Date.parse(String(event.event_time)))
        ? new Date(String(event.event_time)).toISOString()
        : new Date().toISOString();

    rows.push({
      event_name: eventName,
      event_time: eventTime,
      user_id: user?.id ?? null,
      anonymous_id: clean(event.anonymous_id, 80),
      session_id: clean(event.session_id, 80),
      page_path: clean(event.page_path, 300),
      page_url: pageUrl,
      restaurant_id:
        clean(event.restaurant_id, 80) ??
        clean(properties.restaurant_id, 80),
      restaurant_name:
        clean(event.restaurant_name, 180) ??
        clean(properties.restaurant_name, 180),
      utm_source: attribution.utm_source,
      utm_medium: attribution.utm_medium,
      utm_campaign: attribution.utm_campaign,
      utm_content: attribution.utm_content,
      utm_term: attribution.utm_term,
      referrer: attribution.referrer,
      properties,
    });

    if (eventName === "Newsletter App Link Opened" && user) {
      await stampNewsletterClick({
        supabase,
        email: user.email ?? null,
        eventTime,
      });
    }

    if (user && hasCampaignAttribution(attribution)) {
      await stampProfileAttribution({
        supabase,
        userId: user.id,
        attribution,
      });
    }
  }

  if (rows.length === 0) {
    return NextResponse.json({ stored: 0 });
  }

  const { error } = await supabase.from("user_engagement_events").insert(rows);
  if (error) {
    console.error("Engagement event insert failed:", error.message);
    return NextResponse.json({ stored: 0, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ stored: rows.length });
}
