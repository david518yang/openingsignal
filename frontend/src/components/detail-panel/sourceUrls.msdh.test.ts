import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolvedPublicRecordUrl, msdhRecordUrl } from './sourceUrls';

const SEARCH = 'https://apps.msdh.ms.gov/food/ComplaintSearch.aspx';
const GRID = 'https://apps.msdh.ms.gov/food/ComplaintGrid.aspx';

test('MSDH plan-review row links to its filtered grid, not the bare search form', () => {
  const record = { source_url: SEARCH, source_record_url: SEARCH, business_name: 'Vibez LLC', zip_code: '39038', state: 'MS' };
  assert.equal(
    resolvedPublicRecordUrl('ms_msdh_food_plan_review', record),
    `${GRID}?s_FacilityName=Vibez+LLC&s_FacilityZip=39038`,
  );
});

test('MSDH manual overlay uses the lead name and keeps apostrophes encoded', () => {
  const record = { url: SEARCH, source_url: SEARCH, restaurant_name: "LeeAnn's Busy Bee Kitchen", zip_code: '39176-1234', state: 'MS' };
  assert.equal(
    resolvedPublicRecordUrl('government_record:manual_overlay', record),
    `${GRID}?s_FacilityName=LeeAnn%27s+Busy+Bee+Kitchen&s_FacilityZip=39176`,
  );
});

test('MSDH search URL stays as-is without a name or ZIP; other URLs untouched', () => {
  assert.equal(msdhRecordUrl(SEARCH, { zip_code: '39038' }), SEARCH);
  assert.equal(msdhRecordUrl(SEARCH, { business_name: 'Vibez LLC' }), SEARCH);
  const other = 'https://example.gov/record/1';
  assert.equal(msdhRecordUrl(other, { business_name: 'X', zip_code: '39038' }), other);
});
