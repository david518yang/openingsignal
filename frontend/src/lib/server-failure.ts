import { NextResponse } from "next/server";
import { z } from "zod";

/** An Error, or the plain object that Supabase throws and returns. */
const Failure = z.object({ message: z.string(), code: z.string().optional().catch(undefined) });

const PRIVATE_TEXT: readonly RegExp[] = [
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
  /\b(?:sk|pk|rk|whsec|sb|re|key)_\w{6,}/gi,
  /\beyJ[\w-]+(?:\.[\w-]+)*/g,
  /\+?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g,
];

/** The text without e-mail addresses, phone numbers and keys. */
export const withoutPrivateText = (text: string): string =>
  PRIVATE_TEXT.reduce((kept, pattern) => kept.replace(pattern, "[removed]"), text);

/** Writes the real error to the server log. */
export function logFailure(where: string, cause: unknown): void {
  const { data } = Failure.safeParse(cause);

  console.error(where, withoutPrivateText(data?.message ?? "no message"), data?.code ?? "");
}

/**
 * A database or provider error names our tables, columns and hosts. The server log gets it; the
 * browser gets one plain sentence.
 */
export function serverFailure(where: string, cause: unknown, sentence: string): NextResponse {
  logFailure(where, cause);

  return NextResponse.json({ error: sentence }, { status: 500 });
}
