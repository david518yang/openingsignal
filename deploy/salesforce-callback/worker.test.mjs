import test from 'node:test';
import assert from 'node:assert/strict';
import { forwardCallback } from './worker.mjs';
const base='https://api.openingsignal.com/integrations/salesforce/callback';
test('forwards only fixed callback, OAuth params and binding; preserves clean redirect/cookie',async()=>{
 let called=0;
 const result=await forwardCallback(new Request(base+'?code=synthetic&state=state&error_description=untrusted&target=https://evil.test',{headers:{cookie:'other_session=private; os_salesforce_oauth=binding',authorization:'Bearer never-forward'}}),async(url,init)=>{
  called++;assert.equal(url,'https://www.openingsignal.com/integrations/salesforce/callback?code=synthetic&state=state');
  assert.equal(init.redirect,'manual');assert.equal(init.headers.get('cookie'),'os_salesforce_oauth=binding');assert.equal(init.headers.get('authorization'),null);assert.ok(init.signal);
  return new Response(null,{status:303,headers:{Location:'https://www.openingsignal.com/settings/integrations?salesforce=connected','Set-Cookie':'os_salesforce_oauth=; Domain=openingsignal.com; Max-Age=0; Secure; HttpOnly'}});
 });
 assert.equal(called,1);assert.equal(result.status,303);assert.ok(result.headers.get('set-cookie'));assert.equal(result.headers.get('cache-control'),'no-store');assert.equal(result.headers.get('referrer-policy'),'no-referrer');
});
test('rejects unrelated paths, hosts and methods without upstream traffic',async()=>{
 const never=()=>{throw Error('must not fetch')};
 for(const url of [base+'/other','https://evil.test/integrations/salesforce/callback','http://api.openingsignal.com/integrations/salesforce/callback']) assert.equal((await forwardCallback(new Request(url),never)).status,404);
 assert.equal((await forwardCallback(new Request(base,{method:'POST'}),never)).status,405);
});
test('rejects ambiguous binding cookies and returns safe network error',async()=>{
 const result=await forwardCallback(new Request(base,{headers:{cookie:'os_salesforce_oauth=one; os_salesforce_oauth=two'}}),async(_url,init)=>{assert.equal(init.headers.get('cookie'),null);throw Error('sensitive upstream failure')});
 assert.equal(result.status,502);assert.doesNotMatch(await result.text(),/sensitive/);
});
