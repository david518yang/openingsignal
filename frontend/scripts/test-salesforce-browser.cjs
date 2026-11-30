/** Run from frontend/: node scripts/test-salesforce-browser.cjs
 * Requires installed Playwright Chromium (or CHROMIUM_EXECUTABLE).
 * Uses real Salesforce React components with mocked Supabase session and HTTP.
 * No Next.js server, real credentials, network calls, or Salesforce org needed.
 */
const fs = require('fs');
const path = require('node:path');
const os = require('node:os');
const base = process.cwd();
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'salesforce-browser-'));
const bundlePath = path.join(temporary, 'bundle.js');
const {build}=require(require.resolve('esbuild', { paths: [base] }));
const {chromium}=require(require.resolve('playwright', { paths: [base] }));

(async()=>{
 await build({stdin:{contents:`import React from 'react'; import {createRoot} from 'react-dom/client'; import Export from '${base}/src/components/integrations/SalesforceExportButton'; import Integration from '${base}/src/components/integrations/SalesforceIntegration'; window.show=(kind,id='11111111-1111-4111-8111-111111111111')=>{ window.r ||=createRoot(document.getElementById('root')); window.r.render(kind==='export'?<Export key={id} leadId={id}/>:<Integration/>); };`,loader:'tsx',resolveDir:base},bundle:true,platform:'browser',define:{'process.env.NODE_ENV':'"development"'},outfile:bundlePath,tsconfig:base+'/tsconfig.json',plugins:[{name:'mock-auth',setup(b){b.onLoad({filter:/supabase-client\.ts$/},()=>({contents:`export const getSupabaseClient=()=>({auth:{getSession:async()=>({data:{session:{access_token:'mock-test-jwt'}}})}});`,loader:'js'}));}}]});
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE ? {executablePath:process.env.CHROMIUM_EXECUTABLE} : {})});const page=await browser.newPage();page.on('pageerror',console.error);let posts=0,exported=false;let pending;
 const connected={featureEnabled:true,pilotAdmin:true,connected:true,canManage:true,teamAvailable:true,requiresReconnect:false};
 await page.route('**/*',async route=>{
 if (new URL(route.request().url()).origin !== 'http://localhost:3338') { await route.abort();

 return; }

 const url=new URL(route.request().url());

if(url.pathname==='/'){await route.fulfill({contentType:'text/html',body:'<script>window.process={env:{NODE_ENV:"development"}}</script><div id="root"></div><script src="/bundle.js"></script>'});

return;}

if(url.pathname==='/bundle.js'){await route.fulfill({contentType:'text/javascript',body:fs.readFileSync(bundlePath,'utf8')});

return;}

 if(url.pathname.endsWith('/status')){await route.fulfill({json:{...connected,...(exported?{export:{status:'exported',recordId:'00Q000000000001AAA',recordUrl:'https://org.my.salesforce.com/00Q000000000001AAA'}}:{})}});

return;}

 if(url.pathname.endsWith('/export')){posts++;

if(route.request().headers().authorization!=='Bearer mock-test-jwt')throw Error('missing bearer');const body=route.request().postDataJSON();

if(Object.keys(body).join(',')!=='leadId')throw Error('payload contains noncanonical fields');pending=route;

return;}

 await route.fulfill({status:404,body:'not found'});
 });
 await page.goto('http://localhost:3338');await page.evaluate(()=>window.show('integration'));await page.getByRole('status',{name:'Salesforce Connected',exact:true}).waitFor();console.log('PASS connected integration renders through real status hook');
 await page.evaluate(()=>window.show('export'));const button=page.getByRole('button',{name:'Export to Salesforce',exact:true});await button.waitFor();

if((await button.textContent()).trim()!=='Export')throw Error('export label is not compact');await button.evaluate(el=>{el.click();el.click()});await page.getByRole('button',{name:'Exporting...'}).waitFor();

if(posts!==1)throw Error('double click posts '+posts);console.log('PASS duplicate click issues one authenticated create and loading state');
 exported=true;await pending.fulfill({json:{status:'exported',recordId:'00Q000000000001AAA',recordUrl:'https://org.my.salesforce.com/00Q000000000001AAA'}});await page.getByText('Exported to Salesforce',{exact:true}).waitFor();console.log('PASS successful export safe link '+await page.getByRole('link',{name:'View in Salesforce'}).getAttribute('href'));
 await page.reload();await page.evaluate(()=>window.show('export'));await page.getByText('Exported to Salesforce',{exact:true}).waitFor();

if(posts!==1)throw Error('reload recreated');console.log('PASS reload persisted already-exported status without create');
 await browser.close();
 fs.rmSync(temporary, {recursive:true, force:true});
})().catch(e=>{console.error(e);process.exit(1)});
