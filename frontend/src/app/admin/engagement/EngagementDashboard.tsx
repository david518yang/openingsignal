"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type EngagementEvent = {
  id: string;
  created_at: string;
  event_time: string;
  event_name: string;
  user_id: string | null;
  user_email: string | null;
  user_tier: string | null;
  company_name: string | null;
  page_path: string | null;
  restaurant_id: string | null;
  restaurant_name: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  properties: Record<string, unknown>;
};

type RankedItem = { label: string; count: number };

type EngagementUser = {
  user_id: string;
  user_email: string | null;
  user_tier: string | null;
  company_name: string | null;
  event_count: number;
  leads_viewed: number;
  links_clicked: number;
  newsletter_clicks: number;
  leads_saved: number;
  contact_lookups: number;
  last_seen_at: string;
};

type EngagementPayload = {
  days: number;
  totals: {
    events: number;
    unique_users: number;
    leads_viewed: number;
    links_clicked: number;
    newsletter_clicks: number;
    leads_saved: number;
    contact_lookups: number;
  };
  newsletter: {
    clicks: number;
    unique_users: number;
    campaigns: RankedItem[];
    recent: EngagementEvent[];
  };
  top_leads: RankedItem[];
  top_links: RankedItem[];
  users: EngagementUser[];
  events: EngagementEvent[];
};

