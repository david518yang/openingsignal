"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";

type PublicRecordRequest = {
  request_key: string;
  target_key: string;
  status: string;
  channel: string;
  jurisdiction: string | null;
  department: string | null;
  coverage_gap: string | null;
  priority: string | null;
  portal_url: string | null;
  cadence: string | null;
  sent_at: string | null;
  fulfilled_at: string | null;
  follow_up_after: string | null;
  next_action_at: string | null;
  portal_request_number: string | null;
  response_summary: string | null;
  last_error: string | null;
  action_needed: boolean;
};

type ApiResponse = {
  generated_at: string;
  total: number;
  by_status: Record<string, number>;
  action_needed_count: number;
  target_count: number;
  unqueued_targets: {
    target_key: string;
    jurisdiction: string;
    department: string;
    priority: string;
  }[];
  requests: PublicRecordRequest[];
};

const STATUS_STYLES: Record<string, string> = {
  manual_portal_required: "bg-amber-100 text-amber-800",
  follow_up_due: "bg-amber-100 text-amber-800",
  follow_up_sent: "bg-blue-100 text-blue-800",
  pending: "bg-blue-100 text-blue-800",
  sending: "bg-blue-100 text-blue-800",
  sent: "bg-blue-100 text-blue-800",
  acknowledged: "bg-indigo-100 text-indigo-800",
  clarification_requested: "bg-purple-100 text-purple-800",
  fulfilled: "bg-green-100 text-green-800",
  parsed: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  failed: "bg-red-100 text-red-800",
  dead: "bg-gray-200 text-gray-600",
  draft: "bg-gray-100 text-gray-700",
};

function fmtDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function PublicRecordsAdminPage() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [onlyAction, setOnlyAction] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError("Supabase client unavailable.");
        return;
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        setError("You must be signed in as an admin to view this page.");
        return;
      }
      const res = await fetch("/api/admin/public-records", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.status === 401 || res.status === 403) {
        setError("Admin privileges are required to view CPRA requests.");
        return;
      }
      if (!res.ok) {
        setError(`Failed to load (${res.status}).`);
        return;
      }
      setData((await res.json()) as ApiResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unexpected error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const requests = (data?.requests ?? []).filter(
    (r) => !onlyAction || r.action_needed
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Public Records / CPRA Requests
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            County environmental-health plan-check &amp; municipal-intent records
            requests that close pre-open data gaps (e.g. Orange &amp; Riverside
            County health plan-check).
          </p>
        </div>
        <button
          onClick={load}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Refresh
        </button>
      </div>

      {loading && <p className="text-sm text-gray-500">Loading…</p>}
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {data && !error && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Total requests" value={data.total} />
            <StatCard
              label="Action needed"
              value={data.action_needed_count}
              accent={data.action_needed_count > 0}
            />
            <StatCard label="Targets configured" value={data.target_count} />
            <StatCard
              label="Targets not yet queued"
              value={data.unqueued_targets.length}
            />
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            {Object.entries(data.by_status)
              .sort((a, b) => b[1] - a[1])
              .map(([status, count]) => (
                <span
                  key={status}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    STATUS_STYLES[status] ?? "bg-gray-100 text-gray-700"
                  }`}
                >
                  {status.replace(/_/g, " ")}: {count}
                </span>
              ))}
            <label className="ml-auto flex items-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={onlyAction}
                onChange={(e) => setOnlyAction(e.target.checked)}
              />
              Only action-needed
            </label>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <Th>Jurisdiction</Th>
                  <Th>Department</Th>
                  <Th>Status</Th>
                  <Th>Channel</Th>
                  <Th>Next action</Th>
                  <Th>Sent</Th>
                  <Th>Portal</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {requests.map((r) => (
                  <tr
                    key={r.request_key}
                    className={r.action_needed ? "bg-amber-50/50" : undefined}
                  >
                    <td className="px-3 py-2 font-medium text-gray-900">
                      {r.jurisdiction ?? r.target_key}
                      {r.priority && (
                        <span className="ml-1 text-xs text-gray-400">
                          ({r.priority})
                        </span>
                      )}
                    </td>
                    <td
                      className="max-w-xs truncate px-3 py-2 text-gray-600"
                      title={r.coverage_gap ?? r.department ?? ""}
                    >
                      {r.department ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          STATUS_STYLES[r.status] ?? "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {r.status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-gray-600">{r.channel}</td>
                    <td className="px-3 py-2 text-gray-600">
                      {fmtDate(r.next_action_at || r.follow_up_after)}
                    </td>
                    <td className="px-3 py-2 text-gray-600">
                      {fmtDate(r.sent_at)}
                    </td>
                    <td className="px-3 py-2">
                      {r.portal_url ? (
                        <a
                          href={r.portal_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          {r.portal_request_number ?? "open"}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
                {requests.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-3 py-6 text-center text-gray-400"
                    >
                      No requests to show.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {data.unqueued_targets.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2 text-sm font-semibold text-gray-700">
                Targets configured but not yet queued
              </h2>
              <ul className="space-y-1 text-sm text-gray-600">
                {data.unqueued_targets.map((t) => (
                  <li key={t.target_key}>
                    <span className="font-medium text-gray-800">
                      {t.jurisdiction}
                    </span>{" "}
                    — {t.department}{" "}
                    <span className="text-xs text-gray-400">({t.priority})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border p-4 ${
        accent ? "border-amber-300 bg-amber-50" : "border-gray-200 bg-white"
      }`}
    >
      <div className="text-2xl font-semibold text-gray-900">{value}</div>
      <div className="text-xs text-gray-500">{label}</div>
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-gray-500">
      {children}
    </th>
  );
}
