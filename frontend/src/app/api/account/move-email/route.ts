import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { grantAllows, readEmailMoveGrant } from "@/lib/account-email-move";
import { isPlausibleEmail, normalizeResetEmail, MIN_PASSWORD_LENGTH } from "@/lib/password-reset";

export const runtime = "nodejs";

const invalid = () =>
  NextResponse.json({ error: "This link is invalid or has expired. Contact support for a new one." }, { status: 403 });

type MoveBody = { userId?: string; token?: string; email?: string; password?: string };

export async function POST(req: NextRequest) {
  try {
    const body: MoveBody | null = await req.json().catch(() => null);
    const userId = typeof body?.userId === "string" ? body.userId : "";
    const token = typeof body?.token === "string" ? body.token : "";
    const email = normalizeResetEmail(typeof body?.email === "string" ? body.email : "");
    const password = typeof body?.password === "string" ? body.password : "";

    if (!/^[0-9a-f-]{36}$/.test(userId) || !isPlausibleEmail(email)) return invalid();

    if (password && password.length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json({ error: `Use at least ${MIN_PASSWORD_LENGTH} characters.` }, { status: 400 });
    }

    const admin = createServiceRoleClient();
    const found = await admin.auth.admin.getUserById(userId);

    if (found.error || !found.data.user) return invalid();
    const user = found.data.user;
    const grant = readEmailMoveGrant(user.app_metadata);

    if (!grant || !grantAllows(grant, token, email)) return invalid();

    const oldEmail = normalizeResetEmail(user.email);

    if (oldEmail !== email) {
      const { data: clash, error: clashError } = await admin.from("profiles")
        .select("user_id").ilike("email", email).neq("user_id", userId).limit(1);

      if (clashError) throw clashError;

      if (clash.length > 0) {
        return NextResponse.json({ error: "Another account already uses this email. Contact support." }, { status: 409 });
      }
    }

    // The grant stays valid until it expires, so a failed Google sign-in can
    // come back and pick a password instead. The link only reaches the new inbox.
    const updated = await admin.auth.admin.updateUserById(userId, {
      email,
      email_confirm: true,
      ...(password ? { password } : {}),
      app_metadata: { email_move: { ...grant, used_at: new Date().toISOString(), old_email: oldEmail } },
    });

    if (updated.error) {
      console.error("Email move failed:", updated.error.message);

      return NextResponse.json({ error: "Couldn't move your account. Contact support." }, { status: 409 });
    }

    const writes = await Promise.all([
      admin.from("profiles").update({ email }).eq("user_id", userId),
      admin.from("newsletter_territories").update({ email }).eq("user_id", userId),
      admin.from("signup_notification_state").update({ email }).eq("user_id", userId),
    ]);

    const failed = writes.find((w) => w.error);

    if (failed?.error) console.error("Email move side tables failed:", failed.error.message);

    return NextResponse.json({ moved: true, email });
  } catch (err) {
    console.error("Email move request failed:", err instanceof Error ? err.message : err);

    return NextResponse.json({ error: "Couldn't move your account. Try again." }, { status: 503 });
  }
}
