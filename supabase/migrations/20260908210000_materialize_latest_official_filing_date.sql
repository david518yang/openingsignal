-- Persist the latest official filing date on each restaurant so list sort
-- does not aggregate restaurant_evidence_prod on every map load. The view
-- stays as a compatibility alias of restaurants_prod.

alter table public.restaurants_prod
  add column if not exists latest_official_filing_date date;

create or replace function public.compute_latest_official_filing_date(
  p_restaurant_id public.restaurants_prod.id%type
) returns date
language sql
stable
as $$
  select max(event_date)::date
  from public.restaurant_evidence_prod
  where restaurant_id = p_restaurant_id
    and event_date_certainty = 'explicit'
    and event_date <= current_date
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
      or (event_date_source_field = 'event_date' and source in (
        'abc_licenses', 'health_permit', 'health_permit_application',
        'health_plan_check', 'fbn_filing'
      ))
    );
$$;

create or replace function public.refresh_restaurant_latest_official_filing()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    update public.restaurants_prod
    set latest_official_filing_date = public.compute_latest_official_filing_date(old.restaurant_id)
    where id = old.restaurant_id;
    return old;
  end if;

  update public.restaurants_prod
  set latest_official_filing_date = public.compute_latest_official_filing_date(new.restaurant_id)
  where id = new.restaurant_id;

  if tg_op = 'UPDATE' and old.restaurant_id is distinct from new.restaurant_id then
    update public.restaurants_prod
    set latest_official_filing_date = public.compute_latest_official_filing_date(old.restaurant_id)
    where id = old.restaurant_id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_refresh_latest_official_filing
  on public.restaurant_evidence_prod;
create trigger trg_refresh_latest_official_filing
after insert or update or delete on public.restaurant_evidence_prod
for each row
execute function public.refresh_restaurant_latest_official_filing();

update public.restaurants_prod r
set latest_official_filing_date = filings.latest_official_filing_date
from (
  select restaurant_id, max(event_date)::date as latest_official_filing_date
  from public.restaurant_evidence_prod
  where event_date_certainty = 'explicit'
    and event_date <= current_date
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
      or (event_date_source_field = 'event_date' and source in (
        'abc_licenses', 'health_permit', 'health_permit_application',
        'health_plan_check', 'fbn_filing'
      ))
    )
  group by restaurant_id
) filings
where r.id = filings.restaurant_id;

create index if not exists idx_restaurants_prod_latest_filing
  on public.restaurants_prod (latest_official_filing_date desc nulls last, id desc)
  where display_eligible is true;

create index if not exists idx_restaurant_evidence_prod_restaurant_id
  on public.restaurant_evidence_prod (restaurant_id);

create index if not exists idx_restaurant_evidence_prod_filing_lookup
  on public.restaurant_evidence_prod (restaurant_id, event_date desc)
  where event_date_certainty = 'explicit';

create or replace view public.restaurants_with_latest_filing
with (security_invoker = true) as
select * from public.restaurants_prod;

revoke all on public.restaurants_with_latest_filing from public, anon;
grant select on public.restaurants_with_latest_filing to authenticated, service_role;

comment on column public.restaurants_prod.latest_official_filing_date is
  'Latest explicit official filing, application, or permit/license issue date; maintained from restaurant_evidence_prod.';
comment on view public.restaurants_with_latest_filing is
  'Compatibility alias of restaurants_prod including latest_official_filing_date.';
