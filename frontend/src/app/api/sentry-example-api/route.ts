import { NextResponse } from "next/server";

export async function GET() {
  throw new Error("Sentry Backend Test Error");
  return NextResponse.json({ ok: true });
}
