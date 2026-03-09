"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase-client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, X, Users, Settings, LogOut } from "lucide-react";
import { trackEvent } from "@/lib/mixpanel";
import OnboardingShell from "@/components/onboarding/OnboardingShell";

interface TeamData {
  id: string;
  name: string;
  seatCount: number;
  seatsUsed: number;
  seatsAvailable: number;
  ownerUsesSeat: boolean;
}

function TeamOnboardingContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  // Form state
  const [teamName, setTeamName] = useState("");
  const [ownerUsesSeat, setOwnerUsesSeat] = useState(true);
  const [emails, setEmails] = useState<string[]>([]);
  const [emailInput, setEmailInput] = useState("");
  const [teamData, setTeamData] = useState<TeamData | null>(null);

  const fetchTeamInfo = useCallback(async (token: string): Promise<TeamData | null> => {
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
  }, []);

  // Auth check + poll for team creation (webhook race)
  useEffect(() => {
    const checkAuth = async () => {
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

      setUserEmail(session.user.email || null);
      setUserAvatar(session.user.user_metadata?.avatar_url || null);
      setAccessToken(session.access_token);

      // Poll for team info (webhook may not have processed yet)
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
      setIsLoading(false);
      trackEvent("Team Onboarding Started");
    };

    checkAuth();
  }, [router, fetchTeamInfo]);

  const seatCount = teamData?.seatCount ?? 0;
  const usedByOwner = ownerUsesSeat ? 1 : 0;
  const remainingSeats = seatCount - usedByOwner;
  const filledSeats = emails.length + usedByOwner;

  const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const addEmail = () => {
    const trimmed = emailInput.trim().toLowerCase();
    if (!trimmed) return;

    if (!isValidEmail(trimmed)) {
      setError("Please enter a valid email address");
      return;
    }

    if (trimmed === userEmail?.toLowerCase()) {
      setError("You can't invite yourself — toggle the seat option instead");
      return;
    }

    if (emails.includes(trimmed)) {
      setError("This email is already in the list");
      return;
    }

    if (emails.length >= remainingSeats) {
      setError("No more seats available");
      return;
    }

    setEmails((prev) => [...prev, trimmed]);
    setEmailInput("");
    setError(null);
  };

  const removeEmail = (email: string) => {
    setEmails((prev) => prev.filter((e) => e !== email));
  };

  const handleEmailKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addEmail();
    }
  };

  const handleSubmit = async () => {
    if (!teamName.trim()) {
      setError("Please enter a team name");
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
          emails,
          ownerUsesSeat,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to send invites");
      }

      const result = await response.json();
      trackEvent("Team Onboarding Completed", {
        team_name: teamName.trim(),
        invites_sent: result.sent,
        invites_failed: result.failed,
        owner_uses_seat: ownerUsesSeat,
      });

      router.push("/settings/team");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send invites");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    localStorage.removeItem("os_ref");
    await supabase.auth.signOut();
    router.push("/");
  };

  const openSettings = () => {
    setShowProfileMenu(false);
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("settings", "1");
    const nextQuery = nextParams.toString();
    router.push(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
      scroll: false,
    });
  };

  const getInitials = (email: string) => email.charAt(0).toUpperCase();

  const isFormValid = teamName.trim() && emails.length > 0;

  if (isLoading) {
    return (
      <OnboardingShell
        currentStep="team"
        title="Set up your team"
        subtitle="Name your team and invite members to get started."
      >
        <div className="flex min-h-[320px] items-center justify-center">
          <div className="text-center space-y-3">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-500 mx-auto" />
            <p className="text-sm text-slate-500">Setting up your team...</p>
          </div>
        </div>
      </OnboardingShell>
    );
  }

  return (
    <OnboardingShell
      currentStep="team"
      title="Set up your team"
      subtitle="Name your team and invite members to get started."
    >
      <div className="max-w-lg mx-auto px-6 py-6 space-y-8">
        {/* Hero */}
        <div className="text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center mb-2">
            <Users className="w-6 h-6 text-blue-600" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
            Set up your team
          </h1>
          <p className="text-lg text-slate-600">
            Name your team and invite members to get started.
          </p>
        </div>

        {/* Error display */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-600 text-sm text-center">
            {error}
          </div>
        )}

        {/* Form */}
        <div className="space-y-6">
          {/* Team Name */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700">
              Team name
            </label>
            <Input
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="e.g. Acme Sales"
              className="bg-white border-slate-200 focus:border-emerald-500 focus:ring-emerald-500"
            />
          </div>

          {/* Owner seat toggle */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <p className="text-sm font-medium text-slate-700">
                Include yourself as a seat
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {ownerUsesSeat
                  ? "You count toward the seat limit"
                  : "Admin-only — all seats are for team members"}
              </p>
            </div>
            <button
              onClick={() => setOwnerUsesSeat(!ownerUsesSeat)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                ownerUsesSeat ? "bg-blue-500" : "bg-slate-300"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  ownerUsesSeat ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {/* Seat counter */}
          <div className="text-center">
            <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700">
              {filledSeats} of {seatCount} seats
            </span>
          </div>

          {/* Owner email (shown when toggle is on) */}
          {ownerUsesSeat && userEmail && (
            <div className="flex items-center gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
              <div className="w-6 h-6 rounded-full bg-slate-300 flex items-center justify-center text-xs font-medium text-slate-600">
                {getInitials(userEmail)}
              </div>
              <span className="text-sm text-slate-400 flex-1 truncate">
                {userEmail}
              </span>
              <span className="text-xs text-slate-400">You</span>
            </div>
          )}

          {/* Email input */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700">
              Invite team members
            </label>
            <div className="flex items-center gap-2">
              <Input
                type="email"
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  setError(null);
                }}
                onKeyDown={handleEmailKeyDown}
                placeholder="colleague@company.com"
                disabled={emails.length >= remainingSeats}
                className="bg-white border-slate-200 focus:border-emerald-500 focus:ring-emerald-500"
              />
              <Button
                type="button"
                size="sm"
                onClick={addEmail}
                disabled={!emailInput.trim() || emails.length >= remainingSeats}
                className="bg-blue-500 hover:bg-blue-600 text-white px-3"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Email list */}
          {emails.length > 0 && (
            <div className="space-y-2">
              {emails.map((email) => (
                <div
                  key={email}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
                >
                  <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-xs font-medium text-blue-600">
                    {email.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm text-slate-700 flex-1 truncate">
                    {email}
                  </span>
                  <button
                    onClick={() => removeEmail(email)}
                    className="p-1 rounded-md hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Submit */}
        <div className="pt-2 pb-8 space-y-3">
          <Button
            size="lg"
            className="w-full h-14 text-base font-semibold bg-emerald-500 hover:bg-emerald-600 shadow-lg shadow-emerald-500/25 transition-all duration-200 hover:-translate-y-0.5"
            onClick={handleSubmit}
            disabled={!isFormValid || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Sending invites...
              </>
            ) : (
              "Send Invites & Continue"
            )}
          </Button>
          <div className="text-center">
            <Link
              href="/settings/team"
              className="text-sm text-slate-500 hover:text-slate-700 transition-colors"
            >
              Skip for now
            </Link>
          </div>
        </div>
      </div>

      {/* Profile menu - bottom right */}
      <div className="fixed bottom-6 right-6 z-50">
        <div className="relative">
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="w-10 h-10 rounded-full bg-slate-700 text-white flex items-center justify-center text-sm font-medium shadow-lg hover:bg-slate-600 transition-colors overflow-hidden"
          >
            {userAvatar ? (
              <img
                src={userAvatar}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : userEmail ? (
              getInitials(userEmail)
            ) : (
              "?"
            )}
          </button>

          {showProfileMenu && (
            <div className="absolute bottom-12 right-0 bg-white rounded-lg shadow-lg border border-slate-200 py-1 min-w-[160px]">
              {userEmail && (
                <div className="px-3 py-2 text-xs text-slate-500 border-b border-slate-100 truncate">
                  {userEmail}
                </div>
              )}
              <button
                type="button"
                onClick={openSettings}
                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Settings className="w-4 h-4" />
                Settings
              </button>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors w-full text-left"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </OnboardingShell>
  );
}

export default function TeamOnboardingPage() {
  return (
    <Suspense
      fallback={
        <OnboardingShell
          currentStep="team"
          title="Set up your team"
          subtitle="Name your team and invite members to get started."
        >
          <div className="flex min-h-[320px] items-center justify-center">
            <div className="space-y-3 text-center">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-emerald-500" />
              <p className="text-sm text-slate-500">Setting up your team...</p>
            </div>
          </div>
        </OnboardingShell>
      }
    >
      <TeamOnboardingContent />
    </Suspense>
  );
}
