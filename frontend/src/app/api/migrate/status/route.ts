import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import type { JsonObject } from "@/lib/json-value";

export async function GET(req: NextRequest) {
  const response = (body: JsonObject, status = 200) => NextResponse.json(body, {
    status, headers: { "Cache-Control": "no-store" },
  });

  try {
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "");

    if (!token) return response({ error: "Sign in to continue." }, 401);
    const { data: { user }, error } = await createServerClient(token).auth.getUser(token);

    if (error || !user?.email_confirmed_at) return response({ error: "Sign in to continue." }, 401);
    const admin = createServiceRoleClient();

    // Only the authenticated source owner can see their completed switch.
    const { data: transfer, error: lookupError } = await admin.from("account_migrations")
      .select("source_email, destination_email, destination_user_id")
      .eq("source_user_id", user.id).not("completed_at", "is", null).maybeSingle();

    if (lookupError) throw lookupError;

    if (!transfer) return response({ completed: false });

    const [destination, { data: profile, error: profileError }] = await Promise.all([
      admin.auth.admin.getUserById(transfer.destination_user_id),
      admin.from("profiles").select("user_id").eq("user_id", transfer.destination_user_id).maybeSingle(),
    ]);

    if (destination.error && destination.error.status !== 404) throw destination.error;

    if (profileError) throw profileError;

    return response({
      completed: true,
      sourceEmail: transfer.source_email,
      destinationEmail: transfer.destination_email,
      destinationAvailable: Boolean(profile && destination.data.user?.email?.toLowerCase() === transfer.destination_email.toLowerCase()),
    });
  } catch {
    return response({ error: "Couldn't load your account switch. Try again." }, 503);
  }
}
