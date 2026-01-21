/**
 * Utility functions to detect if a contact name is likely an entity (LLC, Trust, Corp)
 * vs. a human person name.
 */

export function isLikelyEntityName(name: string): boolean {
  if (!name) return false;

  const upperName = name.toUpperCase().trim();

  // Common entity suffixes
  const entitySuffixes = [
    'LLC',
    'L.L.C.',
    'L.L.C',
    'INC',
    'INC.',
    'INCORPORATED',
    'CORP',
    'CORP.',
    'CORPORATION',
    'LP',
    'L.P.',
    'LLP',
    'L.L.P.',
    'PLLC',
    'P.L.L.C.',
    'TRUST',
    'GROUP',
    'HOLDINGS',
    'PARTNERS',
    'PARTNERSHIP',
    'VENTURES',
    'CAPITAL',
    'INVESTMENTS',
    'ENTERPRISES',
    'MANAGEMENT',
    'PROPERTIES',
    'ASSOCIATES',
    'COMPANY',
    'CO.',
    'CO',
    'LTD',
    'LTD.',
    'LIMITED',
  ];

  // Check for entity suffixes
  for (const suffix of entitySuffixes) {
    if (upperName.endsWith(` ${suffix}`) || upperName === suffix) {
      return true;
    }
  }

  // Common entity patterns (regex)
  const entityPatterns = [
    /\bTRUST\b/,
    /\bMEMBER\s*$/i, // Ends with MEMBER (like "ECHELON INVESTMENT TRUST - MEMBER")
    /\bINVESTMENT\b/,
    /\bHOLDINGS?\b/,
    /\bGROUP\b/,
    /\bPROPERT(Y|IES)\b/,
    /\bREAL ESTATE\b/,
    /\bASSETS?\b/,
    /\bFUND\b/,
    /\bVENTURE\b/,
    /\bENTITY\b/,
    /\bFAMILY\s+(TRUST|LP|LLC)\b/,
    /\d{3,}/, // Contains 3+ consecutive digits (addresses, entity IDs)
  ];

  for (const pattern of entityPatterns) {
    if (pattern.test(upperName)) {
      return true;
    }
  }

  // All caps with 3+ words is often an entity
  if (name === name.toUpperCase() && name.split(/\s+/).length >= 3) {
    return true;
  }

  // Contains " - " followed by a role indicator
  if (/\s-\s(MEMBER|MANAGER|AGENT|ORGANIZER|SIGNATORY|TRUSTEE)$/i.test(name)) {
    return true;
  }

  return false;
}

export function hasOnlyEntityContacts(
  contacts: Array<{ name: string }>
): boolean {
  if (!contacts || contacts.length === 0) return true;
  return contacts.every((c) => isLikelyEntityName(c.name));
}
