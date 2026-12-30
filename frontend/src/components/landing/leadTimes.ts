/**
 * How early each public record shows up before opening day.
 *
 * Median days between a record's own date and the opening date, read from prod
 * on 2026-12-30. Sample: visible leads that opened from 2026-08-01 to
 * 2026-12-29 and had that record before they opened. Update all of them
 * together, and only from prod.
 */
export const LEAD_TIMES = {
  asOf: "2026-12-30",
  /** 457 leads. */
  businessFiling: 178,
  /** 255 leads. */
  buildingPermit: 105,
  /** 464 leads. */
  planCheck: 76,
  /** 949 leads. */
  liquorLicense: 61,
  /** 234 leads. */
  instagram: 25,
};

/** Visible leads on prod on the same day. */
export const LEAD_TOTALS = {
  preOpen: "7,600",
  newLast30Days: "4,600",
};
