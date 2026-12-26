import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { isValidPipelineStage, PipelineStage } from "@/types/pipeline";
import { serverFailure } from "@/lib/server-failure";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { pipeline_stage } = body;

    if (!pipeline_stage) {
      return NextResponse.json(
        { error: "pipeline_stage is required" },
        { status: 400 }
      );
    }

    if (!isValidPipelineStage(pipeline_stage)) {
      return NextResponse.json(
        { error: "Invalid pipeline_stage value" },
        { status: 400 }
      );
    }

    // Get auth token from header
    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    const supabase = createServerClient(token);

    // Verify user authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized - please sign in" },
        { status: 401 }
      );
    }

    // If stage is 'new', delete the row (revert to default)
    if (pipeline_stage === 'new') {
      const { error: deleteError } = await supabase
        .from('user_restaurant_pipeline')
        .delete()
        .eq('user_id', user.id)
        .eq('restaurant_id', id);

      if (deleteError) {
        return serverFailure("Failed to delete pipeline entry:", deleteError, "We could not save the stage. Please try again.");
      }
    } else {
      // Upsert the row for non-'new' stages
      const { error: upsertError } = await supabase
        .from('user_restaurant_pipeline')
        .upsert({
          user_id: user.id,
          restaurant_id: id,
          pipeline_stage: pipeline_stage as PipelineStage,
          updated_at: new Date().toISOString()
        }, { onConflict: 'user_id,restaurant_id' });

      if (upsertError) {
        return serverFailure("Failed to upsert pipeline stage:", upsertError, "We could not save the stage. Please try again.");
      }
    }

    // Return the updated state
    return NextResponse.json({
      id,
      pipeline_stage,
      pipeline_stage_updated_at: new Date().toISOString()
    });
  } catch (e) {
    return serverFailure("Pipeline update error:", e, "We could not save the stage. Please try again.");
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Get auth token from header
    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    const supabase = createServerClient(token);

    // Verify user authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      // Return default 'new' status for unauthenticated users
      return NextResponse.json({
        id,
        pipeline_stage: 'new',
        pipeline_stage_updated_at: null
      });
    }

    // Fetch user's pipeline status for this restaurant
    const { data, error } = await supabase
      .from('user_restaurant_pipeline')
      .select('pipeline_stage, updated_at')
      .eq('user_id', user.id)
      .eq('restaurant_id', id)
      .single();

    if (error && error.code !== 'PGRST116') {
      // PGRST116 = no rows returned (which is fine - means 'new')
      return serverFailure("restaurants/[id]/pipeline:", error, "We could not load the stage. Please try again.");
    }

    return NextResponse.json({
      id,
      pipeline_stage: data?.pipeline_stage ?? 'new',
      pipeline_stage_updated_at: data?.updated_at ?? null
    });
  } catch (e) {
    return serverFailure("restaurants/[id]/pipeline:", e, "We could not load the stage. Please try again.");
  }
}
