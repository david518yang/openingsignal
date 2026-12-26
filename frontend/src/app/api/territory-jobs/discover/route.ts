import { NextRequest, NextResponse } from "next/server";
import { zipsOutsidePlanResponse } from "@/lib/plan-lead-scope";
import { zipInScope } from "@/lib/plan-zip-scope";
import {
  authenticateTerritoryRequest,
  getDiscoverEndpointCandidates,
  normalizeZipcodes,
  postToModalWithCandidates,
} from "../_lib";
import { serverFailure } from "@/lib/server-failure";

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateTerritoryRequest(request);

    if (!auth.ok) return auth.response;

    const payload = (await request.json().catch(() => null)) as
      | Record<string, unknown>
      | null;

    if (!payload) {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const requestedZips = normalizeZipcodes(
      payload.zipcodes ?? payload.zip_codes ?? payload.zipCodes
    );

    const zipcodes = requestedZips.filter((zip) => zipInScope(auth.zipScope, zip));

    if (requestedZips.length > 0 && zipcodes.length === 0) return zipsOutsidePlanResponse();

    if (zipcodes.length === 0) {
      return NextResponse.json({ error: "zipcodes is required" }, { status: 400 });
    }

    const userId = payload.user_id ?? payload.userId ?? auth.userId;

    if (userId !== auth.userId) {
      return NextResponse.json(
        { error: "user_id does not match authenticated user" },
        { status: 403 }
      );
    }

    const modalResult = await postToModalWithCandidates(
      getDiscoverEndpointCandidates(),
      {
        zipcodes,
        user_id: auth.userId,
      }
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
    return serverFailure("territory-jobs/discover:", error, "We could not start the search. Please try again.");
  }
}
