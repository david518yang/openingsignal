import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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
        return NextResponse.json(
          { error: deleteError.message },
          { status: 500 }
        );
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
      return NextResponse.json({ error: upsertError.message }, { status: 500 });
    }

    return NextResponse.json({
      id,
      saved: true,
      saved_at: data?.created_at ?? new Date().toISOString(),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      id,
      saved: Boolean(data?.created_at),
      saved_at: data?.created_at ?? null,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
