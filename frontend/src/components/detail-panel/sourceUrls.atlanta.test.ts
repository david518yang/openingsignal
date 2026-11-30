import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolvedPublicRecordUrl } from './sourceUrls';

test('Atlanta relative Accela record opens on the agency rather than OpeningSignal', () => {
 const path='/ATLANTA_GA/Cap/CapDetail.aspx?Module=Building&capID1=26CAP&capID2=00000&capID3=00FZX';
 assert.equal(resolvedPublicRecordUrl('atlanta_accela_building_permits',{source_url:path}),'https://aca-prod.accela.com'+path);
 assert.equal(resolvedPublicRecordUrl('atlanta_accela_building_permits',{},[path]),'https://aca-prod.accela.com'+path);
});

test('absolute government record links retain their exact host and query', () => {
 const url='https://tdlr.texas.gov/TABS/Search/Project/TABS2026021514';
 assert.equal(resolvedPublicRecordUrl('building_permits',{source_url:url}),url);
});
