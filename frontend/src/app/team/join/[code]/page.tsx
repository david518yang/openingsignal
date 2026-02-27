"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { Users, Check, X, ArrowRight } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase-client";

interface TeamPreview {
  id: string;
  name: string;
  seatCount: number;
  seatsAvailable: number;
  isFull: boolean;
}

export default function JoinTeamPage() {
  const router = useRouter();
  const params = useParams();
  const code = params.code as string;

  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");
  const [team, setTeam] = useState<TeamPreview | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const fetchTeamInfo = async () => {
      try {
        // Check if user is logged in
        const supabase = getSupabaseClient();
        if (supabase) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          setIsLoggedIn(!!session);
        } else {
          setIsLoggedIn(false);
        }

        // Fetch team info by team ID
        const response = await fetch(`/api/teams/join?id=${code}`);

        if (!response.ok) {
          if (response.status === 404) {
            setError("This invite link is invalid or has expired.");
          } else {
            const data = await response.json();
            setError(data.error || "Failed to load team info");
          }
          return;
        }

        const data = await response.json();
        setTeam(data.team);
      } catch {
        setError("Failed to load team info");
      } finally {
        setLoading(false);
      }
    };

    fetchTeamInfo();
  }, [code]);

  const handleJoinTeam = async () => {
    setJoining(true);
    setError("");

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError("Configuration error");
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        // Redirect to sign up with team code
        router.push(`/sign-up?team=${code}`);
        return;
      }

      const response = await fetch("/api/teams/join", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ teamId: code }),
      });

      if (!response.ok) {
        const data = await response.json();
        setError(data.error || "Failed to join team");
        return;
      }

      setSuccess(true);

      // Redirect to onboarding after short delay
      setTimeout(() => {
        router.push("/onboarding/territory");
      }, 2000);
    } catch {
      setError("An error occurred");
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#d4d7dd] flex items-center justify-center">
        <div className="animate-pulse text-slate-600">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#d4d7dd] flex flex-col">
      {/* Header */}
      <header className="fixed z-50 top-0 left-0 right-0 pt-10 pb-6 px-6 sm:px-12">
        <div className="w-full max-w-7xl mx-auto">
          <Link
            href="/"
            className="text-2xl font-bold tracking-tight text-slate-900 transition-all duration-300 hover:opacity-80"
          >
            OpeningSignal
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-32">
        <div className="w-full max-w-md">
          <div className="rounded-xl border border-border bg-white/90 p-8 shadow-lg">
            {success ? (
              <div className="text-center">
                <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mb-4">
                  <Check className="w-6 h-6 text-emerald-600" />
                </div>
                <h1 className="text-2xl font-bold text-slate-900 mb-2">
                  Welcome to the team!
                </h1>
                <p className="text-slate-600 mb-4">
                  You&apos;ve successfully joined {team?.name}
                </p>
                <p className="text-sm text-slate-500">Redirecting you now...</p>
              </div>
            ) : error && !team ? (
              <div className="text-center">
                <div className="mx-auto w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mb-4">
                  <X className="w-6 h-6 text-red-600" />
                </div>
                <h1 className="text-2xl font-bold text-slate-900 mb-2">
                  Invalid Invite
                </h1>
                <p className="text-slate-600 mb-6">{error}</p>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-6 py-3 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#2563eb]"
                >
                  Go to Homepage
                </Link>
              </div>
            ) : team?.isFull ? (
              <div className="text-center">
                <div className="mx-auto w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center mb-4">
                  <Users className="w-6 h-6 text-amber-600" />
                </div>
                <h1 className="text-2xl font-bold text-slate-900 mb-2">
                  Team is Full
                </h1>
                <p className="text-slate-600 mb-2">
                  Join <span className="font-semibold">{team?.name}</span>
                </p>
                <p className="text-slate-500 text-sm mb-6">
                  No seats available - contact your team admin to add more
                  seats.
                </p>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-6 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Go to Homepage
                </Link>
              </div>
            ) : (
              <div className="text-center">
                <div className="mx-auto w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center mb-4">
                  <Users className="w-6 h-6 text-blue-600" />
                </div>
                <h1 className="text-2xl font-bold text-slate-900 mb-2">
                  Join Team
                </h1>
                <p className="text-slate-600 mb-2">
                  You&apos;ve been invited to join
                </p>
                <p className="text-xl font-semibold text-slate-900 mb-4">
                  {team?.name}
                </p>

                <div className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-sm font-medium text-emerald-700 mb-6">
                  {team?.seatsAvailable} seat
                  {team?.seatsAvailable !== 1 ? "s" : ""} available
                </div>

                {error && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    {error}
                  </div>
                )}

                {isLoggedIn ? (
                  <button
                    onClick={handleJoinTeam}
                    disabled={joining}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-6 py-3 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#2563eb] disabled:opacity-50 disabled:hover:translate-y-0"
                  >
                    {joining ? "Joining..." : "Join Team"}
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <div className="space-y-3">
                    <Link
                      href={`/sign-up?team=${code}`}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B82F6] px-6 py-3 text-sm font-semibold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#2563eb]"
                    >
                      Sign up to join
                      <ArrowRight size={16} />
                    </Link>
                    <p className="text-sm text-slate-500">
                      Already have an account?{" "}
                      <Link
                        href={`/sign-in?redirect=/team/join/${code}`}
                        className="text-[#3B82F6] hover:underline"
                      >
                        Sign in
                      </Link>
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
