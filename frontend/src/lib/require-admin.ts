import "server-only";

import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import {
  createServerClient,
} from "@/lib/supabase-server";
import { normalizePlanValue } from "@/lib/plan-access";

export type AdminAccessSuccess = {
  ok: true;
  token: string;
  user: User;
  email: string | null;
};

export type AdminAccessFailure = {
  ok: false;
  response: NextResponse;
};

export async function requireAdminAccess(
  request: Request
): Promise<AdminAccessSuccess | AdminAccessFailure> {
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

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("tier, email")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Failed to verify admin access" },
        { status: 500 }
      ),
    };
  }

  if (normalizePlanValue(profile?.tier) !== "admin") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Admin privileges required" },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    token,
    user,
    email:
      (typeof profile?.email === "string" && profile.email) ||
      user.email ||
      null,
  };
}
