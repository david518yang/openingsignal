"use client";

import { FormEvent, useEffect, useState } from "react";
import Header from "@/components/landing/Header";
import { getSupabaseClient } from "@/lib/supabase-client";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import type { Session } from "@supabase/supabase-js";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";

type DemoResult = {
  email: string;
  token: string;
  signup_url: string;
  user_id: string | null;
};

export default function AdminDemoPage() {
  const { userTier, isLoaded } = usePaidStatus();
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<DemoResult | null>(null);
  const [copied, setCopied] = useState(false);

  const isAdmin = (userTier ?? "").trim().toLowerCase() === "admin";

  useEffect(() => {
    const load = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const {
        data: { session: nextSession },
      } = await supabase.auth.getSession();
      setSession(nextSession);
    };
    void load();
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setResult(null);
    setCopied(false);

    if (!session?.access_token) {
      setError("Sign in as an admin to mark a demo complete.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/admin/demo-completed", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, notes }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(
          typeof data.error === "string"
            ? data.error
            : "Could not mark demo complete."
        );
        return;
      }
      setResult({
        email: data.email,
        token: data.token,
        signup_url: data.signup_url,
        user_id: data.user_id ?? null,
      });
      setEmail("");
      setNotes("");
    } catch {
      setError("Could not mark demo complete.");
    } finally {
      setLoading(false);
    }
  };

  const copySignupUrl = async () => {
    if (!result?.signup_url) return;
    try {
      await navigator.clipboard.writeText(result.signup_url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f0e8] text-[#18211c]">
      <Header session={session} hasBanner={false} />

      <main className="flex-1 px-5 pb-16 pt-20 md:px-8">
        <div className="mx-auto max-w-xl">
          <h1 className="text-2xl font-semibold tracking-tight">
            Mark demo complete
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#5c645c]">
            There is no Calendly webhook. After a call, mark the prospect&apos;s
            email here. That writes a server-side <code>demo_completed</code>{" "}
            fact and a one-time signup token. Do not send{" "}
            <code>?utm_source=demo</code> — it is not a gate.
          </p>

          {!isLoaded ? (
            <p className="mt-8 text-sm text-[#5c645c]">Checking admin access…</p>
          ) : !session ? (
            <p className="mt-8 text-sm text-[#5c645c]">
              <a href="/sign-in" className="underline underline-offset-2">
                Sign in
              </a>{" "}
              as an admin.
            </p>
          ) : !isAdmin ? (
            <p className="mt-8 text-sm text-[#5c645c]">
              Admin only. Prospects should{" "}
              <a
                href={CALENDLY_DEMO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2"
              >
                book a demo
              </a>
              .
            </p>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="mt-8 space-y-4 rounded-xl border border-[#d8d0c3] bg-[#fffdf8] p-5"
            >
              <div>
                <label
                  htmlFor="demo-email"
                  className="mb-1.5 block text-xs font-medium text-[#5c645c]"
                >
                  Prospect email
                </label>
                <input
                  id="demo-email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="alex@acme.com"
                  className="h-11 w-full rounded-lg border border-[#d8d0c3] bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#17211c]/15"
                />
              </div>
              <div>
                <label
                  htmlFor="demo-notes"
                  className="mb-1.5 block text-xs font-medium text-[#5c645c]"
                >
                  Notes (optional)
                </label>
                <input
                  id="demo-notes"
                  type="text"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Toast Atlanta, 25 Aug"
                  className="h-11 w-full rounded-lg border border-[#d8d0c3] bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#17211c]/15"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="h-11 w-full rounded-lg bg-[#17211c] text-sm font-semibold text-white hover:bg-[#26342c] disabled:opacity-60"
              >
                {loading ? "Saving…" : "Mark demo complete"}
              </button>
              {error ? <p className="text-sm text-red-600">{error}</p> : null}
              {result ? (
                <div className="rounded-lg border border-[#cdddcf] bg-[#f3fbf3] p-3 text-sm">
                  <p className="font-medium text-[#315748]">
                    Demo recorded for {result.email}
                  </p>
                  <p className="mt-2 break-all text-[#315748]">
                    {result.signup_url}
                  </p>
                  <button
                    type="button"
                    onClick={() => void copySignupUrl()}
                    className="mt-3 text-xs font-medium underline underline-offset-2"
                  >
                    {copied ? "Copied" : "Copy signup link"}
                  </button>
                </div>
              ) : null}
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
