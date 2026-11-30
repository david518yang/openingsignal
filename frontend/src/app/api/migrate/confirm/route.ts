import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const accessToken = req.headers.get("authorization")?.replace(/^Bearer /, "");

    if (!accessToken) return NextResponse.json({ error: "Sign in with your new email." }, { status: 401 });
    const auth = await createServerClient(accessToken).auth.getUser(accessToken);
    const user = auth.data.user;

    if (auth.error || !user?.email_confirmed_at) return NextResponse.json({ error: "Sign in with your new email." }, { status: 401 });
    const body = await req.json().catch(() => null) as { token?: unknown } | null;
    const token = body?.token;

    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return NextResponse.json({ error: "This link is invalid. Request a new one." }, { status: 400 });
    }

    const hash = createHash("sha256").update(token).digest("hex");
    const admin = createServiceRoleClient();

    const intent = await admin.from("account_migrations").select("source_user_id, source_email, destination_email")
      .eq("token_hash", hash).eq("destination_user_id", user.id).maybeSingle();

    if (intent.error) throw intent.error;

    if (!intent.data || intent.data.destination_email !== user.email?.toLowerCase()) {
      return NextResponse.json({ error: "Open this link while signed in with your new email." }, { status: 403 });
    }

    const source = await admin.auth.admin.getUserById(intent.data.source_user_id);

    if (source.error || !source.data.user.email_confirmed_at || source.data.user.email?.toLowerCase() !== intent.data.source_email) {
      return NextResponse.json({ error: "The old email changed. Request a new link." }, { status: 409 });
    }

    const completed = await admin.rpc("complete_account_migration", {
      p_token_hash: hash, p_destination_user_id: user.id,
    });

    if (completed.error) {
      return NextResponse.json({ error: "Couldn't link these accounts. Request a new link or contact support." }, { status: 409 });
    }

    return NextResponse.json({ success: true, redirect: "/restaurantmap" });
  } catch {
    return NextResponse.json({ error: "Couldn't link your account. Try again." }, { status: 503 });
  }
}
