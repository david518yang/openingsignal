import "server-only";

export type CheckoutNotificationPayload = {
  checkoutSessionId: string;
  customerId: string | null;
  subscriptionId: string | null;
  userId: string | null;
  customerEmail: string | null;
  customerName: string | null;
  tier: string;
  billingCycle: string | null;
  subscriptionStatus: string | null;
  amountTotal: number | null;
  currency: string | null;
  paymentStatus: string | null;
  mode: string | null;
  seatCount: number | null;
  ref: string | null;
  referralToken: string | null;
};

export type NotificationDeliveryResult = {
  target: string;
  status: "sent" | "skipped" | "failed";
  reason?: string;
};

type TelegramTarget = {
  label: string;
  botToken: string | null;
  chatId: string | null;
  requiredEnv: string;
};

const TELEGRAM_MAX_TEXT_LENGTH = 4000;
const TELEGRAM_SEND_TIMEOUT_MS = 15000;

function cleanEnv(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function firstEnv(...names: string[]) {
  for (const name of names) {
    const value = cleanEnv(process.env[name]);
    if (value) return value;
  }
  return null;
}

function checkoutNotificationsEnabled() {
  const raw = cleanEnv(process.env.CHECKOUT_NOTIFICATIONS_ENABLED);
  if (!raw) return true;
  return !["0", "false", "no", "off"].includes(raw.toLowerCase());
}

function formatMoney(amountInCents: number | null, currency: string | null) {
  if (typeof amountInCents !== "number" || !currency) return null;

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(amountInCents / 100);
  } catch {
    return `${(amountInCents / 100).toFixed(2)} ${currency.toUpperCase()}`;
  }
}

function formatCheckoutMessage(payload: CheckoutNotificationPayload) {
  const customerLabel = [
    payload.customerName,
    payload.customerEmail ? `<${payload.customerEmail}>` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const planBits = [
    payload.tier,
    payload.billingCycle,
    payload.seatCount ? `${payload.seatCount} seats` : null,
  ].filter(Boolean);
  const amount = formatMoney(payload.amountTotal, payload.currency);
  const attribution = [
    payload.ref ? `ref=${payload.ref}` : null,
    payload.referralToken ? `referral=${payload.referralToken}` : null,
  ].filter(Boolean);

  const lines = [
    "New OpeningSignal checkout",
    customerLabel ? `Customer: ${customerLabel}` : "Customer: unknown",
    `Plan: ${planBits.join(" / ") || "unknown"}`,
    amount ? `Amount: ${amount}` : null,
    payload.subscriptionStatus ? `Subscription: ${payload.subscriptionStatus}` : null,
    payload.paymentStatus ? `Payment: ${payload.paymentStatus}` : null,
    payload.mode ? `Mode: ${payload.mode}` : null,
    attribution.length > 0 ? `Attribution: ${attribution.join(" / ")}` : null,
    payload.userId ? `User: ${payload.userId}` : null,
    `Stripe: checkout=${payload.checkoutSessionId}`,
    payload.customerId ? `Stripe customer: ${payload.customerId}` : null,
    payload.subscriptionId ? `Stripe subscription: ${payload.subscriptionId}` : null,
  ];

  return lines.filter(Boolean).join("\n");
}

function getTelegramTargets(): TelegramTarget[] {
  return [
    {
      label: "sos-pipeline telegram",
      botToken: firstEnv("TELEGRAM_PIPELINE_BOT_TOKEN"),
      chatId: firstEnv("TELEGRAM_CHECKOUT_CHAT_ID", "TELEGRAM_CHAT_ID"),
      requiredEnv:
        "TELEGRAM_PIPELINE_BOT_TOKEN + TELEGRAM_CHECKOUT_CHAT_ID/TELEGRAM_CHAT_ID",
    },
    {
      label: "matt jarvis telegram",
      botToken: firstEnv("TELEGRAM_MATT_BOT_TOKEN"),
      chatId: firstEnv("TELEGRAM_MATT_CHAT_ID", "OPENCLAW_MATT_TELEGRAM_CHAT_ID"),
      requiredEnv: "TELEGRAM_MATT_BOT_TOKEN + TELEGRAM_MATT_CHAT_ID",
    },
  ];
}

async function sendTelegramMessage(
  target: TelegramTarget,
  message: string
): Promise<NotificationDeliveryResult> {
  if (!target.botToken || !target.chatId) {
    return {
      target: target.label,
      status: "skipped",
      reason: `missing ${target.requiredEnv}`,
    };
  }

  const text =
    message.length > TELEGRAM_MAX_TEXT_LENGTH
      ? `${message.slice(0, TELEGRAM_MAX_TEXT_LENGTH - 3)}...`
      : message;
  const response = await fetch(
    `https://api.telegram.org/bot${target.botToken}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(TELEGRAM_SEND_TIMEOUT_MS),
      body: JSON.stringify({
        chat_id: target.chatId,
        text,
        disable_web_page_preview: true,
      }),
    }
  );

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    return {
      target: target.label,
      status: "failed",
      reason: `telegram ${response.status}: ${body.slice(0, 300)}`,
    };
  }

  return { target: target.label, status: "sent" };
}

export async function notifyCheckoutCompleted(
  payload: CheckoutNotificationPayload
): Promise<NotificationDeliveryResult[]> {
  if (!checkoutNotificationsEnabled()) {
    return [
      {
        target: "checkout notifications",
        status: "skipped",
        reason: "CHECKOUT_NOTIFICATIONS_ENABLED is disabled",
      },
    ];
  }

  const message = formatCheckoutMessage(payload);
  const targets = getTelegramTargets();
  const deliveries = await Promise.allSettled(
    targets.map((target) => sendTelegramMessage(target, message))
  );

  return deliveries.map((result, index) => {
    if (result.status === "fulfilled") return result.value;

    const target = targets[index];
    return {
      target: target?.label ?? "unknown telegram target",
      status: "failed",
      reason:
        result.reason instanceof Error
          ? result.reason.message
          : String(result.reason),
    };
  });
}
