import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openingWindowLabel} from '@/lib/opening-window-label';
import {formatDate} from './helpers';

test('press dates and opening months do not shift for Pacific or Asian readers',()=>{
 const old=process.env.TZ;

 try {for(const tz of ['America/Los_Angeles','Asia/Tokyo']){
  process.env.TZ=tz;
  assert.equal(formatDate('2026-08-31'),'Aug 31, 2026');
  assert.equal(formatDate('2026-08-31T00:00:00Z'),'Aug 31, 2026');
  assert.equal(openingWindowLabel('2026-09-01',null),'Sep 2026');
 }}finally{if(old===undefined)delete process.env.TZ;else process.env.TZ=old;}
});

test('unusable evidence dates remain omitted',()=>{
 assert.equal(formatDate('1970-01-01'),'N/A');assert.equal(formatDate('not-a-date'),'N/A');assert.equal(formatDate(null),'N/A');
});
