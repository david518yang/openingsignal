/**
 * RFC 4180 CSV. Every cell is quoted, so commas, quotes and line breaks in
 * lead text stay inside their cell.
 *
 * Spreadsheet apps run a cell that starts with = + - @ as a formula. A lead
 * name or note is outside text, so such a cell gets a leading apostrophe.
 * A phone number such as "+1 305 555 0100" is left as is.
 */
const FORMULA_START = /^[=+\-@\t\r]/;
const PHONE = /^\+?[\d\s().-]+$/;

export function csvCell(value: string | null | undefined): string {
  let text = value ?? "";
  if (FORMULA_START.test(text) && !PHONE.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(header: readonly string[], rows: ReadonlyArray<readonly (string | undefined)[]>): string {
  return [header, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
