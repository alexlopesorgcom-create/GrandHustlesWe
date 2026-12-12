/**
 * Output-context helpers. React escapes HTML by default; these cover the remaining contexts.
 */

/** Strip control characters (except tab/newline) and trim — for free-text fields. */
export function cleanText(input: string, maxLength = 5000): string {
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

/**
 * CSV cell escaping with formula-injection protection (OWASP "CSV Injection"):
 * cells starting with = + - @ TAB CR are prefixed with a single quote so spreadsheet
 * software does not evaluate them.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let s = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(rows: Array<Record<string, unknown>>, columns: string[]): string {
  const header = columns.map(csvCell).join(',');
  const body = rows.map((r) => columns.map((c) => csvCell(r[c])).join(','));
  return [header, ...body].join('\r\n') + '\r\n';
}

/** Escape for embedding JSON inside an HTML <script> (JSON-LD). */
export function jsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/** Normalise a slug: lowercase ASCII, digits and dashes. */
export function slugify(input: string, maxLength = 48): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}
