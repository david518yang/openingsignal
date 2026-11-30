/**
 * Public proof numbers from user_restaurant_pipeline: what customers marked in
 * OpeningSignal. Self-reported, current stage only (the table keeps no history).
 *
 * - "lost" is left out: some users use it to dismiss leads, so it is not a deal count.
 * - Internal accounts are left out.
 */

export interface PipelineRow {
  user_id: string;
  pipeline_stage: string;
}

export interface PipelineProof {
  /** Customers who moved at least one lead past "new". */
  reps: number;
  /** Leads in contacted, engaged, meeting_set or won. */
  conversations: number;
  /** Leads in meeting_set or won. */
  meetings: number;
  won: number;
  asOf: string;
}

const WORKED = new Set(["contacted", "engaged", "meeting_set", "won"]);
const MEETING = new Set(["meeting_set", "won"]);

/** Below this many won deals the strip stays hidden. */
export const MIN_WON_TO_SHOW = 10;

export function summarizePipelineProof(
  rows: readonly PipelineRow[],
  internalUserIds: ReadonlySet<string>,
  now: Date,
): PipelineProof {
  const reps = new Set<string>();
  let conversations = 0;
  let meetings = 0;
  let won = 0;

  for (const row of rows) {
    if (internalUserIds.has(row.user_id)) continue;

    if (!WORKED.has(row.pipeline_stage)) continue;
    reps.add(row.user_id);
    conversations += 1;

    if (MEETING.has(row.pipeline_stage)) meetings += 1;

    if (row.pipeline_stage === "won") won += 1;
  }

  return {
    reps: reps.size,
    conversations,
    meetings,
    won,
    asOf: now.toISOString().slice(0, 10),
  };
}

export function shouldShowProof(proof: PipelineProof | undefined): proof is PipelineProof {
  return proof !== undefined && proof.won >= MIN_WON_TO_SHOW;
}
