// Install @electric-sql/pglite@0.3.14 in a disposable prefix and pass its module URL.
const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create table teams(id uuid primary key, owner_id uuid not null, name text, seat_count integer not null);
create table profiles(user_id uuid primary key, email text, team_id uuid references teams(id));
grant usage on schema public to anon, authenticated, service_role;
grant all on teams,profiles to authenticated,service_role;
insert into teams values('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Test',3);
insert into profiles values('20000000-0000-0000-0000-000000000002','member@example.test',null);`);
await db.exec(fs.readFileSync(new URL('../../supabase/migrations/20260909182317_crm_membership_integrity.sql', import.meta.url),'utf8'));
let checks=0;
async function rejects(sql) { await assert.rejects(db.exec(sql)); checks++; }
await db.exec('set role authenticated');
await rejects(`update profiles set team_id='10000000-0000-0000-0000-000000000001'`);
await rejects(`insert into profiles values('20000000-0000-0000-0000-000000000003','evil@example.test','10000000-0000-0000-0000-000000000001')`);
await rejects(`update profiles set user_id='20000000-0000-0000-0000-000000000009'`);
await rejects(`update teams set id='10000000-0000-0000-0000-000000000009'`);
await rejects(`update teams set owner_id='20000000-0000-0000-0000-000000000002'`);
await rejects(`select * from team_join_tokens`);
await rejects(`select join_team_with_token('20000000-0000-0000-0000-000000000002','member@example.test',repeat('a',64))`);
await db.exec(`update profiles set email='updated@example.test'`); checks++;
await db.exec('set role anon');
await rejects('select * from team_join_tokens');
await rejects(`select join_team_with_token('20000000-0000-0000-0000-000000000002','member@example.test',repeat('a',64))`);
await db.exec(`set role service_role; insert into team_join_tokens(team_id,token) values('10000000-0000-0000-0000-000000000001',repeat('a',64))`);
async function join(user, token='a'.repeat(64)) { return (await db.query('select join_team_with_token($1,$2,$3) result',[user,'member@example.test',token])).rows[0].result; }
assert.equal((await join('20000000-0000-0000-0000-000000000002','bad')).error,'invalid_invite'); checks++;
assert.equal((await join('20000000-0000-0000-0000-000000000002')).id,'10000000-0000-0000-0000-000000000001'); checks++;
assert.equal((await join('20000000-0000-0000-0000-000000000002')).error,'already_in_team'); checks++;
assert.equal((await join('20000000-0000-0000-0000-000000000003')).id,'10000000-0000-0000-0000-000000000001'); checks++;
assert.equal((await join('20000000-0000-0000-0000-000000000004')).error,'team_full'); checks++;
await db.exec(`update team_join_tokens set token=repeat('b',64)`);
assert.equal((await join('20000000-0000-0000-0000-000000000004')).error,'invalid_invite'); checks++;
console.log(`${checks} membership SQL checks passed`);
await db.close();
