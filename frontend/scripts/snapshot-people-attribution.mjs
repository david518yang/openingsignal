import {createClient} from '@supabase/supabase-js';
import {mkdirSync,writeFileSync} from 'node:fs';

const dir='../artifacts/people-attribution-20260916';

mkdirSync(dir,{recursive:true});

const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});
let rows=[],after=null;

for(;;){let q=db.from('restaurants_prod').select('id,restaurant_name,address,city,state,people,phone_numbers,emails,display_eligible,updated_at,tags').order('id').limit(250);

if(after)q=q.gt('id',after);const {data,error}=await q;

if(error)throw error;

if(!data.length)break;rows.push(...data);after=data.at(-1).id;}

writeFileSync(`${dir}/before-leads.json`,JSON.stringify(rows));

console.log({leads:rows.length});

let evidence=[];

for(let i=0;i<rows.length;i+=30){let {data,error}=await db.from('restaurant_evidence_prod').select('id,restaurant_id,source,raw_data,collected_at,updated_at').in('restaurant_id',rows.slice(i,i+30).map(x=>x.id)).is('raw_data->>revoked_at',null).limit(1000);

if(error)throw error;

if(data.length===1000)throw Error('Evidence cap reached');evidence.push(...data);

if(i%1500===0)console.log({processed:i,evidence:evidence.length});}

writeFileSync(`${dir}/before-evidence.json`,JSON.stringify(evidence));

console.log({evidence:evidence.length});
