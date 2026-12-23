import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { ACTIVE_PLAN_STATUSES, LEAD_ACCESS_TIERS } from "./plan-access";

const MIGRATIONS = fileURLToPath(new URL("../../../supabase/migrations/", import.meta.url));
const RULE_MIGRATION = "20261223180000_lead_read_access.sql";

const LEAD_TABLE =
  /^(restaurants|restaurant_evidence|restaurant_watchlist|retail_|lead_|killed_leads|synthesis_evidence|outbound_leads|contact_enrichment_results|prod_evidence)/;

const GATE = "public.can_read_leads()";

/** Policies that let users read or write a lead table without the plan rule. */
function openLeadPolicies(sql: string): string[] {
  const code = sql.replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");

  const statements =
    code.match(/\b(create|alter) policy (?:"[^"]+"|\S+) on [^;]*/gi) ?? [];

  return statements.filter((statement) => {
    const table = statement.match(/ on (?:only )?(?:"?public"?\.)?"?(\w+)"?/i)?.[1]?.toLowerCase() ?? "";

    if (!LEAD_TABLE.test(table)) return false;

    // No TO clause means every role. ALTER without TO keeps roles we cannot see.
    const roles = statement.match(/ to (.+?)(?= using\b| with check\b|$)/i)?.[1] ?? "public";

    if (!/\b(anon|authenticated|public)\b/i.test(roles)) return false;

    return !statement.toLowerCase().includes(GATE);
  });
}

describe("lead read access in migrations", () => {
  it("no migration opens a lead table to users without the plan rule", () => {
    for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith(".sql"))) {
      assert.deepEqual(openLeadPolicies(readFileSync(`${MIGRATIONS}${file}`, "utf8")), [], file);
    }
  });

  it("the check catches each way to open a table", () => {
    const open = [
      "create policy p on public.restaurants_prod for select to authenticated using (true);",
      "CREATE POLICY \"Any name\" ON restaurants\n  FOR SELECT TO anon, authenticated\n  USING ( true );",
      "create policy p on retail_leads_prod using (true);",
      "alter policy authenticated_read on public.lead_photos_prod using (true);",
      "do $$ begin create policy p on public.lead_new_table for select to authenticated using (1 = 1); end $$;",
    ];

    for (const sql of open) assert.equal(openLeadPolicies(sql).length, 1, sql);

    const fine = [
      "create policy p on public.lead_x for all to service_role using (true);",
      "create policy p on public.profiles for select to authenticated using (true);",
      "create policy p on public.lead_x for select to authenticated using ((select public.can_read_leads()));",
      "-- create policy p on public.lead_x for select to authenticated using (true);",
    ];

    for (const sql of fine) assert.deepEqual(openLeadPolicies(sql), [], sql);
  });

  it("the database function and canReadLeads list the same tiers and statuses", () => {
    const sql = readFileSync(`${MIGRATIONS}${RULE_MIGRATION}`, "utf8");

    const listAfter = (column: string) =>
      (sql.match(new RegExp(`p\\.${column}\\)\\) in \\(([^)]*)\\)`))?.[1] ?? "")
        .split(",")
        .map((value) => value.trim().replaceAll("'", ""))
        .sort();

    assert.deepEqual(listAfter("tier"), Array.from(LEAD_ACCESS_TIERS).sort());
    assert.deepEqual(listAfter("subscription_status"), Array.from(ACTIVE_PLAN_STATUSES).sort());
  });
});
