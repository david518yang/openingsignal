import { test } from 'node:test';
import assert from 'node:assert/strict';
import { permitTimelineDate, permitTimelineLabel, formatOfficialCalendarDate } from '@/lib/permit-timeline';
import { collectBucketedTimelineEvents } from '@/components/detail-panel/evidenceTimeline';

test('TDLR registration reaches timeline without inventing issuance or opening', () => {
 const p={permit_number:'TABS2026021514',status:'Review Complete',registration_date:'2026-05-29',planned_construction_completion_date:'2026-10-30'};
 assert.equal(permitTimelineDate(p),'2026-05-29');assert.equal(permitTimelineLabel(p,'Renovation/Alteration'),'Project registered');
});

test('collection, bundle date and construction forecast cannot date a permit',()=>{
 assert.equal(permitTimelineDate({collected_at:'2026-09-07',planned_construction_completion_date:'2026-10-30',_evidence_record:{scope:'bundle',event_date:'2026-09-01'}}),null);
});

test('issue date retains its own label',()=>{const p={issue_date:'2026-06-03',registration_date:'2026-05-29'};assert.equal(permitTimelineDate(p),'2026-06-03');assert.equal(permitTimelineLabel(p,'Building permit'),'Building permit');});

test('official date is stable in Pacific and Tokyo',()=>{
 const old=process.env.TZ;

try{for(const z of ['America/Los_Angeles','Asia/Tokyo']){process.env.TZ=z;assert.equal(formatOfficialCalendarDate('2026-06-03T00:00:00.190000+00:00'),'Jun 3, 2026');assert.equal(formatOfficialCalendarDate('2026-05-29'),'May 29, 2026');}}finally{if(old===undefined)delete process.env.TZ;else process.env.TZ=old;}
});

test('Fort Worth issued status does not relabel filing date as issuance',()=>{
 const e=collectBucketedTimelineEvents({tx_fw_building_permit:{found:true,status:'Issued',source_event_date:'2026-06-03',source_event_date_type:'filing',permit_or_license_number:'PB26-08027',source_url:'https://data.fortworthtexas.gov/',record_type:'issued_building_permit'}});
 assert.equal(e.length,1);assert.equal(e[0].label,'Building permit filed');assert.equal(e[0].status,'Issued');
});

test('same-day issuance and registration retain selected issue semantics',()=>{
 assert.equal(permitTimelineLabel({issue_date:'2026-05-29',registration_date:'2026-05-29'},'Building permit'),'Building permit');
 assert.equal(permitTimelineLabel({source_event_date:'2026-05-29',source_event_date_type:'issue',registration_date:'2026-05-29'},'Building permit'),'Building permit');
});

test('typed registration needs no duplicate registration_date field',()=>{
 assert.equal(permitTimelineLabel({source_event_date:'2026-05-29',source_event_date_type:'registration'},'Permit'),'Project registered');
});
