import type { Restaurant } from "@/lib/api";

export type TimelinePreviewLead = {
  key: string;
  label: string;
  note: string;
  restaurant: Restaurant;
};

function lead(
  key: string,
  label: string,
  note: string,
  restaurant: Omit<Restaurant, "id"> & { id?: Restaurant["id"] }
): TimelinePreviewLead {
  return {
    key,
    label,
    note,
    restaurant: { id: key, ...restaurant },
  };
}

export const TIMELINE_PREVIEW_LEADS: TimelinePreviewLead[] = [
  lead(
    "mixed-ca",
    "Mixed CA pre-open",
    "Est. opening + pending Type 41 ABC + business license — the row the compacted rail used to squash.",
    {
      restaurant_name: "Gaburi Chicken",
      city: "Huntington Beach",
      state: "CA",
      operational_status: "imminent",
      estimated_opening_start: "2026-08-21",
      opening_estimate_method: "mixed_signals",
      evidence: {
        abc_licenses: {
          file_number: "679342",
          license_type_label: "Type 41 On-Sale Beer & Wine restaurant (Type 41)",
          status: "Pending",
          applied_date: "2026-08-17",
        },
        business_license: {
          license_number: "A325064",
          business_type: "Standard Business",
          issue_date: "2026-04-19",
        },
      },
    }
  ),
  lead(
    "nashville-permit",
    "Nashville building permit",
    "PascalCase Socrata row: Permit__, Const_Cost, Permit_Subtype_Description, Purpose.",
    {
      restaurant_name: "Nothing Bundt Cakes",
      city: "Nashville",
      state: "TN",
      operational_status: "pre_open",
      evidence: {
        nashville_building_permits_issued: {
          Permit__: "2026039776",
          Date_Issued: 1786510800000,
          Const_Cost: 96000,
          Purpose:
            "to finish out space in existing building for nothing bundt cakes to include new demising wall, interior partitions, doors, hvac, electrical, and plumbing work.",
          Permit_Type_Description: "Building Commercial - Tenant Finish Out",
          Permit_Subtype_Description: "Restaurant (Take Out)",
          source_event_date: "2026-08-12T05:00:00+00:00",
          source_url: "https://epermits.nashville.gov/",
          agency: "Building Department",
        },
      },
    }
  ),
  lead(
    "nashville-trade",
    "Nashville trade permit",
    "Electrical tenant finish with contract value and a human permit subtype.",
    {
      restaurant_name: "Amorino Gelato",
      city: "Nashville",
      state: "TN",
      operational_status: "pre_open",
      evidence: {
        nashville_trade_permits: {
          Permit__: "2026050750",
          Case_Status: "ISSUED",
          Date_Issued: 1781618404683,
          Contract_Value: 50000,
          Purpose:
            "To establish a take out restaurant in existing tenant space and build out 1,478 SF.",
          Permit_Type_Description: "Electrical Permit",
          Permit_Subtype_Description: "Full Electrical Permit",
          source_event_date: "2026-06-16",
          source_url: "https://epermits.nashville.gov/",
        },
      },
    }
  ),
  lead(
    "tabc",
    "TABC Accela application",
    "Space-separated Accela keys: record number, rlps record type, date.",
    {
      restaurant_name: "PennePazze",
      city: "Nashville",
      state: "TN",
      operational_status: "pre_open",
      evidence: {
        tabc_accela_applications: {
          "record number": "LBDRST-DAV-2600172",
          "record status": "Active",
          "rlps record type": "Restaurant License",
          "dba/business name": "PennePazze",
          date: "06/12/2026",
          source_event_date: "2026-06-12",
          source_url:
            "https://aca-prod.accela.com/TABC/Cap/CapDetail.aspx?Module=TNABC",
        },
      },
    }
  ),
  lead(
    "tn-abc",
    "Tennessee ABC (RLPS)",
    "camelCase license_rows envelope: licenseNumber, licenseType, issueDate.",
    {
      restaurant_name: "Eko African Restaurant",
      city: "Nashville",
      state: "TN",
      operational_status: "recent_open",
      evidence: {
        tn_abc_rlps_licenses: {
          license_rows: [
            {
              dba: "Eko African Restaurant",
              licenseNumber: "LBDRST-DAV-2600239",
              licenseStatus: "Active",
              licenseType: "Liquor by the Drink",
              licenseSubType: "Restaurant",
              issueDate: "2026-08-13T10:12:42.77",
            },
          ],
          source_url: "https://rlpsmobile.abc.tn.gov/LicenseSearch/LicenseSearchIndex",
        },
      },
    }
  ),
  lead(
    "energov-planning",
    "EnerGov planning CUP",
    "Tyler Self-Service wraps the case in plans[].",
    {
      restaurant_name: "Park Avenue Kitchen",
      city: "Tustin",
      state: "CA",
      operational_status: "pre_open",
      evidence: {
        planning: {
          plans: [
            {
              status: "Submitted",
              case_type: "Conditional Use Permit",
              apply_date: "2026-08-05",
              case_number: "CUP-2026-0024",
              description:
                "Conditional Use Permit for a Type 41 ABC License at 2493 Park Avenue.",
              source_event_date: "2026-08-05",
              detail_url:
                "https://tustinca-energovpub.tylerhost.net/apps/SelfService#/plan/ab6dc530",
            },
          ],
        },
      },
    }
  ),
  lead(
    "health-plan-check",
    "LA County food plan check",
    "Health department plan check with case number and approval status.",
    {
      restaurant_name: "Starbucks Telegraph",
      city: "Commerce",
      state: "CA",
      operational_status: "pre_open",
      evidence: {
        la_county_dph_food_plan_check: {
          status: "FINAL REINSPECTION STATUS: APPROVED",
          case_number: "SR0412313",
          description: "Plan check and final inspection for Starbucks restaurant.",
          issue_date: "2025-07-15",
          final_date: "2025-09-09",
          source_event_date: "2025-09-09",
        },
      },
    }
  ),
  lead(
    "sos-health",
    "SOS filing + health permit",
    "Hand-written CA SOS extractor plus a dated health inspection.",
    {
      restaurant_name: "Dutchess Donuts",
      city: "Healdsburg",
      state: "CA",
      operational_status: "pre_open",
      evidence: {
        ca_sos: {
          found: true,
          status: "Active",
          initial_filing_date: "2026-03-04",
        },
        health_inspection: {
          inspections: [
            {
              inspection_date: "2026-06-11",
              inspection_type: "ROUTINE",
              grade: "A",
              status: "Complete",
            },
          ],
        },
      },
    }
  ),
];
