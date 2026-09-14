/** Shared list/detail columns. Every name here exists on both
 *  `restaurants_prod` and `retail_leads_prod` (707 / 635 DE). Coords are
 *  `latitude`/`longitude`. Do not add food-only columns such as
 *  `latest_official_filing_date` or `lead_status` to this list. */
const RESTAURANT_BASE_COLUMNS = [
  "id",
  "restaurant_name",
  "business_entity_name",
  "address",
  "city",
  "state",
  "zip_code",
  "latitude",
  "longitude",
  "address_details",
  "restaurant_type",
  "business_description",
  "business_type",
  "ownership_type",
  "business_model",
  "phone_numbers",
  "people",
  "emails",
  "created_at",
  "updated_at",
  "location_start_date",
  "opening_detected_at",
  "signals_updated_at",
  "analysis_generated_at",
  "operational_status",
  "analysis_pipeline_version",
  "tags",
  "signal_sos",
  "signal_health_inspection",
  "signal_abc_license",
  "signal_building_permit",
  "signal_business_license",
  "signal_grand_opening",
  "signal_web_presence",
  "signal_instagram",
  "signal_facebook",
  "signal_yelp",
  "signal_website",
  "lead_analysis_json",
  "opening_estimate_json",
  "industry_opportunities_json",
  // Display metadata (computed by lead_display_metadata.py)
  "display_tier",
  "display_priority",
  "display_badges",
  "display_metadata_at",
];

/** Columns the detail panel needs beyond the list card. Instagram lives on
 *  `restaurants_prod`, not in evidence — omitting `instagram_handle` made
 *  DetailPanelInstagram return null even when the handle was stored. */
const RESTAURANT_DETAIL_EXTRA_COLUMNS = [
  "instagram_handle",
  "instagram_url",
  "instagram_handle_source",
  "instagram_handle_verified_at",
];

export const RESTAURANT_LIST_COLUMNS = RESTAURANT_BASE_COLUMNS;
export const RESTAURANT_DETAIL_COLUMNS = [
  ...RESTAURANT_BASE_COLUMNS,
  ...RESTAURANT_DETAIL_EXTRA_COLUMNS,
];

export const RESTAURANT_LIST_SELECT = RESTAURANT_LIST_COLUMNS.join(", ");

export const RESTAURANT_PIN_SELECT = [
  "id",
  "restaurant_name",
  "business_entity_name",
  "address",
  "city",
  "state",
  "zip_code",
  "latitude",
  "longitude",
  "location_start_date",
  "created_at",
  "operational_status",
  "restaurant_type",
  "signal_sos",
  "signal_health_inspection",
  "signal_abc_license",
  "signal_building_permit",
  "signal_business_license",
  "signal_grand_opening",
  "signal_web_presence",
  "signal_instagram",
  "signal_facebook",
  "signal_yelp",
  "signal_website",
  "opening_estimate_json",
  // Needed by the residential filter, which is on by default. Without it a
  // pin carries no zoning and every residential lead stays on the map even
  // when the list has correctly hidden it.
  "address_details",
].join(", ");

export const RESTAURANT_DETAIL_SELECT = RESTAURANT_DETAIL_COLUMNS.join(", ");
