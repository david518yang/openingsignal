import { createClient } from "@supabase/supabase-js";
import { writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { attributeContacts } from "../src/lib/contact-attribution.ts";

const dir = "../artifacts/contact-attribution-20260916";

mkdirSync(dir, { recursive: true });

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false } },
);

let rows = [],
  evidence = [];

if (existsSync(`${dir}/leads.json`))
  rows = JSON.parse(readFileSync(`${dir}/leads.json`));
else {
  let after = null;

  for (;;) {
    let q = db
      .from("restaurants_prod")
      .select("id,restaurant_name,phone_numbers,emails,people,updated_at")
      .eq("display_eligible", true)
      .order("id")
      .limit(250);

    if (after) q = q.gt("id", after);
    let { data, error } = await q;

    if (error) throw error;

    if (!data.length) break;
    rows.push(...data);
    after = data.at(-1).id;
  }

  writeFileSync(`${dir}/leads.json`, JSON.stringify(rows));
}

console.log({ leads: rows.length });

if (existsSync(`${dir}/evidence.json`))
  evidence = JSON.parse(readFileSync(`${dir}/evidence.json`));
else {
  for (let i = 0; i < rows.length; i += 40) {
    let { data, error } = await db
      .from("restaurant_evidence_prod")
      .select("id,restaurant_id,source,raw_data")
      .in(
        "restaurant_id",
        rows.slice(i, i + 40).map((x) => x.id),
      )
      .is("raw_data->>revoked_at", null)
      .limit(1000);

    if (error) throw error;

    if (data.length === 1000) throw Error("evidence batch capped");
    evidence.push(...data);

    if (i % 1000 === 0)
      console.log({ processed: i, evidence: evidence.length });
  }

  writeFileSync(`${dir}/evidence.json`, JSON.stringify(evidence));
}

const byLead = new Map();

for (const e of evidence) {
  const group = byLead.get(e.restaurant_id) || {};
  (group[e.source] ??= []).push(e.raw_data);
  byLead.set(e.restaurant_id, group);
}

const summary = {
  visible_leads: rows.length,
  evidence_rows: evidence.length,
  contacts: 0,
  phones: 0,
  emails: 0,
  contacts_with_stored_links: 0,
  contacts_with_links_after_recovery: 0,
  newly_linked_contacts: 0,
  additional_source_links: 0,
  contacts_with_stored_names: 0,
  contacts_with_recovered_names: 0,
  contacts_with_multiple_sources: 0,
  unlinked_contacts: 0,
  leads_with_recovery: 0,
};

const details = [];

for (const row of rows) {
  const before = attributeContacts(row),
    after = attributeContacts({ ...row, evidence: byLead.get(row.id) });

  let improved = false;

  for (let i = 0; i < after.length; i++) {
    const b = before[i],
      a = after[i],
      bl = b.sources.filter((s) => s.url).length,
      al = a.sources.filter((s) => s.url).length;

    summary.contacts++;
    summary[a.kind === "phone" ? "phones" : "emails"]++;
    summary.contacts_with_stored_links += +(bl > 0);
    summary.contacts_with_links_after_recovery += +(al > 0);
    summary.newly_linked_contacts += +(bl === 0 && al > 0);
    summary.additional_source_links += Math.max(0, al - bl);
    summary.contacts_with_stored_names += +(b.names.length > 0);
    summary.contacts_with_recovered_names += +(
      b.names.length === 0 && a.names.length > 0
    );
    summary.contacts_with_multiple_sources += +(al > 1);
    summary.unlinked_contacts += +(al === 0);

    if (al > bl || a.names.length > b.names.length) {
      improved = true;
      details.push({
        id: row.id,
        restaurant: row.restaurant_name,
        before: b,
        after: a,
      });
    }
  }

  summary.leads_with_recovery += +improved;
}

writeFileSync(`${dir}/summary.json`, JSON.stringify(summary, null, 2));

writeFileSync(`${dir}/recoveries.json`, JSON.stringify(details, null, 2));

const uniqueLinks = new Set(
  details.flatMap((r) =>
    r.after.sources
      .filter((s) => s.url && !r.before.sources.some((b) => b.url === s.url))
      .map((s) => s.url),
  ),
);

summary.distinct_additional_source_urls = uniqueLinks.size;

writeFileSync(`${dir}/summary.json`, JSON.stringify(summary, null, 2));

console.log(summary);