function formatWhen(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function eventTone(name: string) {
  if (name.includes("Newsletter")) return "bg-emerald-50 text-emerald-800 ring-emerald-200";
  if (name === "Lead Viewed") return "bg-sky-50 text-sky-800 ring-sky-200";
  if (name === "Outbound Link Clicked") return "bg-amber-50 text-amber-800 ring-amber-200";
  if (name === "Lead Saved") return "bg-violet-50 text-violet-800 ring-violet-200";
  return "bg-slate-50 text-slate-700 ring-slate-200";
}

function eventDetail(event: EngagementEvent) {
  if (event.event_name === "Outbound Link Clicked") {
    const host = event.properties.link_host;
    const kind = event.properties.link_kind;
    if (typeof host === "string") {
      return typeof kind === "string" ? `${kind} · ${host}` : host;
    }
  }
  if (event.restaurant_name) return event.restaurant_name;
  if (event.utm_campaign) {
    return [event.utm_source, event.utm_campaign].filter(Boolean).join(" / ");
  }
  return event.page_path || "—";
}

export default function EngagementDashboard() {
  const { userTier, isLoaded, user } = usePaidStatus();
  const [days, setDays] = useState(7);
  const [payload, setPayload] = useState<EngagementPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const isAdmin = (userTier ?? "").trim().toLowerCase() === "admin";

  useEffect(() => {
    if (!isLoaded || !isAdmin) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const supabase = getSupabaseClient();
        const session = supabase
          ? (await supabase.auth.getSession()).data.session
          : null;
        const response = await fetch(`/api/admin/engagement?days=${days}`, {
          headers: session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {},
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(body.error || "Failed to load engagement");
        }
        if (!cancelled) setPayload(body as EngagementPayload);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load engagement");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [days, isAdmin, isLoaded, user?.id]);

  const stats = useMemo(() => {
    const totals = payload?.totals;
    return [
      { label: "Leads viewed", value: totals?.leads_viewed ?? 0 },
      { label: "Links clicked", value: totals?.links_clicked ?? 0 },
      { label: "Newsletter clicks", value: totals?.newsletter_clicks ?? 0 },
      { label: "Active users", value: totals?.unique_users ?? 0 },
    ];
  }, [payload]);

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[hsl(var(--background))] text-sm text-muted-foreground">
        Checking access…
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[hsl(var(--background))] px-4">
        <div className="max-w-md rounded-xl border border-border bg-white p-6 text-center shadow-surface">
          <h1 className="text-lg font-semibold text-foreground">Admin only</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Customer engagement is saved for operators. Sign in with an admin account to open this briefing.
          </p>
          <Button asChild className="mt-4">
            <Link href="/restaurantmap">Back to map</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[hsl(var(--background))]">
      <div className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-4 px-4 py-5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Operator briefing
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
              Customer engagement
            </h1>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Lead views, outbound clicks, and newsletter UTMs saved from the product — the same events sent to GA4 and Mixpanel.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {[7, 30].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setDays(value)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium ring-1 transition",
                  days === value
                    ? "bg-slate-900 text-white ring-slate-900"
                    : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                )}
              >
                {value}d
              </button>
            ))}
            <Button asChild variant="outline" size="sm">
              <Link href="/restaurantmap">Map</Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-white px-4 py-4">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                {stat.label}
              </div>
              <div className="mt-1 font-mono text-3xl font-medium tabular-nums text-foreground">
                {loading ? "—" : stat.value.toLocaleString()}
              </div>
            </div>
          ))}
        </div>

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <section className="rounded-xl border border-border bg-white p-5 shadow-surface">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-semibold text-foreground">Newsletter UTMs</h2>
            <p className="text-xs text-muted-foreground">
              Links like <span className="font-mono">utm_source=newsletter</span> and{" "}
              <span className="font-mono">utm_campaign=weekly_digest</span>
            </p>
          </div>
          {payload && payload.newsletter.clicks === 0 && !loading ? (
            <p className="mt-4 text-sm text-muted-foreground">
              No newsletter landings saved in this window yet. After deploy, a click on a weekly digest restaurant link will show up here, in Mixpanel as “Newsletter App Link Opened”, and in GA4 as <span className="font-mono">newsletter_app_link_opened</span>. It also stamps <span className="font-mono">newsletter_sends.first_clicked_at</span> for the signed-in recipient.
            </p>
          ) : (
            <div className="mt-4 grid gap-6 md:grid-cols-[200px_1fr]">
              <div className="space-y-2">
                {(payload?.newsletter.campaigns ?? []).map((campaign) => (
                  <div key={campaign.label} className="flex items-center justify-between text-sm">
                    <span className="truncate text-slate-700">{campaign.label}</span>
                    <span className="font-mono tabular-nums text-slate-500">{campaign.count}</span>
                  </div>
                ))}
                {(payload?.newsletter.campaigns.length ?? 0) === 0 && !loading ? (
                  <p className="text-sm text-muted-foreground">No campaign names yet.</p>
                ) : null}
              </div>
              <div className="overflow-hidden rounded-lg border border-slate-100">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">When</th>
                      <th className="px-3 py-2 font-medium">User</th>
                      <th className="px-3 py-2 font-medium">Campaign</th>
                      <th className="px-3 py-2 font-medium">Lead</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(payload?.newsletter.recent ?? []).slice(0, 8).map((event) => (
                      <tr key={event.id} className="border-t border-slate-100">
                        <td className="whitespace-nowrap px-3 py-2 text-slate-500">
                          {formatWhen(event.event_time || event.created_at)}
                        </td>
                        <td className="max-w-[180px] truncate px-3 py-2">
                          {event.user_email || event.user_id || "anonymous"}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs">
                          {event.utm_campaign || "—"}
                        </td>
                        <td className="max-w-[200px] truncate px-3 py-2">
                          {event.restaurant_name || event.restaurant_id || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-border bg-white p-5 shadow-surface">
            <h2 className="text-sm font-semibold text-foreground">Leads opened</h2>
            <ol className="mt-3 space-y-2">
              {(payload?.top_leads ?? []).map((item, index) => (
                <li key={item.label} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="mr-2 font-mono text-[11px] text-slate-400">{index + 1}</span>
                    {item.label}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500">{item.count}</span>
                </li>
              ))}
              {!loading && (payload?.top_leads.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">No lead views saved yet.</p>
              ) : null}
            </ol>
          </section>

          <section className="rounded-xl border border-border bg-white p-5 shadow-surface">
            <h2 className="text-sm font-semibold text-foreground">Outbound hosts</h2>
            <ol className="mt-3 space-y-2">
              {(payload?.top_links ?? []).map((item, index) => (
                <li key={item.label} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="mr-2 font-mono text-[11px] text-slate-400">{index + 1}</span>
                    {item.label}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500">{item.count}</span>
                </li>
              ))}
              {!loading && (payload?.top_links.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground">No outbound clicks saved yet.</p>
              ) : null}
            </ol>
          </section>
        </div>

        <section className="rounded-xl border border-border bg-white p-5 shadow-surface">
          <h2 className="text-sm font-semibold text-foreground">Users</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="pb-2 font-medium">Email</th>
                  <th className="pb-2 font-medium">Leads</th>
                  <th className="pb-2 font-medium">Links</th>
                  <th className="pb-2 font-medium">Newsletter</th>
                  <th className="pb-2 font-medium">Lookups</th>
                  <th className="pb-2 font-medium">Last seen</th>
                </tr>
              </thead>
              <tbody>
                {(payload?.users ?? []).map((row) => (
                  <tr key={row.user_id} className="border-t border-slate-100">
                    <td className="py-2">
                      <div className="truncate">{row.user_email || row.user_id}</div>
                      <div className="text-[11px] text-slate-400">
                        {row.company_name || row.user_tier || ""}
                      </div>
                    </td>
                    <td className="py-2 font-mono tabular-nums">{row.leads_viewed}</td>
                    <td className="py-2 font-mono tabular-nums">{row.links_clicked}</td>
                    <td className="py-2 font-mono tabular-nums">{row.newsletter_clicks}</td>
                    <td className="py-2 font-mono tabular-nums">{row.contact_lookups}</td>
                    <td className="py-2 text-slate-500">{formatWhen(row.last_seen_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && (payload?.users.length ?? 0) === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">No identified users in this window.</p>
            ) : null}
          </div>
        </section>

        <section className="rounded-xl border border-border bg-white p-5 shadow-surface">
          <h2 className="text-sm font-semibold text-foreground">Event feed</h2>
          <div className="mt-3 space-y-1">
            {(payload?.events ?? []).slice(0, 40).map((event) => (
              <div
                key={event.id}
                className="grid grid-cols-[96px_1fr_minmax(0,1.2fr)_110px] items-center gap-3 rounded-md px-1 py-1.5 text-sm hover:bg-slate-50"
              >
                <span className="font-mono text-[11px] text-slate-400">
                  {formatWhen(event.event_time || event.created_at)}
                </span>
                <span>
                  <Badge
                    variant="outline"
                    className={cn("h-auto px-1.5 py-0 text-[10px] font-medium ring-1", eventTone(event.event_name))}
                  >
                    {event.event_name}
                  </Badge>
                </span>
                <span className="truncate text-slate-700">{eventDetail(event)}</span>
                <span className="truncate text-right text-xs text-slate-500">
                  {event.user_email || "anon"}
                </span>
              </div>
            ))}
            {!loading && (payload?.events.length ?? 0) === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                The feed fills as customers open leads, click evidence links, and land from the weekly digest.
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
