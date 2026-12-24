import { createHash } from "node:crypto";
import { decrypt, encrypt } from "@/lib/salesforce/core";

/**
 * The refresh token leaves the callback page sealed with the client secret,
 * so the text Matt copies is useless without the server's own settings.
 */
const keyFrom = (clientSecret: string) => createHash("sha256").update(clientSecret).digest();
const OWNER = "demo-calendar";

export function sealRefreshToken(token: string, clientSecret: string): string {
  return encrypt(token, keyFrom(clientSecret), OWNER, OWNER);
}

export function openRefreshToken(sealed: string, clientSecret: string): string {
  return decrypt(sealed, keyFrom(clientSecret), OWNER, OWNER);
}
