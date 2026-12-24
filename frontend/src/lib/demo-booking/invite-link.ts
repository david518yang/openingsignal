import { createHash } from "node:crypto";
import { z } from "zod";
import { decrypt, encrypt } from "@/lib/salesforce/core";

const inviteSchema = z.object({ eventId: z.string(), email: z.string() });

export type Invite = z.infer<typeof inviteSchema>;

const OWNER = "demo-invite";
const keyFrom = (secret: string) => createHash("sha256").update(secret).digest();

/** The link in the guest's email. Sealed, so only we can make one and it shows no address. */
export function acceptInviteUrl(origin: string, invite: Invite, secret: string): string {
  const url = new URL("/api/demo/accept", origin);
  url.searchParams.set("invite", encrypt(JSON.stringify(invite), keyFrom(secret), OWNER, OWNER));

  return url.toString();
}

/** Null when the link was changed or was not made by us. */
export function openInvite(sealed: string, secret: string): Invite | null {
  try {
    return inviteSchema.parse(JSON.parse(decrypt(sealed, keyFrom(secret), OWNER, OWNER)));
  } catch {
    return null;
  }
}
