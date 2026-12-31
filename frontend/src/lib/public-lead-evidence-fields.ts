/**
 * Field names inside a saved source record (permit, licence, listing, article,
 * contact) that the lead panel, cards, filters or CSV read. `toPublicLead`
 * sends these and nothing else. Case and separators do not matter:
 * `issue_date` also allows `Issue Date` and `issueDate`.
 *
 * Do not add a field that holds our own work: a reviewer, a reason, a model, a
 * query, a score, a cost or a run id. Do not add a field for an unverified
 * candidate, or for the landlord or broker of the building.
 * `public-lead-evidence-contract.test.ts` holds the list of blocked names.
 *
 * A field that only hides a rejected record needs a server-side drop before it
 * leaves this list, or the browser shows that record: see
 * `publicEvidenceRecords` in `evidence-revocation.ts`.
 */
export const PUBLIC_EVIDENCE_FIELDS: readonly string[] = `
  abc abc_export_report_date abc_license abc_licenses about account account_num account_number
  action action_status active added_date_time additional address address_confirmed
  address_disclosed address_match address_matched address_on_yelp adjudication agency agent
  ai_summary alcohol alcohol_detail alcohol_program alcohol_type already_open also alt alternates
  analysis analysis_available analysis_summary anchor announced_opening anticipated_opening
  app_number app_type appeal_deadline applicant applicant_company applicant_email applicant_name
  applicant_phone application application_created_date application_date application_date_time
  application_id application_name application_number application_status_date
  application_submitted_at applied_date applname apply_date approval_date approval_id
  approval_status approved approved_date approved_with_conditions architect archived_url area
  article article_date article_published_at article_title article_url articles assessor at
  atlanta_accela attribution_sources author available award_amount award_year awarded_to badge
  basis beer best_date best_instagram_handle best_instagram_url best_website_url bio biography
  biweekly_report_date biweekly_report_url bizapedia blank block blog blog_source board
  board_hearings brand brand_expansion brief bucket build building building_permit building_permits
  burbank_econdev business business_address business_description business_entity
  business_entity_name business_filings business_license business_name business_owner
  business_owner_operator business_phone business_registration business_status business_type
  business_unit business_website businesses businessstartdate ca_sos cafes
  canonical_url capabilities caption cards carrier carrier_type case
  case_manager case_number case_numbers case_status case_subtype case_type cases catalog_key
  categories category center center_name ceqa ceqa_cup ceqa_exemption chain change_of_use channel
  channels checked_at chef chef_or_owner chips chula_vista_building chula_vista_planning cid city
  city_mismatch cityfeet claim claims class_name classification close_date closed
  closed_business_at_address closed_businesses_at_address closed_predecessor closed_status co_owner
  code collected_at coming_soon comment comments commissary_permit community_plan
  community_plan_area companies company company_name company_type complete completed completed_date
  completion_date computed_at concept concept_hint concept_name concept_summary confidence
  const_cost construction contact contact_attribution contact_name contact_name_quality
  contact_normalized_at contact_phone contact_role contact_sources contact_type contact_updated_at
  contacts content content_type context contract_value contractor contractor_name control_number
  coo_issued_date_time copy council_district count county coverage cre created_at crexi ct cuisine
  cuisine_type current_entity_name current_expire_date current_license_status current_stage
  current_status customer_ready dataset date date_entered date_issued date_plan_approved
  date_posted date_range_end date_range_start date_received date_text date_this_status date_type
  dba dba_business_name dba_name decision decision_date decision_maker dekalb_hansen_building_fs
  dekalb_hansen_building_permits delivery delivery_apps delivery_menu description detail
  detail_href detail_url details details_url detected_urls developer digits dir directory disabled
  display display_name disposition dissolved doc_type document_role document_type document_url
  documents doing_business_as doing_business_as_name domain doordash due_date e
  earliest_inspection_date eater effective effective_date ehs email email_address emails
  employment_type end end_date entities entitlements entity entity_id entity_name entity_num
  entity_number entity_status entity_type entityformdate entries environmental_case established
  establishment establishment_type estimate_range_end estimate_range_start estimated_value ev event
  event_date event_id event_type evidence evidence_gate evidence_id evidence_urls exact_date
  exact_snippets excerpt executive_chef existing exp expiration expiration_date expires expiry_date
  extracted_at extraction f facebook facebook_page facebook_post facebook_url facilities facility
  facility_address facility_address_matches_lead facility_city facility_dba facility_id
  facility_name facility_names facility_type fact facts failed fallback favicon fbn_filing
  feed_source feed_type fetch_url fetched_at field fields file_date file_number filed filed_by
  filed_date filename filer filing filing_agent filing_date filing_number filing_status filing_type
  filings final_url finaled finalized_date_time first first_activity_date first_inspection_date
  first_location first_name first_published_at first_review_date first_sale_date followers food
  format formatted_address found founder franchisee freshness_state from from_query fsr full_name
  ga_healthspace_inspections gallery glendale_business_license glendale_energov google_maps
  google_maps_listing google_maps_url gov_record government_record grade grand_opening
  grand_opening_post grubhub handle has_alcohol has_website headline health_inspection
  health_permit hearing_date hearing_doc_url hearing_period hearing_time hearings height held hero
  homes_com host host_venue hostname hosts href id ig_handle ig_post image_public_url image_url
  image_urls images in_window inactive independent index index_urls infatuation
  initial_dos_filing_date initial_filing_date inspected inspection inspection_date
  inspection_records inspection_result inspection_type inspections inspections_in_window instagram
  instagram_community_feed instagram_handle instagram_page_summary
  instagram_post instagram_press_post instagram_profile instagram_url instagram_version
  interpretation is_change_of_use is_new_construction is_operational is_outreach_contact
  is_pre_open is_primary is_residential is_same_location is_venue_account issue_date issued
  issued_date issued_date_time item items job job_count job_description job_postings job_title
  job_value jobs jurisdiction key_excerpt key_quote key_quotes key_signals key_urls keys kind
  la_city_planning_case la_city_planning_hearing la_county_fbn label land_use landing_page
  landmark last last_inspection_date last_name last_seen last_updated lat latest latest_inspection
  latest_inspection_date latest_permit_date latest_soi_date latest_status lead_agency legal
  legal_entity legal_entity_match legalname lic_or_app license license_address license_date
  license_id license_no license_number license_rows license_start_date license_status
  license_sub_type license_type license_type_description license_type_label licensed_professional
  licensee licensenum licenses licensing link linkedin links liquor_license listed
  listing listings location location_city location_direction location_name location_scope
  location_start_date location_state location_street_name location_street_number
  location_street_type location_zip_code locations lon long loopnet m mall_tenant_directory manager
  maps maps_category maps_url market mastertradenameid match_strength match_type match_verdict
  materiality_judgment may_mirror_publicly may_supply_contacts media media_feed mention mentions
  mentions_lead menu menu_live meta metadata msdh_record municipal_source_key municipal_source_url
  naics_description name name_match name_source narrative neighborhood new_dba_date
  newest_review_date nextdoor normalization_warnings normalized normalized_at normalized_status
  notable_details note notes notice notice_excerpt now_open number object_id occupancy
  occupancy_type_description officers official_handle_valid official_legal_name official_status
  official_website ok oldest_review_date online_ordering open_date opened opening opening_date
  opening_date_estimate opening_date_text opening_detected_at opening_signal opening_signal_type
  opening_status opening_summary opening_timing opening_window opentable operational_status
  operator operator_experience operator_handle operator_name operator_site ordering
  organization_date organization_number origin original_issue_date original_url osm other
  other_notes outlet outlet_first_sales_date outlet_name outlet_number outlet_permit_issue_date
  outlet_status own_website owner owner_name owner_phone owner_verified owners ownership
  ownership_model page page_title pages params parent_group parsed partial patch path payload pdf
  pdf_url pdf_urls pe_description people people_from_documents permalink permanently_closed permit
  permit_address permit_category permit_code permit_date permit_description permit_group
  permit_history permit_holder permit_id permit_issue_date permit_name permit_no permit_number
  permit_or_license_number permit_owner permit_owner_full permit_status permit_sub_type
  permit_subtype_description permit_type permit_type_desc permit_type_description permit_url
  permitnum permits permittypemapped person_name personnel phone phone_no phone_number
  phone_numbers phone_type phones photo_id photo_type phrases pinterest place place_id places
  plan_checks plan_reviews planned planner planner_name planner_phone planning planning_entitlement
  plans platform points portal portal_url position post post_date post_url post_urls postal_code
  posted_at posted_days_ago posted_text poster postings postmates posts posts_count pre_open pre_open_signal
  predecessor prefix press press_article press_coverage preview_image_caption preview_image_url
  primary primary_basis primary_document primary_owner primary_phone principal principal_address
  principal_owner_first_name principal_owner_last_name prior_tenant profile profile_url program
  program_element project_address project_desc project_description project_name project_number
  project_scope project_valuation property proposed_use provenance public_url
  publication published published_at published_by published_date publisher publisher_handle purpose
  pv_blogs qsr quote range_end range_start rating raw raw_data raw_name realtor_com
  receipt received_date recon record record_id record_num record_number record_status
  record_subtype record_type record_url records reel reels reference registered_agent
  registered_owner registrant registration registration_date registry rejected
  rejected_as_irrelevant related related_case_numbers related_cases related_documents
  related_permits relationship relevance relocation renewed
  renewed_date report_date representative request_summary requested_action requester reservations
  resolved_address resolved_name restaurant restaurant_id restaurant_name
  restaurant_type result results results_summary resy retail_category retail_subcategory
  retrieved_at review_count review_date review_type reviewed_control_number reviews revision
  right_to_transact_date rlps_id rlps_record_type role role_basis role_class role_confidence
  role_evidence role_filled role_scope role_verified roles row rows sale same_location saved
  saved_images sb_county_official scale schedule scope scope_of_work score scrape
  scraped_at sd_city_dev_permit sd_county_deh_aca seating seats section segment
  service_categories sf short_notes sign signage signal signal_date
  signal_type signals site site_location size size_sqft slug snapchat snippet snippets social
  social_links social_media social_media_pages social_platforms social_urls_found soft_opening sos
  sos_entity_number sos_filing_date sos_principal_address sos_status source
  source_active_projects_url source_assertion source_caselog_pdf_url source_dataset
  source_event_date source_event_date_type source_field source_handle source_kind source_label
  source_name source_portal source_portal_url source_post source_posts source_query_from_date
  source_query_to_date source_quote source_record_url source_tag source_title source_type
  source_url source_urls source_value sources specialty sqft square_footage sr_number src stage
  standing start start_date state state_code state_name status status_current status_date
  status_description status_label status_line status_phrase status_text status_unknown statusdesc
  storefront stories street street_address structure style subject submission_date submitted
  submitted_by submitted_date substack subtype success suffix summary takeaway taken_at target
  taxpayer taxpayer_name taxpayer_number team technologies telephone tenant tenant_name text
  the_infatuation threads thumbnail_url ticket tier tiktok tiktok_url time timestamp timing title
  toast trade trade_name tradename_status transfer tripadvisor twitter tx_austin_building_permit
  tx_sales_tax tx_tabc_license tx_tabc_pending tx_tdlr tx_tdlr_tabs type type_status ubereats
  ucd_description updated_at url urls usage use use_code_description use_desc
  user_rating_count username valuation value venue verdict verification verification_grade
  verification_status verified verified_sources vertical video web_presence web_research website
  website_candidates website_scrape website_url whatnow whatnow_article whatnow_press whatsopening
  where width window wine work_desc work_description work_location workclass x y year yelp
  yelp_listing youtube zip zip_code zips zone zone_code zoning
`
  .trim()
  .split(/\s+/);

/**
 * The browser asks only whether these are set, to leave out a rejected record.
 * Their text is an internal note, so the browser gets `true` or `false`.
 */
export const PRESENCE_ONLY_FIELDS: readonly string[] = ["rejected_reason", "rejected_at", "revoked_at", "invalidated_reason"];
