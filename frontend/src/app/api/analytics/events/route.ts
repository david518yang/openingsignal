import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  createServerClient,
  createServiceRoleClient,
} from "@/lib/supabase-server";
import { engagementRow } from "@/lib/analytics-ingest";

export const runtime = "nodejs";
const MAX_EVENTS = 20;
const MAX_BODY_BYTES = 64_000;
const rateBuckets = new Map<string, { startedAt: number; count: number }>();

function allowRequest(key: string) {
  const now = Date.now();

  for (const [ip, bucket] of Array.from(rateBuckets)) {
    if (now - bucket.startedAt >= 60_000) rateBuckets.delete(ip);
  }

  const bucket = rateBuckets.get(key);

  if (!bucket) {
    if (rateBuckets.size >= 10_000) return false;
    rateBuckets.set(key, { startedAt: now, count: 1 });

    return true;
  }

  return ++bucket.count <= 80;
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");

  if (origin && origin !== req.nextUrl.origin)
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });

  const client =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  if (!allowRequest(client))
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });

  if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES)
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  const text = await req.text();

  if (Buffer.byteLength(text) > MAX_BODY_BYTES)
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  let body;

  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const incoming: unknown[] = Array.isArray(body?.events)
    ? body.events
    : [body];

  if (incoming.length > MAX_EVENTS)
    return NextResponse.json({ error: "Too many events" }, { status: 400 });

  let userId: string | null = null;
  const authHeader = req.headers.get("authorization");

  if (authHeader) {
    if (!authHeader.startsWith("Bearer "))
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const token = authHeader.slice(7);

    try {
      const {
        data: { user },
        error,
      } = await createServerClient(token).auth.getUser(token);

      if (error || !user)
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      userId = user.id;
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const rows = incoming
    .map((event) => engagementRow(event, userId, Date.now(), randomUUID))
    .filter((row) => row !== null);

  if (!rows.length) return NextResponse.json({ stored: 0 });

  try {
    const supabase = createServiceRoleClient();

    // Stable event IDs make retries idempotent. Never update an existing event.
    const { error, count } = await supabase
      .from("user_engagement_events")
      .upsert(rows, {
        onConflict: "id",
        ignoreDuplicates: true,
        count: "exact",
      });

    if (error) throw error;

    const attributed = rows.find(
      (row) => row.utm_source || row.utm_medium || row.utm_campaign,
    );

    if (userId && attributed) {
      // Atomic first-touch stamp. A later request cannot overwrite an earlier campaign.
      await supabase
        .from("profiles")
        .update({
          utm_source: attributed.utm_source,
          utm_medium: attributed.utm_medium,
          utm_campaign: attributed.utm_campaign,
        })
        .eq("user_id", userId)
        .is("utm_source", null)
        .is("utm_medium", null)
        .is("utm_campaign", null);
    }

    // An app landing cannot identify a specific newsletter send. Delivery
    // webhooks own that fact; do not stamp the user's latest email as clicked.
    return NextResponse.json({ stored: count ?? 0, accepted: rows.length });
  } catch (error) {
    console.error("Engagement storage unavailable", error);

    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
