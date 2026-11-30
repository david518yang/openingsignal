"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trackEvent } from "@/lib/mixpanel";
import { getSupabaseClient } from "@/lib/supabase-client";

interface TeamData {
  id: string;
  name: string;
  seatCount: number;
  seatsUsed: number;
  seatsAvailable: number;
  ownerUsesSeat: boolean;
}

function TeamInviteShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-[#f6f7fb] text-slate-950">
      <div className="mx-auto flex min-h-screen w-full max-w-[680px] flex-col px-5 py-8 sm:px-6 sm:py-10">
        <Link
          href="/"
          className="w-fit text-xl font-bold tracking-tight text-slate-950 transition-opacity hover:opacity-75 sm:text-2xl"
        >
          OpeningSignal
        </Link>

        <section className="mt-12 sm:mt-16">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-[2rem]">
              Invite your team
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Add one email per paid seat.
            </p>
          </div>

          {children}
        </section>
      </div>
    </main>
  );
}

function TeamOnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const isPreview =
    process.env.NODE_ENV !== "production" && searchParams.get("preview") === "1";

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [teamName, setTeamName] = useState("");
  const [emailEntries, setEmailEntries] = useState<string[]>([]);
  const [teamData, setTeamData] = useState<TeamData | null>(null);

  const fetchTeamInfo = useCallback(
    async (token: string): Promise<TeamData | null> => {
      try {
        const response = await fetch("/api/teams", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (response.ok) {
          const data = await response.json();

          return data.team;
        }
      } catch (err) {
        console.error("Error fetching team info:", err);
      }

      return null;
    },
    []
  );

  useEffect(() => {
    const checkAuth = async () => {
      if (isPreview) {
        const previewTeam: TeamData = {
          id: "preview",
          name: "West Coast Sales",
          seatCount: 5,
          seatsUsed: 0,
          seatsAvailable: 5,
          ownerUsesSeat: false,
        };

        setTeamData(previewTeam);
        setTeamName(previewTeam.name);
        setEmailEntries(Array.from({ length: previewTeam.seatCount }, () => ""));
        setIsLoading(false);

        return;
      }

      const supabase = getSupabaseClient();

      if (!supabase) {
        router.push("/sign-in");

        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.push("/sign-in");

        return;
      }

      setAccessToken(session.access_token);

      let team: TeamData | null = null;

      for (let attempt = 0; attempt < 10; attempt++) {
        team = await fetchTeamInfo(session.access_token);

        if (team) break;
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      if (!team) {
        setError("Team not found. Please contact support if this persists.");
        setIsLoading(false);

        return;
      }

      setTeamData(team);

      if (team.name) setTeamName(team.name);
      setEmailEntries(Array.from({ length: team.seatCount }, () => ""));
      setIsLoading(false);
      trackEvent("Team Onboarding Started");
    };

    checkAuth();
  }, [fetchTeamInfo, isPreview, router]);

  const seatCount = teamData?.seatCount ?? 0;

  const normalizedEmails = emailEntries
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  const filledSeats = normalizedEmails.length;
  const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const hasInvalidEmail = emailEntries.some((email) => {
    const trimmed = email.trim();

    return trimmed.length > 0 && !isValidEmail(trimmed);
  });

  const hasDuplicateEmail =
    new Set(normalizedEmails).size !== normalizedEmails.length;

  const updateEmailEntry = (index: number, value: string) => {
    setEmailEntries((current) =>
      current.map((email, emailIndex) => (emailIndex === index ? value : email))
    );
    setError(null);
  };

  const handleSubmit = async () => {
    if (!teamName.trim()) {
      setError("Enter a team name.");

      return;
    }

    if (normalizedEmails.length === 0) {
      setError("Enter at least one email address.");

      return;
    }

    if (hasInvalidEmail) {
      setError("Fix invalid email addresses before sending.");

      return;
    }

    if (hasDuplicateEmail) {
      setError("Each email address can only be used once.");

      return;
    }

    if (isPreview) {
      setError("Preview mode does not send access emails.");

      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/teams/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          teamName: teamName.trim(),
          emails: normalizedEmails,
          ownerUsesSeat: false,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to send access emails");
      }

      const result = await response.json();
      trackEvent("Team Onboarding Completed", {
        team_name: teamName.trim(),
        invites_sent: result.sent,
        invites_failed: result.failed,
        owner_uses_seat: false,
      });

      router.push("/settings/team");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to send access emails"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid =
    Boolean(teamName.trim()) &&
    normalizedEmails.length > 0 &&
    !hasInvalidEmail &&
    !hasDuplicateEmail;

  if (isLoading) {
    return (
      <TeamInviteShell>
        <div className="mt-14 flex min-h-[220px] items-center justify-center">
          <div className="space-y-3 text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-slate-400" />
            <p className="text-sm text-slate-500">Preparing your seats...</p>
          </div>
        </div>
      </TeamInviteShell>
    );
  }

  return (
    <TeamInviteShell>
      <div className="mt-10 pb-16">
        {error && (
          <div className="mb-7 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-t border-slate-200 pt-7">
            <div>
              <h2 className="text-base font-semibold text-slate-950">
                {seatCount} paid seats
              </h2>
              <p className="mt-1 text-sm text-slate-500">{filledSeats} filled</p>
            </div>
            <p className="text-sm font-medium text-slate-500">
              Manager stays admin-only
            </p>
          </div>

          <div className="mt-8 space-y-2">
            <label className="text-sm font-medium text-slate-700">
              Team name
            </label>
            <Input
              value={teamName}
              onChange={(event) => setTeamName(event.target.value)}
              placeholder="e.g. Acme Sales"
              className="h-11 rounded-lg border-slate-200 bg-white px-3 shadow-none"
            />
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            {emailEntries.map((email, index) => (
              <label
                key={index}
                className="grid grid-cols-[1.65rem_minmax(0,1fr)] items-center gap-3"
              >
                <span className="text-right text-xs font-semibold text-slate-400">
                  {index + 1}
                </span>
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => updateEmailEntry(index, event.target.value)}
                  placeholder={`rep${index + 1}@company.com`}
                  autoComplete="email"
                  className="h-11 rounded-lg border-slate-200 bg-white px-3 shadow-none"
                />
              </label>
            ))}
          </div>

          <div className="mt-9 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Link
              href="/settings/team"
              className="text-center text-sm font-medium text-slate-500 transition-colors hover:text-slate-800"
            >
              Skip for now
            </Link>
            <Button
              size="lg"
              className="h-11 rounded-lg bg-slate-950 px-6 text-sm font-semibold text-white hover:bg-slate-800"
              onClick={handleSubmit}
              disabled={!isFormValid || isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                "Send access"
              )}
            </Button>
          </div>
        </div>
      </div>
    </TeamInviteShell>
  );
}

export default function TeamOnboardingPage() {
  return (
    <Suspense
      fallback={
        <TeamInviteShell>
          <div className="mt-14 flex min-h-[220px] items-center justify-center">
            <div className="space-y-3 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-slate-400" />
              <p className="text-sm text-slate-500">Preparing your seats...</p>
            </div>
          </div>
        </TeamInviteShell>
      }
    >
      <TeamOnboardingContent />
    </Suspense>
  );
}
