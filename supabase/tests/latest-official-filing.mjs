// Print a read-only regression query for execution against PostgreSQL.
// Uses the actual migration query so the fixture cannot drift from the view.
import { readFileSync } from 'node:fs';
const sql = readFileSync(new URL('../migrations/20260904204907_restaurant_latest_official_filing.sql', import.meta.url), 'utf8');
const select = sql.slice(sql.indexOf('select r.*'), sql.indexOf('\ncomment on view')).trim().replace(/;$/, '').replaceAll('public.', '');
console.log(`with restaurants_prod(id) as (values ('a'),('b'),('c'),('d'),('e')),
restaurant_evidence_prod(restaurant_id,source,event_date,event_date_certainty,event_date_source_field) as (values
('a','building_permits',current_date - 30,'explicit','issue_date'),
('a','abc_licenses',current_date - 3,'explicit','record[].received_date'),
('a','ca_sos',current_date - 1,'explicit','filing_agent_backfill_at'),
('b','ca_sos',current_date - 7,'explicit','initial_filing_date'),
('b','press_coverage',current_date,'explicit','filing_date'),
('b','business_license',current_date + 90,'explicit','application_date'),
('c','building_permits',current_date - 2,'inferred','issue_date'),
('c','health_inspection',current_date - 1,'explicit','inspection_date'),
('c','business_license',current_date,'explicit','location_start_date'),
('d','torrance_building_permit:BLD26-01389',current_date - 2,'explicit','submitted_date'),
('e','abc_licenses',current_date - 2,'explicit','Permit Transaction.Issue Date')),
actual as (${select}),
ordered as (select id, latest_official_filing_date from actual order by latest_official_filing_date desc nulls last, id desc)
select array_agg(id) = array['e','d','a','b','c'] as order_passed,
  (select latest_official_filing_date = current_date - 3 from actual where id='a') as newest_evidence_passed,
  (select latest_official_filing_date = current_date - 7 from actual where id='b') as excluded_press_and_future_passed,
  (select latest_official_filing_date is null from actual where id='c') as excluded_inferred_inspection_and_start_passed
from ordered;`);
