import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { getResendClient } from "@/lib/resend";
import { hasDirectCurrentPlanAccess } from "@/lib/plan-access";
import { escapeIlikeExact, normalizeToastMigrationEmail } from "@/lib/toast-migration-transfer";

export const runtime = "nodejs";
const unavailable = () => NextResponse.json({ error: "Couldn't send the link. Try again." }, { status: 503 });
const sent = () => NextResponse.json({ sent: true });

export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "");

    if (!token) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
    const { data: { user }, error } = await createServerClient(token).auth.getUser(token);

    if (error || !user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });

    if (!user.email_confirmed_at || !user.email) {
      return NextResponse.json({ error: "Confirm your new email first." }, { status: 403 });
    }

    const body = await req.json().catch(() => ({})) as { email?: unknown } | null;
    const email = normalizeToastMigrationEmail(body?.email);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter your old email." }, { status: 400 });
    }

    if (email === user.email.toLowerCase()) {
      return NextResponse.json({ error: "Sign in with your new email first." }, { status: 409 });
    }

    const admin = createServiceRoleClient();
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    const [attempts, { data: source, error: lookupError }] = await Promise.all([
      admin.from("account_migrations").select("token_hash", { count: "exact", head: true })
        .eq("destination_user_id", user.id).gte("created_at", since),
      admin.from("profiles")
        .select("user_id, tier, team_id, subscription_status, subscription_cancel_at, is_internal")
        .ilike("email", escapeIlikeExact(email)).maybeSingle(),
    ]);

    if (attempts.error) return unavailable();

    if ((attempts.count ?? 0) >= 5) {
      return NextResponse.json({ error: "Too many requests. Try again in an hour." }, { status: 429 });
    }

    if (lookupError) return unavailable();

    if (!source || source.tier === "admin" || source.is_internal || !hasDirectCurrentPlanAccess(source)) return sent();

    // Profile email is editable: only the verified Auth email establishes ownership.
    const [sourceAuth, sourceAttempts] = await Promise.all([
      admin.auth.admin.getUserById(source.user_id),
      admin.from("account_migrations").select("token_hash", { count: "exact", head: true })
        .eq("source_user_id", source.user_id).gte("created_at", since),
    ]);

    if (sourceAuth.error || !sourceAuth.data.user.email_confirmed_at ||
        sourceAuth.data.user.email?.toLowerCase() !== email) return sent();

    if (sourceAttempts.error) return unavailable();

    if ((sourceAttempts.count ?? 0) >= 5) return sent();
    const resend = getResendClient();

    if (!resend) return unavailable();
    const secret = randomBytes(32).toString("hex");
    const hash = createHash("sha256").update(secret).digest("hex");

    const inserted = await admin.from("account_migrations").insert({
      token_hash: hash, source_user_id: source.user_id, destination_user_id: user.id,
      source_email: email, destination_email: user.email.toLowerCase(),
    });

    if (inserted.error) return unavailable();
    const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://www.openingsignal.com";
    const url = new URL("/migrate", origin);
    url.hash = `transfer=${secret}`;

    const result = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "OpeningSignal <onboarding@resend.dev>",
      to: email,
      subject: "Confirm your OpeningSignal account transfer",
      text: `Confirm your subscription and ZIPs switch:\n\n${email} → ${user.email.toLowerCase()}\n\n${url}\n\nThis link expires in 30 minutes. If you didn't request this, ignore this email.`,
    });

    if (result.error) {
      await admin.from("account_migrations").delete().eq("token_hash", hash);

      return unavailable();
    }

    return sent();
  } catch {
    return unavailable();
  }
}
