/**
 * Where Stripe sends the user back. Production uses the public app URL.
 * A Vercel preview returns to its own host, so a test checkout on a
 * preview does not land on the live site.
 */
export function stripeReturnOrigin(input: {
  appUrl: string | undefined;
  vercelEnv: string | undefined;
  requestOrigin: string;
}): string {
  if (input.vercelEnv === "preview") return input.requestOrigin;

  return input.appUrl?.trim() || input.requestOrigin;
}
