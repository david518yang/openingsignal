import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { getResendClient } from "@/lib/resend";
import {
  buildPasswordResetUrl,
  isPlausibleEmail,
  normalizeResetEmail,
  PASSWORD_RESET_COOLDOWN_MS,
  passwordResetEmailText,
} from "@/lib/password-reset";

export const runtime = "nodejs";

const lastSentAt = new Map<string, number>();

// Same answer whether or not the account exists, so the form cannot be used
// to find out who has an account.
const sent = () => NextResponse.json({ sent: true });

const unavailable = () =>
  NextResponse.json({ error: "Couldn't send the email. Try again." }, { status: 503 });

export async function POST(req: NextRequest) {
  try {
    const body: { email?: string } | null = await req.json().catch(() => null);
    const email = normalizeResetEmail(typeof body?.email === "string" ? body.email : "");

    if (!isPlausibleEmail(email)) {
      return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
    }

    const now = Date.now();
    const previous = lastSentAt.get(email);

    if (previous !== undefined && now - previous < PASSWORD_RESET_COOLDOWN_MS) return sent();

    const resend = getResendClient();

    if (!resend) return unavailable();

    const admin = createServiceRoleClient();
    const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });

    // generateLink fails for unknown emails. Answer the same way.
    if (error || !data.properties?.hashed_token) return sent();

    lastSentAt.set(email, now);
    const origin = process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://www.openingsignal.com";
    const url = buildPasswordResetUrl(origin, data.properties.hashed_token);

    const result = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "OpeningSignal <onboarding@resend.dev>",
      to: email,
      subject: "Reset your OpeningSignal password",
      text: passwordResetEmailText(url),
    });

    if (result.error) {
      lastSentAt.delete(email);
      console.error("Password reset email failed:", result.error.message);

      return unavailable();
    }

    return sent();
  } catch (err) {
    console.error("Password reset request failed:", err instanceof Error ? err.message : err);

    return unavailable();
  }
}
