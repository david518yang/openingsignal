import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_SUPABASE_PUBLISHABLE_KEY;

const TERMINAL = new Set(["fulfilled", "parsed", "rejected", "dead", "failed"]);

/**
 * Admin-only view of the CPRA / public-records request pipeline.
 * Returns each request joined with its target (jurisdiction, department,
 * coverage gap) plus a derived `action_needed` flag so the admin panel can
 * highlight portal submissions and overdue follow-ups (e.g. Orange & Riverside
 * County environmental-health plan-check requests).
 */
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify the caller and confirm they are an admin.
    const authClient = createClient(supabaseUrl!, supabasePublishableKey!);
    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await authClient
      .from("profiles")
      .select("is_admin")
      .eq("user_id", user.id)
      .single();
    if (profile?.is_admin !== true) {
      return NextResponse.json(
        { error: "Forbidden: admin privileges required" },
        { status: 403 }
      );
    }

    // Service-role read (these tables have no public RLS policy).
    const admin = createServiceRoleClient();

    const { data: requests, error: reqErr } = await admin
      .from("public_records_requests")
      .select(
        "request_key,target_key,status,channel,sent_at,acknowledged_at,fulfilled_at," +
          "follow_up_after,next_action_at,portal_request_url,portal_request_number," +
          "response_summary,last_error,created_at,updated_at"
      )
      .order("next_action_at", { ascending: true, nullsFirst: false });
    if (reqErr) throw reqErr;

    const { data: targets, error: tgtErr } = await admin
      .from("public_records_request_targets")
      .select(
        "target_key,jurisdiction,department,record_family,coverage_gap,priority,channel,portal_url,cadence"
      );
    if (tgtErr) throw tgtErr;

    const targetByKey = new Map(
      (targets ?? []).map((t) => [t.target_key, t])
    );

    const nowIso = new Date().toISOString();
    const rows = (requests ?? []).map((r) => {
      const t = targetByKey.get(r.target_key);
      const due = r.next_action_at || r.follow_up_after;
      const overdue =
        !!due && due <= nowIso && !TERMINAL.has(r.status);
      const actionNeeded = r.status === "manual_portal_required" || overdue;
      return {
        ...r,
        jurisdiction: t?.jurisdiction ?? null,
        department: t?.department ?? null,
        coverage_gap: t?.coverage_gap ?? null,
        priority: t?.priority ?? null,
        portal_url: r.portal_request_url || t?.portal_url || null,
        cadence: t?.cadence ?? null,
        action_needed: actionNeeded,
      };
    });

    // Status rollup + targets-without-a-request (coverage gaps not yet queued).
    const byStatus: Record<string, number> = {};
    for (const r of rows) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    const queuedKeys = new Set(rows.map((r) => r.target_key));
    const unqueuedTargets = (targets ?? [])
      .filter((t) => !queuedKeys.has(t.target_key))
      .map((t) => ({
        target_key: t.target_key,
        jurisdiction: t.jurisdiction,
        department: t.department,
        priority: t.priority,
      }));

    return NextResponse.json({
      generated_at: nowIso,
      total: rows.length,
      by_status: byStatus,
      action_needed_count: rows.filter((r) => r.action_needed).length,
      target_count: targets?.length ?? 0,
      unqueued_targets: unqueuedTargets,
      requests: rows,
    });
  } catch (error) {
    console.error("Error loading public-records requests:", error);
    return NextResponse.json(
      { error: "Failed to load public-records requests" },
      { status: 500 }
    );
  }
}
