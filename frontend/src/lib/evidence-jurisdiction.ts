/** Jurisdiction is evidence metadata, never inferred from a numeric license ID. */
const STATES = 'AL:Alabama|AK:Alaska|AZ:Arizona|AR:Arkansas|CA:California|CO:Colorado|CT:Connecticut|DE:Delaware|FL:Florida|GA:Georgia|HI:Hawaii|ID:Idaho|IL:Illinois|IN:Indiana|IA:Iowa|KS:Kansas|KY:Kentucky|LA:Louisiana|ME:Maine|MD:Maryland|MA:Massachusetts|MI:Michigan|MN:Minnesota|MS:Mississippi|MO:Missouri|MT:Montana|NE:Nebraska|NV:Nevada|NH:New Hampshire|NJ:New Jersey|NM:New Mexico|NY:New York|NC:North Carolina|ND:North Dakota|OH:Ohio|OK:Oklahoma|OR:Oregon|PA:Pennsylvania|RI:Rhode Island|SC:South Carolina|SD:South Dakota|TN:Tennessee|TX:Texas|UT:Utah|VT:Vermont|VA:Virginia|WA:Washington|WV:West Virginia|WI:Wisconsin|WY:Wyoming|DC:District of Columbia'.split('|').map(s => s.split(':'));

export function evidenceState(record: Record<string, unknown>): string | null {
  for (const key of ['state', 'state_code', 'state_name']) {
    const value = String(record[key] ?? '').trim().toLowerCase();
    const state = STATES.find(([code, name]) => value === code.toLowerCase() || value === name.toLowerCase());

    if (state) return state[0];
  }

  const portal = String(record.source_portal ?? record.catalog_key ?? record.source ?? '').toLowerCase();
  // LA and SD are also common California city/county abbreviations.
  const prefix = STATES.find(([code]) => !['LA', 'SD'].includes(code) && portal.startsWith(code.toLowerCase() + '_'));

  if (prefix) return prefix[0];
  const context = [portal, record.jurisdiction, record.agency].filter(Boolean).join(' ').toLowerCase().replace(/[_-]/g, ' ');

  return STATES.find(([,name]) => new RegExp(`\\b${name.toLowerCase()}\\b`).test(context))?.[0] ?? null;
}

export function evidenceStateName(record: Record<string, unknown>): string | null {
  return STATES.find(([code]) => code === evidenceState(record))?.[1] ?? null;
}

/** Reject unsafe URLs and known cross-state agency links, including stored mistakes.
 * Shared vendors (Accela, etc.) retain their stored tenant-specific URLs.
 */
export function jurisdictionAllowsUrl(record: Record<string, unknown>, value: string): boolean {
  try {
    const url = new URL(value);

    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return false;
    const state = evidenceState(record);

    if (!state) return true;
    const host = url.hostname.toLowerCase();

    const linkedState = STATES.find(([code, name]) => {
      const domains = [`${code.toLowerCase()}.gov`, `${code.toLowerCase()}.us`, `${name.toLowerCase().replace(/ /g, '')}.gov`];

      return domains.some(domain => host === domain || host.endsWith('.' + domain));
    });

    return !linkedState || linkedState[0] === state;
  } catch { return false; }
}
