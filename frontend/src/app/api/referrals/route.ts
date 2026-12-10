import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import Mixpanel from "mixpanel";
import { trackServerEvent } from "@/lib/mixpanel-server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { render } from "@react-email/components";
import { getResendClient } from "@/lib/resend";
import ReferralInvite from "@/emails/referral-invite";
import { buildReferralDemoUrl } from "@/lib/demo-links";
import { normalizeReferralStatus } from "@/lib/referrals";

export const runtime = "nodejs";

const mixpanelServerToken =
  process.env.MIXPANEL_TOKEN || process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;

const mixpanelServer = mixpanelServerToken
  ? Mixpanel.init(mixpanelServerToken)
  : null;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The fields of the /referrals page's Referral type; keeps Stripe ids out of the response.
const REFERRAL_COLUMNS =
  "id, referred_email, referral_token, status, created_at, opened_at, account_created_at, trial_started_at, activated_at, referrer_rewarded_at, completed_at";

function normalizeStatus(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function normalizeTier(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");

    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const supabase = createServerClient(token);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));

    const referredEmail =
      typeof body.referred_email === "string"
        ? body.referred_email.trim().toLowerCase()
        : "";

    if (!referredEmail || !EMAIL_REGEX.test(referredEmail)) {
      return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("subscription_status, tier, full_name, email")
      .eq("user_id", user.id)
      .maybeSingle();

    const normalizedStatus = normalizeStatus(profile?.subscription_status);
    const normalizedTier = normalizeTier(profile?.tier);
    const isAdmin = normalizedTier === "admin";

    const canSendReferral =
      isAdmin ||
      (normalizedStatus === "active" &&
        ["basic", "pro"].includes(normalizedTier));

    if (!profile || !canSendReferral) {
      return NextResponse.json(
        { error: "Only active subscribers can send referrals" },
        { status: 403 }
      );
    }

    if (referredEmail === user.email?.toLowerCase()) {
      return NextResponse.json({ error: "You cannot refer yourself" }, { status: 400 });
    }

    const serviceClient = createServiceRoleClient();
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const [{ data: existing }, { count }] = await Promise.all([
      serviceClient
        .from("referrals")
        .select("id")
        .eq("referrer_user_id", user.id)
        .eq("referred_email", referredEmail)
        .in("status", [
          "sent",
          "opened",
          "account_created",
          "free_trial",
          "active_subscription",
          "pending",
          "completed",
          "rewarded",
        ])
        .limit(1),
      serviceClient
        .from("referrals")
        .select("id", { count: "exact", head: true })
        .eq("referrer_user_id", user.id)
        .gte("created_at", oneDayAgo),
    ]);

    if (existing && existing.length > 0) {
      return NextResponse.json(
        { error: "You've already referred this email" },
        { status: 409 }
      );
    }

    if ((count ?? 0) >= 10) {
      return NextResponse.json(
        { error: "Daily referral limit reached (10/day)" },
        { status: 429 }
      );
    }

    const referralToken = randomBytes(8).toString("hex");

    const { data: referral, error: insertError } = await serviceClient
      .from("referrals")
      .insert({
        referrer_user_id: user.id,
        referred_email: referredEmail,
        referral_token: referralToken,
        status: "sent",
      })
      .select(REFERRAL_COLUMNS)
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json(
          { error: "You've already referred this email" },
          { status: 409 }
        );
      }

      console.error("Error creating referral:", insertError);

      return NextResponse.json({ error: "Failed to create referral" }, { status: 500 });
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      req.headers.get("origin") ||
      req.nextUrl.origin;

    const demoUrl = buildReferralDemoUrl(referralToken);
    const openPixelUrl = `${origin}/api/referrals/track?t=${referralToken}`;
    const referrerEmail = (profile.email || user.email || "").toLowerCase();

    const resend = getResendClient();

    const fromAddress =
      process.env.RESEND_FROM_EMAIL || "OpeningSignal <onboarding@resend.dev>";

    if (!resend) {
      console.warn("Skipping referral email because RESEND_API_KEY is not set");
    } else {
      try {
        const emailHtml = await render(
          ReferralInvite({
            referrerEmail: referrerEmail || "a colleague",
            demoUrl,
            openPixelUrl,
          })
        );

        await resend.emails.send({
          from: fromAddress,
          to: referredEmail,
          subject: `${referrerEmail || "A colleague"} thought OpeningSignal might be a good fit for you`,
          html: emailHtml,
        });
      } catch (emailError) {
        console.error("Error sending referral email:", emailError);
      }
    }

    if (mixpanelServer) {
      await trackServerEvent(mixpanelServer, "Referral Created", {
        distinct_id: user.id,
        referred_email: referredEmail,
        referral_token: referralToken,
      });
    }

    return NextResponse.json({
      success: true,
      referral: {
        ...referral,
        status: normalizeReferralStatus(referral.status) ?? "sent",
      },
      referral_url: demoUrl,
    });
  } catch (error) {
    console.error("Referral creation error:", error);

    return NextResponse.json({ error: "Failed to create referral" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");

    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const supabase = createServerClient(token);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const serviceClient = createServiceRoleClient();

    const { data: referrals, error } = await serviceClient
      .from("referrals")
      .select(REFERRAL_COLUMNS)
      .eq("referrer_user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching referrals:", error);

      return NextResponse.json({ error: "Failed to fetch referrals" }, { status: 500 });
    }

    const normalized = (referrals ?? []).map((referral) => ({
      ...referral,
      status: normalizeReferralStatus(referral.status) ?? "sent",
    }));

    return NextResponse.json({ referrals: normalized });
  } catch (error) {
    console.error("Referral list error:", error);

    return NextResponse.json({ error: "Failed to fetch referrals" }, { status: 500 });
  }
}
