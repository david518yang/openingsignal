import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { serverFailure } from "@/lib/server-failure";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();
    const { saved } = body;

    if (typeof saved !== "boolean") {
      return NextResponse.json(
        { error: "saved must be a boolean" },
        { status: 400 }
      );
    }

    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    const supabase = createServerClient(token);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized - please sign in" },
        { status: 401 }
      );
    }

    if (!saved) {
      const { error: deleteError } = await supabase
        .from("user_saved_restaurants")
        .delete()
        .eq("user_id", user.id)
        .eq("restaurant_id", id);

      if (deleteError) {
        return serverFailure("restaurants/[id]/saved:", deleteError, "We could not save this lead. Please try again.");
      }

      return NextResponse.json({
        id,
        saved: false,
        saved_at: null,
      });
    }

    const { data, error: upsertError } = await supabase
      .from("user_saved_restaurants")
      .upsert(
        {
          user_id: user.id,
          restaurant_id: id,
        },
        { onConflict: "user_id,restaurant_id" }
      )
      .select("created_at")
      .single();

    if (upsertError) {
      return serverFailure("restaurants/[id]/saved:", upsertError, "We could not save this lead. Please try again.");
    }

    return NextResponse.json({
      id,
      saved: true,
      saved_at: data?.created_at ?? new Date().toISOString(),
    });
  } catch (e) {
    return serverFailure("restaurants/[id]/saved:", e, "We could not save this lead. Please try again.");
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    const supabase = createServerClient(token);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({
        id,
        saved: false,
        saved_at: null,
      });
    }

    const { data, error } = await supabase
      .from("user_saved_restaurants")
      .select("created_at")
      .eq("user_id", user.id)
      .eq("restaurant_id", id)
      .single();

    if (error && error.code !== "PGRST116") {
      return serverFailure("restaurants/[id]/saved:", error, "We could not load your saved leads. Please try again.");
    }

    return NextResponse.json({
      id,
      saved: Boolean(data?.created_at),
      saved_at: data?.created_at ?? null,
    });
  } catch (e) {
    return serverFailure("restaurants/[id]/saved:", e, "We could not load your saved leads. Please try again.");
  }
}
