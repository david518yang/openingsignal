import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase-server";
import { requireAdminUser } from "@/lib/require-admin";
import { absoluteUrl } from "@/lib/site-metadata";
import { isDemoAccessToken } from "@/lib/checkout-eligibility";

export const runtime = "nodejs";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return EMAIL_REGEX.test(email) ? email : null;
}

function newDemoToken(): string {
  return randomBytes(16).toString("hex");
}

export async function GET(req: NextRequest) {
  const admin = await requireAdminUser(req);
  if (!admin.ok) return admin.response;

  const email = normalizeEmail(req.nextUrl.searchParams.get("email"));
  if (!email) {
    return NextResponse.json({ error: "email is required" }, { status: 400 });
  }

  const serviceClient = createServiceRoleClient();
  const { data, error } = await serviceClient
    .from("demo_completions")
    .select("email, token, user_id, completed_at, notes")
    .eq("email", email)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    email,
    demo_completed: Boolean(data),
    token: data?.token ?? null,
    user_id: data?.user_id ?? null,
    completed_at: data?.completed_at ?? null,
    notes: data?.notes ?? null,
    signup_url: data?.token
      ? absoluteUrl(`/sign-up?demo=${data.token}`)
      : null,
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdminUser(req);
  if (!admin.ok) return admin.response;

  const body = await req.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  const notes = typeof body.notes === "string" ? body.notes.trim() : null;

  if (!email) {
    return NextResponse.json({ error: "A valid email is required" }, { status: 400 });
  }

  const serviceClient = createServiceRoleClient();
  const now = new Date().toISOString();

  const { data: existing } = await serviceClient
    .from("demo_completions")
    .select("token")
    .eq("email", email)
    .maybeSingle();

  const token =
    existing?.token && isDemoAccessToken(existing.token)
      ? existing.token
      : newDemoToken();

  const { error: upsertError } = await serviceClient.from("demo_completions").upsert(
    {
      email,
      token,
      completed_at: now,
      completed_by: admin.user.id,
      notes,
    },
    { onConflict: "email" }
  );

  if (upsertError) {
    return NextResponse.json({ error: upsertError.message }, { status: 500 });
  }

  const { data: profile } = await serviceClient
    .from("profiles")
    .select("user_id")
    .eq("email", email)
    .maybeSingle();

  if (profile?.user_id) {
    await serviceClient
      .from("profiles")
      .update({
        demo_completed: true,
        demo_completed_at: now,
      })
      .eq("user_id", profile.user_id);

    await serviceClient
      .from("demo_completions")
      .update({ user_id: profile.user_id })
      .eq("email", email);
  }

  return NextResponse.json({
    success: true,
    email,
    token,
    user_id: profile?.user_id ?? null,
    signup_url: absoluteUrl(`/sign-up?demo=${token}`),
  });
}
