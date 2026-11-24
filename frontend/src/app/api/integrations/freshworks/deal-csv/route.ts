import { NextRequest, NextResponse } from "next/server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { canonicalLead } from "@/lib/salesforce/lead";
import { CrmError, parseCrmExportBody } from "@/lib/salesforce/core";
import {
  FRESHWORKS_DEAL_LEAD_COLUMNS,
  freshworksDealCsv,
  freshworksDealFileName,
} from "@/lib/freshworks/deal-csv";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

/**
 * One lead as a Freshworks CRM (Freshsales) deal-import CSV. No CRM
 * connection is needed: the user imports the file under Deals > Import.
 * The lead loads under the caller's own JWT and plan check, the same
 * read the detail panel makes.
 */
export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new CrmError("invalid_request", "Provide a lead ID.");
    }
    const { leadId } = parseCrmExportBody(body);
    const loaded = await canonicalLead(
      request,
      leadId,
      requireRestaurantMapAccess,
      true,
      FRESHWORKS_DEAL_LEAD_COLUMNS,
    );
    if (loaded.response) return loaded.response;
    const lead = loaded.lead as Record<string, unknown>;
    return new NextResponse(freshworksDealCsv(lead), {
      status: 200,
      headers: {
        ...NO_STORE,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${freshworksDealFileName(lead)}"`,
      },
    });
  } catch (error) {
    const known = error instanceof CrmError;
    return NextResponse.json(
      {
        error: known ? error.message : "Could not build the Freshworks file.",
        code: known ? error.code : "export_unavailable",
      },
      { status: known ? error.status : 503, headers: NO_STORE },
    );
  }
}
