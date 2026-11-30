import { NextRequest, NextResponse } from "next/server";
import Mixpanel from "mixpanel";
import { trackServerEvent } from "@/lib/mixpanel-server";
import { createServerClient } from "@/lib/supabase-server";
import { render } from "@react-email/components";
import { getResendClient } from "@/lib/resend";
import TeamInvite from "@/emails/team-invite";

export const runtime = "nodejs";

const mixpanelServerToken =
  process.env.MIXPANEL_TOKEN || process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;

const mixpanelServer = mixpanelServerToken
  ? Mixpanel.init(mixpanelServerToken)
  : null;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");

    if (!authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.replace("Bearer ", "");
    const supabase = createServerClient(token);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const teamName = typeof body.teamName === "string" ? body.teamName.trim() : "";
    const emails: string[] = Array.isArray(body.emails) ? body.emails : [];
    const ownerUsesSeat = typeof body.ownerUsesSeat === "boolean" ? body.ownerUsesSeat : true;

    if (!teamName) {
      return NextResponse.json({ error: "Team name is required" }, { status: 400 });
    }

    // Verify user owns a team
    const { data: team, error: teamError } = await supabase
      .from("teams")
      .select("id, owner_id, seat_count")
      .eq("owner_id", user.id)
      .single();

    if (teamError || !team) {
      return NextResponse.json(
        { error: "You don't own a team" },
        { status: 403 }
      );
    }

    // Update team name and owner_uses_seat
    const { error: updateError } = await supabase
      .from("teams")
      .update({ name: teamName, owner_uses_seat: ownerUsesSeat })
      .eq("id", team.id);

    if (updateError) {
      console.error("Error updating team:", updateError);

      return NextResponse.json(
        { error: "Failed to update team" },
        { status: 500 }
      );
    }

    // Count current members (excluding owner)
    const { count: memberCount } = await supabase
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("team_id", team.id)
      .neq("user_id", team.owner_id);

    const membersCount = memberCount || 0;
    const seatsUsed = membersCount + (ownerUsesSeat ? 1 : 0);
    const seatsAvailable = team.seat_count - seatsUsed;

    // Validate email count
    if (emails.length > seatsAvailable) {
      return NextResponse.json(
        { error: `Too many emails. Only ${seatsAvailable} seats available.` },
        { status: 400 }
      );
    }

    // Validate each email
    for (const email of emails) {
      if (!EMAIL_REGEX.test(email)) {
        return NextResponse.json(
          { error: `Invalid email: ${email}` },
          { status: 400 }
        );
      }
    }

    // Build join URL using team.id
    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      req.headers.get("origin") ||
      req.nextUrl.origin;

    const joinUrl = `${origin}/team/join/${team.id}`;

    // Send emails
    const resend = getResendClient();
    const fromAddress = process.env.RESEND_FROM_EMAIL || "OpeningSignal <onboarding@resend.dev>";
    let sent = 0;
    let failed = 0;

    for (const email of emails) {
      if (!resend) {
        console.warn(`Skipping team invite email to ${email} because RESEND_API_KEY is not set`);
        failed++;
        continue;
      }

      try {
        const emailHtml = await render(
          TeamInvite({
            adminEmail: user.email || "",
            teamName,
            joinUrl,
          })
        );

        await resend.emails.send({
          from: fromAddress,
          to: email,
          subject: `${user.email} invited you to join ${teamName} on OpeningSignal`,
          html: emailHtml,
        });
        sent++;
      } catch (emailError) {
        console.error(`Failed to send invite to ${email}:`, emailError);
        failed++;
      }
    }

    if (mixpanelServer) {
      await trackServerEvent(mixpanelServer, "Team Invites Sent", {
        distinct_id: user.id,
        team_id: team.id,
        team_name: teamName,
        invite_count: emails.length,
        sent,
        failed,
        owner_uses_seat: ownerUsesSeat,
      });
    }

    return NextResponse.json({
      success: true,
      sent,
      failed,
    });
  } catch (error) {
    console.error("Team invite error:", error);

    return NextResponse.json(
      { error: "Failed to send invites" },
      { status: 500 }
    );
  }
}
