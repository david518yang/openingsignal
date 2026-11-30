import {createClient} from '@supabase/supabase-js';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';

const dir='../artifacts/people-attribution-20260916';
const plan=JSON.parse(readFileSync(`${dir}/plan.json`));
const ids=new Set(),skipped=new Set();

for(const file of readdirSync(`${dir}/receipts`).filter(f=>f.endsWith('.json'))){const r=JSON.parse(readFileSync(`${dir}/receipts/${file}`));

if(r.isError)continue;const raw=JSON.parse(r.content.find(c=>c.type==='text').text).result;const m=raw.match(/\n(\[[\s\S]*?\])\n<\/untrusted-data-/);

if(!m)throw Error('Unparsed receipt '+file);

for(const result of JSON.parse(m[1])){if(!result.values_verified)throw Error('Invalid write '+file);

for(const id of result.updated_ids)ids.add(id);

for(const id of result.skipped_ids)skipped.add(id);}}

const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
const relevant=plan.filter(p=>ids.has(p.id));const verified=[],mismatches=[];

for(let i=0;i<relevant.length;i+=75){const batch=relevant.slice(i,i+75);const {data,error}=await db.from('restaurants_prod').select('id,people,phone_numbers,emails,updated_at,display_eligible').in('id',batch.map(p=>p.id));

if(error)throw error;const by=new Map(data.map(r=>[r.id,r]));

for(const p of batch){const row=by.get(p.id);const wrong=Object.keys(p.patch).filter(k=>!isDeepStrictEqual(row?.[k],p.patch[k]));

if(wrong.length)mismatches.push({id:p.id,fields:wrong,updated_at:row?.updated_at});else verified.push(row);}}

const stats={planned:plan.length,applied:ids.size,skipped:skipped.size,verified:verified.length,mismatches:mismatches.length,people_rows:relevant.filter(p=>p.patch.people).length,visible_leads:relevant.filter(p=>p.display_eligible).length,people_added:relevant.reduce((n,p)=>n+p.changes.people_added,0),phone_associations:relevant.reduce((n,p)=>n+p.changes.phone_associations,0),email_associations:relevant.reduce((n,p)=>n+p.changes.email_associations,0)};

writeFileSync(`${dir}/readback.json`,JSON.stringify(verified));

writeFileSync(`${dir}/verification.json`,JSON.stringify({stats,mismatches,skipped_ids:[...skipped]},null,2));

console.log(stats);

if(mismatches.length)process.exitCode=1;
