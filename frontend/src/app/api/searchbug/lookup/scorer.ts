import type { PhoneCandidate, ProviderResult } from "./providers";

export interface ScoredPhone {
  number: string;
  confidence: number;
  type: string;
  sources: string[];
  isSubjectPhone: boolean;
}

/**
 * Merge phone candidates from multiple providers and score by confidence.
 *
 * Scoring:
 *   base           0.30  (single source found it)
 *   corroboration  +0.35  per additional source agreeing
 *   subject phone  +0.10  (SearchBug possibleSubjectPhone=Yes)
 *   WP score > 80  +0.10  (Whitepages provider score)
 *   WP score > 50  +0.05
 *   mobile type    +0.05
 *   cap            1.00
 */
export function scorePhones(results: ProviderResult[]): ScoredPhone[] {
  const phoneMap: Record<string, PhoneCandidate[]> = {};

  for (const result of results) {
    for (const phone of result.phones) {
      const key = phone.number;
      if (!phoneMap[key]) phoneMap[key] = [];
      phoneMap[key].push(phone);
    }
  }

  const scored: ScoredPhone[] = [];

  for (const number of Object.keys(phoneMap)) {
    const candidates = phoneMap[number];
    const sourceSet: Record<string, boolean> = {};
    candidates.forEach((c: PhoneCandidate) => { sourceSet[c.source] = true; });
    const sources = Object.keys(sourceSet);
    const numSources = sources.length;

    let confidence = 0.3 + (numSources - 1) * 0.35;

    const isSubjectPhone = candidates.some((c: PhoneCandidate) => c.isSubjectPhone);
    if (isSubjectPhone) confidence += 0.1;

    const wpCandidate = candidates.find(
      (c: PhoneCandidate) => c.source === "whitepages" && c.providerScore !== undefined
    );
    if (wpCandidate?.providerScore !== undefined) {
      if (wpCandidate.providerScore > 80) confidence += 0.1;
      else if (wpCandidate.providerScore > 50) confidence += 0.05;
    }

    const bestType =
      candidates.find((c: PhoneCandidate) => /mobile|wireless|cell/i.test(c.type))?.type ||
      candidates.find((c: PhoneCandidate) => c.type !== "Unknown" && c.type !== "unknown")
        ?.type ||
      candidates[0].type;

    if (/mobile|wireless|cell/i.test(bestType)) confidence += 0.05;

    confidence = Math.min(confidence, 1.0);

    scored.push({
      number,
      confidence: Math.round(confidence * 100) / 100,
      type: bestType,
      sources,
      isSubjectPhone,
    });
  }

  scored.sort((a, b) => {
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    const aM = /mobile|wireless|cell/i.test(a.type) ? 1 : 0;
    const bM = /mobile|wireless|cell/i.test(b.type) ? 1 : 0;
    if (bM !== aM) return bM - aM;
    return (b.isSubjectPhone ? 1 : 0) - (a.isSubjectPhone ? 1 : 0);
  });

  return scored;
}

export function mergeEmails(results: ProviderResult[]): string[] {
  const seen: Record<string, boolean> = {};
  const emails: string[] = [];
  for (const result of results) {
    for (const email of result.emails) {
      const lower = email.toLowerCase().trim();
      if (!seen[lower]) {
        seen[lower] = true;
        emails.push(email);
      }
    }
  }
  return emails;
}
