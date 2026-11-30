// Install @electric-sql/pglite@0.3.14 in a disposable prefix and pass its module URL.
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');

import fs from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite();

await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create table teams(id uuid primary key, owner_id text not null, name text, seat_count integer not null);
create table profiles(user_id text primary key, email text, team_id uuid references teams(id));
grant usage on schema public to anon, authenticated, service_role;
grant all on teams,profiles to authenticated,service_role;
insert into teams values('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Test',3);
insert into teams values('10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','Other',3);
insert into profiles values('20000000-0000-0000-0000-000000000001','owner@example.test',null);`);

await db.exec(fs.readFileSync(new URL('../../supabase/migrations/20260909182227_salesforce_crm_export.sql', import.meta.url),'utf8'));

let checks=0;

for (const role of ['anon','authenticated']) {
 await db.exec(`set role ${role}`);

 for (const table of ['crm_connections','crm_oauth_states','crm_exports']) { await assert.rejects(db.exec(`select * from ${table}`)); checks++; }

 await assert.rejects(db.exec(`select crm_lock_connection('10000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001')`)); checks++;
}

await db.exec(`set role service_role;
insert into crm_connections(id,team_id,salesforce_org_id,salesforce_user_id,instance_url,connected_by_user_id) values('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','org','user','https://test.salesforce.com','20000000-0000-0000-0000-000000000001');`);

const lock=()=>db.query(`select * from crm_lock_connection('10000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001')`);

assert.equal((await lock()).rows.length,1);

 checks++;

assert.equal((await lock()).rows.length,0);

 checks++;

const insert=(team='10000000-0000-0000-0000-000000000001')=>db.query(`insert into crm_exports(team_id,crm_connection_id,opening_signal_lead_id,exported_by_user_id) values($1,'40000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001')`,[team]);

await assert.rejects(insert('10000000-0000-0000-0000-000000000002'));

 checks++;

await insert();

 checks++;

await assert.rejects(insert());

 checks++;

console.log(`${checks} CRM SQL checks passed`);

 await db.close();
