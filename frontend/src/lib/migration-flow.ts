// This cookie is only an email-entry hint, never proof of ownership or access.
// The server still checks eligibility and emails a destination-bound secret.
const SOURCE_COOKIE = "os_migration_source_v1";
const RECOVERY_COOKIE = "os_migration_recovery";
const SENT_KEY = "os_migration_sent_v1";
const SOURCE_SECONDS = 3600;

export type MigrationSource = { userId: string; email: string; expiresAt: number };

function cookieOptions(maxAge: number): string {
  const shared = ["openingsignal.com", "www.openingsignal.com"].includes(window.location.hostname);

  return `; Path=/; Max-Age=${maxAge}; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}${shared ? "; Domain=openingsignal.com" : ""}`;
}

export function readMigrationSource(): MigrationSource | null {
  if (typeof document === "undefined") return null;

  try {
    const raw = document.cookie.split(";").map(part => part.trim())
      .find(part => part.startsWith(`${SOURCE_COOKIE}=`))?.slice(SOURCE_COOKIE.length + 1);

    if (!raw) return null;
    const value = JSON.parse(decodeURIComponent(raw)) as Partial<MigrationSource>;

    if (typeof value.userId !== "string" || !value.userId ||
        typeof value.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email) ||
        typeof value.expiresAt !== "number" || value.expiresAt <= Date.now()) return null;

    return value as MigrationSource;
  } catch { return null; }
}

export function rememberMigrationSource(userId: string, email: string): void {
  const source: MigrationSource = { userId, email: email.toLowerCase(), expiresAt: Date.now() + SOURCE_SECONDS * 1000 };
  document.cookie = `${SOURCE_COOKIE}=${encodeURIComponent(JSON.stringify(source))}${cookieOptions(SOURCE_SECONDS)}`;

  if (readMigrationSource()?.userId !== userId) throw new Error("Allow cookies to continue switching your account.");
}

export function clearMigrationSource(): void {
  if (typeof document !== "undefined") document.cookie = `${SOURCE_COOKIE}=${cookieOptions(0)}`;
  clearMigrationSendReceipt();
}

export function clearMigrationSendReceipt(): void {
  try { localStorage.removeItem(SENT_KEY); } catch { /* storage may be unavailable */ }
}

const pending = new Map<string, Promise<void>>();

/** Dedupe automatic sends across React remounts and successful page reloads. */
export function sendMigrationLink(email: string, destinationId: string, accessToken: string): Promise<void> {
  const key = `${email.toLowerCase()}:${destinationId}`;

  try {
    const sent = JSON.parse(localStorage.getItem(SENT_KEY) ?? "null") as { key?: string; expiresAt?: number } | null;

    if (sent?.key === key && typeof sent.expiresAt === "number" && sent.expiresAt > Date.now()) return Promise.resolve();
  } catch { /* no reusable send receipt */ }

  const existing = pending.get(key);

  if (existing) return existing;

  const request = (async () => {
    const response = await fetch("/api/migrate/transfer", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ email }),
    });

    const payload = await response.json().catch(() => ({})) as { error?: unknown; sent?: unknown };

    if (!response.ok || payload.sent !== true) {
      throw new Error(typeof payload.error === "string" ? payload.error : "Couldn't send the link. Try again.");
    }

    // The verification link lasts 30 minutes; stop reusing this receipt earlier.
    try { localStorage.setItem(SENT_KEY, JSON.stringify({ key, expiresAt: Date.now() + 25 * 60 * 1000 })); } catch { /* current page still works */ }
  })();

  pending.set(key, request);
  void request.finally(() => pending.delete(key)).catch(() => {});

  return request;
}

// Preserve the old-account sign-in return even when OAuth uses the Site URL.
export function rememberMigrationRecovery(): void {
  document.cookie = `${RECOVERY_COOKIE}=1${cookieOptions(SOURCE_SECONDS)}`;
}

export function consumeMigrationRecovery(): boolean {
  if (typeof document === "undefined") return false;
  const recovering = document.cookie.split(";").some(part => part.trim() === `${RECOVERY_COOKIE}=1`);

  if (recovering) document.cookie = `${RECOVERY_COOKIE}=${cookieOptions(0)}`;

  return recovering;
}
