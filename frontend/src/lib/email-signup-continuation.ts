/**
 * Decide what to do after supabase.auth.signUp for an email/password account.
 * Google OAuth never hits this path.
 */
export type EmailSignupAuthData = {
  user?: { identities?: Array<unknown> | null } | null;
  session?: unknown;
} | null;

export type EmailSignupContinuation =
  | { action: "use-session" }
  | { action: "sign-in-existing" }
  | { action: "confirm-email" }
  | { action: "fail"; error: unknown };

function authErrorText(error: unknown): { message: string; code: string } {
  if (!error || typeof error !== "object") {
    return { message: "", code: "" };
  }

  const message =
    "message" in error && typeof error.message === "string"
      ? error.message.toLowerCase()
      : "";

  const code =
    "code" in error && typeof error.code === "string"
      ? error.code.toLowerCase()
      : "";

  return { message, code };
}

export function isAuthUserAlreadyExistsError(error: unknown): boolean {
  if (!error) return false;
  const { message, code } = authErrorText(error);

  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    code === "user_already_registered"
  ) {
    return true;
  }

  return (
    message.includes("already registered") ||
    message.includes("already been registered") ||
    message.includes("user already exists") ||
    message.includes("email address is already")
  );
}

/**
 * Confirm-email projects often return 200 for a duplicate signup with a user
 * row, no session, and an empty identities array — instead of an error.
 */
export function isDuplicateSignUpWithoutSession(
  data: EmailSignupAuthData
): boolean {
  if (!data?.user || data.session) return false;
  const identities = data.user.identities;

  return Array.isArray(identities) && identities.length === 0;
}

export function resolveEmailSignupContinuation(options: {
  error: unknown;
  data: EmailSignupAuthData;
  allowExistingPasswordSignIn: boolean;
}): EmailSignupContinuation {
  const { error, data, allowExistingPasswordSignIn } = options;

  if (error) {
    if (allowExistingPasswordSignIn && isAuthUserAlreadyExistsError(error)) {
      return { action: "sign-in-existing" };
    }

    return { action: "fail", error };
  }

  if (data?.session) {
    return { action: "use-session" };
  }

  if (allowExistingPasswordSignIn && isDuplicateSignUpWithoutSession(data)) {
    return { action: "sign-in-existing" };
  }

  return { action: "confirm-email" };
}
