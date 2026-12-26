import { NextRequest, NextResponse } from "next/server";
import { zipsOutsidePlanResponse } from "@/lib/plan-lead-scope";
import { zipInScope } from "@/lib/plan-zip-scope";
import {
  authenticateTerritoryRequest,
  getStartEndpointCandidates,
  normalizeZipcodes,
  postToModalWithCandidates,
} from "../_lib";
import { serverFailure } from "@/lib/server-failure";

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateTerritoryRequest(request);

    if (!auth.ok) return auth.response;

    const body = (await request.json().catch(() => null)) as
      | Record<string, unknown>
      | null;

    if (!body) {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const forceRefresh =
      typeof body.force_refresh === "boolean"
        ? body.force_refresh
        : false;

    const jobId = String(body.job_id || "").trim();
    const userId = body.user_id ?? body.userId ?? auth.userId;

    if (userId !== auth.userId) {
      return NextResponse.json(
        { error: "user_id does not match authenticated user" },
        { status: 403 }
      );
    }

    const requestedZips = normalizeZipcodes(
      body.zipcodes ?? body.zip_codes ?? body.zipCodes
    );

    const zipcodes = requestedZips.filter((zip) => zipInScope(auth.zipScope, zip));

    if (requestedZips.length > 0 && zipcodes.length === 0) return zipsOutsidePlanResponse();

    if (!jobId && zipcodes.length === 0) {
      return NextResponse.json(
        { error: "Either job_id or zipcodes is required" },
        { status: 400 }
      );
    }

    const startPayload = jobId
      ? {
          job_id: jobId,
          force_refresh: forceRefresh,
        }
      : {
          zipcodes,
          user_id: auth.userId,
          force_refresh: forceRefresh,
        };

    const modalResult = await postToModalWithCandidates(
      getStartEndpointCandidates(),
      startPayload
    );

    if (!modalResult.ok) return modalResult.response;

    if (
      typeof modalResult.data !== "object" ||
      modalResult.data === null ||
      !("job_id" in modalResult.data)
    ) {
      return NextResponse.json(
        { error: "Invalid response from Modal backend: missing job_id" },
        { status: 502 }
      );
    }

    return NextResponse.json(modalResult.data);
  } catch (error) {
    return serverFailure("territory-jobs/start:", error, "We could not start the job. Please try again.");
  }
}
