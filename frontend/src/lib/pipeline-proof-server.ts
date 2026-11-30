import "server-only";
import { createServiceRoleClient } from "@/lib/supabase-server";
import {
  summarizePipelineProof,
  type PipelineProof,
  type PipelineRow,
} from "@/lib/pipeline-proof";

const PAGE_SIZE = 1000;

/** Reads prod once per revalidate window. Returns undefined on any failure. */
export async function loadPipelineProof(): Promise<PipelineProof | undefined> {
  try {
    const supabase = createServiceRoleClient();

    const { data: internal, error: internalError } = await supabase
      .from("profiles")
      .select("user_id")
      .eq("is_internal", true);

    if (internalError) throw internalError;

    const rows: PipelineRow[] = [];

    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("user_restaurant_pipeline")
        .select("user_id, pipeline_stage")
        .range(from, from + PAGE_SIZE - 1);

      if (error) throw error;
      rows.push(...((data ?? []) as PipelineRow[]));

      if (!data || data.length < PAGE_SIZE) break;
    }

    const internalIds = new Set(
      (internal ?? []).map((row: { user_id: string | null }) => String(row.user_id)),
    );

    return summarizePipelineProof(rows, internalIds, new Date());
  } catch (error) {
    console.error("pipeline proof load failed:", error);

    return undefined;
  }
}
