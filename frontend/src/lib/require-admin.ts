import "server-only";

import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createServerClient } from "@/lib/supabase-server";
import { isAdminProfile } from "@/lib/checkout-eligibility";

export type AdminAuthSuccess = {
  ok: true;
  user: User;
  token: string;
};

export type AdminAuthFailure = {
  ok: false;
  response: NextResponse;
};

export async function requireAdminUser(
  request: Request
): Promise<AdminAuthSuccess | AdminAuthFailure> {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const token = authHeader.slice("Bearer ".length);
  const supabase = createServerClient(token);

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser(token);

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tier")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!isAdminProfile(profile)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Admin privileges required" },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user, token };
}
