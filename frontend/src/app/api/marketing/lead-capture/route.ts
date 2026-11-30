import { NextRequest, NextResponse } from "next/server";
import { recordMarketingLeadEvent } from "@/lib/marketing-events";
import { createServerClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ALLOWED_EVENT_TYPES = new Set([
  "newsletter.signup",
  "demo.intent",
  "demo.requested",
  "signup.intent",
  "trial.started",
  "trial.survey_started",
  "trial.survey_completed",
  "checkout.intent",
]);

type LeadCapturePayload = {
  event_type?: unknown;
  source?: unknown;
  email?: unknown;
  name?: unknown;
  company_name?: unknown;
  phone?: unknown;
  page_path?: unknown;
  plan?: unknown;
  intent?: unknown;
  metadata?: unknown;
};

function clean(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : null;
}

async function getAuthenticatedUser(req: NextRequest) {
  const authHeader = req.headers.get("authorization");

  if (!authHeader) return null;

  try {
    const token = authHeader.replace("Bearer ", "");
    const supabase = createServerClient(token);

    const {
      data: { user },
    } = await supabase.auth.getUser(token);

    return user;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as LeadCapturePayload;
    const user = await getAuthenticatedUser(req);
    const eventType = clean(body.event_type) ?? "newsletter.signup";

    if (!ALLOWED_EVENT_TYPES.has(eventType)) {
      return NextResponse.json({ error: "Unsupported event_type" }, { status: 400 });
    }

    const email = (clean(body.email) ?? user?.email ?? null)?.toLowerCase() ?? null;

    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
    }

    const metadata =
      body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
        ? (body.metadata as Record<string, unknown>)
        : {};

    const result = await recordMarketingLeadEvent({
      eventType,
      source: clean(body.source) ?? "website",
      email,
      name: clean(body.name),
      companyName: clean(body.company_name),
      phone: clean(body.phone),
      pagePath: clean(body.page_path) ?? req.nextUrl.pathname,
      userId: user?.id ?? null,
      plan: clean(body.plan),
      intent: clean(body.intent),
      metadata: {
        ...metadata,
        userAgent: req.headers.get("user-agent"),
        referrer: req.headers.get("referer"),
      },
    });

    return NextResponse.json({
      success: true,
      eventId: result.eventId,
      storageStatus: result.storageStatus,
      hubspotStatus: result.hubspot.status,
      notificationStatuses: result.notificationStatuses,
    });
  } catch (error) {
    console.error("Marketing lead capture failed:", error);

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to capture lead" },
      { status: 500 }
    );
  }
}
