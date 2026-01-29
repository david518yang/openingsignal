import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";

class SentryExampleAPIError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SentryExampleAPIError";
  }
}

export async function GET() {
  throw new SentryExampleAPIError(
    "This error is raised on the backend called by the example page."
  );

  // This line is unreachable but kept for reference
  return NextResponse.json({ name: "John Doe" });
}
