import { NextRequest, NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/require-admin";
import { createServiceRoleClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

const MAX_EVENTS = 200;

type EngagementRow = {
  id: string;
  created_at: string;
  event_time: string;
  event_name: string;
  user_id: string | null;
  user_email: string | null;
  user_tier: string | null;
  company_name: string | null;
  anonymous_id: string | null;
  page_path: string | null;
  page_url: string | null;
  restaurant_id: string | null;
  restaurant_name: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer: string | null;
  properties: Record<string, unknown>;
};

function asNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function countBy(rows: EngagementRow[], name: string) {
  return rows.filter((row) => row.event_name === name).length;
}

function uniqueCount(values: Array<string | null | undefined>) {
  return new Set(values.filter((value): value is string => Boolean(value))).size;
}

function topN(
  rows: EngagementRow[],
  key: (row: EngagementRow) => string | null,
  limit: number
) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const value = key(row);
    if (!value) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({ label, count }));
}

export async function GET(req: NextRequest) {
  const access = await requireAdminAccess(req);
  if (!access.ok) return access.response;

  const days = Math.min(Math.max(asNumber(req.nextUrl.searchParams.get("days")) || 7, 1), 90);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("openingsignal_admin_engagement")
    .select(
      "id, created_at, event_time, event_name, user_id, user_email, user_tier, company_name, anonymous_id, page_path, page_url, restaurant_id, restaurant_name, utm_source, utm_medium, utm_campaign, utm_content, utm_term, referrer, properties"
    )
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(MAX_EVENTS);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const events = (data ?? []) as EngagementRow[];
  const newsletterEvents = events.filter(
    (row) =>
      row.event_name === "Newsletter App Link Opened" ||
      row.utm_source === "newsletter" ||
      row.utm_campaign === "weekly_digest"
  );

  const { data: userRows } = await supabase
    .from("openingsignal_admin_engagement_users")
    .select(
      "user_id, user_email, user_tier, company_name, event_count, leads_viewed, links_clicked, newsletter_clicks, leads_saved, contact_lookups, last_seen_at, first_seen_at"
    )
    .gte("last_seen_at", since)
    .order("last_seen_at", { ascending: false })
    .limit(50);

  return NextResponse.json({
    since,
    days,
    totals: {
      events: events.length,
      unique_users: uniqueCount(events.map((row) => row.user_id)),
      leads_viewed: countBy(events, "Lead Viewed"),
      links_clicked: countBy(events, "Outbound Link Clicked"),
      newsletter_clicks: newsletterEvents.length,
      leads_saved: countBy(events, "Lead Saved"),
      contact_lookups: countBy(events, "Contact Lookup Completed"),
    },
    newsletter: {
      clicks: newsletterEvents.length,
      unique_users: uniqueCount(newsletterEvents.map((row) => row.user_id)),
      campaigns: topN(newsletterEvents, (row) => row.utm_campaign, 8),
      recent: newsletterEvents.slice(0, 25),
    },
    top_leads: topN(
      events.filter((row) => row.event_name === "Lead Viewed"),
      (row) => row.restaurant_name || row.restaurant_id,
      10
    ),
    top_links: topN(
      events.filter((row) => row.event_name === "Outbound Link Clicked"),
      (row) => {
        const host = row.properties?.link_host;
        const url = row.properties?.url;
        return typeof host === "string"
          ? host
          : typeof url === "string"
            ? url
            : null;
      },
      10
    ),
    users: userRows ?? [],
    events,
  });
}
