-- Keep the filing date live as evidence changes, without copying ingestion or
-- enrichment timestamps onto leads. Invoker security preserves both tables' RLS.
create or replace view public.restaurants_with_latest_filing
with (security_invoker = true) as
select r.*, filings.latest_official_filing_date
from public.restaurants_prod r
left join (
  select restaurant_id, max(event_date) as latest_official_filing_date
  from public.restaurant_evidence_prod
  where event_date_certainty = 'explicit'
    and event_date <= current_date
    -- Only government filing/licensing/permit sources, never media or web dates.
    and split_part(source, ':', 1) in (
      'abc_licenses', 'building_permit', 'building_permits', 'business_filings',
      'business_license', 'ca_sos', 'in_sos', 'fbn_filing', 'cub_entitlement',
      'ceqa_cup', 'health_permit', 'health_permit_application', 'health_plan_check',
      'health_inspection', 'plan_check', 'planning', 'planning_entitlement',
      'planning_sign_permits', 'public_records', 'tx_sales_tax', 'tx_tabc_license',
      'tx_tabc_pending', 'tabc_accela_applications', 'uspto_trademark',
      'anaheim_building_permits', 'atlanta_accela', 'atlanta_gis_building_permits',
      'burlingame_hdl', 'chula_vista_planning', 'dekalb_hansen_building_fs',
      'dekalb_hansen_building_permits', 'ga_healthspace_inspections',
      'glendale_building_permit', 'glendale_business_license',
      'irvine_building_permit', 'irvine_business_license', 'irvine_discretionary',
      'la_city_planning_case', 'la_county_dph_food_plan_check',
      'nashville_beer_permit_locations', 'nashville_building_permit_applications',
      'nashville_building_permits_issued', 'nashville_trade_permits',
      'newport_beach_building_permits', 'orange_city_building_permit',
      'redwoodcity_hdl', 'san_diego_county_dehq_food_plan_check',
      'san_mateo_county_ehs_food_plan_check', 'sanbruno_hdl',
      'santa_barbara_county_accela', 'sd_city_dev_permit', 'sd_county_deh_aca',
      'sd_deh_permit', 'sonoma_county_eh_food_plan_review', 'southsanfrancisco_hdl',
      'torrance_building_permit', 'tx_austin_building_permit', 'vallejo_hdl',
      'ventura_county_eh', 'ventura_county_ehd_food_plan_check'
    )
    -- Normalize the final path segment (e.g. record[].received_date or
    -- Permit Transaction.Issue Date). Exclude inspections, hearings, business
    -- start dates, inferred record numbers, and internal backfill timestamps.
    and (
      regexp_replace(lower(regexp_replace(event_date_source_field, '^.*\.', '')), '[^a-z]', '', 'g') in (
        'applicationdate', 'applicationsubmittedat', 'applydate', 'applieddate',
        'dateentered', 'entereddate', 'datefiled', 'filedate', 'fileddate',
        'filingdate', 'initialfilingdate', 'receiveddate', 'recordingdate',
        'submissiondate', 'submittaldate', 'submitteddate', 'issuedate',
        'issueddate', 'dateissue', 'dateissued', 'latestissuedate',
        'latestpermitdate', 'permitissuedate', 'licenseissuedate',
        'originalissuedate', 'origissuedate', 'outletpermitissuedate'
      )
      -- These official feeds already normalize their application/issue date.
      or (event_date_source_field = 'event_date' and source in (
        'abc_licenses', 'health_permit', 'health_permit_application',
        'health_plan_check', 'fbn_filing'
      ))
    )
  group by restaurant_id
) filings on filings.restaurant_id = r.id;

comment on view public.restaurants_with_latest_filing is
  'Latest explicit official filing, application, or permit/license issue date per lead; excludes future, inferred, media, inspection, and ingestion dates.';
revoke all on public.restaurants_with_latest_filing from public, anon;
grant select on public.restaurants_with_latest_filing to authenticated, service_role;
