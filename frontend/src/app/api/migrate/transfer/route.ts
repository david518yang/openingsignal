import { NextRequest, NextResponse } from "next/server";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import {
  buildToastMigrationProfileUpdates,
  buildToastMigrationSourceRelease,
  escapeIlikeExact,
  isToastMigrationSourceEmail,
  normalizeToastMigrationEmail,
  pickToastMigrationSourceProfile,
  toastTransferAlreadyApplied,
  toastTransferGrantsMapAccess,
  TOAST_MIGRATION_PROFILE_SELECT,
  TOAST_MIGRATION_TRANSFER_ERROR,
  type ToastMigrationProfile,
} from "@/lib/toast-migration-transfer";

export const runtime = "nodejs";

function noMatchResponse() {
  return NextResponse.json(
    { error: TOAST_MIGRATION_TRANSFER_ERROR },
    { status: 404 }
  );
}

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
    const submittedEmail = normalizeToastMigrationEmail(
      body && typeof body === "object"
        ? (body as { email?: unknown }).email
        : null
    );

    if (!isToastMigrationSourceEmail(submittedEmail)) {
      return noMatchResponse();
    }

    const serviceClient = createServiceRoleClient();
    const nowIso = new Date().toISOString();

    const { data: destinationRow, error: destinationError } = await serviceClient
      .from("profiles")
      .select(TOAST_MIGRATION_PROFILE_SELECT)
      .eq("user_id", user.id)
      .maybeSingle();

    if (destinationError) {
      console.error("Toast transfer destination lookup failed:", destinationError);
      return NextResponse.json(
        { error: "Couldn't transfer your subscription. Try again." },
        { status: 500 }
      );
    }

    const destination = (destinationRow ?? null) as ToastMigrationProfile | null;

    const { data: sourceRows, error: sourceError } = await serviceClient
      .from("profiles")
      .select(TOAST_MIGRATION_PROFILE_SELECT)
      .ilike("email", escapeIlikeExact(submittedEmail));

    if (sourceError) {
      console.error("Toast transfer source lookup failed:", sourceError);
      return NextResponse.json(
        { error: "Couldn't transfer your subscription. Try again." },
        { status: 500 }
      );
    }

    const source = pickToastMigrationSourceProfile(
      (Array.isArray(sourceRows) ? sourceRows : []) as ToastMigrationProfile[],
      user.id
    );

    if (!source?.user_id) {
      return noMatchResponse();
    }

    const current: ToastMigrationProfile = {
      ...(destination ?? {}),
      user_id: destination?.user_id ?? user.id,
    };

    if (toastTransferAlreadyApplied(current, source)) {
      if (!current.map_access_granted_at) {
        const { error: grantError } = await serviceClient
          .from("profiles")
          .update({
            map_access_granted_at: nowIso,
          })
          .eq("user_id", user.id);

        if (grantError) {
          console.error("Toast transfer map grant failed:", grantError);
          return NextResponse.json(
            { error: "Couldn't transfer your subscription. Try again." },
            { status: 500 }
          );
        }
      }

      return NextResponse.json({ success: true, redirect: "/restaurantmap" });
    }

    const copied = buildToastMigrationProfileUpdates(source, nowIso);
    if (!toastTransferGrantsMapAccess(copied)) {
      return noMatchResponse();
    }

    const { error: copyError } = await serviceClient
      .from("profiles")
      .update(copied)
      .eq("user_id", user.id);

    if (copyError) {
      console.error("Toast transfer copy failed:", copyError);
      return NextResponse.json(
        { error: "Couldn't transfer your subscription. Try again." },
        { status: 500 }
      );
    }

    if (source.user_id !== user.id) {
      const { error: releaseError } = await serviceClient
        .from("profiles")
        .update(buildToastMigrationSourceRelease(copied))
        .eq("user_id", source.user_id);

      if (releaseError) {
        console.warn("Toast transfer could not release the old profile:", releaseError);
      }
    }

    return NextResponse.json({ success: true, redirect: "/restaurantmap" });
  } catch (error) {
    console.error("Toast transfer failed:", error);
    return NextResponse.json(
      { error: "Couldn't transfer your subscription. Try again." },
      { status: 500 }
    );
  }
}
