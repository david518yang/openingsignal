import fs from "node:fs";
import path from "node:path";

const PDL_ENRICH_ENDPOINT = "https://api.peopledatalabs.com/v5/person/enrich";

const TEST_CONTACTS = [
  {
    restaurant: "Cafe de Leche Highland Park",
    person: "Matthew Schodorf",
    phone: "+1 (323) 356-4820",
  },
  {
    restaurant: "Lemon Poppy Cafe",
    person: "Anca Caliman",
    phone: "(917) 714-0106",
  },
  {
    restaurant: "Iki Toro",
    person: "Yervand Arzakanyan",
    phone: "+1 (818) 632-3015",
  },
];

const STRATEGIES = [
  {
    id: "phone_only",
    buildPayload: (contact) => ({
      phone: normalizePhone(contact.phone),
    }),
  },
  {
    id: "name_plus_phone",
    buildPayload: (contact) => ({
      name: contact.person,
      phone: normalizePhone(contact.phone),
    }),
  },
  {
    id: "name_phone_company",
    buildPayload: (contact) => ({
      name: contact.person,
      phone: normalizePhone(contact.phone),
      company: contact.restaurant,
    }),
  },
];

function parseDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};

  const env = {};
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line || line.startsWith("#")) continue;

    const cleanLine = line.startsWith("export ") ? line.slice(7) : line;
    const splitIndex = cleanLine.indexOf("=");

    if (splitIndex === -1) continue;

    const key = cleanLine.slice(0, splitIndex).trim();
    let value = cleanLine.slice(splitIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    env[key] = value;
  }

  return env;
}

