import { readFileSync, writeFileSync } from "node:fs";
import { repairPeopleAttribution } from "../src/lib/person-attribution-repair.ts";

const dir = "../artifacts/people-attribution-20260916";
const rows = JSON.parse(readFileSync(`${dir}/before-leads.json`));
const allEvidence = JSON.parse(readFileSync(`${dir}/before-evidence.json`));

const accepted = new Set(
  JSON.parse(readFileSync(`${dir}/accepted-evidence-ids.json`)),
);

const extracted = JSON.parse(readFileSync(`${dir}/extracted.json`));

const evBy = new Map(),
  exBy = new Map();

for (const e of allEvidence)
  if (accepted.has(e.id)) {
    if (!evBy.has(e.restaurant_id)) evBy.set(e.restaurant_id, []);
    evBy.get(e.restaurant_id).push(e);
  }

for (const x of extracted) {
  if (!exBy.has(x.restaurant_id)) exBy.set(x.restaurant_id, []);
  exBy.get(x.restaurant_id).push(x);
}

const plans = [],
  summary = {
    scanned: rows.length,
    changed: 0,
    visible_changed: 0,
    people_rows_changed: 0,
    people_added: 0,
    people_enriched: 0,
    phone_associations: 0,
    email_associations: 0,
    unmatched_names: 0,
    ambiguous_names: 0,
    idempotency_failures: 0,
  };

for (const row of rows) {
  const ev = evBy.get(row.id) || [],
    ex = exBy.get(row.id) || [];

  const original = JSON.stringify(row);
  const result = repairPeopleAttribution(row, ev, ex);

  if (JSON.stringify(row) !== original) throw Error("Mutated input " + row.id);

  if (!Object.keys(result.patch).length) continue;
  const rerun = repairPeopleAttribution({ ...row, ...result.patch }, ev, ex);

  if (Object.keys(rerun.patch).length) {
    summary.idempotency_failures++;
    console.log("Non-idempotent", row.id);

    if (summary.idempotency_failures < 3)
      writeFileSync(
        `${dir}/idempotency-${row.id}.json`,
        JSON.stringify({ first: result, second: rerun }, null, 2),
      );
  }

  plans.push({
    id: row.id,
    restaurant_name: row.restaurant_name,
    display_eligible: row.display_eligible,
    expected_updated_at: row.updated_at,
    before: Object.fromEntries(
      Object.keys(result.patch).map((k) => [k, row[k]]),
    ),
    patch: result.patch,
    changes: result.changes,
    evidence_versions: ev.map((e) => ({ id: e.id, updated_at: e.updated_at })),
  });
  summary.changed++;
  summary.visible_changed += +row.display_eligible;
  summary.people_rows_changed += +("people" in result.patch);

  for (const [k, v] of Object.entries(result.changes)) summary[k] += v;
}

writeFileSync(`${dir}/plan.json`, JSON.stringify(plans));

writeFileSync(`${dir}/plan-summary.json`, JSON.stringify(summary, null, 2));

console.log(summary);
