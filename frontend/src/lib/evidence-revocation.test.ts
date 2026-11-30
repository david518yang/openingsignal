import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripRevokedEvidence } from './evidence-revocation';

test('explicit rejected Instagram attribution cannot render as an official account', () => {
 assert.equal(stripRevokedEvidence({instagram_analysis:{resolver_verdict:false,username:'zakiarestaurant'}}),null);
});

test('mixed social evidence preserves accepted and unadjudicated entries while removing rejected or revoked ones',()=>{
 const accepted={resolver_verdict:true,username:'actual'};
 const unknown={username:'unreviewed'};
 assert.deepEqual(stripRevokedEvidence({instagram_analysis:[accepted,{resolver_verdict:false},unknown,{revoked_at:'2026-09-07'}]}),{instagram_analysis:[accepted,unknown]});
});
