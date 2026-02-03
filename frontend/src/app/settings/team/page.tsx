"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Users,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  Edit2,
  CreditCard,
} from "lucide-react";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";

export default function TeamManagementPage() {
  const router = useRouter();
  const { user, isLoaded, teamInfo, refreshTeamInfo } = usePaidStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [removingMember, setRemovingMember] = useState<string | null>(null);

  useEffect(() => {
    if (teamInfo?.name) {
      setTeamName(teamInfo.name);
    }
  }, [teamInfo?.name]);

  // Redirect if not team owner
  useEffect(() => {
    if (isLoaded && (!teamInfo || !teamInfo.isOwner)) {
      router.replace("/settings");
    }
  }, [isLoaded, teamInfo, router]);

  const copyInviteLink = async () => {
    if (teamInfo?.inviteUrl) {
      await navigator.clipboard.writeText(teamInfo.inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const regenerateInviteCode = async () => {
    if (!confirm("This will invalidate the current invite link. Are you sure?")) {
      return;
    }

    setLoading(true);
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
        setError("Please sign in");
        return;
      }

      const response = await fetch("/api/teams/invite-code", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (!response.ok) {
        const data = await response.json();
        setError(data.error || "Failed to regenerate invite code");
        return;
      }

      await refreshTeamInfo();
    } catch (err) {
      setError("An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const updateTeamName = async () => {
    if (!teamName.trim()) {
      setError("Team name cannot be empty");
      return;
    }

    setLoading(true);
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
        setError("Please sign in");
        return;
      }

      const response = await fetch("/api/teams/settings", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: teamName.trim() }),
      });

      if (!response.ok) {
        const data = await response.json();
        setError(data.error || "Failed to update team name");
        return;
      }

      setEditingName(false);
      await refreshTeamInfo();
    } catch (err) {
      setError("An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const toggleOwnerSeat = async () => {
    setLoading(true);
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
        setError("Please sign in");
        return;
      }

      const response = await fetch("/api/teams/settings", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ownerUsesSeat: !teamInfo?.ownerUsesSeat }),
      });

      if (!response.ok) {
        const data = await response.json();
        setError(data.error || "Failed to update setting");
        return;
      }

      await refreshTeamInfo();
    } catch (err) {
      setError("An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const removeMember = async (memberId: string) => {
    if (!confirm("Remove this team member?")) {
      return;
    }

    setRemovingMember(memberId);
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
        setError("Please sign in");
        return;
      }

      const response = await fetch(`/api/teams/members/${memberId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (!response.ok) {
        const data = await response.json();
        setError(data.error || "Failed to remove member");
        return;
      }

      await refreshTeamInfo();
    } catch (err) {
      setError("An error occurred");
    } finally {
      setRemovingMember(null);
    }
  };

  const handleManageBilling = async () => {
    setLoading(true);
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
        setError("Please sign in");
        return;
      }

      const response = await fetch("/api/stripe/create-portal-session", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ return_url: window.location.href }),
      });

      if (!response.ok) {
        const data = await response.json();
        setError(data.error || "Failed to open billing portal");
        return;
      }

      const { url } = await response.json();
      if (url) {
        window.location.href = url;
      }
    } catch (err) {
      setError("An error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[#d4d7dd] flex items-center justify-center">
        Loading...
      </div>
    );
  }

  if (!teamInfo?.isOwner) {
    return null; // Will redirect
  }

  const seatPercentage = (teamInfo.seatsUsed / teamInfo.seatCount) * 100;

  // Filter out owner from member list
  const members = teamInfo.members?.filter((m) => m.user_id !== user?.id) || [];

  return (
    <div className="min-h-screen bg-[#d4d7dd]">
      {/* Header */}
      <header className="fixed z-50 top-0 left-0 right-0 pt-10 pb-6 px-6 sm:px-12">
        <div className="w-full max-w-7xl mx-auto relative">
          <div className="relative flex items-center justify-between">
            <Link
              href="/"
              className="text-2xl font-bold tracking-tight text-slate-900 transition-all duration-300 hover:opacity-80"
            >
              OpeningSignal
            </Link>
            <div className="flex items-center gap-8">
              <Link
                href="/settings"
                className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900"
              >
                Settings
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="px-4 pt-32 pb-16">
        <div className="mx-auto max-w-2xl">
          <Link
            href="/settings"
            className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900 mb-4"
          >
            <ArrowLeft size={16} />
            Back to Settings
          </Link>

          <h1 className="text-3xl font-bold text-slate-900">Team Management</h1>
          <p className="mt-2 text-muted-foreground">
            Manage your team members and settings
          </p>

          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="mt-8 space-y-6">
            {/* Team Name Section */}
            <div className="rounded-xl border border-border bg-white/80 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <Users className="h-5 w-5 text-slate-600" />
                  <h2 className="text-lg font-semibold text-slate-900">
                    Team Name
                  </h2>
                </div>
                {!editingName && (
                  <button
                    onClick={() => setEditingName(true)}
                    className="p-2 rounded-md hover:bg-slate-100 transition-colors"
                  >
                    <Edit2 className="h-4 w-4 text-slate-500" />
                  </button>
                )}
              </div>
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    onClick={updateTeamName}
                    disabled={loading}
                    className="rounded-lg bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2563eb] disabled:opacity-50"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => {
                      setEditingName(false);
                      setTeamName(teamInfo.name);
                    }}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <p className="text-slate-900 font-medium">{teamInfo.name}</p>
              )}
            </div>

            {/* Seats Section */}
            <div className="rounded-xl border border-border bg-white/80 p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                Seats
              </h2>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-600">
                      {teamInfo.seatsUsed} of {teamInfo.seatCount} seats claimed
                    </span>
                    <span className="text-slate-500">
                      {teamInfo.seatsAvailable} available
                    </span>
                  </div>
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#3B82F6] transition-all duration-300"
                      style={{ width: `${Math.min(100, seatPercentage)}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div>
                    <label className="text-sm font-medium text-slate-700">
                      Use one seat for my account
                    </label>
                    <p className="text-xs text-slate-500">
                      {teamInfo.ownerUsesSeat
                        ? "You count toward the seat limit"
                        : "You're admin-only, all seats are for team members"}
                    </p>
                  </div>
                  <button
                    onClick={toggleOwnerSeat}
                    disabled={loading}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      teamInfo.ownerUsesSeat ? "bg-[#3B82F6]" : "bg-slate-300"
                    } disabled:opacity-50`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        teamInfo.ownerUsesSeat
                          ? "translate-x-6"
                          : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                <button
                  onClick={handleManageBilling}
                  disabled={loading}
                  className="inline-flex items-center gap-2 text-sm text-[#3B82F6] hover:underline disabled:opacity-50"
                >
                  <CreditCard size={14} />
                  Change seat count in billing portal
                </button>
              </div>
            </div>

            {/* Invite Link Section */}
            <div className="rounded-xl border border-border bg-white/80 p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                Invite Link
              </h2>
              <p className="text-sm text-slate-600 mb-4">
                Share this link with your team members:
              </p>
              <div className="flex items-center gap-2 mb-4">
                <code className="flex-1 font-mono text-sm text-slate-700 bg-slate-100 px-3 py-2 rounded-lg truncate">
                  {teamInfo.inviteUrl}
                </code>
                <button
                  onClick={copyInviteLink}
                  className="p-2 rounded-md hover:bg-slate-100 transition-colors"
                  title="Copy link"
                >
                  {copied ? (
                    <Check className="h-5 w-5 text-green-500" />
                  ) : (
                    <Copy className="h-5 w-5 text-slate-500" />
                  )}
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  {teamInfo.seatsAvailable} seat
                  {teamInfo.seatsAvailable !== 1 ? "s" : ""} available
                </span>
                <button
                  onClick={regenerateInviteCode}
                  disabled={loading}
                  className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900 disabled:opacity-50"
                >
                  <RefreshCw
                    size={14}
                    className={loading ? "animate-spin" : ""}
                  />
                  Regenerate link
                </button>
              </div>
            </div>

            {/* Members Section */}
            <div className="rounded-xl border border-border bg-white/80 p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                Team Members
              </h2>
              {members.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No team members yet. Share your invite link to add members.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {members.map((member) => (
                    <li
                      key={member.user_id}
                      className="flex items-center justify-between py-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {member.email}
                        </p>
                        <p className="text-xs text-slate-500">
                          Joined{" "}
                          {new Date(member.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        onClick={() => removeMember(member.user_id)}
                        disabled={removingMember === member.user_id}
                        className="p-2 rounded-md hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors disabled:opacity-50"
                        title="Remove member"
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
