import { NextResponse } from "next/server";
import { getResendClient } from "@/lib/resend";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_REQUEST_LENGTH = 500;

const DEFAULT_COVERAGE_REQUEST_RECIPIENTS = [
  "david@openingsignal.com",
  "matt@openingsignal.com",
];

type CoverageRequestBody = {
  requestedArea?: unknown;
  email?: unknown;
};

function cleanText(value: unknown, maxLength: number) {
  if (typeof value !== "string") return "";

  return value.trim().replace(/\s+/g, " ").slice(0, maxLength);
}

function parseRecipientList(value: string | undefined) {
  const recipients = (value || "")
    .split(",")
    .map((recipient) => recipient.trim().toLowerCase())
    .filter((recipient) => EMAIL_REGEX.test(recipient));

  return recipients.length > 0
    ? Array.from(new Set(recipients))
    : DEFAULT_COVERAGE_REQUEST_RECIPIENTS;
}

async function readCoverageRequestBody(request: Request) {
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    return (await request.json().catch(() => ({}))) as CoverageRequestBody;
  }

  const formData = await request.formData().catch(() => null);

  if (!formData) return {};

  return {
    requestedArea: formData.get("requestedArea"),
    email: formData.get("email"),
  } satisfies CoverageRequestBody;
}

export async function POST(request: Request) {
  try {
    const body = await readCoverageRequestBody(request);
    const requestedArea = cleanText(body.requestedArea, MAX_REQUEST_LENGTH);

    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (requestedArea.length < 2) {
      return NextResponse.json(
        { error: "Enter a city or ZIP." },
        { status: 400 },
      );
    }

    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: "Use a valid email." },
        { status: 400 },
      );
    }

    const resend = getResendClient();

    if (!resend) {
      console.error("Coverage request email is not configured");

      return NextResponse.json(
        { error: "Coverage request email is not configured." },
        { status: 503 },
      );
    }

    const fromAddress =
      process.env.RESEND_FROM_EMAIL || "OpeningSignal <onboarding@resend.dev>";

    const recipients = parseRecipientList(process.env.COVERAGE_REQUEST_TO_EMAIL);

    await resend.emails.send({
      from: fromAddress,
      to: recipients,
      replyTo: email,
      subject: `Coverage request: ${requestedArea.slice(0, 80)}`,
      text: [`User email: ${email}`, `Requested area: ${requestedArea}`].join(
        "\n",
      ),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to send coverage request email", error);

    return NextResponse.json(
      { error: "Failed to send coverage request." },
      { status: 500 },
    );
  }
}
