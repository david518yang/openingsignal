import {
  attributeContacts,
  contactKey,
  contactSourceUrl,
  type ContactSource,
} from "@/lib/contact-attribution";
import { normalizePersonContact } from "@/lib/person-contacts";

type Row = Record<string, any>;

export type AttributionSource = ContactSource & {
  source?: string;
  evidence_id?: string;
  collected_at?: string;
  path?: string;
};

const obj = (v: unknown): Row =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {};

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function contactArray(v: unknown): any[] {
  if (Array.isArray(v)) return v;

  if (typeof v === "string") {
    if (!/^[\[{]/.test(v.trim())) return v.trim() ? [v] : [];

    try {
      return contactArray(JSON.parse(v));
    } catch {
      return v.trim() ? [v] : [];
    }
  }

  return v && (typeof v === "object" || typeof v === "number") ? [v] : [];
}

export function personIdentity(v: unknown): string {
  let name = str(v).normalize("NFKC").trim();

  if (/^[^,]+,[^,]+$/.test(name)) name = name.split(",").reverse().join(" ");

  return name
    .toLowerCase()
    .replace(new RegExp("[^\\p{L}\\p{N}]+", "gu"), " ")
    .trim();
}

export function isProviderPerson(p: Row): boolean {
  return Boolean(
    p.retrieved_at ||
    p.pdl_lookup_at ||
    contactArray(p.sources).some((s) =>
      /^(pdl|searchbug|trestle_verified)$/i.test(str(s)),
    ),
  );
}

function nameOf(p: Row) {
  return str(p.name) || str(p.person_name) || str(p.person) || str(p.full_name);
}

function rolesOf(p: Row) {
  return Array.from(
    new Set([...contactArray(p.roles), p.role].map(str).filter(Boolean)),
  );
}

function sourcesOf(
  p: Row,
  fallback: AttributionSource[] = [],
): AttributionSource[] {
  const sources: AttributionSource[] = [];

  for (const raw of contactArray(p.attribution_sources)) {
    const r = obj(raw),
      url = contactSourceUrl(r.url),
      label = str(r.label);

    if (url || label)
      sources.push({
        ...r,
        url,
        label: label || new URL(url!).hostname,
      } as AttributionSource);
  }

  for (const v of [p.source_url, ...contactArray(p.source_urls)]) {
    const url = contactSourceUrl(v);

    if (url)
      sources.push({
        url,
        label: str(p.source_title) || new URL(url).hostname,
        source: str(p.source),
      });
  }

  return unionSources(
    sources.length
      ? sources.map((s) => ({ ...fallback.find((f) => f.url === s.url), ...s }))
      : fallback,
    [],
  );
}

function unionSources(
  a: AttributionSource[],
  b: AttributionSource[],
): AttributionSource[] {
  const out: AttributionSource[] = [];

  for (const source of [...a, ...b]) {
    const index = out.findIndex((other) =>
      source.url
        ? other.url === source.url &&
          (!other.evidence_id ||
            !source.evidence_id ||
            other.evidence_id === source.evidence_id)
        : !other.url &&
          other.label === source.label &&
          other.evidence_id === source.evidence_id,
    );

    if (index < 0) out.push({ ...source });
    else if (!out[index].evidence_id && source.evidence_id)
      out[index] = { ...out[index], ...source };
  }

  return out;
}

function values(
  p: Row,
  kind: "phone" | "email",
): { value: string; raw: Row }[] {
  const keys =
    kind === "phone"
      ? ["phone", "phone_number", "number", "phones", "phone_numbers"]
      : ["email", "email_address", "emails"];

  const out: { value: string; raw: Row }[] = [];

  for (const root of [p, obj(p.contact_info)])
    for (const k of keys)
      for (const raw of contactArray(root[k])) {
        const r = obj(raw);

        const value =
          typeof raw === "string" ||
          (kind === "phone" && typeof raw === "number")
            ? String(raw).trim()
            : str(
                kind === "phone"
                  ? r.number || r.phone || r.phone_number
                  : r.email || r.email_address || r.address,
              );

        if (
          kind === "email"
            ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
            : !/^\+?[\d\s().\-]+(?:\s*(?:ext\.?|x|#)\s*\d+)?$/i.test(value) ||
              value.replace(/\D/g, "").length < 10
        )
          continue;
        out.push({ value, raw: r });
      }

  return out;
}

function nameSourcesFromEvidence(
  raw: Row,
  name: string,
  base: AttributionSource[],
): AttributionSource[] {
  const output: AttributionSource[] = [];

  const containers = [
    "record",
    "records",
    "documents",
    "people",
    "contacts",
    "officers",
    "owners",
    "members",
    "managers",
    "authorized_employees",
    "extraction",
    "licenses",
    "permits",
    "inspections",
    "observations",
    "raw_payload",
  ];

  function visit(
    value: unknown,
    inherited: AttributionSource[],
    depth = 0,
    person = false,
  ) {
    if (depth > 7) return;

    if (Array.isArray(value)) {
      for (const item of value) visit(item, inherited, depth + 1, person);

      return;
    }

    const r = obj(value);

    if (
      r.revoked_at ||
      r.rejected_at ||
      r.rejected_reason ||
      r.candidate ||
      r.accepted === false
    )
      return;

    const direct = [
      r.source_url,
      r.pdf_url,
      r.document_url,
      r.source_record_url,
      r.url,
      ...contactArray(r.source_urls),
    ]
      .map(contactSourceUrl)
      .filter((url): url is string => Boolean(url));

    const current = direct.length
      ? direct.map((url) => ({
          ...base[0],
          url,
          label: str(r.source_title) || str(r.title) || new URL(url).hostname,
        }))
      : inherited;

    const names = [
      r.person_name,
      r.full_name,
      r.owner_name,
      r.contact_name,
      r.registered_owner,
      r.primary_name,
      r.registrant,
      ...(person ? [r.name] : []),
    ];

    if (names.some((value) => personIdentity(value) === personIdentity(name)))
      output.push(...current);

    for (const key of containers)
      if (r[key])
        visit(
          r[key],
          current,
          depth + 1,
          [
            "people",
            "contacts",
            "officers",
            "owners",
            "members",
            "managers",
            "authorized_employees",
          ].includes(key),
        );
  }

  visit(raw, base);

  return unionSources(output, []);
}

function nonOperator(p: Row): boolean {
  if (p.is_outreach_contact === false) return true;
  const roles = rolesOf(p).join(" ");
  const stripped = roles.replace(/property.owner|registered.agent|agent.for.service.of.process|filing.agent/ig, "");

  if (/\b(owner|operator|founder|member|manager|president|director|chief|CEO|CFO)\b/i.test(stripped)) return false;

  return /contractor|planner|architect|property.owner|landlord|registered.agent|service.of.process|filing.agent|engineer|expediter|government|permit.consultant/i.test(roles);
}

function plausibleHumanName(name: string): boolean {
  const tokens = personIdentity(name).split(" ");

  if (tokens.length < 2 || tokens.length > 5 || /\d/.test(name)) return false;

  if (tokens.length === 2 && tokens[0] === tokens[1]) return false;

  return !/\b(restaurant|restaurants|sushi|tacos?|cafe|coffee|grill|pizza|kitchen|market|foods?|catering|hospitality|holdings?|solutions?|construction|builders?|depot|international|designers?|travel|properties|developments?|ventures?|management|investments?|partners|group|trust|llc|inc|corp|corporation|company|limited|enterprises|plumbing|electric|mechanical|contracting|agent of|on behalf|unknown)\b/i.test(name);
}

function repairPeopleAttributionPass(
  row: Row,
  evidence: Row[],
  extracted: Row[],
) {
  const before = contactArray(row.people);
  const people = structuredClone(before).map((p: unknown) => ({ ...obj(p) }));

  const changes = {
    people_added: 0,
    people_enriched: 0,
    phone_associations: 0,
    email_associations: 0,
    unmatched_names: 0,
    ambiguous_names: 0,
  };

  const evidenceById = new Map(evidence.map((e) => [e.id, e]));
  const grouped: Row = {};

  for (const e of evidence) (grouped[e.source] ??= []).push(e.raw_data);
  const attributed = attributeContacts({ ...row, evidence: grouped });

  const attributionByValue = new Map(
    attributed.map((c) => [`${c.kind}:${contactKey(c.kind, c.value)}`, c]),
  );

  function add(p: Row, fallback: AttributionSource[] = [], existing = false) {
    if (isProviderPerson(p)) return;
    const name = nameOf(p);

    if (!name) return;
    const key = personIdentity(name);
    const matches = people.filter((x) => personIdentity(nameOf(x)) === key);

    if (matches.length > 1) {
      changes.ambiguous_names++;

      return;
    }

    let target = matches[0];

    if (target && isProviderPerson(target)) return;

    if (!target) {
      const normalized = normalizePersonContact({ ...p, name });

      if (
        !normalized || !plausibleHumanName(name) ||
        key === personIdentity(row.restaurant_name) ||
        /\s(?:and|&)\s/i.test(name)
      ) {
        changes.unmatched_names++;

        return;
      }

      target = {
        name: normalized.name,
        ...(rolesOf(p).length
          ? { roles: rolesOf(p), role: rolesOf(p)[0] }
          : {}),
        ...(p.is_outreach_contact === false
          ? { is_outreach_contact: false }
          : {}),
      };

      if (nonOperator(p)) target.is_outreach_contact = false;
      people.push(target);
      changes.people_added++;
    }

    const prior = JSON.stringify(target);

    // Keep unknown metadata and the primary values intact; never replace one person's
    // existing value with a different extraction. Additional explicit values get sources.
    if (!target.name) target.name = name;
    const roles = Array.from(new Set([...rolesOf(target), ...rolesOf(p)]));

    if (roles.length) {
      target.roles = roles;
      target.role ||= roles[0];
    }

    const personSources = sourcesOf(p, fallback);

    if (personSources.length) {
      target.attribution_sources = unionSources(
        contactArray(target.attribution_sources),
        personSources,
      );
      const link = personSources.find((s) => s.url);

      if (link) {
        target.source_url ||= link.url;
        target.source_title ||= link.label;
      }

      target.contact_sources = Array.from(
        new Set([
          ...contactArray(target.contact_sources),
          ...personSources.map((s) => s.source).filter(Boolean),
        ]),
      );
    }

    for (const kind of ["phone", "email"] as const) {
      const field = kind === "phone" ? "phone_numbers" : "emails";

      for (const c of values(p, kind)) {
        const inherited = sourcesOf(c.raw, existing ? [] : personSources);

        const recovery = attributionByValue.get(
          `${kind}:${contactKey(kind, c.value)}`,
        );

        const proofs = unionSources(
          inherited,
          (recovery?.sources ?? []).filter((s) => s.url),
        );

        // An already stored person contact can be normalized without inventing proof.
        if (!existing && !proofs.length) continue;
        const current = contactArray(target[field]);

        let entry = current.find(
          (v) =>
            contactKey(
              kind,
              str(obj(v)[kind === "phone" ? "number" : "address"]) || str(v),
            ) === contactKey(kind, c.value),
        );

        if (!entry) {
          entry = { [kind === "phone" ? "number" : "address"]: c.value };
          current.push(entry);
          changes[
            kind === "phone" ? "phone_associations" : "email_associations"
          ]++;
        } else if (typeof entry === "string") {
          const index = current.indexOf(entry);
          entry = { [kind === "phone" ? "number" : "address"]: entry };
          current[index] = entry;
        }

        if (proofs.length) {
          entry.attribution_sources = unionSources(
            contactArray(entry.attribution_sources),
            proofs,
          );
          const link = proofs.find((s) => s.url);

          if (link) {
            entry.source_url ||= link.url;
            entry.source_title ||= link.label;
          }
        }

        target[field] = current;

        if (!target[kind] || typeof target[kind] === "object")
          target[kind] = c.value;
      }
    }

    if (JSON.stringify(target) !== prior) changes.people_enriched++;
  }

  for (const p of before) add(obj(p), [], true);

  for (const x of extracted) {
    const ev = evidenceById.get(x.evidence_id);

    if (!ev) continue;
    const raw = obj(ev.raw_data);

    const urls = [
      raw.source_url,
      raw.source_record_url,
      raw.fetch_url,
      raw.pdf_url,
      raw.detail_url,
      raw.article_url,
      raw.url,
    ]
      .map(contactSourceUrl)
      .filter(Boolean);

    const fallback: AttributionSource[] = [
      {
        url: urls[0] || null,
        label: str(raw.source_title) || str(x.source).replace(/_/g, " "),
        source: x.source,
        evidence_id: x.evidence_id,
        collected_at: x.collected_at,
      },
    ];

    for (const p of x.result.people ?? []) {
      const nested = nameSourcesFromEvidence(raw, nameOf(p), fallback);
      add(
        p,
        sourcesOf(p, nested.length ? nested : fallback).map((s) => ({
          ...s,
          source: x.source,
          evidence_id: x.evidence_id,
          collected_at: x.collected_at,
        })),
      );
    }

    for (const [field, kind] of [
      ["phones", "phone"],
      ["emails", "email"],
    ] as const)
      for (const raw of x.result[field] ?? []) {
        const p = obj(raw),
          name = str(p.person_name) || str(p.person);

        if (name)
          add(
            {
              ...p,
              name,
              [kind]:
                kind === "phone" ? p.number || p.phone : p.address || p.email,
            },
            sourcesOf(p, fallback),
          );
      }
  }

  // Preserve explicit existing loose-contact associations. Never infer the person
  // from the lead's only owner, an email prefix, or a general business number.
  for (const [field, kind] of [
    ["phone_numbers", "phone"],
    ["emails", "email"],
  ] as const)
    for (const raw of contactArray(row[field])) {
      const p = obj(raw),
        name = str(p.person_name) || str(p.person);

      if (name) {
        const value = str(
          kind === "phone" ? p.number || p.phone : p.address || p.email,
        );

        const recovered = attributionByValue.get(
          `${kind}:${contactKey(kind, value)}`,
        );

        const proofs = unionSources(
          sourcesOf(p),
          (recovered?.sources || []).filter((source) => source.url),
        );

        if (proofs.length) add({ ...p, name, [kind]: value }, proofs, false);
        else changes.unmatched_names++;
      }
    }

  for (const person of people) {
    if (isProviderPerson(person)) continue;

    if (person.attribution_sources?.length)
      person.attribution_sources = sourcesOf(person);
  }

  const patch: Row = {};

  if (JSON.stringify(before) !== JSON.stringify(people)) patch.people = people;

  // Persist recovered URLs on the existing loose channels, without introducing new
  // contacts or discarding legacy attributes.
  for (const [field, kind] of [
    ["phone_numbers", "phone"],
    ["emails", "email"],
  ] as const) {
    const original = contactArray(row[field]);
    let changed = false;

    const updated = original.map((raw) => {
      const p = obj(raw);

      const value =
        typeof raw === "string"
          ? raw
          : str(
              kind === "phone"
                ? p.number || p.phone || p.phone_number
                : p.address || p.email,
            );

      const recovered = attributionByValue.get(
        `${kind}:${contactKey(kind, value)}`,
      );

      const links = (recovered?.sources ?? []).filter((s) => s.url);

      if (!links.length) return raw;

      const out = {
        ...p,
        [kind === "phone" ? "number" : "address"]: value,
        attribution_sources: unionSources(
          contactArray(p.attribution_sources),
          links,
        ),
      };

      out.source_url ||= links[0].url;
      out.source_title ||= links[0].label;

      if (JSON.stringify(raw) !== JSON.stringify(out)) changed = true;

      return out;
    });

    if (changed) patch[field] = updated;
  }

  return { patch, changes };
}

/** Resolve legacy scalar/array aliases to a stable representation before writing. */
export function repairPeopleAttribution(
  row: Row,
  evidence: Row[],
  extracted: Row[],
) {
  const first = repairPeopleAttributionPass(row, evidence, extracted);
  const patch = { ...first.patch };

  for (let pass = 0; pass < 4; pass++) {
    const next = repairPeopleAttributionPass(
      { ...row, ...patch },
      evidence,
      extracted,
    );

    if (!Object.keys(next.patch).length) return { ...first, patch };
    Object.assign(patch, next.patch);
  }

  throw new Error(`Contact attribution failed to stabilize for ${row.id}`);
}
