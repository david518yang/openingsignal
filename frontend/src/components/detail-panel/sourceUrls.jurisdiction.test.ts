import assert from 'node:assert/strict';
import { test } from 'node:test';
import { abcLicenseUrl, sourceRecordUrl, resolvedPublicRecordUrl, sourceLabel } from '@/components/detail-panel/sourceUrls';
import { flattenObjectArrayField } from '@/lib/evidence-flatten';
import { evidenceState } from '@/lib/evidence-jurisdiction';

const ca = 'https://www.abc.ca.gov/licensing/license-lookup/single-license/?RPTTYPE=12&LICENSE=0322452';
const states = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' ');

for (const state of states) {
  test(`${state}: a number alone never creates a public license link`, () => {
    assert.equal(abcLicenseUrl({state, license_number:'0322452'}), null);

    if(state !== 'CA') {
      assert.equal(sourceRecordUrl('abc_licenses',{state, license_number:'0322452', source_url:ca}), null);
      assert.equal(resolvedPublicRecordUrl('abc_licenses',{state},[ca]), null);
    }
  });
}

test('Colorado bundle keeps its issuer without linking to the raw dataset', () => {
  const url='https://data.colorado.gov/resource/ier5-5ms2.json';
  const [license] = flattenObjectArrayField([{state:'CO',source_portal:'co_dor_liquor',source_url:url,licenses:[{license_number:'03-22452'}]}], 'licenses', ['state','source_portal','source_url']) as Record<string,unknown>[];
  assert.equal(sourceRecordUrl('abc_licenses',license),null);
  assert.equal(sourceLabel('abc_licenses',license),'Colorado Alcohol Licensing');
});

test('reject wrong-state and raw dataset links but continue to a public record URL', () => {
  const url='https://www.colorado.gov/record/123';
  assert.equal(abcLicenseUrl({state:'CO',details_url:ca,source_url:'https://data.colorado.gov/resource/ier5-5ms2.json'}),null);
  assert.equal(abcLicenseUrl({state:'CO',details_url:ca,source_url:url}),url);
  assert.equal(abcLicenseUrl({state:'NY',source_url:'https://tabc.texas.gov/record/123'}),null);
  assert.equal(abcLicenseUrl({state:'CA',source_url:ca}),ca);
});

test('full state names and source portals identify jurisdiction without a number heuristic', () => {
  assert.equal(evidenceState({state_name:'Colorado'}),'CO');
  assert.equal(evidenceState({source_portal:'co_dor_liquor'}),'CO');
  assert.equal(evidenceState({source_portal:'ny_state_sla'}),'NY');
  assert.equal(evidenceState({license_number:'123456'}),null);
  assert.equal(abcLicenseUrl({license_number:'123456'}),null);
});

test('unsafe URL schemes and credential-bearing links are never clickable', () => {
  for(const source_url of ['javascript:alert(1)','data:text/html,test','https://user:pass@example.com/record'])
    assert.equal(abcLicenseUrl({state:'CO',source_url}),null);
});

test('a bundle URL cannot become the record link for several licenses', () => {
  const url = 'https://example.gov/licenses/first';
  const records = flattenObjectArrayField([{state:'CO',source_record_url:url,licenses:[{license_number:'first'},{license_number:'second',source_url:'https://example.gov/licenses/second'}]}], 'licenses', ['state'], ['source_record_url']) as Record<string,unknown>[];
  assert.equal(sourceRecordUrl('abc_licenses',records[0]), null);
  assert.equal(sourceRecordUrl('abc_licenses',records[1]), 'https://example.gov/licenses/second');
});
