"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import {
  DEFAULT_LEAD_SORT,
  LEAD_SORT_OPTIONS,
  formatPickerDate,
  officialFactKindLabel,
  persistLeadSort,
  readStoredLeadSort,
  sortKeyForView,
  sortLeads,
  type LeadSortKey,
} from "../../lib/newsletter/lead-sort";
import {
  formatLeadStatusLabel,
  type TerritoryLead,
} from "../../lib/newsletter/territory-lead";

type FilterView = "picks" | "all" | "activity" | "new_since_last";

type Subscriber = {
  userId: string;
  email: string;
  companyName: string;
  zipCount: number;
  zips: string[];
};

const FILTERS: { id: FilterView; label: string }[] = [
  { id: "picks", label: "Best picks" },
  { id: "activity", label: "Latest activity" },
  { id: "new_since_last", label: "Added recently" },
  { id: "all", label: "All eligible" },
];

function filterLeads(leads: TerritoryLead[], view: FilterView): TerritoryLead[] {
  if (view === "picks") return leads.filter((lead) => lead.smartPick);
  if (view === "activity") {
    return leads.filter(
      (lead) =>
        lead.category === "updated_since_last" ||
        lead.category === "since_last_newsletter"
    );
  }
  if (view === "new_since_last") {
    return leads.filter((lead) => lead.category === "since_last_newsletter");
  }
  return leads;
}

function formatScale(scale: TerritoryLead["scaleClass"]): string {
  if (scale === "chain") return "Chain";
  if (scale === "local_expansion") return "Local expansion";
  if (scale === "independent") return "Independent";
  return "Scale unknown";
}

export function LeadBrowser({ accessToken }: { accessToken: string }) {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [userId, setUserId] = useState<string>("");
  const [leads, setLeads] = useState<TerritoryLead[]>([]);
  const [summary, setSummary] = useState<{
    total: number;
    smartPicks: number;
    newSinceLastNewsletter: number;
    updatedSinceLast: number;
  } | null>(null);
  const [loadingSubs, setLoadingSubs] = useState(true);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<FilterView>("picks");
  const [sortKey, setSortKey] = useState<LeadSortKey>(DEFAULT_LEAD_SORT);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    setSortKey(readStoredLeadSort());
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingSubs(true);
      setError(null);
      try {
        const res = await fetch("/api/admin/newsletter/subscribers", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Could not load subscribers");
        if (!cancelled) {
          setSubscribers(json.subscribers ?? []);
          if (json.subscribers?.[0]?.userId) {
            setUserId(json.subscribers[0].userId);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load subscribers");
        }
      } finally {
        if (!cancelled) setLoadingSubs(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const loadLeads = useCallback(
    async (id: string) => {
      if (!id) return;
      setLoadingLeads(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/admin/newsletter/territory-leads?userId=${encodeURIComponent(id)}`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Could not load territory leads");
        setLeads(json.leads ?? []);
        setSummary(json.summary ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load territory leads");
        setLeads([]);
        setSummary(null);
      } finally {
        setLoadingLeads(false);
      }
    },
    [accessToken]
  );

  useEffect(() => {
    if (userId) void loadLeads(userId);
  }, [userId, loadLeads]);

  const changeSort = (next: LeadSortKey) => {
    setSortKey(next);
    persistLeadSort(next);
  };

  const changeView = (next: FilterView) => {
    setView(next);
    const nextSort = sortKeyForView(next, sortKey);
    if (nextSort !== sortKey) changeSort(nextSort);
  };

  const visible = useMemo(
    () => sortLeads(filterLeads(leads, view), sortKey),
    [leads, view, sortKey]
  );

  const selected = subscribers.find((sub) => sub.userId === userId);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="subscriber">
            Subscriber
          </label>
          {loadingSubs ? (
            <div className="flex h-10 items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading subscribers…
            </div>
          ) : (
            <Select value={userId} onValueChange={setUserId}>
              <SelectTrigger id="subscriber" className="w-full max-w-xl">
                <SelectValue placeholder="Choose a subscriber" />
              </SelectTrigger>
              <SelectContent>
                {subscribers.map((sub) => (
                  <SelectItem key={sub.userId} value={sub.userId}>
                    {sub.email || sub.userId}
                    {sub.companyName ? ` · ${sub.companyName}` : ""}
                    {sub.zipCount ? ` · ${sub.zipCount} zips` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="lead-sort">
            Sort
          </label>
          <Select value={sortKey} onValueChange={(value) => changeSort(value as LeadSortKey)}>
            <SelectTrigger id="lead-sort" className="w-[240px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LEAD_SORT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {selected ? (
        <p className="text-xs text-muted-foreground">
          Zips: {selected.zips.join(", ") || "none"}
          {summary
            ? ` · ${summary.total} eligible · ${summary.smartPicks} best picks · ${summary.updatedSinceLast} with recent activity`
            : null}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((filter) => (
          <button
            key={filter.id}
            type="button"
            onClick={() => changeView(filter.id)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              view === filter.id
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-foreground hover:bg-border"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {loadingLeads ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading territory leads…
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-lg border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          No leads in this view. Eligibility still drops dead / review / non-restaurant /
          not-actionable and off-territory zips.
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-card">
          {visible.map((lead) => {
            const open = expandedId === lead.id;
            return (
              <li key={lead.id}>
                <button
                  type="button"
                  onClick={() => setExpandedId(open ? null : lead.id)}
                  className="flex w-full items-start gap-3 px-3 py-2.5 text-left hover:bg-muted/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {lead.restaurantName}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {lead.smartScore}
                      </span>
                      {lead.previouslySent ? (
                        <span className="text-[11px] text-amber-700">Sent</span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {[lead.city, lead.state, lead.zipCode].filter(Boolean).join(" · ")}
                      {" · "}
                      {formatScale(lead.scaleClass)}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                      <MetaChip
                        label="Status"
                        value={formatLeadStatusLabel(
                          lead.leadStatus || lead.operationalStatus
                        )}
                      />
                      <MetaChip
                        label="Added"
                        value={formatPickerDate(lead.createdAt) ?? "—"}
                      />
                      <MetaChip
                        label="Activity"
                        value={formatPickerDate(lead.latestActivityAt) ?? "—"}
                      />
                      <MetaChip
                        label={lead.officialLicenseLabel || "License / permit"}
                        value={formatPickerDate(lead.officialLicenseAt) ?? "—"}
                      />
                    </div>
                  </div>
                  <ChevronDown
                    className={`mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {open ? (
                  <div className="space-y-1 border-t border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                    <p>Address: {lead.address || "—"}</p>
                    <p>Operational: {formatLeadStatusLabel(lead.operationalStatus)}</p>
                    {lead.officialFacts.length > 0 ? (
                      <ul className="space-y-0.5">
                        {lead.officialFacts.map((fact, index) => (
                          <li key={`${fact.kind}-${index}`}>
                            {officialFactKindLabel(String(fact.kind))}
                            {fact.label ? ` · ${fact.label}` : ""}
                            {fact.date ? ` · ${formatPickerDate(fact.date)}` : ""}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>No official license / permit facts on file.</p>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-[11px] text-muted-foreground">
        Default sort stays Best match (score). Latest activity tab sorts by pipeline clock,
        not score. License / permit sort uses official fact dates, not a new restaurant
        column. Floor stays 50.
      </p>
    </div>
  );
}

function MetaChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-foreground">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </span>
  );
}