function normalizePhone(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "");

  if (!digits) return "";

  if (digits.length === 10) return `+1${digits}`;

  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;

  return `+${digits}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function parseDate(value) {
  if (!value || typeof value !== "string") return null;
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return date;
}

function daysSince(value) {
  const date = parseDate(value);

  if (!date) return null;

  return (Date.now() - date.getTime()) / (24 * 60 * 60 * 1000);
}

function freshnessScore(value) {
  const days = daysSince(value);

  if (days === null) return 0.45;

  if (days <= 180) return 1.0;

  if (days <= 365) return 0.85;

  if (days <= 730) return 0.65;

  if (days <= 1460) return 0.45;

  return 0.25;
}

function mostRecentDate(data, keys) {
  let best = null;

  for (const key of keys) {
    const value = data?.[key];

    if (!value) continue;

    if (Array.isArray(value)) {
      for (const item of value) {
        const candidate = item?.last_seen || item?.first_seen;
        const candidateDate = parseDate(candidate);

        if (!candidateDate) continue;

        if (!best || candidateDate > best) best = candidateDate;
      }

      continue;
    }

    const candidateDate = parseDate(value);

    if (!candidateDate) continue;

    if (!best || candidateDate > best) best = candidateDate;
  }

  return best ? best.toISOString().slice(0, 10) : null;
}

function dedupe(values) {
  return [...new Set(values.filter(Boolean))];
}

function extractPhones(data) {
  const mobilePhone = typeof data?.mobile_phone === "string" ? data.mobile_phone : null;
  const phoneNumbers = Array.isArray(data?.phone_numbers) ? data.phone_numbers : [];
  const direct = dedupe([mobilePhone, ...phoneNumbers]);
  const riskRows = Array.isArray(data?.phones) ? data.phones : [];
  const risk = dedupe(riskRows.map((item) => item?.number));

  return dedupe([...direct, ...risk]);
}

function extractEmails(data) {
  const workEmail = typeof data?.work_email === "string" ? data.work_email : null;

  const recommendedPersonalEmail =
    typeof data?.recommended_personal_email === "string" ? data.recommended_personal_email : null;

  const personalEmails = Array.isArray(data?.personal_emails) ? data.personal_emails : [];
  const direct = dedupe([workEmail, recommendedPersonalEmail, ...personalEmails]);
  const emailRows = Array.isArray(data?.emails) ? data.emails : [];
  const allEmails = dedupe(emailRows.map((item) => item?.address));

  return dedupe([...direct, ...allEmails]);
}

function maxNumSources(dataArray) {
  if (!Array.isArray(dataArray) || dataArray.length === 0) return 0;

  return dataArray.reduce((best, row) => {
    const value = Number(row?.num_sources || 0);

    return value > best ? value : best;
  }, 0);
}

function computeConfidence({ likelihood, matched, inputKeys, data }) {
  const likelihoodNorm = clamp((Number(likelihood || 0) - 1) / 9, 0, 1);

  const matchedCount = inputKeys.filter((key) => {
    if (Array.isArray(matched)) return matched.includes(key);

    return matched?.[key] === true;
  }).length;

  const matchedNorm = inputKeys.length ? matchedCount / inputKeys.length : 0;

  const phoneSourceScore = clamp(maxNumSources(data?.phones) / 5, 0, 1);
  const emailSourceScore = clamp(maxNumSources(data?.emails) / 5, 0, 1);
  const sourceEvidenceNorm = Math.max(phoneSourceScore, emailSourceScore);

  const recentSignalDate = mostRecentDate(data, [
    "job_last_verified",
    "job_last_changed",
    "emails",
    "phones",
    "experience",
  ]);

  const recencyNorm = freshnessScore(recentSignalDate);

  const confidenceRaw =
    0.55 * likelihoodNorm +
    0.15 * matchedNorm +
    0.15 * sourceEvidenceNorm +
    0.15 * recencyNorm;

  return {
    score: Math.round(clamp(confidenceRaw, 0, 1) * 100) / 100,
    matchedCount,
    matchedTotal: inputKeys.length,
    sourceEvidenceNorm: Math.round(sourceEvidenceNorm * 100) / 100,
    recentSignalDate,
  };
}

async function callPdlEnrich(payload, apiKey) {
  const basePayload = {
    ...payload,
    include_if_matched: true,
    min_likelihood: 2,
    titlecase: true,
  };

  const url = `${PDL_ENRICH_ENDPOINT}?${new URLSearchParams({
    ...basePayload,
    api_key: apiKey,
  }).toString()}`;

  const response = await fetch(url, {
    method: "GET",
  });

  const bodyText = await response.text();
  let body;

  try {
    body = JSON.parse(bodyText);
  } catch {
    body = { status: response.status, error: bodyText };
  }

  return {
    httpStatus: response.status,
    body,
    authVariant: "query_param_get",
  };
}

function summarizeAttempt({ strategyId, payload, result }) {
  const pdlStatus = Number(result?.body?.status || result?.httpStatus);

  const summary = {
    strategy: strategyId,
    request: payload,
    httpStatus: result.httpStatus,
    pdlStatus,
    likelihood: result?.body?.likelihood ?? null,
    confidence: null,
    matched: result?.body?.matched || {},
    authVariant: result?.authVariant || null,
    record: null,
    error: null,
  };

  if (result.httpStatus !== 200 || pdlStatus !== 200 || !result?.body?.data) {
    const errorValue = result?.body?.error || result?.body?.message || "No person match";
    summary.error = typeof errorValue === "string" ? errorValue : JSON.stringify(errorValue);

    return summary;
  }

  const data = result.body.data;

  const confidence = computeConfidence({
    likelihood: result.body.likelihood,
    matched: result.body.matched || {},
    inputKeys: Object.keys(payload),
    data,
  });

  summary.confidence = confidence;
  summary.record = {
    id: data.id || null,
    full_name: data.full_name || null,
    job_title: data.job_title || null,
    job_company_name: data.job_company_name || null,
    job_last_verified: data.job_last_verified || null,
    job_last_changed: data.job_last_changed || null,
    phones: extractPhones(data).slice(0, 6),
    emails: extractEmails(data).slice(0, 6),
    linkedin_url: data.linkedin_url || null,
    contact_presence: {
      mobile_phone:
        typeof data.mobile_phone === "boolean" ? data.mobile_phone : Boolean(data.mobile_phone),
      phone_numbers:
        typeof data.phone_numbers === "boolean"
          ? data.phone_numbers
          : Array.isArray(data.phone_numbers) && data.phone_numbers.length > 0,
      emails:
        typeof data.emails === "boolean"
          ? data.emails
          : Array.isArray(data.emails) && data.emails.length > 0,
      personal_emails:
        typeof data.personal_emails === "boolean"
          ? data.personal_emails
          : Array.isArray(data.personal_emails) && data.personal_emails.length > 0,
      recommended_personal_email:
        typeof data.recommended_personal_email === "boolean"
          ? data.recommended_personal_email
          : Boolean(data.recommended_personal_email),
      work_email:
        typeof data.work_email === "boolean" ? data.work_email : Boolean(data.work_email),
    },
  };

  return summary;
}

function bestAttempt(attempts) {
  const successes = attempts.filter((a) => a.confidence?.score !== undefined);

  if (successes.length === 0) return null;
  successes.sort((a, b) => b.confidence.score - a.confidence.score);

  return successes[0];
}

function printAttempt(attempt) {
  const base = `  - ${attempt.strategy}: HTTP ${attempt.httpStatus}, PDL ${attempt.pdlStatus}`;

  if (!attempt.confidence) {
    console.log(
      `${base}, no match (${attempt.error || "unknown"})${attempt.authVariant ? ` via ${attempt.authVariant}` : ""}`
    );

    return;
  }

  const matched = `${attempt.confidence.matchedCount}/${attempt.confidence.matchedTotal}`;
  console.log(
    `${base}, likelihood=${attempt.likelihood}, confidence=${attempt.confidence.score} (matched ${matched})`
  );
  console.log(
    `    person=${attempt.record.full_name || "n/a"} | title=${attempt.record.job_title || "n/a"} | company=${attempt.record.job_company_name || "n/a"}`
  );
  console.log(
    `    phones=${attempt.record.phones.length ? attempt.record.phones.join(", ") : "none"}`
  );
  console.log(
    `    emails=${attempt.record.emails.length ? attempt.record.emails.join(", ") : "none"}`
  );
  const presence = attempt.record.contact_presence;
  console.log(
    `    contact_presence_flags=mobile_phone:${presence.mobile_phone} phone_numbers:${presence.phone_numbers} emails:${presence.emails} personal_emails:${presence.personal_emails} recommended_personal_email:${presence.recommended_personal_email} work_email:${presence.work_email}`
  );
}

async function run() {
  const dotEnv = parseDotEnv(path.resolve(".env.local"));
  const apiKey = process.env.PEOPLEDATALABS_API_KEY || dotEnv.PEOPLEDATALABS_API_KEY;

  if (!apiKey) {
    throw new Error("Missing PEOPLEDATALABS_API_KEY in process env or .env.local");
  }

  console.log("=== PDL Person Enrichment Trial ===");
  console.log(`Contacts: ${TEST_CONTACTS.length}`);
  console.log(`API key loaded: yes (${apiKey.length} chars)`);

  const allResults = [];

  for (const contact of TEST_CONTACTS) {
    const normalizedPhone = normalizePhone(contact.phone);
    console.log(`\n${contact.restaurant} | ${contact.person} | ${normalizedPhone}`);

    const attempts = [];

    for (const strategy of STRATEGIES) {
      const payload = strategy.buildPayload(contact);
      const result = await callPdlEnrich(payload, apiKey);

      const attemptSummary = summarizeAttempt({
        strategyId: strategy.id,
        payload,
        result,
      });

      attempts.push(attemptSummary);
      printAttempt(attemptSummary);
    }

    const best = bestAttempt(attempts);

    if (best) {
      console.log(
        `  => Best strategy: ${best.strategy} (confidence ${best.confidence.score}, likelihood ${best.likelihood})`
      );
    } else {
      console.log("  => No successful enrichment match");
    }

    allResults.push({
      input: contact,
      best_strategy: best?.strategy || null,
      best_confidence: best?.confidence?.score || null,
      attempts,
    });
  }

  const outputPath = path.resolve("scripts/pdl-person-enrich-trial-output.json");
  fs.writeFileSync(outputPath, JSON.stringify(allResults, null, 2));
  console.log(`\nSaved detailed output: ${outputPath}`);

  const successfulContacts = allResults.filter((row) => row.best_confidence !== null).length;
  console.log(
    `Coverage summary: ${successfulContacts}/${TEST_CONTACTS.length} contacts produced at least one PDL match`
  );
}

run().catch((error) => {
  console.error("PDL trial failed:", error.message);
  process.exitCode = 1;
});
