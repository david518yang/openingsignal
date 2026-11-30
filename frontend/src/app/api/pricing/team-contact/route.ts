import { NextResponse } from "next/server";
import { getResendClient } from "@/lib/resend";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type TeamContactBody = {
  email?: unknown;
  seats?: unknown;
  billingCycle?: unknown;
  pricePerSeatMonthly?: unknown;
  monthlyTotal?: unknown;
  annualTotal?: unknown;
};

function toPositiveNumber(value: unknown): number | null {
  const numberValue =
    typeof value === "number" ? value : Number.parseInt(String(value), 10);

  return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as TeamContactBody;

    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    const seats = toPositiveNumber(body.seats);

    const billingCycle =
      body.billingCycle === "annual" || body.billingCycle === "monthly"
        ? body.billingCycle
        : "monthly";

    const pricePerSeatMonthly = toPositiveNumber(body.pricePerSeatMonthly);
    const monthlyTotal = toPositiveNumber(body.monthlyTotal);
    const annualTotal = toPositiveNumber(body.annualTotal);

    if (!EMAIL_REGEX.test(email) || !seats) {
      return NextResponse.json(
        { error: "A valid email and seat count are required" },
        { status: 400 },
      );
    }

    const resend = getResendClient();

    const fromAddress =
      process.env.RESEND_FROM_EMAIL || "OpeningSignal <onboarding@resend.dev>";

    const toAddress =
      process.env.PRICING_TEAM_CONTACT_TO_EMAIL || "david@openingsignal.com";

    if (!resend) {
      console.warn(
        "Skipping team pricing contact email because RESEND_API_KEY is not set",
        { email, seats, billingCycle },
      );

      return NextResponse.json({ ok: true });
    }

    await resend.emails.send({
      from: fromAddress,
      to: toAddress,
      replyTo: email,
      subject: `Team pricing follow-up: ${seats} seats`,
      text: [
        "Team pricing follow-up request",
        `Email: ${email}`,
        `Seats: ${seats}`,
        `Billing cycle: ${billingCycle}`,
        pricePerSeatMonthly
          ? `Displayed price: $${pricePerSeatMonthly}/seat/mo`
          : null,
        monthlyTotal ? `Monthly total: $${monthlyTotal}/mo` : null,
        annualTotal ? `Annual total: $${annualTotal}/yr` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to send team pricing contact email", error);

    return NextResponse.json(
      { error: "Failed to send team pricing contact request" },
      { status: 500 },
    );
  }
}
